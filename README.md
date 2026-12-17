# Octopat — HD-2D JRPG

An original HD-2D Japanese-style role-playing game that runs entirely in the
browser. Choose one of eight travelers, recruit companions in the lantern
town of Emberfall, cross the Whisperwood, and face the Ashen Warden in the
Sunken Shrine.

No downloads, no account, no backend: the whole game — world rendering,
characters, music and sound effects — is generated in code at runtime, and
your saves live in your browser.

## Features

- **Eight original travelers**, each with their own job, story hook, skills
  and path action:
  Kael Thornblade (Knight), Mira Solace (Cleric), Ren Ashford (Thief),
  Sera Windmere (Hunter), Odette Vale (Scholar), Felix Marrow (Merchant),
  Lila Nocturne (Dancer) and Tomas Reed (Apothecary).
- **Three explorable areas** — Emberfall town, the Whisperwood forest and the
  Sunken Shrine — rendered on canvas with lantern/crystal lighting, particles
  and a tilt-shift HD-2D look.
- **Full turn-based battle system**: turn order, elemental & weapon
  weaknesses, shield-break (broken enemies skip a turn and take bonus
  damage), Boost Points, skills, items, defend, flee, auto-battle, status
  effects, EXP/gold/loot and level-ups.
- **Path actions** on townsfolk — Challenge, Steal, Purchase, Guide,
  Scrutinize, Provoke, Allure, Inquire — depending on who leads your party.
- **A complete quest arc**: main quest to the Ashen Warden boss fight, side
  quests, NPC dialogue, companion recruitment, a shop and an inn.
- **Party management**: inventory, equipment, quest journal, minimap,
  compass and objective HUD.
- **Three save slots plus autosave**, stored in `localStorage` — close the
  tab and pick the journey back up later.
- **Procedural music & SFX** via WebAudio (title, town, forest, shrine,
  battle and boss moods), with volume/mute and graphics-quality settings.
- **Keyboard, mouse and touch**: WASD/arrows, click-to-move, and an on-screen
  joystick with action buttons on phones.

## Controls

| Action | Keyboard | Mouse / touch |
| --- | --- | --- |
| Move | `WASD` or arrow keys | Click/tap a destination, or the touch joystick |
| Talk / interact / advance dialogue | `E`, `Enter` or `Space` | Tap the on-screen prompt |
| Menu (party, items, equipment, quests, save) | `Esc` or `M` | Tap the menu button |
| Battle commands | — | Click/tap Attack, Skill, Item, Defend, Flee; spend Boost Points before confirming |

## Run locally

Requires Node.js 20+.

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually <http://localhost:5173>).

## Build

```bash
npm run build     # type-checks, then bundles into dist/
npm run preview   # serve the production build locally
```

## Deploy to Netlify

This repo is Netlify-ready: [`netlify.toml`](netlify.toml) already sets the
build command (`npm run build`), the publish directory (`dist`), Node 22,
an SPA fallback redirect and immutable caching for fingerprinted assets.

1. Push this repository to GitHub.
2. In Netlify, choose **Add new site → Import an existing project** and pick
   the repository.
3. Netlify reads `netlify.toml` — no build settings to type in. Click
   **Deploy**.

Every push to the production branch then redeploys automatically. The same
`dist/` folder also works on any static host (GitHub Pages, Vercel, nginx…).

## Saves

Saves are kept in the player's browser (`localStorage`): three manual slots
from the in-game menu, plus an autosave used by **Continue** on the title
screen. Clearing site data for the domain deletes them; there is no server
copy in this static build.

## Project structure

```
index.html          Page shell (title, meta, favicon)
netlify.toml        Netlify build/publish/redirect/header config
public/
  favicon.svg       Lantern icon
src/
  main.tsx          React entry point
  App.tsx           Game screens, exploration, dialogue, battle, menus
  api.ts            Save-server stub for static hosting (always unavailable)
  saveStore.ts      Save slots: server when present, localStorage fallback
  theme.css         Tailwind v4 theme + game UI styling
  game/
    data.ts         Travelers, skills, items, equipment, enemies, maps, quests
    render.ts       Canvas drawing: characters, enemies, portraits, world
    audio.ts        Procedural WebAudio music and sound effects
```

## Tech stack

React 19 · TypeScript · Vite · Tailwind CSS v4 · TanStack Query ·
Canvas 2D · WebAudio

## Original assets note

Octopat is an original work. Every character, place, name, story beat, sprite
and song in this repository was created for this game in code — no assets,
artwork, music or text from any commercial game are used. It is a genre
homage to classic HD-2D JRPGs and is not affiliated with or endorsed by
Square Enix or the Octopath Traveler series.

## License

[MIT](LICENSE) © 2026 Shiboshree Roy
