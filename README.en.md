![Yandex Games template for Phaser 3.90, TypeScript and Vite](docs/images/cover.svg)

<p align="center">
  <a href="README.md">Русский</a> · <strong>English</strong>
  &nbsp; / &nbsp;
  <a href="#quick-start">Quick&nbsp;start</a> ·
  <a href="#build-for-yandex-games">Build&nbsp;for&nbsp;Yandex&nbsp;Games</a> ·
  <a href="docs/GUIDE.md">Developer&nbsp;guide</a> ·
  <a href="#moving-from-webpack">Moving&nbsp;from&nbsp;Webpack</a>
</p>

**A Phaser 3.90.0 starter for Yandex Games** with ads, cloud saves and menus in 11 languages.
Try the demo and pop as many orbs as you can in 20 seconds. At the end of the round the game
saves your best score and offers 10 extra seconds for watching a rewarded ad.

<p align="center">
  <img src="docs/images/en-menu.jpg" width="32%" alt="Main menu with language and settings controls">
  <img src="docs/images/game.jpg" width="32%" alt="A round with a timer, score and colorful orbs">
  <img src="docs/images/en-result.jpg" width="32%" alt="A new record and an offer to watch an ad for more time">
</p>

## Quick start

Install [Node.js](https://nodejs.org/) **22.12 or newer**. CI runs on Node.js 24.
Run all commands from the repository root.

```sh
git clone https://github.com/maxmonax/yagames-phaser-template.git my-game
cd my-game
npm ci
npm run dev
```

Open [localhost:9100](http://localhost:9100). Vite starts the web version with simulated ads.
You can also [jump straight into a round](http://localhost:9100/?scene=GameScene)
or [open diagnostics](http://localhost:9100/#debug) to inspect the frame rate, errors, SDK,
language, pauses, ads and save status.

In the local Vite web build, use `?ads=1` for a completed video, `?ads=skip` for a skip,
`?ads=none` for no inventory, `?ads=error` for an error or
[`?ads=slow`](http://localhost:9100/?ads=slow#debug) for a late opening.

## Build for Yandex Games

```sh
npm run build:yandex
npm run zip -- yandex
```

Upload **`dist/<name>-yandex-<version>.zip`** to your game draft. The archive has
`index.html` at its root. Vite adds `/sdk.js` only to the Yandex build. Packaging checks
asset paths, SDK scripts and the absence of the ad simulator. Before publishing, work through
the [draft release checklist](docs/YANDEX_RELEASE_CHECKLIST.md).

> [!TIP]
> To test with the SDK, run `npx @yandex-games/sdk-dev-proxy -p dist/yandex` after building.
> The Vite server started by `npm run dev:yandex` does not provide `/sdk.js`. If the SDK is
> unavailable, the game falls back to web mode without ads. [Testing the integration](docs/GUIDE.md#yandex-games)

### What the integration handles

| Feature | Behavior |
| --- | --- |
| Loading | The HTML loader appears before Phaser starts. The game calls `LoadingAPI.ready()` once the player can interact. A failed asset shows a retry button. |
| Pauses | SDK events, ads, focus loss and device rotation can overlap. Controls return when all pauses clear. |
| Ads | The button shows the ad label and bonus. The game grants the reward once after SDK confirmation and shows a retry countdown if no ad is available. |
| Saves | Each player has a separate local copy. When a cloud read fails, edits stay local. The next launch with a successful read merges preferences and keeps the best score. |
| Language | The menu and page title follow the player's choice or the SDK language. The demo includes 11 languages, including Turkish. |
| Leaderboard | To submit scores, create a descending numeric leaderboard and set [`Config.YANDEX_LEADERBOARD`](src/data/Config.ts) to its technical name. Leave it empty to disable submission. |

After five seconds waiting for the SDK, the game can start with local data. If the SDK
connects later, it receives the current game state. The language and storage stay in place
until the next launch.

See [`YandexPlatform.ts`](src/platform/yandex/YandexPlatform.ts) for the SDK calls and
[`GameScene.ts`](src/scenes/GameScene.ts) for an example of ads, saves and gameplay events in a round.

## Start your own game

In a fresh copy, run this once with your package name and game title.

```sh
npm run init -- my-game "My Game"
```

The command sets the package name, page title, save key and menu title in all languages.
It creates a README for your game and keeps the original instructions in `TEMPLATE.md` and `TEMPLATE.en.md`.

| What to change | Where to start |
| --- | --- |
| Game loop and rules | [`src/scenes/GameScene.ts`](src/scenes/GameScene.ts) and [`src/demo/`](src/demo/) |
| Screen size and orientation | [`src/data/Config.ts`](src/data/Config.ts) |
| Colors, buttons and background | [`src/gui/Theme.ts`](src/gui/Theme.ts) and [`src/styles/main.css`](src/styles/main.css) |
| Text and translations | [`src/locale/`](src/locale/), starting with [`en.ts`](src/locale/en.ts) |
| Player data | [`src/save/SaveData.ts`](src/save/SaveData.ts) |
| Graphics and sound | [`raw-assets/`](raw-assets/) and [`public/assets/`](public/assets/) |

[Replace the demo](docs/GUIDE.md#replacing-the-demo) · [Responsive layout](docs/GUIDE.md#screen-and-layout) · [Pack an atlas](docs/GUIDE.md#assets)

## Other platforms and checks

Each platform has its own build. All four share the same game scenes.

| Platform | Command | Output |
| --- | --- | --- |
| Yandex Games | `npm run build:yandex` | `dist/yandex/` |
| Web | `npm run build` | `dist/web/` |
| CrazyGames | `npm run build:crazygames` | `dist/crazygames/` |
| Poki | `npm run build:poki` | `dist/poki/` |

- `npm run check` verifies atlas types, TypeScript, lint, formatting and unit tests.
- `npm run build:all` builds all four versions. Then `npm run check:builds` checks that each one contains only its own adapter.
- `npm run test:e2e` opens the builds in Chromium with mock SDKs. Run `npx playwright install chromium` before the first test.

[All commands](docs/GUIDE.md#scripts) · [Project structure](docs/GUIDE.md#project-structure) · [Roadmap and known limitations](docs/ROADMAP.md)

## Moving from Webpack

The [previous version](https://github.com/maxmonax/yagames-phaser-template/tree/5845fbb9e283066505c1a706f240053cdd7ddaea)
kept the app in a nested folder. Open the **repository root** and run `npm ci`.
Builds now go into separate directories under `dist/` in place of the old `build/` folder.

| Previous command | Current command |
| --- | --- |
| `npm run dev:open` | `npm run dev -- --open` |
| `npm run build:prod` | `npm run build:yandex` |
| `npm run archive` | `npm run zip -- yandex` |
| `npm run build:archive` | Run `npm run build:yandex` followed by `npm run zip -- yandex` |

For an existing game, port your scenes and assets in a separate copy. Check how the game
reads existing saves and calls `YaGamesApi`. The new save format does not import old data
automatically. If your game uses `canReview()` or `requestReview()`, add those methods to the adapter.

---

[MIT](LICENSE) · [Phaser 3 template](https://github.com/maxmonax/phaser3-ts-template) · [Phaser 4 template](https://github.com/maxmonax/phaser4-ts-template)
