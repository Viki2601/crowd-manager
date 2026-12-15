import http from "node:http";
import https from "node:https";
import zlib from "node:zlib";

const UPSTREAM_ORIGIN = (process.env.API_ORIGIN || process.env.NEXT_PUBLIC_API_ORIGIN || "https://hiring-dev.internal.kloudspot.com").replace(/\/+$/, "");

const UPSTREAM_TIMEOUT_MS = 150_000;
const SITES_CACHE_TTL_MS = 5 * 60_000;
const ANALYTICS_CACHE_TTL_MS = 2 * 60_000;
const MAX_CACHE_ENTRIES = 200;
export const maxDuration = 180;

const store = globalThis.__crowdProxyStore || (globalThis.__crowdProxyStore = {
    cache: new Map(),
    inFlight: new Map(),
    httpAgent: new http.Agent({ keepAlive: true, maxSockets: 10 }),
    httpsAgent: new https.Agent({ keepAlive: true, maxSockets: 10 }),
});

function getCacheTtl(method, apiPath) {
    if (method === "GET" && apiPath === "/sites") return SITES_CACHE_TTL_MS;
    if (method === "POST" && apiPath.startsWith("/analytics/")) return ANALYTICS_CACHE_TTL_MS;
    return 0;
}

function pruneCache() {
    const now = Date.now();
    for (const [key, entry] of store.cache.entries()) {
        if (entry.expiresAt <= now) {
            store.cache.delete(key);
        }
    }
    while (store.cache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = store.cache.keys().next().value;
        if (oldestKey === undefined) break;
        store.cache.delete(oldestKey);
    }
}

function buildResponse(payload, cacheStatus) {
    const headers = { "Content-Type": payload.contentType || "application/json", };
    if (cacheStatus) { headers["X-Proxy-Cache"] = cacheStatus; }
    return new Response(payload.bodyText, { status: payload.status, headers, });
}

function decodeBody(buffer, contentEncoding) {
    const encoding = String(contentEncoding || "").toLowerCase().trim();
    if (!encoding || encoding === "identity") return buffer.toString("utf8");
    if (encoding === "gzip" || encoding === "x-gzip") return zlib.gunzipSync(buffer).toString("utf8");
    if (encoding === "deflate") return zlib.inflateSync(buffer).toString("utf8");
    if (encoding === "br") return zlib.brotliDecompressSync(buffer).toString("utf8");
    return buffer.toString("utf8");
}

function requestUpstream({ targetUrl, method, headers, bodyText }) {
    return new Promise((resolve, reject) => {
        const url = new URL(targetUrl);
        const isHttps = url.protocol === "https:";
        const transport = isHttps ? https : http;
        const agent = isHttps ? store.httpsAgent : store.httpAgent;
        const outHeaders = { ...headers, "Accept-Encoding": "gzip, deflate, br", };
        if (bodyText) {
            outHeaders["Content-Length"] = Buffer.byteLength(bodyText, "utf8");
        }

        let settled = false;
        let responseStarted = false;
        const req = transport.request(
            { protocol: url.protocol, hostname: url.hostname, port: url.port || (isHttps ? 443 : 80), path: `${url.pathname}${url.search}`, method, headers: outHeaders, agent, },
            (res) => {
                responseStarted = true;
                const chunks = [];
                res.on("data", (chunk) => chunks.push(chunk));
                res.on("end", () => {
                    if (settled) return;
                    settled = true;
                    try {
                        const rawBuffer = Buffer.concat(chunks);
                        const rawText = decodeBody(rawBuffer, res.headers["content-encoding"]);
                        resolve({ status: res.statusCode || 502, contentType: res.headers["content-type"] || "application/json", bodyText: rawText, });
                    } catch (decodeError) {
                        reject(decodeError);
                    }
                });
                res.on("error", (resError) => {
                    if (settled) return;
                    settled = true;
                    reject(resError);
                });
            },
        );

        req.setTimeout(UPSTREAM_TIMEOUT_MS, () => {
            if (settled) return;
            const timeoutError = new Error("Upstream API request timed out");
            timeoutError.code = "ETIMEDOUT";
            req.destroy(timeoutError);
        });

        req.on("error", (err) => {
            if (settled) return;
            settled = true;
            if (!responseStarted && req.reusedSocket && (err?.code === "ECONNRESET" || err?.code === "EPIPE")) {
                err.canRetryReusedSocket = true;
            }
            reject(err);
        });

        if (bodyText) {
            req.write(bodyText, "utf8");
        }
        req.end();
    });
}

async function fetchUpstream({ targetUrl, method, headers, bodyText, cacheKey, ttlMs }) {
    let payload;
    try {
        payload = await requestUpstream({ targetUrl, method, headers, bodyText });
    } catch (error) {
        if (!error?.canRetryReusedSocket) throw error;
        payload = await requestUpstream({ targetUrl, method, headers, bodyText });
    }
    if (ttlMs > 0 && payload.status >= 200 && payload.status < 300) {
        pruneCache();
        store.cache.set(cacheKey, { ...payload, expiresAt: Date.now() + ttlMs, });
    }
    return payload;
}

function errorResponse(error) {
    const code = error?.code || error?.cause?.code || "";
    const isTimeout = error?.name === "AbortError" || code === "ETIMEDOUT" || code === "UND_ERR_CONNECT_TIMEOUT";
    const detail = error?.message || "Upstream API request failed";
    const message = code && !detail.includes(code) ? `${detail} (${code})` : detail;
    return Response.json({ error: message, code: code || undefined }, { status: isTimeout ? 504 : 502 });
}

async function handleProxy(request, context) {
    const { path = [] } = await context.params;
    const apiPath = `/${Array.isArray(path) ? path.join("/") : path}`;
    const search = request.nextUrl.search || "";
    const targetUrl = `${UPSTREAM_ORIGIN}/api${apiPath}${search}`;
    const method = request.method.toUpperCase();

    const authorization = request.headers.get("authorization") || "";
    const bypassCache = request.headers.get("x-bypass-cache") === "1" || request.headers.get("cache-control") === "no-cache";
    const bodyText = method === "GET" || method === "HEAD" ? "" : await request.text();
    const ttlMs = getCacheTtl(method, apiPath);
    const cacheKey = `${method}:${apiPath}${search}:${authorization}:${bodyText}`;

    if (ttlMs > 0 && !bypassCache) {
        const cached = store.cache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
            return buildResponse(cached, "HIT");
        }
        if (cached) {
            store.cache.delete(cacheKey);
        }
    }

    const upstreamHeaders = { Accept: request.headers.get("accept") || "application/json", };
    const contentType = request.headers.get("content-type");
    if (contentType) {
        upstreamHeaders["Content-Type"] = contentType;
    }
    if (authorization) {
        upstreamHeaders.Authorization = authorization;
    }

    if (ttlMs > 0 && !bypassCache && store.inFlight.has(cacheKey)) {
        try {
            const payload = await store.inFlight.get(cacheKey);
            return buildResponse(payload, "COALESCED");
        } catch (error) {
            return errorResponse(error);
        }
    }

    const promise = fetchUpstream({ targetUrl, method, headers: upstreamHeaders, bodyText, cacheKey, ttlMs, });

    if (ttlMs > 0 && !bypassCache) {
        store.inFlight.set(cacheKey, promise);
    }

    try {
        const payload = await promise;
        return buildResponse(payload, ttlMs > 0 ? "MISS" : undefined);
    } catch (error) {
        return errorResponse(error);
    } finally {
        if (store.inFlight.get(cacheKey) === promise) {
            store.inFlight.delete(cacheKey);
        }
    }
}

export async function GET(request, context) {
    return handleProxy(request, context);
}

export async function POST(request, context) {
    return handleProxy(request, context);
}
