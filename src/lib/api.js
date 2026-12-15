const TOKEN_KEY = "crowd-dashboard-token";
export const SESSION_EXPIRED_EVENT = "crowd-dashboard:session-expired";
export const API_ORIGIN = (process.env.NEXT_PUBLIC_API_ORIGIN || "").replace(/\/+$/, "");

export const getToken = () => typeof window === "undefined" ? null : localStorage.getItem(TOKEN_KEY);
export const setToken = (token) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export async function login(email, password) {
    const response = await fetch(`${API_ORIGIN}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });
    if (!response.ok) throw new Error("Invalid login ID or password");
    const data = await response.json();
    const token = data?.token || data?.access_token || data?.jwt;
    if (!token) throw new Error("No token received from server");
    setToken(token);
}

export async function apiFetch(path, { method = "GET", body, signal } = {}) {
    const token = getToken();
    const response = await fetch(`${API_ORIGIN}/api${path}`, {
        method,
        headers: {
            "Content-Type": "application/json",
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
        signal,
    });
    if ((response.status === 401 || response.status === 403) && typeof window !== "undefined") {
        clearToken();
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    }
    if (!response.ok) throw new Error(`API request failed with status ${response.status}`);
    return response;
}