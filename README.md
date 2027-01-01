# OAI Conference 2026 — Website

Redesigned website for the [Optimized AI Conference](https://oaiconference.com) (March 30–31, 2026 · Atlanta, GA).

Built with **Astro v7** + **Tailwind CSS v4**. 22 dark-theme pages and a single-file workshop guide. No JavaScript framework.

## Conference archive

The March 30–31, 2026 program and workshops remain accessible at their original URLs. The countdown ends at 9 a.m. Atlanta time on March 30. The schedule takes priority during the conference. At midnight after March 31 in Atlanta, the site switches to the archive. No future edition is assumed.

The static build shows either the schedule or the archive without JavaScript. A browser clock can restore the pre-event countdown for an earlier date. All forms are disabled previews, with no submission or purchase endpoint.

## Downloadable workshop field guide

Open `/field-guide/` on the site or choose **Download offline guide** on the workshops page. After a production build, you can also open `dist/field-guide/index.html` directly. It works offline, including when copied onto another computer.

Choose a start time or search by title, speaker or audience. Open a title to read its description. Pin several workshops to compare them. The guide warns about overlapping times and treats a session that starts exactly when another ends as a separate slot. Pins stay in the URL where the browser permits it. Use **Save text** for a portable copy of your selections. **Print** makes a compact program. Both actions use all pins, including ones outside the current filter. With no pins they use the visible results.

With scripting off, all titles still expand and the whole program prints. The guide reads the existing workshop data at build time. Its single-day layout checks the venue, date, time ranges and unique workshop identifiers. It uses Eastern time as shown in the Atlanta program.

## Demo

[![Watch the OAI Conference website demo](demo/pipeline/output/preview.png)](demo/pipeline/output/oai-redesign-demo.mp4)

The video was recorded before the conference, when the site still had its countdown and scroll animations.

Watch the demo video: [oai-redesign-demo.mp4](demo/pipeline/output/oai-redesign-demo.mp4)

## Quick Start

### Prerequisites

- **Node.js 22.23.4+ (Node 24 recommended)** — [Download](https://nodejs.org/)
- **npm** (comes with Node)
- **Docker** (optional, for containerized deployment)

### Development (Mac & Windows)

```bash
cd oai-site
npm ci
npm run dev
```

Open **http://localhost:4321**

### Production Build

```bash
npm run build     # Output: oai-site/dist/
npm run preview   # Preview the build locally
```

### Offline render checks

From `oai-site/`, build the site and run `npm run test:render`. The development dependencies include `playwright-core`. Use a cached Chromium headless shell, run `npx playwright-core install chromium --only-shell` once, or set `CHROMIUM_PATH` to a local Chromium executable. Verified with Node 24.15, playwright-core 1.66.1 and Chromium 161.

The runner serves files from `dist/` through offline request interception. It checks 22 site routes on mobile and desktop, local URLs, keyboard navigation, reduced motion, disabled form previews, the script-free archive and both conference boundaries with a simulated clock. The guide has its own checks for offline reading, overlapping sessions, keyboard-accessible controls, pinning, filtered printing and downloads. The suite checks that both fonts load and enforces a 135 kB budget for the sum of individually gzipped build files, without fonts. No web server or external accounts are needed.

### Docker (Mac & Windows & Linux)

```bash
cd oai-site

# Build the image
docker build -t oai-conference .

# Run on any port
docker run -p 8080:80 oai-conference
```

Open **http://localhost:8080**

> **Windows note:** Use PowerShell or WSL. Docker Desktop must be running.

> **Mac note:** Docker Desktop or OrbStack both work.

## Pages

| Page | Route | Description |
|------|-------|-------------|
| Homepage | `/` | Hero, workshops, speakers, tickets, schedule, testimonials |
| Speakers | `/speakers` | 70+ speaker cards with initials avatars |
| Workshops | `/workshops` | 11 workshop cards with detail links |
| Workshop field guide | `/field-guide/` | Searchable offline reading list with overlap warnings and printing |
| Workshop Detail | `/workshops/[slug]` | 11 dynamic pages with speaker bio, overview, requirements |
| Program | `/program` | Day 1/Day 2 schedule, virtual event recordings |
| About | `/about` | Conference mission, stats, pricing overview |
| Event Details | `/event-details` | Date, venue, ticket tiers |
| Contact | `/contact` | Contact details and form availability |
| Sign Up | `/sign-up` | Archived 2025 talk list |
| Call for Speakers | `/call-for-speakers` | Historical speaker call and topics |
| Code of Conduct | `/code-of-conduct` | Full policy text |
| 404 | Any invalid URL | Custom branded error page |

## Tech Stack

- **Framework:** [Astro](https://astro.build) v7 — static site generator, zero JS by default
- **Styling:** [Tailwind CSS](https://tailwindcss.com) v4 — utility-first CSS with custom theme tokens
- **Fonts:** [Sora](https://fontsource.org/fonts/sora) (display) and [Plus Jakarta Sans](https://fontsource.org/fonts/plus-jakarta-sans) (body), served from the site itself. Both use the SIL Open Font License 1.1. The licence texts are in `oai-site/public/licenses`. No external font service is contacted.
- The Docker build uses Node 24 to precompress the static files. Nginx serves a gzip or original copy and sets long-lived immutable caching only for fingerprinted Astro assets. HTML and the favicon revalidate.

## Design System

| Token | Value |
|-------|-------|
| Primary | `#FF6B35` (orange) |
| Secondary | `#00D4AA` (teal) |
| Background | `#0A0A0B` |
| Surface | `#111113` |
| Text Primary | `#FAFAFA` |
| Text Secondary | `#A1A1AA` |
| Border | `#2A2A2E` |

## Project Structure

```
oai-site/
├── src/
│   ├── components/    # Reusable Astro components
│   ├── data/          # Conference data and event dates
│   ├── layouts/       # BaseLayout with nav + footer
│   ├── pages/         # All page routes
│   └── styles/        # Global CSS with Tailwind theme
├── Dockerfile         # Multi-stage production build
├── nginx.conf         # Static serving config
└── package.json
```

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start dev server (http://localhost:4321) |
| `npm run build` | Build static site to `dist/` |
| `npm run preview` | Preview production build locally |
| `docker build -t oai-conference .` | Build Docker image |
| `docker run -p 8080:80 oai-conference` | Run in container |
