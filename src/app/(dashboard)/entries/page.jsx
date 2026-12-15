"use client";
import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import DateRangePicker, { rangeToUtc } from "@/ui/components/DateRangePicker";
import { useSiteSelection } from "../site-context";
import PersonAvatar from "@/ui/components/PersonAvatar";

const PAGE_SIZE = 50;
const REQUEST_TIMEOUT_MS = 30000;

function getPageItems(currentPage, totalPages) {
    if (totalPages <= 5) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }
    if (currentPage <= 3) return [1, 2, 3, "...", totalPages];
    if (currentPage >= totalPages - 2) return [1, "...", totalPages - 2, totalPages - 1, totalPages];
    return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

function formatTime(localTime, utcTime) {
    if (typeof localTime === "string" && localTime.trim()) return localTime;
    if (utcTime === null || utcTime === undefined || utcTime === "") return "-";
    const timestamp = Number(utcTime);
    if (!Number.isFinite(timestamp)) return "-";
    return new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(new Date(timestamp));
}

function formatDwell(minutes) {
    if (minutes === null || minutes === undefined || minutes === "") return "-";
    const value = Number(minutes);
    if (!Number.isFinite(value)) return "-";
    const wholeMinutes = Math.max(0, Math.floor(value));
    return `${String(Math.floor(wholeMinutes / 60)).padStart(2, "0")}:${String(wholeMinutes % 60).padStart(2, "0")}`;
}

async function fetchEntryExit({ siteId, range, pageNumber }) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
        const response = await apiFetch("/analytics/entry-exit", {
            method: "POST",
            body: { siteId, ...rangeToUtc(range), pageSize: PAGE_SIZE, pageNumber },
            signal: controller.signal,
        });
        const data = await response.json();
        if (!data || !Array.isArray(data.records)) {
            throw new Error("The entry history API returned an invalid response");
        }
        return data;
    } catch (error) {
        if (error?.name === "AbortError") throw new Error("Entry history request timed out");
        throw error;
    } finally {
        clearTimeout(timeout);
    }
}

export default function Entries() {
    const { selectedSiteId, siteLoading, siteError, todayUtc } = useSiteSelection();
    const [date, setDate] = useState("");
    const day = date || todayUtc;
    const range = { from: day, to: day };
    const hasRange = Boolean(todayUtc);
    const [pageState, setPageState] = useState({ query: "", pageNumber: 1 });
    const queryBase = `${selectedSiteId}|${day}`;
    const pageNumber = pageState.query === queryBase ? pageState.pageNumber : 1;

    const entriesQuery = useQuery({
        queryKey: ["entry-exit", selectedSiteId, day, pageNumber],
        queryFn: () => fetchEntryExit({ siteId: selectedSiteId, range, pageNumber }),
        enabled: Boolean(selectedSiteId) && hasRange && !siteLoading && !siteError,
        placeholderData: keepPreviousData,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: 1,
    });

    const result = entriesQuery.data;
    const loading = entriesQuery.isLoading;
    const fetching = entriesQuery.isFetching;
    const error = entriesQuery.isError && !result ? entriesQuery.error?.message || "Unable to load entry history" : "";

    function updatePageNumber(nextPage) {
        setPageState((current) => {
            const currentPage = current.query === queryBase ? current.pageNumber : 1;
            return { query: queryBase, pageNumber: typeof nextPage === "function" ? nextPage(currentPage) : nextPage, };
        });
    }

    const records = result?.records || [];
    const totalRecords = Math.max(0, Number(result?.totalRecords) || 0);
    const totalPages = Math.max(0, Number(result?.totalPages) || 0);
    const pageItems = getPageItems(pageNumber, totalPages);

    return (
        <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
                <h1 className="text-xl font-semibold">Crowd Entries</h1>
                <div className="w-full sm:w-auto flex flex-wrap items-center justify-end gap-3">
                    <span className="text-sm text-gray-500">
                        {totalRecords > 0 ? `${totalRecords.toLocaleString()} entries` : ""}
                    </span>
                    <DateRangePicker mode="single" label="Entry date (UTC)" value={{ from: day, to: day }} onChange={({ from }) => setDate(from)} max={todayUtc} />
                </div>
            </div>

            <div className="h-[calc(100dvh-230px)] overflow-auto rounded-md border border-gray-200 bg-white scrollbar-hide sm:h-[calc(100vh-210px)]">
                <table className="min-w-[680px] table-auto text-left text-xs text-gray-600 sm:min-w-[760px] lg:min-w-full">
                    <thead className="text-gray-700">
                        <tr>
                            <th scope="col" className="sticky top-0 z-10 bg-gray-200 px-4 py-2.5 font-semibold">Name</th>
                            <th scope="col" className="sticky top-0 z-10 bg-gray-200 px-4 py-2.5 font-semibold">Sex</th>
                            <th scope="col" className="sticky top-0 z-10 bg-gray-200 px-4 py-2.5 font-semibold">Entry</th>
                            <th scope="col" className="sticky top-0 z-10 bg-gray-200 px-4 py-2.5 font-semibold">Exit</th>
                            <th scope="col" className="sticky top-0 z-10 bg-gray-200 px-4 py-2.5 font-semibold">Dwell Time</th>
                        </tr>
                    </thead>
                    <tbody className={`divide-y divide-gray-100 ${fetching && result ? "opacity-60" : ""}`}>
                        {siteLoading ? (
                            <tr><td colSpan={5} className="px-4 py-8 text-left sm:text-center">Loading sites...</td></tr>
                        ) : siteError ? (
                            <tr><td colSpan={5} role="alert" className="px-4 py-8 text-left text-red-600 sm:text-center">{siteError}</td></tr>
                        ) : !selectedSiteId ? (
                            <tr><td colSpan={5} className="px-4 py-8 text-left sm:text-center">No sites are available.</td></tr>
                        ) : error ? (
                            <tr>
                                <td colSpan={5} role="alert" className="px-4 py-8 text-left text-red-600 sm:text-center">
                                    {error}{" "}
                                    <button type="button" onClick={() => entriesQuery.refetch()} className="underline">Retry</button>
                                </td>
                            </tr>
                        ) : loading ? (
                            <tr><td colSpan={5} className="px-4 py-8 text-left sm:text-center">Loading entries...</td></tr>
                        ) : records.length === 0 ? (
                            <tr>
                                <td colSpan={5} className="px-4 py-8 text-left sm:text-center">
                                    <div className="flex flex-col items-center gap-3">
                                        <p>No entries found for this date.</p>
                                        <button type="button" onClick={() => entriesQuery.refetch()} disabled={fetching} className="rounded border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-60">
                                            {fetching ? "Refreshing..." : "Refresh entries"}
                                        </button>
                                    </div>
                                </td>
                            </tr>
                        ) : records.map((record, index) => {
                            const name = record?.personName || "-";
                            const rowKey = [record?.personId ?? "person", record?.entryUtc ?? record?.entryLocal ?? "entry", record?.exitUtc ?? record?.exitLocal ?? "exit", index,].join("-");
                            return (
                                <tr key={rowKey} className="h-10 hover:bg-gray-50">
                                    <td className="whitespace-nowrap px-4 py-2">
                                        <div className="flex items-center gap-2">
                                            <PersonAvatar id={record?.personId} name={name} gender={record?.gender || record?.sex} />
                                            <span>{name}</span>
                                        </div>
                                    </td>
                                    <td className="whitespace-nowrap px-4 py-2 capitalize">{record?.gender || record?.sex || "-"}</td>
                                    <td className="whitespace-nowrap px-4 py-2">{formatTime(record?.entryLocal, record?.entryUtc)}</td>
                                    <td className="whitespace-nowrap px-4 py-2">{formatTime(record?.exitLocal, record?.exitUtc)}</td>
                                    <td className="whitespace-nowrap px-4 py-2">{formatDwell(record?.dwellMinutes)}</td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {totalRecords > 0 && totalPages > 0 && (
                <nav aria-label="Entry pages" className="mt-4 flex flex-wrap items-center justify-center gap-1">
                    <button type="button" onClick={() => updatePageNumber((current) => Math.max(1, current - 1))} disabled={pageNumber <= 1 || fetching} className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-40" aria-label="Previous page">
                        &lt;
                    </button>
                    {pageItems.map((item, index) => item === "..." ? (
                        <span key={`ellipsis-${index}`} className="px-2 py-1 text-gray-500">...</span>
                    ) : (
                        <button key={item} type="button" onClick={() => updatePageNumber(item)} aria-current={pageNumber === item ? "page" : undefined} disabled={fetching} className={`min-w-7 rounded px-2 py-1 ${pageNumber === item ? "font-semibold text-brand underline underline-offset-4" : "text-gray-600 hover:bg-gray-100"}`}>
                            {item}
                        </button>
                    ))}
                    <button type="button" onClick={() => updatePageNumber((current) => Math.min(totalPages, current + 1))} disabled={pageNumber >= totalPages || fetching} className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-40" aria-label="Next page">
                        &gt;
                    </button>
                </nav>
            )}
        </section>
    );
}