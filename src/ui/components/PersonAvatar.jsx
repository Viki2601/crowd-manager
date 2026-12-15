"use client";
import { useState } from "react";

function hashString(value) {
    let hash = 0;
    for (const char of String(value)) {
        hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    }
    return hash;
}

function getInitials(name) {
    return String(name || "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

export default function PersonAvatar({ id, name, gender, size = 28 }) {
    const [failed, setFailed] = useState(false);
    const hash = hashString(id || name || "");
    const normalized = String(gender || "").toLowerCase();
    const group = normalized.startsWith("f") ? "women" : normalized.startsWith("m") ? "men" : hash % 2 === 0 ? "men" : "women";
    const src = `https://randomuser.me/api/portraits/thumb/${group}/${hash % 100}.jpg`;

    if (failed || !name || name === "-") {
        return (
            <span aria-hidden="true" style={{ width: size, height: size }} className="flex shrink-0 items-center justify-center rounded-full bg-teal-100 text-[10px] font-semibold text-teal-800">
                {getInitials(name)}
            </span>
        );
    }

    return (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} style={{ width: size, height: size }} className="shrink-0 rounded-full bg-teal-100 object-cover" />
    );
}