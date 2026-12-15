"use client";

import { createContext, useContext } from "react";

export const SiteSelectionContext = createContext(null);

export function useSiteSelection() {
    const context = useContext(SiteSelectionContext);
    if (!context) {
        throw new Error("useSiteSelection must be used within SiteSelectionContext");
    }
    return context;
}
