"use client";
import { useEffect, useRef, useState } from "react";
import Calendar from "../icons/Calender";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const dayFormatter = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const monthFormatter = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });

export function parseIsoDate(iso) {
    return new Date(`${iso}T00:00:00.000Z`);
}

export function toIsoDate(date) {
    return date.toISOString().slice(0, 10);
}

export function addDays(iso, days) {
    return toIsoDate(new Date(parseIsoDate(iso).getTime() + days * DAY_MS));
}

export function diffDays(fromIso, toIso) {
    return Math.round((parseIsoDate(toIso).getTime() - parseIsoDate(fromIso).getTime()) / DAY_MS);
}

export function todayIso() {
    return toIsoDate(new Date());
}

export function rangeToUtc({ from, to }) {
    return {
        fromUtc: parseIsoDate(from).getTime(),
        toUtc: parseIsoDate(to).getTime() + DAY_MS - 1,
    };
}

export function getPreviousRange({ from, to }) {
    const days = diffDays(from, to) + 1;
    return { from: addDays(from, -days), to: addDays(from, -1) };
}

function formatDay(iso) {
    return iso ? dayFormatter.format(parseIsoDate(iso)) : "--";
}

function formatSelectedDay(iso) {
    return iso === todayIso() ? "Today" : formatDay(iso);
}

function shiftMonth(month, delta) {
    const [year, monthNumber] = month.split("-").map(Number);
    return toIsoDate(new Date(Date.UTC(year, monthNumber - 1 + delta, 1))).slice(0, 7);
}

function buildMonthGrid(month) {
    const first = `${month}-01`;
    const offset = parseIsoDate(first).getUTCDay();
    return Array.from({ length: 42 }, (_, index) => addDays(first, index - offset));
}

export default function DateRangePicker({ value, onChange, min, max, maxDays, disabled = false, label = "Date range", presets, mode = "range", }) {
    const single = mode === "single";
    const [open, setOpen] = useState(false);
    const [draftFrom, setDraftFrom] = useState(null);
    const [hover, setHover] = useState(null);
    const [viewMonth, setViewMonth] = useState((value?.to || todayIso()).slice(0, 7));
    const rootRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        function handlePointerDown(event) {
            if (rootRef.current && !rootRef.current.contains(event.target)) closePicker();
        }
        function handleKeyDown(event) {
            if (event.key === "Escape") closePicker();
        }
        document.addEventListener("mousedown", handlePointerDown);
        document.addEventListener("keydown", handleKeyDown);
        return () => {
            document.removeEventListener("mousedown", handlePointerDown);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [open]);

    function closePicker() {
        setOpen(false);
        setDraftFrom(null);
        setHover(null);
    }

    function togglePicker() {
        if (disabled) return;
        if (open) {
            closePicker();
            return;
        }
        setViewMonth((value?.from || value?.to || todayIso()).slice(0, 7));
        setOpen(true);
    }

    function isDayDisabled(iso) {
        if (min && iso < min) return true;
        if (max && iso > max) return true;
        if (draftFrom && maxDays && Math.abs(diffDays(draftFrom, iso)) >= maxDays) return true;
        return false;
    }

    function handleDayClick(iso) {
        if (isDayDisabled(iso)) return;
        if (single) {
            onChange({ from: iso, to: iso });
            closePicker();
            return;
        }
        if (!draftFrom) {
            setDraftFrom(iso);
            return;
        }
        const from = iso < draftFrom ? iso : draftFrom;
        const to = iso < draftFrom ? draftFrom : iso;
        onChange({ from, to });
        closePicker();
    }

    const anchor = max || todayIso();
    const defaultPresets = [
        { label: "Today", from: anchor, to: anchor },
        { label: "Yesterday", from: addDays(anchor, -1), to: addDays(anchor, -1) },
        ...(single ? [] : [{ label: "Last 7 days", from: addDays(anchor, -6), to: anchor }, { label: "Last 30 days", from: addDays(anchor, -29), to: anchor },]),
    ];
    const presetList = (presets || defaultPresets).filter((preset) => ((!min || preset.from >= min) && (!max || preset.to <= max) && (!maxDays || diffDays(preset.from, preset.to) + 1 <= maxDays)));

    const previewEnd = draftFrom ? (hover || draftFrom) : null;
    const selectedFrom = draftFrom ? (previewEnd < draftFrom ? previewEnd : draftFrom) : value?.from;
    const selectedTo = draftFrom ? (previewEnd < draftFrom ? draftFrom : previewEnd) : value?.to;
    const days = buildMonthGrid(viewMonth);

    return (
        <div ref={rootRef} className="relative">
            <button type="button" onClick={togglePicker} disabled={disabled} aria-haspopup="dialog" aria-expanded={open} className={`flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm text-gray-700 ${disabled ? "cursor-not-allowed opacity-50" : "hover:bg-gray-50"}`}>
                <span className="sr-only">{label}</span>
                <span aria-hidden="true" className="text-gray-500"><Calendar /></span>
                <span>{formatSelectedDay(value?.from)}</span>
                {!single && (
                    <>
                        <span aria-hidden="true" className="text-gray-400">→</span>
                        <span>{formatSelectedDay(value?.to)}</span>
                    </>
                )}
            </button>

            {open && (
                <div role="dialog" aria-label={label} className="absolute right-0 z-20 mt-1 w-[calc(100vw-5.5rem)] max-w-72 rounded-md border border-gray-200 bg-white p-3 shadow-lg sm:w-72">
                    {presetList.length > 0 && (
                        <div className="mb-3 flex flex-wrap gap-1.5">
                            {presetList.map((preset) => (
                                <button key={preset.label} type="button" onClick={() => { onChange({ from: preset.from, to: preset.to }); closePicker(); }} className="rounded-full border border-gray-200 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-50">
                                    {preset.label}
                                </button>
                            ))}
                        </div>
                    )}

                    <div className="mb-2 flex items-center justify-between">
                        <button type="button" onClick={() => setViewMonth((month) => shiftMonth(month, -1))} aria-label="Previous month" className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100">
                            &lt;
                        </button>
                        <span className="text-sm font-semibold text-gray-800">
                            {monthFormatter.format(parseIsoDate(`${viewMonth}-01`))}
                        </span>
                        <button type="button" onClick={() => setViewMonth((month) => shiftMonth(month, 1))} aria-label="Next month" className="rounded px-2 py-1 text-gray-600 hover:bg-gray-100">
                            &gt;
                        </button>
                    </div>

                    <div className="grid grid-cols-7 text-center text-xs text-gray-500">
                        {WEEKDAYS.map((weekday) => (
                            <span key={weekday} className="py-1">{weekday}</span>
                        ))}
                    </div>

                    <div className="grid grid-cols-7 text-center text-sm">
                        {days.map((iso) => {
                            const outsideMonth = !iso.startsWith(viewMonth);
                            const dayDisabled = isDayDisabled(iso);
                            const isEdge = iso === selectedFrom || iso === selectedTo;
                            const inRange = selectedFrom && selectedTo && iso > selectedFrom && iso < selectedTo;
                            let classes = "m-0.5 h-8 rounded text-sm ";
                            if (isEdge) classes += "bg-brand font-semibold text-white ";
                            else if (inRange) classes += "bg-teal-50 text-gray-800 ";
                            else if (outsideMonth) classes += "text-gray-300 ";
                            else classes += "text-gray-700 hover:bg-gray-100 ";
                            if (dayDisabled) classes += "cursor-not-allowed opacity-40 hover:bg-transparent ";
                            return (
                                <button key={iso} type="button" disabled={dayDisabled} onClick={() => handleDayClick(iso)} onMouseEnter={() => !dayDisabled && setHover(iso)} aria-label={formatDay(iso)} aria-pressed={isEdge} className={classes}>
                                    {Number(iso.slice(8, 10))}
                                </button>
                            );
                        })}
                    </div>

                    <p className="mt-2 text-xs text-gray-500" role="status">
                        {single ? "Select a date." : draftFrom ? `Start: ${formatDay(draftFrom)}. Now select the end date.` : "Select a start date, then an end date."}
                        {maxDays ? ` Max ${maxDays} days.` : ""}
                    </p>
                </div>
            )}
        </div>
    );
}