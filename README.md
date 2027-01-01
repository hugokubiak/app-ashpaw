# Ashpaw

[![ci](https://github.com/hugokubiak/app-ashpaw/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/hugokubiak/app-ashpaw/actions/workflows/ci.yml)

```
████╗       ██╗        ████╗
╚═████╗     ██║      ████╔═╝
  ╚═████╗   ██║    ████╔═╝
    ╚═████╗ ██║  ████╔═╝
    ████╔═╝ ██║  ╚═████╗
  ████╔═╝   ██║    ╚═████╗
████╔═╝     ██║      ╚═████╗
╚═══╝       ╚═╝        ╚═══╝
```

🗜️ Lighter images and videos, everywhere you need them. A website where you drop files and get them back small • a library that compresses images in the browser before a form sends them • a Vite plugin and a CLI that compress a project's images before it ships • and a browser extension that spots the videos on a page and saves them, lighter if you want. One engine, three modes: quality, balanced, performance. Your files never leave your device.

⚙️ Status: images work, the rest is coming. The engine compresses them in the browser and in Node, and the website runs locally with Compress, Compare, updates and settings. Not built yet: videos, developer tools, browser extension. Nothing is online or on npm. Roadmap below.

🐾 The name is a nod to Crimson Desert, where you can adopt an Ashen Cat: an ash-white paw that keeps things light. The mascot is a white cat.

📦 Download: TBD (no release yet)

## Features

### One engine, three modes

Every tool reads the same presets, defined in one place. A given image in a given mode gives the same result in the browser and in Node, within 2 %. Videos use the encoder of your browser, so their weight varies from one device to another.

| Mode               | Images (WebP)       | Videos                      |
| ------------------ | ------------------- | --------------------------- |
| Quality            | q 90, original size | high, original resolution   |
| Balanced (default) | q 78, original size | medium, original resolution |
| Performance        | q 60, 1920 px max   | low, 1080p max              |

Rules that hold everywhere: never heavier than the original (the original is kept instead) • never upscaled • EXIF orientation applied • all metadata removed, GPS included • transparency kept • animated GIFs stay animated outside the browser.

### Compress

Drop, pick or paste up to 50 files. Each one shows its conversion, its weight before and after, and a weight bar. Images are compressed in the browser, in a Web Worker, one at a time. Download one by one or all in a `.zip`.

Planned: videos, compressed in the browser too, with its own encoder, on desktop only. If it can't encode a format, the page says so before starting.

### Compare

Original and result side by side, split by a slider, with synchronized zoom up to 400 %. The panel lists what changed, which metadata was removed, and what the other two modes would give for this one image.

### Save, the browser extension

Planned, not built yet.

Open the extension on a tab and it lists the videos and sounds the page has loaded: plain files and HLS or DASH streams, one entry per media with its qualities. Save the video with sound, the sound only, or the video without sound, straight to your downloads. Or save it lighter: the engine compresses it locally first. Chrome, Edge and Firefox, on desktop.

- **No server.** Nothing goes through Ashpaw: no link, no media, no statistics. Streams are assembled in your browser, with nothing else to install.
- **On demand.** The extension reads nothing until you open it on a tab, and asks for access one site at a time.
- **No DRM, ever.** Protected media is detected and shown as such, never decrypted. Some sites are excluded where a store requires it (YouTube on the Chrome Web Store and Edge).
- **Your call.** Ashpaw is a tool. What you save and what you do with it is your responsibility.

The Save tab of the website introduces the extension and links to your browser's store.

### For developers

Planned, not built yet.

- **`@ashpaw/input`**: `compressFile(file)`, `attach(input)` or `<compressed-input>`. Images are compressed in the user's browser before upload. The encoder loads on the first file only.
- **`@ashpaw/vite-plugin`**: imported images become WebP at build time, references rewritten, unchanged files cached.
- **`@ashpaw/cli`**: `ashpaw ./images --mode performance --out ./dist/images`. Never overwrites an original without `--in-place`.

### Updates, about, support

Updates works, without any article yet. About and support are planned.

Each release gets its own article: version badge, date, title, banner, sections, and arrows to the previous and next release. About is split into sub-pages (what it is • privacy • terms and ethics • legal notice • thanks and licenses), every heading with a copyable link. If donations are the chosen model, a Support page offers one-time or monthly donations with concrete amounts and a QR code to share the site. Payment happens on the donation platform, never on the site, and the site never asks for money anywhere else.

### Web, desktop and phone

Icon sidebar on desktop, scrollable tab bar at the bottom on phones. Tools on top (Save, Compress), the rest below (Settings, Support, Updates, About). Dark and light themes, following the system by default. Same visual language as Lilac: monochrome, IBM Plex Mono, color only for states. Page patterns for updates, about and support are inspired by cobalt.

## Privacy

- **Images and videos stay on your device.** The website compresses them in the browser. There is no server to send them to.
- **The extension** talks to no Ashpaw server. Downloads go straight from the site to your browser.
- **No account, no cookie, no analytics, no tracker, no third-party request.** Fonts are served by the site itself. Settings live in your browser.

## Structure

npm workspaces monorepo, TypeScript everywhere:

- `packages/core`: the engine. Pure decisions, one folder per subject: `media/`, `mode/`, `image/`, `output/` (formats, presets, plans, file names, number formatting), no I/O. Execution in `engine/browser` (WebAssembly libwebp for images, later Mediabunny and WebCodecs for videos) and `engine/node` (sharp, images only).
- `packages/input`, `packages/vite-plugin`, `packages/cli`: thin layers that plug the engine into a form, a build or a terminal. Empty for now.
- `apps/web`: the React website. One folder per feature in `features/`, generic parts in `shared/`. The engine makes every compression decision.
- `apps/extension`: the browser extension, empty for now. Manifest V3, one codebase for Chrome, Edge and Firefox. It will collect what the page loaded and run downloads. Every decision (classifying, grouping, protected media, excluded sites) will live in the engine.
- `test/corpus`: the images and videos every test runs on.

## Development

Prerequisites: Node.js LTS (pinned in `.nvmrc`).

```
npm install
npm run dev -w apps/web     # the website with hot reload
npm run verify              # everything CI checks: style, format, typecheck, lint, tests
npm run test:browser        # engine and website in Chromium, Firefox and WebKit
```

## Roadmap

- [ ] Foundations. Done: monorepo, lints, CI/CD, test corpus, labels and tags. Left: reserving the name
- [ ] Engine. Done: presets, detection, images in Node and in the browser, calibration, metadata removal. Left: videos in the browser, BMP and HEIC in Node
- [ ] Website. Done: theme and navigation, Compress, zip, Compare, settings, updates. Left: about, support, audit, deployment, videos
- [ ] Developer tools: CLI, input library, web component, Vite plugin, npm release
- [ ] Browser extension: legal review, technical study, scaffold, detection, permissions, download, download and compress, excluded sites, popup, Save page, store release
- [ ] v1.0.0: monitoring, release
- [ ] Exploratory: AVIF, ffmpeg.wasm as a fallback for videos, Safari extension, English UI, installable app, share target

## Limits

- Animated GIFs lose their animation in the browser (the user is asked first). The CLI will keep it.
- HEIC photos are compressed in the browser only when the browser can decode them (Safari). Nothing else reads them yet.
- Images above 50 megapixels are refused in the browser to protect phone memory.
- Videos are not supported yet. They will be for desktop, with no size limit, but your browser must be able to read and encode the format.
- The extension only sees what a page loads: start playback if nothing shows up. DRM-protected media can't be saved.
- On a phone, the website compresses images only. The extension is for desktop, and not for Safari.
- The extension's legal footing depends on the country. It is reviewed by a lawyer before any store release.

## Workflow

`main` stays releasable. Everything else happens on `feat/*` / `fix/*` / `refactor/*` / `chore/*` / `docs/*` branches, merged via PR once CI is green. Pull requests get their type, scope and size labels automatically, and their title is checked against Conventional Commits. Releases get built by CI from a `v*` tag on `main`, with release notes grouped by label. No pressure to knock out the whole roadmap in one sitting.

## License

MIT © Hugo Kubiak
