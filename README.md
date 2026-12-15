# Crowd Management Dashboard

A responsive dashboard for crowd analytics, live occupancy updates, and visitor entry history.

## Technology stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 16.5.1 App Router |
| UI | React 19.3.1, JSX, Tailwind CSS 4.3.3 |
| Analytics charts | Recharts 3.11.3 |
| Server-state and request caching | TanStack React Query 5 |
| Live updates | Socket.IO Client 4 |
| Linting | ESLint 10 with `eslint-config-next` |
| Package manager | npm |

Next.js is configured with Turbopack, React Compiler, Cache Components, partial prefetching, and Next.js agent feedback. The app uses IBM Plex Sans and local SVG icon components.

## Getting started

Use a Node.js release supported by Next.js 16. Install the locked dependencies and start the development server from this directory:

```bash
npm ci
npm run dev
```

Open [https://crowd-manager.vercel.app](https://crowd-manager.vercel.app).

## Environment configuration

Configure these values in your local environment when needed. Do not commit credentials or environment-specific secrets.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_API_ORIGIN` | Optional API origin used by browser requests. When unset, requests use the same-origin `/api` route. |
| `API_ORIGIN` | Optional server-only upstream origin used by the `/api` proxy. Takes precedence over `NEXT_PUBLIC_API_ORIGIN` on the server. |
| `NEXT_PUBLIC_SOCKET_URL` | Optional Socket.IO server URL. When unset, the client uses the configured API origin or the current origin. |

If neither API origin is configured, the proxy has a development upstream default in `src/app/api/[...path]/route.js`. Set an explicit origin for other environments. The server proxy forwards authorization and request bodies to the upstream API; it caches successful site-list responses for five minutes and analytics responses for two minutes.

The login flow stores the bearer token in browser `localStorage` and includes it on API requests. Logging out clears the stored token. When a protected API request returns HTTP 401 or 403, the app clears the token and shows a session-expired dialog with an action to return to login. This frontend does not implement a refresh-token flow.

## Application routes

| Route | Purpose |
| --- | --- |
| `/` | Redirects to `/overview`. |
| `/login` | Authenticates the user. |
| `/overview` | Shows analytics metric cards, charts, live occupancy, and the alerts drawer. |
| `/entries` | Shows paginated visitor entry and exit records for a selected UTC date. |
| `/api/[...path]` | Proxies API requests to the configured upstream service. |

Dashboard pages share a layout with site selection, navigation, responsive sidebar behavior, alerts, and Socket.IO event handling. Dashboard data is scoped to the selected site.

## Project structure

```text
src/
  app/
    (dashboard)/
      entries/       Entry history page
      overview/      Analytics dashboard
      layout.jsx     Shared dashboard shell
      realtime.js    Socket event normalization
      site-context.jsx
    api/[...path]/   Upstream API proxy
    login/           Login page
    globals.css      Global styles and Tailwind entry point
    layout.jsx       Root layout, font, and React Query provider
    provider.jsx     TanStack Query client provider
  lib/
    api.js           Login, token storage, and browser API client
  ui/
    components/      Shared date, dropdown, and avatar components
    icons/           Local SVG icon components
```

## Development and validation

Run the available npm scripts from this directory:

```bash
npm run dev       # Start the development server
npm run lint      # Run ESLint
npm run build     # Create a production build
npm start         # Serve the production build (run build first)
```

There is currently no automated test script in `package.json`. Run lint and build for code changes, and exercise the affected page in the browser when practical.

## Implementation notes

- Keep calendar selections and analytics request boundaries in UTC. Shared date-range helpers are in `src/ui/components/DateRangePicker.jsx`.
- Use `apiFetch` from `src/lib/api.js` for authenticated browser API requests. Login is handled by `login` in the same module.
- Use TanStack React Query for server-state requests and include all data-scope inputs (such as site, date range, and page number) in query keys.
- Live occupancy and alerts are received over Socket.IO and normalized in `src/app/(dashboard)/realtime.js`. Live occupancy is event-driven.
- Preserve visible loading, empty, and error states when changing API or data-fetching behavior.
- Keep responsive behavior aligned with the existing mobile sidebar, table overflow, and shared control patterns.
