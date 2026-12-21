# Travel Finder

English | [中文](README.md)

Type a city or place abroad to find nearby sights that are worth visiting but see few tourists, marked on a map. Places come from English Wikipedia; Chinese names, descriptions and Chinese Wikipedia links come from Wikidata. No API key needed.

## Features

- Search in English or Chinese, for example "Kyoto" or "京都"
- Leaves out the most famous sights and sorts the rest into three tiers: somewhat known, off the beaten path, and hidden
- Each card says how much attention it gets compared with the area's best-known sight, e.g. “about 1/40”
- Click a card to fly to it on the map; click a map marker to highlight its card
- A button in the top right switches between Chinese and English and remembers your choice

## Run it

Requires Node.js 18 or later.

```bash
npm install
npm run dev      # open the URL it prints
npm test         # run the unit tests
npm run build    # build into dist/
```

## How it works

1. Turn the place name into coordinates with Wikipedia search (Chinese input searches Chinese Wikipedia first).
2. Find English Wikipedia articles within 10 km. "Wider area" also searches 4 points around the center.
3. Look up Simplified Chinese names and descriptions on Wikidata by item ID. Places without Chinese show English.
4. Keep only articles whose description shows a place to visit (temple, museum, bridge, square and so on), and drop stations, schools, companies, historical events, demolished buildings and pieces of famous sights (such as a cathedral's bell). Memorials, museums and ruins stay even when they relate to an event.
5. How well known a place is comes from its English page views over the last 30 days, compared with the most viewed sight nearby:

| Tier | Share of the baseline's views |
|---|---|
| Famous (hidden) | 20% or more |
| Somewhat known | 5–20% |
| Off the beaten path | 1–5% |
| Hidden | under 1% |

   Only places with a photo, a description and at least 15 views a month are listed. The tier limits live in `TIERS` in `src/rank.ts`.

## Project layout

| File | Purpose |
|---|---|
| `src/wiki.ts` | Wikipedia and Wikidata requests |
| `src/rank.ts` | Filter rules and hidden-gem ranking |
| `src/i18n.ts` | Chinese and English UI text |
| `src/main.ts` | Page, map and interaction |

## Known limits

- Wikipedia is blocked in mainland China without a VPN.
- Page views measure reader interest, not actual visitor numbers, and the more obscure a place is, the less likely it has a Chinese name.
- Filtering is keyword-based and can miss things or drop real sights. The rules live in `src/rank.ts`.

## Data

Wikipedia (CC BY-SA), Wikidata (CC0), map © OpenStreetMap contributors.
