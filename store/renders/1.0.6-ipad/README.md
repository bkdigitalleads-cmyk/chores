# 1.0.6: the app on iPad

The sheets here are the app's real screens, run in a browser with the native modules stood in, at iPad sizes. They were made to check the iPad layout before any iPad was at hand. They are not App Store screenshots.

- `before-after-ipad-portrait.jpg`: the 1.0.5 code and 1.0.6 at an iPad's width.
- `ipad-portrait-834x1210.jpg`, `ipad-landscape-1210x834.jpg`, `ipad-narrow-window-507x1210.jpg`: fourteen screens each (the upgrade screen, setup, picking chores, the one question, Today, a new chore, Areas, an area, adding an area, its chores, Chart, adding a person, Settings, and an empty Today in dark).

How they were made (files in `harness/`, ending in .txt so the type check and the bundler leave them alone):

1. A scratch copy of the repo (not the repo itself), `npm ci`, then `npm install react-dom@19.2.3 react-native-web@~0.21.0 @expo/metro-runtime@~57.0.9 sql.js`.
2. `metro.config.js` at the copy's root; `sqlite.ts`, `rnpurchases.ts` and `proxy.js` in `mocks/`; `sql-wasm.js` and `sql-wasm.wasm` from `node_modules/sql.js/dist` in `public/`.
3. In the copy only: in src/purchases.ts change `if (!apiKey || Platform.OS !== 'ios') return;` to `if (!apiKey) return;`; make `DEVICE_NAME` in src/components.tsx also say iPad when `globalThis.__PAD` is set; add `"web": { "bundler": "metro", "output": "single" }` to app.json.
4. `npx expo export --platform web --output-dir dist`, copy `public/*` into `dist`, serve `dist` on port 8140, then `NPMG=$(npm root -g) node shoot.js <tag> [sizes]` (Playwright with the installed Chrome). The clock is fixed.

What it is and is not:

- The database is the real src/db.ts on SQLite compiled to wasm. It starts empty; the script goes through first launch (three areas, eleven chores) to fill it.
- Prices are the live ones (Yearly $29.99, Weekly $4.99, Lifetime $59.99).
- A browser shows every sheet full window. It does not show how iOS presents a page sheet or a form sheet on an iPad, turning the device, the keyboard or the share sheet. Those need a real iPad.
- Text is forced to Inter, which runs a little wider than Apple's system font. The version line in Settings is not app.json's in the browser.
