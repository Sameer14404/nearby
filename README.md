# Nearby

Describe what you need and find real places near you, on a live map.

**Status:** in progress. The plan and what is finished are in [docs/PRD.md](docs/PRD.md).

## Run it

Needs Node.js 22.

```bash
nvm use
npm install
cp .env.example .env.local
npm run dev
```

Put two Google Maps keys in `.env.local`: one for searches, used only on the server, and one for the map. Without the map key, Google shows a dark test map.

A Gemini key is optional. With it, search understands full sentences in any language. Without it, search uses simple rules.

Open the address shown in the terminal, usually http://localhost:3000.

## Put it online

It runs on Vercel. Add the keys from `.env.example` to the project, and connect a private Blob store, which keeps the search counts. Limit the map key to the site's address, because everyone can see it.

## Stack

- Next.js (App Router) for both the pages and the API
- TypeScript
- Tailwind CSS
- Google Maps
- OpenStreetMap (Nominatim) for finding areas by name
- Gemini for understanding full sentences
- Google Places for search, with daily and monthly caps so it stays within the free amount

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```
