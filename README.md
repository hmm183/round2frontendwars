# Airport Ops Center

A React + TypeScript dashboard for monitoring and simulating airport operations in real time. The app presents live-style views for flights, gates, passengers, baggage, security, maintenance, staff, analytics, and command-center workflows.

## What the app does

This project provides an interactive operations control surface for an airport environment. It includes:

- a multi-section dashboard for operational status
- simulated flight and gate activity
- passenger, baggage, and security monitoring
- maintenance and staff coordination views
- analytics and command-center panels
- keyboard shortcuts and a command palette for quick navigation

## Tech stack

- React 19
- TypeScript
- Vite
- Tailwind CSS
- Framer Motion
- Zustand
- Recharts
- Vitest

## Getting started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the development server:
   ```bash
   npm run dev
   ```
3. Open the local Vite URL shown in the terminal.

## Available scripts

- `npm run dev` — start the development server
- `npm run build` — build the app for production
- `npm run preview` — preview the production build locally
- `npm run lint` — run ESLint
- `npm run test` — run the Vitest test suite
- `npm run test:ui` — launch the Vitest UI

## Data

The app loads operational data from CSV files stored in the public folder, including flight, gate, passenger, baggage, maintenance, and staff records.

## Project structure

- `src/components/sections` — main feature views
- `src/components/layout` — shared layout and navigation
- `src/store` — app state and simulation logic
- `src/lib` — CSV loading and utility helpers
- `src/__tests__` — unit and property-based tests

## Notes

This project is designed as a front-end demo and simulation experience for airport operations planning and monitoring.
