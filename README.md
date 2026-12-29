# boardsnake
Play Snake on Kilter Boards and MoonBoards using Bluetooth LED control and swipe gestures. A minimalist, Android-first progressive web app inspired by Google Snake.

## Play

Open in Chrome and press Play. Swipe anywhere on the board or use arrows / WASD. Space pauses and R resets. Settings control eight modes, speed, local feedback and phone preview. Progress preferences and the best score stay in this browser.

On Android use HTTPS and Chrome's Install app option. Allow the first load to finish online. For a wall, obtain permission, select the exact layout, apply, connect and calibrate before play. Only use an empty wall as a display. Never climb these patterns.

**Experimental hardware support** covers Aurora API 2/3 (Kilter layout 1 size 10 bolt grid), and FabianRig-style MoonBoard UART (11×18 or Mini 11×12). No physical tests yet. MoonBoard uses green for the snake, red for food and blue for other elements. Other controllers may be incompatible. Simulation is the default when disconnected.

For other Aurora layouts import a JSON object under Calibration with integer w and h from 7 to 40 and ids containing w × h unique LED positions in screen row order. Export a preset for an example. Use a complete rectangular subset of sparse walls. API 2 accepts 0–1023 and API 3 accepts 0–65535. Rotate by reordering the map before import.

## Development

Use Node 24 and npm ci (or npm install). Run npm run dev. Use npm test for Node tests, npm run typecheck for strict TypeScript and npm run lint for formatting. With Python Playwright and /usr/bin/chromium installed, run npm run browser while Vite serves port 5173. Build with npm run build and serve with npm run preview. Run URL=http://localhost:4173 npm run browser against the preview for offline testing.

## Static HTTPS deployment

Publish only dist after building. Relative asset URLs support /boardsnake/ and root hosting.

- GitHub Pages — upload dist as a Pages artifact with actions/upload-pages-artifact, deploy using actions/deploy-pages with pages write and id-token write permissions, and select GitHub Actions under Settings → Pages. Alternatively copy the contents of dist to a dedicated gh-pages branch and select its root as the Pages source.
- Netlify — import the repo, use Node 24, build with npm run build and set publish directory to dist.
- Vercel — import as Vite, use Node 24 and select dist as output with npm run build.

Use a top-level HTTPS tab that allows Bluetooth. Ordinary LAN HTTP is unsuitable. Test offline reload and recheck hardware after deployment.

[Protocols](docs/PROTOCOLS.md) · [Hardware checklist](docs/HARDWARE_TESTING.md) · [Architecture](docs/ARCHITECTURE.md) · [Notices](THIRD_PARTY_NOTICES.md)
