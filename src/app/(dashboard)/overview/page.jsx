"use client";
import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { Area, AreaChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, } from "recharts";
import { apiFetch } from "@/lib/api";
import DateRangePicker, { getPreviousRange, rangeToUtc } from "@/ui/components/DateRangePicker";
import { useSiteSelection } from "../site-context";
import Male from "@/ui/icons/Male";
import Female from "@/ui/icons/Female";

const GENDER_COLORS = ["#80B5B4", "#B8E1E1"];
const REQUEST_TIMEOUT_MS = 60000;

async function fetchMetric(path, body, externalSignal) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    externalSignal?.addEventListener("abort", () => controller.abort());
    try {
        const response = await apiFetch(path, { method: "POST", body, signal: controller.signal });
        return await response.json();
    } catch (error) {
        if (error?.name === "AbortError") throw new Error("Analytics request timed out");
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

function useMetric(name, path, body, enabled) {
    return useQuery({
        queryKey: ["analytics", name, body?.siteId, body?.fromUtc, body?.toUtc],
        queryFn: ({ signal }) => fetchMetric(path, body, signal),
        enabled: enabled && Boolean(body),
        staleTime: 5 * 60_000,
        retry: false,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        placeholderData: keepPreviousData,
    });
}

const isSettled = (query) => query.isError || (query.isSuccess && !query.isPlaceholderData);
const errorOf = (query) => (query.isError ? query.error?.message || "Unable to load analytics" : "");

function getNumber(data, key) {
    const value = data?.[key];
    if (value === null || value === undefined || value === "") return null;
    const number = Number(value);
    return Number.isFinite(number) ? number : null;
}

function formatNumber(value) {
    return value === null ? "-" : Math.round(value).toLocaleString();
}

function formatDuration(minutes) {
    if (minutes === null) return "-";
    const seconds = Math.round(minutes * 60);
    return `${Math.floor(seconds / 60)}min ${seconds % 60}sec`;
}

function formatComparison(current, previous, periodLabel = "previous day") {
    if (current === null || previous === null) return { message: "Comparison unavailable" };
    if (previous === 0) {
        return { message: current === 0 ? `No change vs ${periodLabel}` : `No baseline for ${periodLabel}` };
    }

    const change = current - previous;
    if (change === 0) return { message: `No change vs ${periodLabel}` };
    const percentage = (Math.abs(change) / previous) * 100;
    const formattedPercentage = percentage.toFixed(1).replace(/\.0$/, "");
    const direction = change > 0 ? "up" : "down";
    const comparison = change > 0 ? "More" : "Less";
    return { direction, message: `${formattedPercentage}% ${comparison} than ${periodLabel}`, };
}

function comparisonData(current, previousQuery, previousValue, periodLabel) {
    if (previousQuery.isError) return { message: "Comparison unavailable" };
    if (!isSettled(previousQuery)) return { message: "Loading comparison..." };
    return formatComparison(current, previousValue, periodLabel);
}

function TrendIcon({ direction }) {
    const isUp = direction === "up";
    return (
        <svg aria-hidden="true" viewBox="0 0 18 16" className="h-4 w-4.5 shrink-0" fill="none">
            <path d={isUp ? "M2 12.5 6.2 8.3l3 2.4L16 3" : "M2 3.5l4.2 4.2 3-2.4L16 13"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <path d={isUp ? "M11.5 3H16v4.5" : "M11.5 13H16V8.5"} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
    );
}

function parseBucketTime(bucket) {
    const match = typeof bucket.local === "string" ? bucket.local.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})[ T](\d{1,2}):(\d{2})/) : null;
    if (match) {
        const [, day, month, year, hour, minute] = match;
        return Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute));
    }
    const utc = Number(bucket.utc);
    return Number.isFinite(utc) && utc > 0 ? utc : null;
}

const timeOnlyFormat = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "UTC" });

function formatBucketLabel(bucket, multiDay) {
    const time = parseBucketTime(bucket);
    if (time === null) return typeof bucket.local === "string" ? bucket.local : "-";
    return (multiDay ? dateTimeFormat : timeOnlyFormat).format(time);
}

function MetricCard({ title, value, comparison, detail, loading, error, stale }) {
    const direction = comparison?.direction;
    const comparisonColor = direction === "up" ? "text-emerald-500" : direction === "down" ? "text-red-500" : error ? "text-red-600" : "text-gray-500";

    return (
        <article className={`rounded-lg border border-gray-100 bg-white p-4 shadow-sm ${stale ? "opacity-60" : ""}`}>
            <h2 className="text-sm font-semibold text-gray-600">{title}</h2>
            <p className="mt-2 text-2xl font-semibold text-gray-900">{loading ? "..." : error ? "Unavailable" : value}</p>
            <p className={`mt-3 flex items-center gap-2 text-xs ${comparisonColor}`}>
                {direction && <TrendIcon direction={direction} />}
                <span>{error || comparison?.message || detail}</span>
            </p>
        </article>
    );
}

function ChartPanel({ title, loading, error, empty, stale, children, className = "" }) {
    return (
        <section className={`rounded-lg border border-gray-100 bg-white p-3 shadow-sm sm:p-4 ${stale ? "opacity-60" : ""} ${className}`}>
            <h2 className="mb-4 text-sm font-semibold text-gray-800">{title}</h2>
            {loading ? (
                <div className="flex h-56 items-center justify-center text-sm text-gray-500">Loading chart...</div>
            ) : error ? (
                <div role="alert" className="flex h-56 items-center justify-center text-sm text-red-600">{error}</div>
            ) : empty ? (
                <div className="flex h-56 items-center justify-center text-sm text-gray-500">No analytics available for this date range.</div>
            ) : children}
        </section>
    );
}

export default function Overview() {
    const { selectedSiteId, siteLoading, siteError, liveOccupancy, socketStatus, socketError, todayUtc, } = useSiteSelection();
    const [date, setDate] = useState("");
    const day = date || todayUtc;
    const from = day;
    const to = day;
    const hasRange = Boolean(from && to);
    const multiDay = from !== to;
    const periodLabel = multiDay ? "previous period" : day === todayUtc ? "yesterday" : "previous day";
    const ready = Boolean(selectedSiteId) && hasRange && !siteLoading && !siteError;
    const currentBody = ready ? { siteId: selectedSiteId, ...rangeToUtc({ from, to }) } : null;
    const previousBody = ready ? { siteId: selectedSiteId, ...rangeToUtc(getPreviousRange({ from, to })) } : null;

    const footfallQuery = useMetric("footfall", "/analytics/footfall", currentBody, true);
    const dwellQuery = useMetric("dwell", "/analytics/dwell", currentBody, true);
    const wave2 = isSettled(footfallQuery) && isSettled(dwellQuery);
    const occupancyQuery = useMetric("occupancy", "/analytics/occupancy", currentBody, wave2);
    const demographicsQuery = useMetric("demographics", "/analytics/demographics", currentBody, wave2);
    const wave3 = wave2 && isSettled(occupancyQuery) && isSettled(demographicsQuery);
    const previousFootfallQuery = useMetric("footfall-previous", "/analytics/footfall", previousBody, wave3);
    const previousDwellQuery = useMetric("dwell-previous", "/analytics/dwell", previousBody, wave3);

    const allQueries = [footfallQuery, dwellQuery, occupancyQuery, demographicsQuery, previousFootfallQuery, previousDwellQuery];
    const failedQueries = allQueries.filter((query) => query.isError);

    const footfallValue = getNumber(footfallQuery.data, "footfall");
    const previousFootfallValue = getNumber(previousFootfallQuery.data, "footfall");
    const dwellValue = getNumber(dwellQuery.data, "avgDwellMinutes");
    const previousDwellValue = getNumber(previousDwellQuery.data, "avgDwellMinutes");
    const occupancyBuckets = Array.isArray(occupancyQuery.data?.buckets) ? occupancyQuery.data.buckets : [];
    const demographicsBuckets = Array.isArray(demographicsQuery.data?.buckets) ? demographicsQuery.data.buckets : [];

    const occupancyChartData = occupancyBuckets.map((bucket) => ({ time: formatBucketLabel(bucket, multiDay), occupancy: Number(bucket.avg), })).filter((bucket) => Number.isFinite(bucket.occupancy));
    if (liveOccupancy) {
        occupancyChartData.push({ time: "Now", occupancy: liveOccupancy.count });
    }

    const demographicsChartData = demographicsBuckets.map((bucket) => ({ time: formatBucketLabel(bucket, multiDay), male: Number(bucket.male), female: Number(bucket.female), })).filter((bucket) => Number.isFinite(bucket.male) && Number.isFinite(bucket.female));

    const latestDemographics = [...demographicsChartData].reverse().find((bucket) => bucket.male + bucket.female > 0);
    const genderData = latestDemographics ? [{ name: "Male", value: latestDemographics.male }, { name: "Female", value: latestDemographics.female },].filter((item) => item.value > 0) : [];
    const totalGenderCount = genderData.reduce((total, item) => total + item.value, 0);
    const maleCount = genderData.find((item) => item.name === "Male")?.value || 0;
    const malePercentage = totalGenderCount ? Math.round((maleCount / totalGenderCount) * 100) : 0;
    const femalePercentage = totalGenderCount ? 100 - malePercentage : 0;

    return (
        <div className="h-[calc(100dvh-115px)] space-y-5 overflow-y-auto rounded-xl scrollbar-hide">
            <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold text-gray-900">Overview</h1>
                    <p className="mt-1 text-sm text-gray-500">Site performance and crowd activity</p>
                </div>
                <div className="w-full sm:w-auto flex items-center justify-end gap-3">
                    <span className={`rounded-full px-3 py-1 text-xs ${socketStatus === "connected" ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-600"}`}>
                        {socketStatus === "connected" ? "Live updates connected" : socketStatus === "error" ? "Live updates unavailable" : "Connecting to live updates..."}
                    </span>
                    <DateRangePicker mode="single" label="Analytics date (UTC)" value={{ from: day, to: day }} onChange={({ from: picked }) => setDate(picked)} max={todayUtc} />
                </div>
            </div>

            {socketError && <p role="status" className="text-xs text-amber-700">{socketError}</p>}
            {siteError && <p role="alert" className="text-sm text-red-600">{siteError}</p>}
            {failedQueries.length > 0 && (
                <p role="alert" className="text-sm text-red-600">
                    {failedQueries.length === allQueries.length ? "Analytics could not be loaded." : "Some analytics could not be loaded."}{" "}
                    <button type="button" onClick={() => failedQueries.forEach((query) => query.refetch())} className="underline">
                        Retry failed
                    </button>
                </p>
            )}

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                <MetricCard title="Live Occupancy" value={formatNumber(liveOccupancy?.count ?? null)} detail={liveOccupancy ? `${liveOccupancy.location} · updated just now` : socketError || "Waiting for live occupancy events"} loading={false} />
                <MetricCard title="Today's Footfall" value={formatNumber(footfallValue)} comparison={comparisonData(footfallValue, previousFootfallQuery, previousFootfallValue, periodLabel)} loading={footfallQuery.isPending} error={errorOf(footfallQuery)} stale={footfallQuery.isPlaceholderData} />
                <MetricCard title="Avg Dwell Time" value={formatDuration(dwellValue)} comparison={comparisonData(dwellValue, previousDwellQuery, previousDwellValue, periodLabel)} detail={`${formatNumber(getNumber(dwellQuery.data, "dwellRecords"))} dwell records`} loading={dwellQuery.isPending} error={errorOf(dwellQuery)} stale={dwellQuery.isPlaceholderData} />
            </div>

            <ChartPanel title="Overall Occupancy" loading={occupancyQuery.isPending} error={errorOf(occupancyQuery)} empty={occupancyChartData.length === 0} stale={occupancyQuery.isPlaceholderData}>
                <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={occupancyChartData} margin={{ top: 4, right: 12, bottom: 4, left: 4 }}>
                        <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="time" height={60} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={48} label={{ value: "Time", position: "insideBottom", offset: 0, style: { fill: "#000000", fontSize: 15, paddingTop: 38, fontWeight: 800 } }} />
                        <YAxis width={56} allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} label={{ value: "Count", angle: -90, position: "insideLeft", offset: 4, style: { textAnchor: "middle", fill: "#000000", fontSize: 15, fontWeight: 800 } }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="occupancy" name="Occupancy" stroke="#47B2B0" fill="#47B2B0" fillOpacity={0.14} />
                    </AreaChart>
                </ResponsiveContainer>
            </ChartPanel>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <ChartPanel title="Latest Gender Mix" loading={demographicsQuery.isPending} error={errorOf(demographicsQuery)} empty={genderData.length === 0} stale={demographicsQuery.isPlaceholderData}>
                    <div className="flex flex-col items-center justify-center gap-4">
                        <div className="relative h-44 w-44 shrink-0 sm:h-52 sm:w-52">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={genderData} dataKey="value" nameKey="name" innerRadius="68%" outerRadius="92%" paddingAngle={4} cornerRadius={6} stroke="none">
                                        {genderData.map((item) => (
                                            <Cell key={item.name} fill={GENDER_COLORS[item.name === "Male" ? 0 : 1]} />
                                        ))}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                                <span className="text-xs text-gray-600">Total Crowd</span>
                                <span className="text-xl font-semibold text-gray-900">100%</span>
                            </div>
                        </div>
                        <div className="w-full max-w-47.5 space-y-2 text-sm">
                            <div className="flex items-center gap-2">
                                <Male size={24} color={GENDER_COLORS[0]} opacity={1} />
                                <span><strong>{malePercentage}%</strong> Males</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Female size={24} color={GENDER_COLORS[1]} opacity={1} />
                                <span><strong>{femalePercentage}%</strong> Females</span>
                            </div>
                        </div>
                    </div>
                </ChartPanel>

                <ChartPanel title="Demographics by Hour" loading={demographicsQuery.isPending} error={errorOf(demographicsQuery)} empty={demographicsChartData.length === 0} stale={demographicsQuery.isPlaceholderData}>
                    <ResponsiveContainer width="100%" height={260}>
                        <LineChart data={demographicsChartData} margin={{ top: 4, right: 12, bottom: 4, left: 0 }}>
                            <CartesianGrid stroke="#e5e7eb" strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="time" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} minTickGap={48} />
                            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                            <Tooltip />
                            <Line type="monotone" dataKey="male" name="Male" stroke="#47B2B0" dot={false} />
                            <Line type="monotone" dataKey="female" name="Female" stroke="#9BCFD0" dot={false} />
                        </LineChart>
                    </ResponsiveContainer>
                </ChartPanel>
            </div>

        </div>
    );
}