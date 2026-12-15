"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { getToken, clearToken, apiFetch, API_ORIGIN, SESSION_EXPIRED_EVENT } from "@/lib/api";
import { io } from "socket.io-client";
import Image from "next/image";
import Notifications from "@/ui/icons/Notifications";
import Home from "@/ui/icons/Home";
import Expand from "@/ui/icons/Entries";
import Location from "@/ui/icons/Location";
import Power from "@/ui/icons/Power";
import Menu from "@/ui/icons/Menu";
import Dropdown from "@/ui/components/Dropdown";
import { SiteSelectionContext } from "./site-context";
import { normalizeRealtimeEvent } from "./realtime";

const NAV = [{ href: "/overview", label: "Overview", icon: <Home /> }, { href: "/entries", label: "Crowd Entries", icon: <Expand /> },];
const alertDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "2-digit", year: "numeric" });
const alertTimeFormatter = new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false });

function formatAlertTimestamp(timestamp, formatter) {
    return Number.isFinite(timestamp) ? formatter.format(new Date(timestamp)) : "Time unavailable";
}

function getSeverityClasses(severity) {
    switch (severity.toLowerCase()) {
        case "high": return "bg-red-600 text-white";
        case "medium": return "bg-amber-500 text-white";
        case "low": return "bg-emerald-500 text-white";
        default: return "bg-gray-500 text-white";
    }
}

export default function DashboardLayout({ children }) {
    const router = useRouter();
    const pathname = usePathname();
    const [ready, setReady] = useState(false);
    const [sessionExpired, setSessionExpired] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
    const [isMobile, setIsMobile] = useState(false);
    const [sites, setSites] = useState([]);
    const [selectedSiteId, setSelectedSiteId] = useState("");
    const [todayUtc, setTodayUtc] = useState("");
    const [siteLoading, setSiteLoading] = useState(true);
    const [siteError, setSiteError] = useState("");
    const [liveOccupancy, setLiveOccupancy] = useState(null);
    const [recentAlerts, setRecentAlerts] = useState([]);
    const [alertsOpen, setAlertsOpen] = useState(false);
    const [socketStatus, setSocketStatus] = useState("connecting");
    const [socketError, setSocketError] = useState("");

    useEffect(() => {
        function handleSessionExpired() {
            setSessionExpired(true);
        }
        window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
        return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    }, []);

    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 767px)");
        function handleViewportChange() {
            setIsMobile(mediaQuery.matches);
            setSidebarCollapsed(mediaQuery.matches);
        }
        handleViewportChange();
        mediaQuery.addEventListener("change", handleViewportChange);
        return () => mediaQuery.removeEventListener("change", handleViewportChange);
    }, []);

    useEffect(() => {
        if (!alertsOpen) return undefined;
        function handleKeyDown(event) {
            if (event.key === "Escape") setAlertsOpen(false);
        }
        document.addEventListener("keydown", handleKeyDown);
        return () => document.removeEventListener("keydown", handleKeyDown);
    }, [alertsOpen]);

    useEffect(() => {
        let active = true;
        if (!getToken()) {
            router.replace("/login");
            return () => {
                active = false;
            };
        }
        Promise.resolve().then(() => {
            if (!active) return;
            setTodayUtc(new Date().toISOString().slice(0, 10));
            setReady(true);
        });

        apiFetch("/sites").then((response) => response.json()).then((data) => {
            if (!Array.isArray(data) || data.some((site) => !site || typeof site.siteId !== "string" || typeof site.name !== "string")) {
                throw new Error("The sites API returned an invalid response");
            }
            if (!active) return;

            setSites(data);
            const defaultSite = data.find((site) => site.name.toLowerCase() === "avenue mall") || data[0];
            setSelectedSiteId(defaultSite?.siteId || "");
        }).catch((error) => {
            if (active) {
                setSiteError(error instanceof Error ? error.message : "Unable to load sites");
            }
        }).finally(() => {
            if (active) {
                setSiteLoading(false);
            }
        });

        return () => { active = false; };
    }, [router]);

    useEffect(() => {
        if (!ready || !selectedSiteId) return undefined;
        const token = getToken();
        if (!token) return undefined;

        const socketUrl = process.env.NEXT_PUBLIC_SOCKET_URL || API_ORIGIN || undefined;
        const socket = io(socketUrl, { auth: { token } });
        socket.on("connect", () => { setSocketStatus("connected"); setSocketError(""); });
        socket.on("disconnect", () => setSocketStatus("disconnected"));
        socket.on("connect_error", (error) => { setSocketStatus("error"); setSocketError(error.message); });
        socket.onAny((eventName, payload) => {
            const event = normalizeRealtimeEvent(eventName, payload);
            if (!event) return;
            if (event.siteId && event.siteId !== selectedSiteId) return;

            const selectedSite = sites.find((site) => site.siteId === selectedSiteId);
            if (event.siteName && event.siteName !== "Site" && selectedSite && event.siteName !== selectedSite.name && !event.siteId) return;

            if (event.type === "occupancy") {
                setLiveOccupancy({ count: event.count, location: event.location, receivedAt: Date.now() });
            } else {
                const receivedAt = Date.now();
                setRecentAlerts((alerts) => [
                    { ...event, id: `${receivedAt}-${event.action}`, receivedAt },
                    ...alerts,
                ]);
            }
        });

        return () => socket.disconnect();
    }, [ready, selectedSiteId, sites]);

    const sidebarWidthClass = isMobile
        ? (sidebarCollapsed ? "w-16" : "w-60")
        : (sidebarCollapsed ? "w-20" : "w-60");
    const contentMarginClass = isMobile ? "ml-16" : (sidebarCollapsed ? "ml-20" : "ml-60");

    return (
        <SiteSelectionContext.Provider value={{ sites, selectedSiteId, setSelectedSiteId, siteLoading, siteError, todayUtc, liveOccupancy, recentAlerts, socketStatus, socketError }}>
            <div className="flex min-h-screen">
                {isMobile && !sidebarCollapsed && (
                    <button
                        type="button"
                        aria-label="Close navigation"
                        onClick={() => setSidebarCollapsed(true)}
                        className="fixed inset-0 z-30 bg-black/40"
                    />
                )}
                <aside style={{ backgroundImage: "url(/Sidebar.png)", backgroundSize: "cover", backgroundPosition: "top" }} className={`fixed inset-y-0 left-0 ${isMobile && !sidebarCollapsed ? "z-40" : "z-10"} flex h-dvh shrink-0 flex-col overflow-y-auto overscroll-contain p-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] text-white transition-[width] duration-200 sm:p-4 sm:pb-4 ${sidebarWidthClass}`}>
                    <div className={`mb-8 flex shrink-0 items-center gap-2 ${sidebarCollapsed ? "justify-center" : "justify-between"}`}>
                        {!sidebarCollapsed && <Image src="/Kloudspot_Logo.svg" alt="Kloudspot" width={127} height={40} className="h-7 w-auto shrink-0" />}
                        <button type="button" aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)} className="rounded p-1 cursor-pointer hover:bg-white/10">
                            <Menu size={22} />
                        </button>
                    </div>

                    <nav className="min-h-0 flex-1 space-y-1">
                        {NAV.map((n) => (
                            <Link key={n.href} href={n.href} aria-label={n.label} title={sidebarCollapsed ? n.label : undefined} onClick={() => { if (isMobile) setSidebarCollapsed(true); }} className={`flex items-center rounded p-3 text-sm ${sidebarCollapsed ? "justify-center" : "gap-2"} ${pathname === n.href ? "bg-white/15" : "hover:bg-white/10"}`}>
                                {n?.icon}
                                {!sidebarCollapsed && <span>{n.label}</span>}
                            </Link>
                        ))}
                    </nav>
                    <button type="button" aria-label="Logout" title={sidebarCollapsed ? "Logout" : undefined} onClick={() => { clearToken(); router.replace("/login"); }} className={`flex shrink-0 cursor-pointer items-center rounded px-3 py-2 text-left text-sm hover:bg-white/10 ${sidebarCollapsed ? "justify-center" : "gap-2"}`}>
                        <Power />
                        {!sidebarCollapsed && <span>Logout</span>}
                    </button>
                </aside>

                <div className={`flex min-w-0 flex-1 flex-col transition-[margin] duration-200 ${contentMarginClass}`}>
                    <header className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-gray-100 bg-white px-3 py-2 sm:px-6 lg:flex-nowrap">
                        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
                            <span className="hidden whitespace-nowrap text-[18px] font-semibold lg:inline">Crowd Solutions</span>
                            <span className="hidden text-sm text-gray-500 lg:inline">|</span>
                            <Dropdown label="Site" value={selectedSiteId} onChange={setSelectedSiteId} options={sites.map((site) => ({ value: site.siteId, label: site.name }))} disabled={siteLoading || sites.length === 0} />
                            {siteError && <span role="status" className="text-xs text-red-600">Sites unavailable</span>}
                        </div>
                        <div className="flex shrink-0 items-center gap-2 sm:gap-4">
                            <div className="hidden rounded-3xl border border-gray-300 py-2.5 pl-1 pr-4 sm:space-x-3 md:block">
                                <span className="text-sm p-2.5 rounded-full text-white bg-[#47B2B0]">En</span>
                                <span className="text-sm font-semibold">E</span>
                            </div>
                            <button type="button" aria-label={`Alerts, ${recentAlerts?.length} recent`} aria-expanded={alertsOpen} aria-controls="alerts-panel" onClick={() => setAlertsOpen((open) => !open)} className="relative cursor-pointer">
                                <Notifications />
                                {recentAlerts?.length > 0 && (
                                    <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] text-white">{recentAlerts?.length}
                                    </span>
                                )}
                            </button>
                            <div className="hidden cursor-pointer items-center gap-2 md:flex">
                                <Image src="/User.png" alt="Profile" width={3200} height={3200} className="h-8 w-8 object-cover rounded-full" />
                            </div>
                        </div>
                    </header>
                    <div className={`fixed inset-0 z-40 transition-[visibility] duration-300 ${alertsOpen ? "visible" : "invisible delay-300"}`}>
                        <button type="button" aria-label="Close alerts" onClick={() => setAlertsOpen(false)} className={`absolute inset-0 h-full w-full cursor-default bg-black transition-opacity duration-300 ${alertsOpen ? "opacity-40" : "opacity-0"}`} />

                        <aside id="alerts-panel" role="dialog" aria-modal="true" aria-label="Alerts" className={`absolute inset-y-0 right-0 flex w-full max-w-sm flex-col rounded-l-xl bg-white shadow-xl transition-transform duration-300 ease-in-out ${alertsOpen ? "translate-x-0" : "translate-x-full"}`}>
                            <div className="flex items-center justify-between border-b border-gray-100 px-4 py-4">
                                <h2 className="text-lg font-semibold text-gray-800">Alerts</h2>
                                <button type="button" aria-label="Close alerts" onClick={() => setAlertsOpen(false)} className="cursor-pointer rounded text-3xl leading-none text-gray-500 hover:text-gray-800">
                                    &times;
                                </button>
                            </div>

                            <div className="scrollbar-hide flex-1 space-y-2 overflow-y-auto p-2">
                                {recentAlerts?.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-gray-500">No alerts yet.</p>
                                ) : (recentAlerts?.map((alert, index) => (
                                    <article key={alert?.id} className={`rounded-xl border p-2 ${index === 0 ? "border-teal-300 bg-teal-50" : "border-gray-200 bg-white"}`}>
                                        <p className="text-sm text-gray-500">
                                            {formatAlertTimestamp(alert?.receivedAt, alertDateFormatter)}{" "}
                                            {formatAlertTimestamp(alert?.receivedAt, alertTimeFormatter)}
                                        </p>

                                        <div className="mt-1 flex items-end justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-sm font-semibold capitalize text-gray-800">{alert?.message || alert?.action}</p>
                                                <p className="mt-1 flex items-center gap-1 truncate text-xs text-gray-600">
                                                    <Location size={18} color="#4b5563" />
                                                    {alert?.zoneName}
                                                </p>
                                            </div>

                                            <span className={`shrink-0 rounded px-2 py-0.5 text-[10px] font-medium capitalize ${getSeverityClasses(alert?.severity)}`}>
                                                {alert?.severity}
                                            </span>
                                        </div>
                                    </article>
                                ))
                                )}
                            </div>
                        </aside>
                    </div>
                    {sessionExpired && (
                        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-gray-950/50 p-4">
                            <div role="alertdialog" aria-modal="true" aria-labelledby="session-expired-title" aria-describedby="session-expired-description" className="w-full max-w-sm rounded-xl bg-white p-6 shadow-2xl">
                                <h2 id="session-expired-title" className="text-lg font-semibold text-gray-900">Session expired</h2>
                                <p id="session-expired-description" className="mt-2 text-sm text-gray-600">Your session has expired. Please log in again to continue.</p>
                                <button type="button" onClick={() => { clearToken(); router.replace("/login"); }} className="mt-5 w-full rounded-md bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90">
                                    Go to login
                                </button>
                            </div>
                        </div>
                    )}
                    <main className="min-w-0 p-3 sm:p-6">
                        {!ready ? (
                            <div aria-busy="true" className="flex h-[calc(100vh-110px)] items-center justify-center bg-surface px-4" >
                                <div role="status" className="flex flex-col items-center text-center">
                                    <Image src="/Kloudspot_Logo.svg" alt="Kloudspot" width={127} height={40} className="mb-10 h-8 w-auto" />
                                    <span className="mb-5 flex h-12 w-12 items-center justify-center rounded-full bg-teal-50">
                                        <span className="h-6 w-6 animate-spin rounded-full border-[3px] border-teal-100 border-t-brand" />
                                    </span>
                                    <p className="text-base font-semibold text-gray-800">Loading your dashboard</p>
                                    <p className="mt-1 text-sm text-gray-500">Preparing your sites and live activity...</p>
                                </div>
                            </div>
                        ) :
                            <section>
                                {children}
                            </section>
                        }
                    </main>
                </div>
            </div>
        </SiteSelectionContext.Provider>
    );
}