This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Architecture

- `src/engine/` is a pure TypeScript game engine with no React imports. All game state lives in a single JSON-serializable `GameState` (persisted with AsyncStorage). Engine functions mutate it and write narrative lines with `say()`.
- Interactive choices are stored in `GameState.pending` as data and resolved by id through `defineHandler()` in `src/engine/prompts.ts`. Never put closures in state.
- Randomness must go through `src/engine/rng.ts` (seedable), never `Math.random`.
- Navigation is a deliberately tiny in-app stack (`src/ui/nav.tsx`) rather than Expo Router; the game is one home screen plus menus. Keep it that way unless the app outgrows it.
- UI actions call `store.act(fn)`; new log lines from the action are shown in a result popup.
- Paid features are entitlements in `src/engine/entitlements.ts` (catalog, bundles, gem packs). Gate engine behavior with `hasEntitlement()` (owned *and* switched on). Purchases are stubbed in `src/ui/purchases.ts`, rewarded ads in `src/ui/ads.ts`.
- Relationship closeness changes go through `bump()` so the Too Adorable floor applies.
- Money for activities goes through `spend()`: children living at home are paid for by household adults (`household.ts`). Pass `{ own: true }` for things a parent would never fund.
- Real-world laws live only in `src/engine/realworld.ts` (with `LAWS_AS_OF`); read laws through `laws(g)`, which applies regional overrides.
- Effort-based actions take an optional `perf` (0..1) mini-game score; map new ones in `src/engine/minigames.ts`.
- Run `npm test` (includes a 150-life fuzz test) and `npm run typecheck` before declaring a task done.

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
