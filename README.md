# Voicebot Analytics Platform

A browser-based analytics workspace for turning voicebot campaign exports into funnels, interactive charts, call-level investigations, and shareable reports.

The React application keeps imported data in the browser, maps inconsistent source columns, calculates core campaign indicators, and supports static, funnel, dynamic, and call-log exploration without requiring a backend.

[![CI](https://github.com/tejvirsingh93/voicebot-analytics-platform/actions/workflows/ci.yml/badge.svg)](https://github.com/tejvirsingh93/voicebot-analytics-platform/actions/workflows/ci.yml)

![Voicebot Analytics dashboard](docs/assets/dashboard-preview.png)

## Product Demo

**[Watch the Product Demo (~6 min 43 sec)](https://github.com/tejvirsingh93/voicebot-analytics-platform/releases/download/v1.0.0/Voicebot_Analytics_Demo.mp4)**

The demo covers file import, dashboard navigation, funnel and dynamic analysis, call-log inspection, column mapping, and report export.

## Highlights

- Excel and CSV import with a mapping layer for changing vendor schemas.
- At-a-glance KPIs for calls, connection, engagement, conversion, and duration.
- Static overview charts, funnel analysis, configurable dynamic charts, and searchable call logs.
- Built-in synthetic sample data for a zero-setup product tour.
- Client-side PDF/report export.
- Responsive, accessible React UI with lazy-loaded analysis routes.

## Try it locally

Node.js 20 or newer is required.

```bash
npm ci
npm run dev
```

Open the printed local URL and select **Use Sample Data**. The sample records are synthetic and exist only to demonstrate the analysis flow.

For a production build:

```bash
npm run build
npm run preview
```

## Quality checks

```bash
npm run check
```

That command runs ESLint, strict TypeScript compilation, Vitest regression tests, and the production Vite build. GitHub Actions runs the same command on Node.js 20 and 22.

## Data flow

```text
CSV / Excel / synthetic sample
             |
             v
    browser-only parser
             |
             v
 column mapping + normalized call records
       |          |          |
       v          v          v
     KPIs       charts     call logs
       \          |          /
        +------ report export
```

## Security and privacy

- Imported files are parsed in the browser; there is no application backend, database, telemetry pipeline, or upload endpoint.
- Sample values are synthetic.
- Mapping and processing boundaries are typed and validated before analytics render.
- Dependencies are lockfile-pinned for reproducible installs and audited during the publication process.
- Real customer exports and local environment files are excluded from Git.

## Repository map

```text
src/pages/             application routes
src/components/        upload, dashboard, chart, and UI components
src/context/           in-browser campaign state
src/utils/             parsing, analytics, and export logic
src/types/             normalized data contracts
public/                static assets
docs/assets/           screenshots captured from the running app
```

## Limitations

The app is designed for workstation-scale exports and stores state only for the current browser session. Very large workbooks may be constrained by browser memory. Input fields not recognized automatically must be mapped by the user. Exported analysis should be reviewed before operational decisions.

## License

Copyright © 2026 Tejvir Singh. All rights reserved. See [LICENSE](LICENSE).
