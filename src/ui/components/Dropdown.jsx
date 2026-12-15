"use client";

import { useEffect, useId, useRef, useState } from "react";

export default function Dropdown({
    label,
    options,
    value,
    onChange,
    disabled = false,
}) {
    const [open, setOpen] = useState(false);
    const [activeIndex, setActiveIndex] = useState(0);
    const rootRef = useRef(null);
    const triggerRef = useRef(null);
    const optionRefs = useRef([]);
    const listboxId = useId();
    const selectedIndex = options.findIndex((option) => option.value === value);
    const selectedOption = options[selectedIndex];

    useEffect(() => {
        if (!open) return undefined;

        function handlePointerDown(event) {
            if (rootRef.current && !rootRef.current.contains(event.target)) {
                setOpen(false);
            }
        }

        document.addEventListener("mousedown", handlePointerDown);
        return () => document.removeEventListener("mousedown", handlePointerDown);
    }, [open]);

    useEffect(() => {
        if (open && options.length > 0) {
            optionRefs.current[activeIndex]?.focus();
        }
    }, [activeIndex, open, options.length]);

    function openDropdown() {
        if (disabled || options.length === 0) return;
        setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
        setOpen(true);
    }

    function closeDropdown(restoreFocus = false) {
        setOpen(false);
        if (restoreFocus) triggerRef.current?.focus();
    }

    function selectOption(option) {
        onChange(option.value);
        closeDropdown(true);
    }

    function handleTriggerKeyDown(event) {
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            openDropdown();
        }
    }

    function handleListboxKeyDown(event) {
        if (event.key === "Tab") {
            setOpen(false);
            return;
        }
        if (event.key === "Escape") {
            event.preventDefault();
            closeDropdown(true);
            return;
        }

        let nextIndex = activeIndex;
        if (event.key === "ArrowDown") nextIndex = (activeIndex + 1) % options.length;
        else if (event.key === "ArrowUp") nextIndex = (activeIndex - 1 + options.length) % options.length;
        else if (event.key === "Home") nextIndex = 0;
        else if (event.key === "End") nextIndex = options.length - 1;
        else if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            if (options[activeIndex]) selectOption(options[activeIndex]);
            return;
        } else {
            return;
        }

        event.preventDefault();
        setActiveIndex(nextIndex);
    }

    return (
        <div ref={rootRef} className="relative">
            <button
                ref={triggerRef}
                type="button"
                aria-label={`${label}: ${selectedOption?.label || "Choose an option"}`}
                aria-haspopup="listbox"
                aria-expanded={open}
                aria-controls={listboxId}
                disabled={disabled || options.length === 0}
                onClick={() => (open ? closeDropdown() : openDropdown())}
                onKeyDown={handleTriggerKeyDown}
                className="flex min-w-0 w-40 max-w-72 items-center justify-between gap-3 rounded-lg border border-gray-200 bg-white px-3 py-2 text-left text-sm text-gray-800 shadow-sm transition hover:border-gray-300 hover:bg-gray-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 disabled:cursor-not-allowed disabled:opacity-60 sm:w-56 sm:min-w-56"
            >
                <span className="truncate">{selectedOption?.label || label}</span>
                <svg
                    aria-hidden="true"
                    viewBox="0 0 20 20"
                    fill="none"
                    className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${open ? "rotate-180" : ""}`}
                >
                    <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            </button>

            {open && (
                <div
                    id={listboxId}
                    role="listbox"
                    aria-label={label}
                    onKeyDown={handleListboxKeyDown}
                    className="absolute left-0 z-30 mt-2 max-h-72 min-w-full max-w-[calc(100vw-5.5rem)] overflow-y-auto rounded-xl border border-gray-100 bg-white p-1.5 shadow-xl shadow-gray-900/10 sm:max-w-[min(22rem,calc(100vw-2rem))]"
                >
                    {options.map((option, index) => {
                        const selected = option.value === value;
                        const active = index === activeIndex;
                        return (
                            <button
                                key={option.value}
                                ref={(element) => { optionRefs.current[index] = element; }}
                                type="button"
                                role="option"
                                aria-selected={selected}
                                tabIndex={active ? 0 : -1}
                                onFocus={() => setActiveIndex(index)}
                                onClick={() => selectOption(option)}
                                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition ${
                                    selected
                                        ? "bg-teal-50 font-medium text-teal-800"
                                        : "text-gray-700 hover:bg-gray-50"
                                }`}
                            >
                                <span className="truncate">{option.label}</span>
                                {selected && (
                                    <svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 text-brand">
                                        <path d="m4.5 10 3.5 3.5 7.5-7.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                    </svg>
                                )}
                            </button>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
