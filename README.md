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

🗜️ Lighter images and videos, everywhere you need them. A website where you drop files and get them back small • a library that compresses images in the browser before a form sends them • a Vite plugin and a CLI that compress a project's images before it ships • and a browser extension that spots the videos on a page and saves them, lighter if you want. One engine, three modes: quality, balanced, performance. Images never leave your device.

⚙️ Status: design done, development starting. A working prototype of the engine exists. Roadmap below.

🐾 The name is a nod to Crimson Desert, where you can adopt an Ashen Cat: an ash-white paw that keeps things light. The mascot is a white cat.

📦 Download: TBD (no release yet)

## Features

### One engine, three modes

Every tool reads the same presets, defined in one place. A given file in a given mode gives the same result in the browser and in Node, within 2 %.

| Mode               | Images (WebP)       | Videos (H.264)              |
| ------------------ | ------------------- | --------------------------- |
| Quality            | q 90, original size | CRF 20, original resolution |
| Balanced (default) | q 78, original size | CRF 24, original resolution |
| Performance        | q 60, 1920 px max   | CRF 28, 1080p max           |

Rules that hold everywhere: never heavier than the original (the original is kept instead) • never upscaled • EXIF orientation applied • all metadata removed, GPS included • transparency kept • animated GIFs stay animated outside the browser.

### Compress

Drop, pick or paste up to 50 files. Each one shows its conversion, its weight before and after, and a weight bar. Images are compressed in the browser, in a Web Worker, one at a time. Videos go to the server, which deletes them as soon as they're downloaded, 15 minutes at most. Download one by one or all in a `.zip`.

### Compare

Original and result side by side, split by a slider, with synchronized zoom up to 400 %. The panel lists what changed, which metadata was removed, and what the other two modes would give for this one image.

### Save, the browser extension

Open the extension on a tab and it lists the videos and sounds the page has loaded: plain files and HLS or DASH streams, one entry per media with its qualities. Save the video with sound, the sound only, or the video without sound, straight to your downloads. Or save it lighter: the engine compresses it locally first. Chrome, Edge and Firefox on desktop, Firefox on Android.

- **No server.** Nothing goes through Ashpaw: no link, no media, no statistics. Streams are assembled in your browser, with nothing else to install.
- **On demand.** The extension reads nothing until you open it on a tab, and asks for access one site at a time.
- **No DRM, ever.** Protected media is detected and shown as such, never decrypted. Some sites are excluded where a store requires it (YouTube on the Chrome Web Store and Edge).
- **Your call.** Ashpaw is a tool. What you save and what you do with it is your responsibility.

The Save tab of the website introduces the extension and links to your browser's store.

### For developers

- **`@ashpaw/input`**: `compressFile(file)`, `attach(input)` or `<compressed-input>`. Images are compressed in the user's browser before upload. The encoder loads on the first file only.
- **`@ashpaw/vite-plugin`**: imported images become WebP at build time, references rewritten, unchanged files cached.
- **`@ashpaw/cli`**: `ashpaw ./images --mode performance --out ./dist/images`. Never overwrites an original without `--in-place`.

### Updates, about, support

Each release gets its own article: version badge, date, title, banner, sections, and arrows to the previous and next release. About is split into sub-pages (what it is • privacy • terms and ethics • legal notice • thanks and licenses), every heading with a copyable link. If donations are the chosen model, a Support page offers one-time or monthly donations with concrete amounts and a QR code to share the site. Payment happens on the donation platform, never on the site, and the site never asks for money anywhere else.

### Web, desktop and phone

Icon sidebar on desktop, scrollable tab bar at the bottom on phones. Tools on top (Save, Compress), the rest below (Settings, Support, Updates, About). Dark and light themes, following the system by default. Same visual language as Lilac: monochrome, IBM Plex Mono, color only for states. Page patterns for updates, about and support are inspired by cobalt.

## Privacy

- **Images stay on your device.** The website compresses them in the browser.
- **Videos** go to the server, are deleted once downloaded, and after 15 minutes in any case.
- **The extension** talks to no Ashpaw server. Downloads go straight from the site to your browser.
- **No account, no cookie, no analytics, no tracker, no third-party request.** Fonts are served by the site itself. Settings live in your browser.
- Server logs hold no file name, no page address, no content, and are kept 7 days.

## Structure

npm workspaces monorepo, TypeScript everywhere:

- `packages/core`: the engine. Pure decisions in `entity/` and `utils/` (presets, plans, FFmpeg arguments, file names, display views), no I/O. Execution in `engine/browser` (WebAssembly libwebp) and `engine/node` (sharp, FFmpeg).
- `packages/input`, `packages/vite-plugin`, `packages/cli`: thin layers that plug the engine into a form, a build or a terminal.
- `apps/web`: the React website. Displays what the engine computed, sends user actions back, nothing more.
- `apps/api`: the Node server (Hono). Video jobs only, with FFmpeg sandboxed and files swept after 15 minutes.
- `apps/extension`: the browser extension (Manifest V3, one codebase for Chrome, Edge and Firefox). Collects what the page loaded and runs downloads; every decision (classifying, grouping, protected media, excluded sites) lives in the engine.

## Development

Prerequisites: Node.js LTS (pinned in `.nvmrc`) • FFmpeg in the `PATH` for video tests • Docker for the server image.

```
npm install
npm run dev -w apps/web     # the website with hot reload
npm run dev -w apps/api     # the server
npm run dev -w apps/extension  # the extension, loaded unpacked in Chrome or Firefox
npm run verify              # everything CI checks: style, format, typecheck, lint, tests
npm run test:browser        # engine and website in Chromium, Firefox and WebKit
```

## Roadmap

- [ ] Foundations: monorepo, lints, CI/CD, test corpus, final name, labels and tags
- [ ] Engine: presets, detection, Node and browser images, views, calibration, Node videos
- [ ] Website: theme and navigation, Compress, zip, Compare, settings, updates, about, support, audit, deployment
- [ ] Developer tools: CLI, input library, web component, Vite plugin, npm release
- [ ] Video server: jobs, website integration, hosting
- [ ] Browser extension: legal review, technical study, scaffold, detection, permissions, download, download and compress, excluded sites, popup, Save page, store release
- [ ] v1.0.0: monitoring, release
- [ ] Exploratory: AVIF, in-browser video on the website, Safari extension, English UI, installable app, share target

## Limits

- Animated GIFs lose their animation in the browser (the user is asked first). The server and the CLI keep it.
- HEIC photos are compressed in the browser only when the browser can decode them (Safari). Elsewhere they need the server or the CLI.
- Images above 50 megapixels are refused in the browser to protect phone memory.
- Videos: 500 MB and 10 minutes max per file.
- The extension only sees what a page loads: start playback if nothing shows up. DRM-protected media can't be saved.
- No extensions on Chrome for Android or Safari: on a phone, the extension works in Firefox for Android only.
- Save and compress in the extension handles videos up to 10 minutes; longer ones are saved as is, then compressed on the website.
- The extension's legal footing depends on the country. It is reviewed by a lawyer before any store release.

## Workflow

`main` stays releasable. Everything else happens on `feat/*` / `fix/*` / `chore/*` / `docs/*` branches, merged via PR once CI is green. Pull requests get their type, scope and size labels automatically, and their title is checked against Conventional Commits. Releases get built by CI from a `v*` tag on `main`, with release notes grouped by label. No pressure to knock out the whole roadmap in one sitting.

## License

MIT © Hugo Kubiak
