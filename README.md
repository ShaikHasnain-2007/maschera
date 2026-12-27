# MASCHERA — The Midnight Unmasking

> *"In Venice, everyone wears a mask. Only glass tells the truth."*

[![GitHub Repository](https://img.shields.io/badge/GitHub-ShaikHasnain--2007%2Fmaschera-e5b869?style=for-the-badge&logo=github&logoColor=white)](https://github.com/ShaikHasnain-2007/maschera)
[![Live Demo](https://img.shields.io/badge/Play%20Live-maschera.vercel.app-38f2ff?style=for-the-badge&logo=vercel&logoColor=07070c)](https://maschera.vercel.app)
[![Built with Three.js](https://img.shields.io/badge/Engine-Three.js%20%2B%20GLSL-0a1224?style=for-the-badge&logo=three.js&logoColor=e5b869)](https://threejs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-d90429?style=for-the-badge)](./LICENSE)

A full-viewport (`100vw × 100vh`) **First-Person 3D Stealth-Puzzle Game** inspired by **Carnevale di Venezia** (*Martedì Grasso — The Midnight Unmasking*). Built solo in 12 hours for the **Round 2 — Festival-Based Game Development Challenge** hosted by **Team Unstop Igniters Club, SRM University-AP** (27 December 2026).

---

## Table of Contents

1. [Project Overview & Objectives](#project-overview--objectives)
2. [Festival Theme & Venetian Lore](#festival-theme--venetian-lore)
3. [Screenshots](#screenshots)
4. [Gameplay Mechanics & Features](#gameplay-mechanics--features)
5. [Four-Chamber Progression](#four-chamber-progression)
6. [Controls](#controls)
7. [Technology Stack & Technical Highlights](#technology-stack--technical-highlights)
8. [System Architecture & Project Structure](#system-architecture--project-structure)
9. [Installation, Setup & Build](#installation-setup--build)
10. [Deployment](#deployment)
11. [Credits & Asset References](#credits--asset-references)
12. [License](#license)

---

## Project Overview & Objectives

**MASCHERA: The Midnight Unmasking** transforms the iconic masquerade ball of *Carnevale di Venezia* into a tactile first-person stealth-puzzle thriller. Rather than treating the festival as mere visual decoration, the game weaves Venice's **history of anonymity, porcelain masks, lagoon canals, and the waltz** directly into its core mechanics:

- **Perception vs. Materiality:** Raise the handheld Venetian **Truth Glass** to expose hidden spectral canal bridges, assassin identities, and crimson sight cones—then **Anchor** a single spinning **Reality Prism** to make a lie physically solid beneath your feet.
- **Weaponized Unmaking:** Shatter your active bridge beneath a pursuing *La Bauta* assassin to drop them straight into the moonlit lagoon with zero grace period.
- **Real-Time Browser Performance:** Engineered with a single-pass PBR lighting pipeline, local Draco WASM decoding, custom NaN-safe GLSL shaders, and zero-external-audio Web Audio synthesis so the game runs smoothly right in the browser with no downloads or plugins.

---

## Festival Theme & Venetian Lore

Every character, prop, and rule draws from **Carnevale di Venezia**:

| Figure / Relic | Venetian Inspiration | In-Game Role |
| --- | --- | --- |
| ***Colombina*** | Classic *Commedia dell'Arte* half-mask | You — infiltrating the midnight palazzos armed with the *Specchio della Verità* (Truth Glass) and a crystal Venetian stiletto. |
| ***Il Volto*** | Traditional oval porcelain "larva" face mask | Harmless noble guests who actively stroll through each hall and sway **on the 3/4 waltz beat**. |
| ***La Bauta*** | Sharp-jawed Venetian disguise mask | Assassins hidden inside the crowd. They sway **half a beat off** the waltz even without the glass. Inside the Truth Glass, their masks fracture crimson, revealing stilettos and bold red vision cones. |
| ***Il Medico della Peste*** | Iconic long-beaked plague doctor mask | The Chamber IV Inquisitor standing on the central plinth, sweeping a `22m` volumetric amber lantern beam that shatters your Reality Anchor after `0.8s`. |
| ***Ovi Odoriferi*** | Historic scented Carnival eggs | Floating **Golden Seals** that unlock each chamber's exit portal (and recharge +1 Glass Ward defense). |

---

## Screenshots

| Live 3D Title Ballroom | Truth Glass & Bold Crimson Sight Cone |
| :---: | :---: |
| ![MASCHERA Live 3D Title Screen](./docs/title-screen.png) | ![Truth Glass raised revealing bold crimson sight cone and spectral bridge](./docs/truth-glass-crimson-cone.png) |

| Venetian Glass Ward Defense (`E`) | Chamber IV — Grand Doge's Lagoon & Lantern |
| :---: | :---: |
| ![Venetian Glass Ward crystalline defense stunning an assassin](./docs/glass-ward-defense.png) | ![Chamber IV Grand Doge's Masquerade with Plague Doctor amber lantern and canal bridges](./docs/chamber-iv-lagoon.png) |

---

## Gameplay Mechanics & Features

- **Truth Glass (`Hold Right-Click` or `Toggle Q`) — Reveal Only:** Smoothly raises a 3D engraved brass-and-crystal monocle viewmodel, narrows camera FOV (`72° → 60°`), and adds a chromatic rim vignette. Reveals ghostly cyan **Spectral Bridges**, crimson-masked ***La Bauta*** assassins, gleaming **stilettos**, high-contrast `#d90429` **vision cones** with `#ff1744` perimeter outlines, and guiding **Golden Seal** aura shafts. *Raising the glass never makes bridges solid.*
- **Reality Anchor (`Left-Click` or `Space` / `F`) — Solidify or Shatter:** Raycasts up to `38m` onto any Spectral Bridge to snap a spinning **3D Venetian Reality Prism** onto it, materializing solid gold-and-cyan crystal marble with a **24-shard glass fracture burst**. Only **one** anchor exists at a time; triggering again shatters the bridge instantaneously.
- **Zero-Grace Canal Takedowns vs. Player Safety Grace:**
  - *La Bauta* assassins get **zero grace**—shattering an anchor while they cross sends them tumbling straight into the lagoon (`UNMASKED` splash, porcelain shatter chimes, and permanent removal).
  - *Colombina* gets a fair **`0.7s` cracking grace window** to sprint to solid stone if an anchor collapses beneath her feet.
- **Venetian Glass Ward / Stiletto Counter (`E`):** Defensive burst with **3 charges** (`+1` restored per Golden Seal pickup, `0.65s` cooldown). Sends out a crystalline ward wave that **stuns nearby assassins for `3.5s`**, applies directional knockback (capable of shoving stunned hunters into canals), and displays an orbiting cyan stun halo.
- **Waltz Beat Tell & Living Crowd AI:** Harmless *Il Volto* guests stroll continuously around each chamber swaying on the `118 BPM` 3/4 waltz rhythm, while disguised *La Bauta* assassins sway **half a beat off**.
- **Fair Stealth AI with Pillar Avoidance:** Assassins patrol (`3.2 m/s`), chase when unobstructed inside their vision cone (`5.4 m/s`, faster at `6.1 m/s` during Chamber IV's escape), steer smoothly around pillars using tangent obstacle avoidance + stuck recovery, catch on contact (`1.1m`), and return to patrol after `2.6s` out of sight.
- **Live Objective Compass & Minimal HUD:** Glassmorphism edge pills show the active chamber, Golden Seals, timer, live compass arrow/distance to the next Seal or unlocked Exit, Truth Glass status, Anchor status, and `WARD ◆◆◆` diamonds.
- **Venetian Wax Seal Ranking:** Chamber clears stamp a crimson Wax Seal (**S / A / B**) scored on completion time and canal takedowns.
- **Instant Restart & Checkpoint Hygiene:** `R` immediately resets the current chamber (or restores the Chamber IV **Sovereign Seal** checkpoint with the Seal already held). Full pointer-lock/blur key-clearing and `e.preventDefault()` on `Space`, `Tab`, and Arrow keys.

---

## Four-Chamber Progression

| Chamber | Name | World Size | Par Time | Key Challenge |
| :---: | --- | :---: | :---: | --- |
| **I** | **Grand Canal Courtyard** | `44m × 62m` | `30s` | Twin canal crossings teaching **Truth Glass** reveal vs. **Reality Anchor** solidity, 1 Golden Seal, 4 strolling guests. |
| **II** | **Hall of Waltzing Ghosts** | `54m × 52m` | `40s` | Grand colonnaded ballroom with stone pillars, 2 side-alcove Golden Seals, 5 strolling guests, and 2 patrolling *La Bauta* assassins. |
| **III** | **The Bridge of Sighs** | `48m × 56m` | `44s` | Wide central lagoon with **3 parallel Spectral Bridges** showcasing lure-and-shatter first-person canal takedowns, 2 Seals, and 2 assassins. |
| **IV** | **The Grand Doge's Masquerade** | `62m × 56m` | `58s` | Twin canals, central plinth with ***Il Medico della Peste*** sweeping a `22m` (`34°`) amber lantern, **Sovereign Seal checkpoint** + `22.0s` escape countdown, and the **Twelfth Bell Bloom 3D Finale**. |

---

## Controls

| Action | Input |
| --- | --- |
| Look Around | Mouse (Pointer Lock) |
| Move / Sprint | `WASD` or Arrow Keys / `Shift` |
| Raise / Lower Truth Glass | `Hold Right-Click` or `Toggle Q` |
| Anchor / Shatter Spectral Bridge | `Left-Click`, `Space`, or `F` |
| Venetian Glass Ward (Stun Counter) | `E` |
| Restart Chamber / Checkpoint | `R` |
| Pause, Sensitivity & Mask Codex | `Tab` or `Esc` |
| Mute / Unmute Audio | `M` |

---

## Technology Stack & Technical Highlights

| Layer | Technology |
| --- | --- |
| **Frontend & UI** | React 18, TypeScript (strict), Tailwind CSS v4 (`@tailwindcss/vite`), `lucide-react` |
| **Build Tooling** | Vite 6 (`tsc -b && vite build`) |
| **3D Rendering** | Three.js `0.188`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `ACESFilmicToneMapping`, `PCFShadowMap` (`1024×1024`) |
| **Assets & Rigging** | `HDRLoader` (1K Venice HDRI), `GLTFLoader` + local `/draco/` `DRACOLoader` WASM decoder, `SkeletonUtils` (Mixamo bone mapping) |
| **Custom GLSL Shaders** | 2D value noise & 4-octave `fbm()`, NaN-safe `safePow()`/`safeNorm()`, single-pass animated canal water with warm golden glints, volumetric amber lantern & god-ray shaders, subsurface scattering hook |
| **Stability & 60 FPS Optimization** | Single-pass opaque PBR marble (`envMapIntensity` tuned, heavy dual `Reflector` passes removed for smooth browser FPS), **`sanitizeHDRPass`** scrubbing any `NaN`/`Inf` HDR values before bloom to eliminate GPU white-screen artifacts, DPR capped at `1.5`, `webglcontextlost`/`webglcontextrestored` guards |
| **Audio** | 100% procedural **Web Audio API** (`SoundEngine.ts`) — zero external MP3 dependencies |

---

## System Architecture & Project Structure

```mermaid
flowchart TD
    UI["React UI Layer\nTitleScreen · HUD · CodexModal · LevelOverlay"]
    App["App.tsx\nState Bridge & Loading Guard"]
    Engine["MascheraEngine.ts\nThree.js Loop · FPS Physics · AI · Raycasting"]
    Assets["AssetLibrary.ts\nHDRLoader · GLTFLoader · Draco WASM · SkeletonUtils"]
    Shaders["Shaders.ts\nfBm Noise · SSS · Volumetric Beams · Lagoon Water"]
    Meshes["Meshes.ts\nTruth Glass · Stiletto · Plague Doctor · Prism · Seals"]
    Textures["Textures.ts\nProcedural PBR Fallback & VFX Sprites"]
    Levels["levels3d.ts\n4 Open-World Venetian Chambers"]
    Audio["SoundEngine.ts\nProcedural Web Audio Synth"]

    App --> UI
    App <--> Engine
    Engine --> Assets
    Engine --> Shaders
    Engine --> Meshes
    Engine --> Textures
    Engine --> Levels
    Engine --> Audio
```

```text
maschera/
├── docs/                                  # Verified gameplay screenshots for documentation
│   ├── chamber-iv-lagoon.png
│   ├── glass-ward-defense.png
│   ├── title-screen.png
│   └── truth-glass-crimson-cone.png
├── public/
│   ├── assets/
│   │   ├── hdri/venice_sunset_1k.hdr      # Poly Haven CC0 environment HDRI
│   │   ├── models/
│   │   │   ├── Soldier.glb                # Rigged humanoid character (Three.js / Mixamo)
│   │   │   ├── venice_mask.glb            # Draco-compressed porcelain mask (Three.js)
│   │   │   ├── Lantern_01/                # Brass Venetian lantern (Poly Haven CC0)
│   │   │   └── horse_statue_01/           # Bronze palazzo sculpture (Poly Haven CC0)
│   │   └── textures/
│   │       ├── floor/                     # Checkered marble PBR maps (diff, nor, rough, ao)
│   │       └── wall/                      # Byzantine stone wall PBR maps (diff, nor, rough, ao)
│   └── draco/                             # Local Draco WASM decoder (offline/Vercel safe)
├── src/
│   ├── audio/SoundEngine.ts               # Procedural Web Audio synthesizer
│   ├── components/
│   │   ├── CodexModal.tsx                 # Pause menu, mouse sensitivity & Mask Codex
│   │   ├── HUD.tsx                        # Edge pills, reticle, compass, Ward diamonds
│   │   ├── LevelOverlay.tsx               # Caught whispers, Wax Seal rank & 12th Bell finale
│   │   └── TitleScreen.tsx                # Live 3D ballroom overlay & chamber select
│   ├── engine/
│   │   ├── AssetLibrary.ts                # Async loader, Draco wiring & Mixamo bone dressing
│   │   ├── MascheraEngine.ts              # Core 3D game engine, stealth AI & HDR bloom pipeline
│   │   ├── Meshes.ts                      # Viewmodels, Plague Doctor, Reality Prism & props
│   │   ├── Shaders.ts                     # NaN-safe custom GLSL water, beams & SSS shaders
│   │   └── Textures.ts                    # Procedural fBm textures, AO decals & VFX sprites
│   ├── levels/levels3d.ts                 # 4 expansive chamber blueprints
│   ├── types/game3d.ts                    # Shared physics/gameplay constants & TS types
│   ├── App.tsx                            # React shell & loading overlay
│   ├── index.css                          # Tailwind CSS v4 styles & Venetian theme fonts
│   └── main.tsx                           # Entry point
├── index.html                             # Metadata, Google Fonts & inline SVG favicon
├── LICENSE                                # MIT License
├── package.json
├── tsconfig.json
├── vercel.json                            # SPA rewrites & immutable asset/WASM cache headers
└── vite.config.ts
```

---

## Installation, Setup & Build

### Prerequisites
- **Node.js** `18+` (recommended `20+`)
- **npm** `9+`
- A desktop browser with **WebGL 2** support (Chrome, Edge, Firefox, or Safari)

### Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/ShaikHasnain-2007/maschera.git
cd maschera

# 2. Install dependencies
npm install

# 3. Start the Vite development server
npm run dev

# 4. Type-check and build for production
npm run build

# 5. Preview the production bundle locally
npm run preview
```

---

## Deployment

- **GitHub Repository:** https://github.com/ShaikHasnain-2007/maschera
- **Live Vercel Deployment:** https://maschera.vercel.app

`vercel.json` is pre-configured for Vite with SPA routing that preserves direct static access to `/assets/` and `/draco/` with immutable cache headers. Every push to `main` automatically deploys to production on Vercel.

---

## Credits & Asset References

All external assets are free, publicly available, and properly attributed:

- **Poly Haven (CC0 1.0 Public Domain):**
  - `venice_sunset_1k.hdr` — Environment HDRI lighting & sky backdrop
  - `checkered_pavement_tiles` (1K) — Palazzo marble floor PBR texture set (`albedo`, `normal`, `roughness`, `AO`)
  - `byzantine_stone_wall` (1K) — Palazzo limestone wall PBR texture set
  - `Lantern_01` (1K) — Brass lantern props mounted around the grand halls
  - `horse_statue_01` (1K) — Bronze equestrian monument props
- **Three.js Official Repository (MIT License):**
  - `Soldier.glb` — Mixamo-rigged character base (`Idle`, `Walk`, `Run` animations)
  - `venice_mask.glb` — Draco-compressed Venetian porcelain mask geometry
  - Local `draco_decoder.js`, `draco_decoder.wasm`, and `draco_wasm_wrapper.js` (from `three/examples/jsm/libs/draco/gltf/`)
- **Libraries & Typography:**
  - [Three.js](https://threejs.org/) (`MIT`)
  - [React](https://react.dev/) (`MIT`)
  - [Tailwind CSS v4](https://tailwindcss.com/) (`MIT`)
  - [lucide-react](https://lucide.dev/) (`ISC`)
  - Google Fonts: **Cinzel** & **Cormorant Garamond**
- **Audio:** 100% original procedural synthesis via the browser **Web Audio API** (`src/audio/SoundEngine.ts`).

---

## License

This project is released under the [MIT License](./LICENSE).
