# AWS Fab SPC Drift Synchronization Portal - TypeScript React

A responsive TypeScript React single-page app for advisory CD-SEM SPC drift synchronization, FDC health-link review, dynamic tool matching, yield triage, and implementation runbook planning.

## Run locally

```bash
npm install
npm run dev
```

Open the local Vite URL shown in your terminal.

## Production build

```bash
npm run build
npm run preview
```

## Implementation notes

- TypeScript + React + Vite.
- Runs fully offline with in-memory fixtures.
- No backend calls and no charting dependency.
- Uses inline SVG sparklines, line charts, and bar charts.
- Simulates advisory-only live updates every 5 seconds.
- Does not autonomously command equipment, change tool state, or bypass fab approval.
