const payload = {
    schemaVersion: 6,
    triggerReason: "unexpected-behavior",
    title: "Instant-navigation validation drops an App Router segment",
    setup: {
        mode: "development",
        bundler: "turbopack",
        relevantFeatures: ["Instant navigation", "App Router"],
    },
    steps: [
        "Start an App Router application with Turbopack and instant-navigation validation enabled.",
        "Open a route that renders a client-side table.",
    ],
    observed: [
        "Next.js reports that the route segment cannot be validated for instant navigation and is dropped from rendering.",
    ],
    expected: "A route segment should render without being dropped during instant-navigation validation.",
    frequency: "once",
    outcome: "worked-around",
    nextVersion: "16.5.1",
    agent: "Copilot SDK in VS Code",
    agentVersion: "unknown",
    model: "unknown",
    reasoningEffort: "unknown",
};

console.log(Buffer.from(JSON.stringify(payload), "utf8").toString("base64url"));
