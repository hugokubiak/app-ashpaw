<!-- Title: type(scope): description, same convention as commits. Checked automatically.
     Type, scope and size labels are set automatically. Add "status: …" or "skip changelog" by hand if needed. -->

## Summary

<!-- 1 to 3 sentences: goal of the PR -->

## Packages and files

<!-- packages/core (entity/, utils/, engine/), packages/input, vite-plugin, cli, apps/web (data/, feature/, shared/), apps/api (routes/, service/), apps/extension (background/, offscreen/, content/, popup/): files added, changed or removed -->

## Engine

<!-- Presets, plans, limits or views touched. Same result in browser and Node? Weights compared with the reference measurements. "None" if no engine change. -->

## Extension

<!-- Detection rules, permissions in the manifest, fixtures added (HLS, DASH), excluded sites, browsers tested. Any new permission is justified here. "None" if no extension change. -->

## UI

<!-- Screens touched, compared with the mockups, light and dark themes, desktop and phone (390 x 844) -->

## Privacy and security

<!-- Any new outgoing request, file write, stored data or logged field. Confirm: images never leave the device, the extension calls no Ashpaw server and loads no remote code, no file name, page address or content in logs. -->

## Accessibility

<!-- Keyboard, focus, contrast, prefers-reduced-motion, touch targets, states not carried by color alone -->

## Performance

<!-- First-load JavaScript size, compression time, main thread kept free, server CPU and memory when relevant -->

## Docs

<!-- README, CHANGELOG (Unreleased) -->

## Test plan

- [ ] `npm run verify` passes (style, format, typecheck, lint, tests)
- [ ] `npm run test:browser` passes (Chromium, Firefox, WebKit) when the engine or the website changed
- [ ] Engine change: test corpus passes, weights within the reference measurements
- [ ] Extension change: tested unpacked in Chrome and Firefox, `web-ext lint` passes, no request to an Ashpaw domain, protected media still refused
- [ ] Visual check against the mockups, light and dark themes, desktop and phone
- [ ] Labels checked: type, scope and size are right; `breaking` if a public API changes
