function asObject(value) {
    return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

function firstValue(...values) {
    return values.find((value) => value !== undefined && value !== null && value !== "");
}

export function normalizeRealtimeEvent(eventName, payload) {
    const raw = asObject(payload);
    const data = { ...raw, ...asObject(raw.data) };
    const name = String(eventName).toLowerCase();
    const site = asObject(data.site);
    const zone = asObject(data.zone);
    const floor = asObject(data.floor);
    const action = firstValue(data.action, data.actionType, data.eventType, data.type);
    const siteId = firstValue(data.siteId, site.siteId, typeof data.site === "string" ? null : undefined);
    const siteName = firstValue(data.siteName, site.name, typeof data.site === "string" ? data.site : undefined);
    const zoneName = firstValue(data.zoneName, zone.name, typeof data.zone === "string" ? data.zone : undefined);
    const floorName = firstValue(data.floorName, floor.name, typeof data.floor === "string" ? data.floor : undefined);
    const severity = firstValue(data.severity, data.severityLevel);
    const countValue = firstValue(data.liveOccupancy, data.occupancyCount, data.peopleCount, data.count, data.occupancy);
    const count = countValue === undefined ? NaN : Number(countValue);

    if ((name.includes("occup") || Number.isFinite(count)) && Number.isFinite(count)) {
        return {
            type: "occupancy",
            count,
            siteId,
            siteName,
            location: firstValue(zoneName, floorName, "All areas"),
        };
    }

    if (name.includes("alert") || ["entry", "exit"].includes(String(action).toLowerCase())) {
        return {
            type: "alert",
            action: action ? String(action) : "Alert",
            siteId,
            siteName: siteName || "Site",
            zoneName: zoneName || floorName || "Zone",
            severity: severity ? String(severity) : "Info",
            message: typeof data.message === "string" ? data.message : "",
        };
    }

    return null;
}
