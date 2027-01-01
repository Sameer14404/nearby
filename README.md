# Nearby

Describe what you need and find real places near you, on a live map.

**Status:** in progress. The plan and what is finished are in [docs/PRD.md](docs/PRD.md).

## Run it

Needs Node.js 22.

```bash
nvm use
npm install
npm run dev
```

Open the address shown in the terminal, usually http://localhost:3000.

## Stack

- Next.js (App Router) for both the pages and the API
- TypeScript
- Tailwind CSS
- MapLibre, with free map data from OpenFreeMap and OpenStreetMap

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
