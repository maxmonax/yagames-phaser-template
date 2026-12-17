# Developer guide

Run the commands below from the repository root with [Node.js](https://nodejs.org) 22.12 or
newer. The CI workflow uses the version in [`.nvmrc`](../.nvmrc). A fresh checkout needs
`npm ci` once. Run `npm run dev` and open [localhost:9100](http://localhost:9100) to play the demo.

- **Set up a game** · [Starting a new game](#starting-a-new-game) · [Scripts](#scripts) · [Project structure](#project-structure)
- **Connect a portal** · [Platforms](#platforms) · [Yandex Games](#yandex-games) · [Ads](#ads) · [Saves](#saves)
- **Build scenes** · [Game flow](#game-flow) · [UI](#ui) · [Screen and layout](#screen-and-layout) · [Localization](#localization) · [Assets](#assets)
- **Test and ship** · [Development notes](#development-notes) · [Roadmap](#roadmap)

## Starting a new game

In a fresh copy, give your project a unique package name and a display title.

```sh
npm run init -- my-game "My Game"
```

This one-time command updates the package and lockfile, sets the version to `0.1.0`, and uses
the package name as `Config.SAVE.KEY`. The display title goes into `index.html` and the
`menu_title` field of every locale. You can translate those titles separately later.

The script keeps the original Russian and English READMEs as `TEMPLATE.md` and `TEMPLATE.en.md`,
creates a new `README.md` for the game, and removes the initialization script. This guide
stays in `docs/GUIDE.md`. The demo still runs.

### Replacing the demo

1. Replace the icons in [`public/assets/icons/`](../public/assets/icons/). Choose your
   [screen size and orientation](#screen-and-layout) in [`Config.ts`](../src/data/Config.ts)
   and set the colors in [`Theme.ts`](../src/gui/Theme.ts) and [`main.css`](../src/styles/main.css).
2. Follow [`GameScene.ts`](../src/scenes/GameScene.ts) through a round. Adapt the play, pause
   and result states to your game. Keep the calls that report gameplay and level attempts
   to the portal. Update [`MenuScene.ts`](../src/scenes/MenuScene.ts) to show your own
   instructions and scores.
3. When you no longer use the demo, remove its remaining files and references.
   - Remove `src/demo/` and `tests/demo/`.
   - Replace the `demo_*` entries in `src/locale/` with your own [translations](#localization).
   - If your game has no best score, remove `best` and update `parseSave()`, `mergeSaves()` and their tests.
   - Remove the `Pop`, `Tick` and `RoundEnd` aliases and load entries in `src/data/AudioData.ts`
     and their files in `public/assets/audio/`.
   - Remove `orb`, `orb-shine`, `ring` and `dot` from the source art. Repack the demo
     [atlas](#assets) and run `npm run gen:assets`.
4. Run `npm run check` to catch remaining references, then [test the builds](#development-notes).

## Stack

| Tool                                         | Version | Purpose                         |
| -------------------------------------------- | ------- | ------------------------------- |
| [Phaser](https://phaser.io)                  | 3.90.0  | Game engine                     |
| [TypeScript](https://www.typescriptlang.org) | 6.0     | Type-safe game code             |
| [Vite](https://vite.dev)                     | 8       | Dev server and production build |
| [ESLint](https://eslint.org)                 | 10      | Linting                         |
| [Prettier](https://prettier.io)              | 3       | Code formatting                 |
| [Vitest](https://vitest.dev)                 | 5       | Unit tests                      |
| [Playwright](https://playwright.dev)         | 1.65    | Browser tests of the builds     |

## Scripts

| Command                    | Description                                                                           |
| -------------------------- | ------------------------------------------------------------------------------------- |
| `npm run dev`              | Start the dev server (web platform)                                                   |
| `npm run dev:<platform>`   | Start Vite with a portal adapter (`dev:yandex`, `dev:crazygames`, `dev:poki`)         |
| `npm run build`            | Type-check and build the web version into `dist/web/`                                 |
| `npm run build:<platform>` | Build for a platform into `dist/<platform>/`                                          |
| `npm run build:all`        | Build every platform                                                                  |
| `npm run check:builds`     | Validate all platform builds (`-- yandex` to check just one)                          |
| `npm run zip`              | Validate and pack existing builds in `dist/`                                          |
| `npm run zip -- yandex`    | Validate and pack only `dist/yandex/` after running `npm run build:yandex`            |
| `npm run preview`          | Serve the web build locally (`-- --mode <platform>` for others)                       |
| `npm run check`            | Atlas types, type-check, lint, formatting check and unit tests                        |
| `npm run typecheck`        | TypeScript type checking                                                              |
| `npm run lint`             | Run ESLint (`lint:fix` to auto-fix)                                                   |
| `npm run format`           | Format with Prettier (`format:check` to only check)                                   |
| `npm test`                 | Run unit tests (`test:watch` for watch mode)                                          |
| `npm run test:e2e`         | Start every build from `dist/` in a headless browser (run `build:all` first)          |
| `npm run gen:assets`       | Regenerate the atlas frame types after changing an atlas                              |
| `npm run init`             | Set up a fresh copy as described in [Starting a new game](#starting-a-new-game)       |

## Project structure

```
├── index.html           # Page shell, entry point for Vite
├── public/assets/       # Game assets, copied to the build as is
│   ├── atlases/         # Texture atlases (png + json)
│   ├── audio/
│   ├── icons/
│   └── images/
├── raw-assets/          # Source SVGs for the demo atlas
├── src/
│   ├── entry.ts         # Starts the HTML loader and imports the game
│   ├── index.ts         # Loads platform, fonts, saves, language and game config
│   ├── scenes/          # Boot, Preloader, Menu, Game, Popup, Transition
│   ├── gui/             # Theme, buttons, popups, curtain and rewarded offers
│   ├── demo/            # Demo round to replace with your game
│   ├── platform/        # Game portal adapters (web, Yandex Games, CrazyGames, Poki)
│   ├── ads/             # Ads for the game code
│   ├── save/            # Saved game state
│   ├── pause/           # Pause with reasons (ad, rotate overlay, hidden tab, portal)
│   ├── audio/           # Audio manager, saved sound switches
│   ├── locale/          # Translations (11 languages)
│   ├── events/          # Event bus and bridge to the host page
│   ├── scaling/         # Visible area, camera centering, orientation overlay
│   ├── data/            # Config, URL params, audio list, atlas frame types
│   ├── utils/           # Logging, math, state machines, promises, font loading
│   ├── debug/           # Frame rate, platform diagnostics and errors
│   └── styles/          # Page CSS, the background of every scene
├── scripts/             # ZIP packing, release checks, atlas types, init
├── tests/               # Unit tests
├── e2e/                 # Browser tests of the builds
├── docs/                # Developer guide, roadmap and release checklist
├── AGENTS.md            # Rules and recipes for coding agents
└── vite.config.ts       # Build and test configuration
```

## Game flow

[`src/entry.ts`](../src/entry.ts) starts the HTML loader before importing Phaser.
The page shows loading progress and offers a localized retry if the game module or a required
asset fails to load. Retry reloads the page. A failed startup never reports ready.

[`src/index.ts`](../src/index.ts) initializes the platform and fonts in parallel, loads saves,
applies sound settings, selects the language and starts Phaser. `@/` resolves to `src/`.
Import Phaser in every module that uses it with `import * as Phaser from 'phaser'`.
ESLint flags references to a global `Phaser` object.

- **Boot → Preloader → Menu → Game.** The preloader loads the atlases and audio. The game
  reports ready once the first interactive screen has rendered and any startup pause has
  cleared. By default that screen asks for a tap so the menu can play music. Set `Config.PRELOADER.TAP_TO_START` to `false`
  to skip the prompt.
- **Scene changes.** Register scenes in `SceneNames` and in the scene list in `src/index.ts`,
  before `PopupScene` and `TransitionScene`. Call `TransitionScene.change(this, SceneNames.GameScene)`
  for a curtain transition.
- **Scene lifetime.** Extend [`BaseScene`](../src/scenes/BaseScene.ts). Phaser reuses scene
  instances, so reset state in `create()`. The scene releases anchors and callbacks registered
  with `registerResize()` and `registerLangChange()` on shutdown. Both `this.wait(ms)` and
  `this.tween(config)` use the scene clock and stop during a pause.
- **Round states.** `GameScene` uses `FSM` to switch between play, pause and results.
  `StackFSM` is available for nested states. The demo gives players 20 seconds to pop orbs
  and offers one 10-second extension for a rewarded ad. Change these values in
  `src/demo/roundConfig.ts`.
- **Pauses.** [`PauseMng`](../src/pause/PauseMng.ts) tracks ads, portal requests, hidden tabs,
  loss of focus and rotation separately. After loading, a pause clears held keys and pointers
  and suspends input and the game loop until all reasons clear. Focus, a tap or a keypress
  clears a blur pause. During loading the loop keeps running behind the rotation prompt.
  Use a [scene pause](#popups) to keep pause menu buttons responsive.

## Platforms

| Platform     | Build                      | Language                          | Saves                           | Ads                     |
| ------------ | -------------------------- | --------------------------------- | ------------------------------- | ----------------------- |
| Web          | `npm run build`            | browser                           | `localStorage`                  | none (simulated in dev) |
| Yandex Games | `npm run build:yandex`     | `environment.i18n.lang`, fallback | player data, SDK safe storage   | fullscreen, rewarded    |
| CrazyGames   | `npm run build:crazygames` | `user.systemInfo.locale`          | `SDK.data`, `localStorage`      | midgame, rewarded       |
| Poki         | `npm run build:poki`       | `getLanguage()`                   | `localStorage` (synced by Poki) | commercial, rewarded    |

[`vite.config.ts`](../vite.config.ts) selects the platform at build time. For example,
`vite build --mode yandex` inserts the Yandex SDK script into `index.html` and sets
`import.meta.env.VITE_PLATFORM`. [`createPlatform()`](../src/platform/createPlatform.ts)
imports the selected adapter dynamically. Vite removes the other portal adapters from the
bundle. `npm run check:builds` checks the resulting JavaScript for SDK globals.

The portal serves its own SDK. If the script is unavailable or initialization fails,
[`PlatformMng`](../src/platform/PlatformMng.ts) logs the error and falls back to web mode
with ads disabled. Poki handles an initialization rejection separately.

The game waits up to five seconds for the SDK before starting in web mode. The full
30-second initialization deadline covers the adapter import, the asynchronous Yandex
`/sdk.js` script and the SDK handshake. A late SDK can still handle ads, receive current
loading, gameplay, level and score information, and apply the desktop field limit. It leaves
the chosen language and save storage in place for this session.

### Reporting gameplay

Call the following methods at the corresponding points in your scenes. The demo shows the
order in `PreloaderScene` and `GameScene`.

```ts
// Once the first interactive frame is visible
PlatformMng.loadingFinished();

// Start one level attempt and hand control to the player
PlatformMng.levelStart(3);
PlatformMng.gameplayStart();

// When leaving gameplay, including opening a pause menu
PlatformMng.gameplayStop();

// Only when the attempt ends. Pass false when leaving for the menu.
PlatformMng.levelEnd(won);
```

After closing the pause menu, call `gameplayStart()` again to continue the same attempt.
`PlatformMng` suppresses duplicate events and reports gameplay only while the player has control.
An ad, a hidden tab or the rotate overlay temporarily stops gameplay. On `game_api_pause` and
`game_api_resume`, the Yandex SDK manages its own `GameplayAPI` calls. The adapter's
`pauseStopsGameplay` flag prevents duplicate calls.

### Yandex Games

```sh
npm run build:yandex
npm run zip -- yandex
```

The ZIP command checks the build before packing it. Use `npm run check:builds -- yandex`
for the same validation without a ZIP. Follow the [release checklist](YANDEX_RELEASE_CHECKLIST.md)
when testing `dist/<name>-yandex-<version>.zip` in a draft. The build requests
`/sdk.js` from the host. A plain Vite server lacks that script, so `npm run dev:yandex`
exercises the web fallback. To try the SDK locally, serve the built directory with the
[Yandex development proxy](https://yandex.ru/dev/games/doc/ru/concepts/local-launch).

```sh
npx @yandex-games/sdk-dev-proxy -p dist/yandex
```

The [Yandex adapter](../src/platform/yandex/YandexPlatform.ts) handles several details for you.

- **Loading.** The game calls `LoadingAPI.ready()` through `PlatformMng` after the first
  interactive frame.
- **Language.** The adapter reads `environment.i18n.lang`. If the game lacks a translation for
  Belarusian, Kazakh, Ukrainian or Uzbek, the fallback is Russian. Other unsupported languages
  fall back to English.
- **Desktop layout.** The longer side of the game field spans at most twice its shorter side.
  The page background fills any space outside the centered field.
- **Storage.** The adapter first tries player data, then the SDK's safe storage. See [Saves](#saves).
- **Leaderboard.** To enable score submission, create a numeric leaderboard sorted in descending
  order in the portal console and copy its technical name into `Config.YANDEX_LEADERBOARD`.
  An empty name disables it. `PlatformMng.reportScore()` syncs improvements when the player
  has access to the leaderboard. The demo offers the saved best score on entering the game
  and reports new records at the end of a round.

### Web, CrazyGames and Poki

- **Web.** `npm run dev` shows a simulated ad overlay. The production web build runs without ads.
- **CrazyGames.** Run `npm run dev:crazygames` on localhost to see the SDK's local ad overlay.
  Enable **Progress Save** for the game to use `SDK.data`. Otherwise progress stays in
  `localStorage`. The portal's mute setting takes precedence over the player's in-game toggles.
  Between levels, choose either a midgame ad or an offer to watch an ad for extra play time.
- **Poki.** Test `dist/poki/` with the [Poki Inspector](https://developers.poki.com/guide/inspector).
  Signal commercial breaks between rounds and report level attempts with `levelStart()` and
  `levelEnd()`. The adapter translates them to `measure('level', level, action)`. If
  `PokiSDK.init()` rejects, the adapter keeps sending events and disables ads.

### Ads

Use [`AdMng`](../src/ads/AdMng.ts) for all ad requests. `isAvailable()` indicates platform
support. Only present an offer when `isRewardedReady()` is true. The demo uses
[`RewardedButton`](../src/gui/RewardedButton.ts) for the localized ad label, retry countdown
and one-time payout. Call `cancel()` when closing the offer.

```ts
// At a natural break between rounds
await AdMng.showInterstitial();

// In a custom button's click handler
if (AdMng.isRewardedReady()) {
  const outcome = await AdMng.requestRewarded();
  if (outcome === 'earned') giveReward();
}
```

- **Outcomes.** `requestRewarded()` returns `earned`, `skipped`, `unavailable`, `busy`,
  `timeout` or `error`. The boolean wrapper `showRewarded()` returns true only for `earned`.
  `AdMng.status()` exposes `busy`, `rewardedReady`, `retryMs` and `lastRewarded`.
- **Pauses.** A request stops play. Audio stops when the ad starts, or on request for Poki.
  Play resumes after all pauses clear, including any overlapping late ad.
- **Timeouts.** The SDK has 5 seconds to open an interstitial and 15 seconds to open a rewarded
  video. An open ad has a 180-second safety timeout. A rewarded request that times out,
  fails or finds no ad starts a 60-second retry window. Skipping an ad gives no reward.
- **Late confirmation.** Pass an optional `onLateEarned` callback to either rewarded method to
  handle a confirmed reward after timeout. It applies only to the latest requested offer.
  Check that its screen and reward still belong to the same round before granting it.
- **Frequency.** `Config.ADS` sets a 60-second interval after loading and between interstitials.
  A played rewarded ad restarts it. The demo also skips the next break after a reward.
  Portals can impose additional limits. Poki manages its own interval.

In the web dev server, test `?ads=1` (watch), `?ads=skip`, `?ads=none` (no fill), `?ads=error`
and `?ads=slow` (delayed start). The simulator is absent from production builds.

### Saves

[`SaveMng`](../src/save/SaveMng.ts) batches writes one second after the last edit.
`SaveMng.flush()` requests an immediate write on `pagehide` and when the page becomes hidden.
Network completion can outlive that call.

```ts
if (score > SaveMng.get('best')) {
  SaveMng.set('best', score);
  void PlatformMng.reportScore(score);
}
```

Keep `Config.SAVE.KEY` unique and stable across releases. Yandex uses player data with a
local mirror scoped to the player ID and sign-in state. Without a stable ID the mirror
lives in memory. An unavailable player falls back to SDK safe storage, then browser storage.
Web saves and guest mirrors never automatically transfer to another account.

- **Read.** Storage setup and the cloud read each have a five-second timeout. The game reads
  old plain records and writes `{ version: 1, savedAt, data }`. A failed, late or incompatible
  read disables cloud writes for the session. A newer save format stays untouched.
- **Merge.** [`mergeSaves()`](../src/save/SaveData.ts) keeps the highest score and newest
  preferences. The cloud wins timestamp ties for preferences. Adapt this policy when adding
  progress fields, along with their type, defaults and validation in `parseSave()`.
- **Write.** The mirror updates independently of cloud requests. Only one upload runs at a time.
  Regular uploads and retries are at least six seconds apart. A flush bypasses the interval.
  Inspect `SaveMng.diagnostics` for the read status, pending work, last attempt and last error.

### Adding a platform

1. Implement [`IPlatform`](../src/platform/IPlatform.ts) under `src/platform/<id>/`. Keep
   SDK globals inside that directory.
2. Add the ID and SDK URL to [`PLATFORMS`](../src/platform/platforms.ts). Load the adapter
   with a dynamic import in `createPlatform()`.
3. Add development and build scripts to `package.json`, include the build in `build:all`,
   and add the SDK global to `SDK_GLOBALS` in [`release.ts`](../scripts/release.ts).
4. Add a mock under `e2e/mocks/` and the expected calls to [`boot.spec.ts`](../e2e/boot.spec.ts).
   Run the [build and browser checks](#build-and-browser-checks).

## UI

[`Theme.ts`](../src/gui/Theme.ts) defines the palette, button skins, text styles and sizes.
The game tints white icons in code and draws rounded shapes once into reusable textures via
`src/gui/shapes.ts`. The transparent canvas lets [`main.css`](../src/styles/main.css) provide
the background for every scene.

### Buttons

```ts
// Pin the pause button to a visible corner.
const btnPause = iconButton(this, 'icons/pause', this.onPauseClick, this);
this.add.existing(btnPause);
this.anchor(btnPause, { left: 110, top: 110 });

// Long captions scale down to fit the button.
const btnPlay = textButton(this, this.t('btn_play'), this.onPlayBtnClick, this, {
  width: 580,
  skin: Theme.skin.primary,
  icon: 'icons/play',
});
this.add.existing(btnPlay.setPosition(Config.GW_HALF, Config.GH_HALF));
```

`ToggleButton` is an on/off switch. `LangButton` opens the language picker. See
[`buttons.ts`](../src/gui/buttons.ts) for the available button options.

### Popups

`PopupScene` stacks popups above the game, blocks input to the scene beneath them and keeps
running while the caller is paused. Await the result to decide which scene to resume.

```ts
this.scene.pause();
const answer = await PopupScene.open(this, PausePopup);
if (answer === 'menu') {
  TransitionScene.change(this, SceneNames.MenuScene);
} else {
  this.scene.resume();
}
```

To make a popup, extend `Popup<Result>`, add objects to `this.content` and call
`this.close(result)` to return the result. `allowDismiss(result)` adds a close button and
allows a tap outside the panel to close it. Oversized panels scale down to fit the screen.

## Screen and layout

[`Config.ts`](../src/data/Config.ts) defines two centered rectangles in world coordinates.

| Area      | Size                                   | Meaning                                                |
| --------- | -------------------------------------- | ------------------------------------------------------ |
| Full area | `GW` × `GH`, 2400×1080 (20:9)          | Use for the full extent of backgrounds.                |
| Safe area | `GW_SAFE` × `GH_SAFE`, 1440×1080 (4:3) | Keep gameplay and essential controls inside it.        |

`Phaser.Scale.EXPAND` keeps the safe area visible and expands the canvas to fill the available
space. These examples use the default landscape settings without portal-specific limits.

| Window         | Canvas    | On screen                                        |
| -------------- | --------- | ------------------------------------------------ |
| 4:3            | 1440×1080 | the safe area                                    |
| 16:9           | 1920×1080 | the safe area and 240 px on each side            |
| 20:9           | 2400×1080 | the full area                                    |
| 21:9           | 2520×1080 | the full area, the page background at the sides  |
| a square       | 1440×1440 | the safe area, the page background above, below  |

`CenterCameraPlugin` keeps the camera centered on `Config.GW_HALF, Config.GH_HALF`.
Pin edge controls with `this.anchor(obj, { right: 110, top: 110 })`. Anchors stay within
the full area, even on wider displays. Use `Viewport.screen` for a shade covering the entire
canvas. CSS reserves the device’s `safe-area-inset-*` around the canvas and rotation prompt.
On Yandex desktops, `limitFieldAspect()` caps the field at 2:1 even if the SDK arrives late.

### Choosing dimensions

Choose a resolution that balances image detail and texture memory. In landscape the default
1080-pixel height can be reduced to 720 for smaller atlases. These settings illustrate three
layouts.

| Orientation   | Safe area | Full area | Layout                                        |
| ------------- | --------- | --------- | --------------------------------------------- |
| `'landscape'` | 1440×1080 | 2400×1080 | 4:3 tablet through 20:9 phone                 |
| `'portrait'`  | 646×1400  | 1050×1400 | Tall phone through 3:4 tablet                 |
| `'any'`       | 1080×1080 | As needed | Use `Viewport.isPortrait` to adapt the layout |

Set `GW_SAFE`, `GH_SAFE`, `GW`, `GH` and `Config.ORIENTATION` together. A value of
`GH > GH_SAFE` leaves room for taller phones to show more of the world. Enable
`Config.PRELOADER.DRAW_DEBUG_BORDER` to shade the two areas in the preloader.

Phones and tablets in the wrong orientation show a rotation prompt. Desktop windows
can take any shape. In the demo the menu follows the center, translated labels fit the
safe area and the round HUD moves below the pause button on narrow screens.

### Scrolling levels

When controlling the camera yourself, set `this.centerCamera.enabled = false` in
`create()` and keep fixed controls in a separate scene. `startFollow()` updates the camera position
every frame, so a camera that follows a target needs no extra setup.

## Localization

The eleven [locale files](../src/locale/) cover English, Russian, German, French, Spanish,
Brazilian Portuguese, Italian, Turkish, Japanese, Korean and Simplified Chinese. Define each key in
[`en.ts`](../src/locale/en.ts) first. TypeScript then requires a translation in the other
ten files. Unit tests check keys, parameter names and the number of plural forms.

```ts
this.t('demo_best', { count: 5 }); // 'Best: 5 orbs'
LocaleMng.getInstance().formatNumber(1234567); // '1,234,567' or '1 234 567'
this.registerLangChange(this.updateTexts); // texts follow the language switch
```

A saved choice takes precedence over the portal's preferred languages, followed by browser
languages and finally English. The Yandex adapter includes its own fallback in that list.
`detectLang()` matches the base tag, so Portuguese variants use Brazilian Portuguese and
Chinese variants use Simplified Chinese. The page follows language changes through its
`lang` attribute and `document.title`, which takes its value from `menu_title`.

Use `this.registerLangChange(this.updateTexts)` in a scene and `updateTexts()` in a popup.
Call `fitText(text, maxWidth)` on labels that may grow after translation. Text buttons
already fit their captions automatically.

### Parameters and plural forms

`{name}` inserts the value of the parameter `name`. A separate block such as
`{count|orb|orbs}` selects a word using `Intl.PluralRules`. To show both the number and
the word, write `{count} {count|orb|orbs}`.

| Language                             | Forms              | Example                       |
| ------------------------------------ | ------------------ | ----------------------------- |
| English, German                      | `one\|other`       | `{count\|orb\|orbs}`          |
| Russian                              | `one\|few\|many`   | `{count\|шар\|шара\|шаров}`   |
| French, Spanish, Portuguese, Italian | `one\|many\|other` | `{count\|bulle\|bulles}`      |
| Japanese, Korean, Chinese            | none               | `{count}個`                    |

When a category lacks a form, the last form in the block is reused. For instance, the
two French forms above cover the singular and both plural categories. Plain parameters
are inserted as strings. Use `formatNumber()` when a display value needs digit grouping.

### Adding a language

1. Add the language code and native name to `LANGS` and `LANG_NAMES` in
   [`LocaleKeys.ts`](../src/locale/LocaleKeys.ts).
2. Add a locale file and register it in `LOCALES` in [`LocaleMng.ts`](../src/locale/LocaleMng.ts).
3. Check font coverage. Extra Fontsource subsets such as `vietnamese`
   need CSS imports in `src/index.ts` and a representative character in `SAMPLE_TEXT`
   in [`FontLoader.ts`](../src/utils/FontLoader.ts). Right-to-left languages such as
   Arabic and Hebrew also need a mirrored layout.
4. Run `npm test` and switch languages in the demo to check labels, buttons and popups.

## Assets

Vite copies `public/` into each build unchanged. Keep editable art in `raw-assets/` so
the player downloads only the packed resources.

### Atlases

Pack the sprites with [TexturePacker](https://www.codeandweb.com/texturepacker) or
[Free Texture Packer](https://free-tex-packer.com) in a Phaser JSON format. Put the PNG
and JSON files under [`public/assets/atlases/`](../public/assets/atlases/) with matching
base names. Use one image per atlas.

Run `npm run gen:assets` after repacking. This regenerates [`Assets.ts`](../src/data/Assets.ts)
with the atlas list and typed frame names. `PreloaderScene` loads each atlas at startup.
TypeScript flags unknown frame names wherever the game uses `AtlasFrame`.

The demo source SVGs live in [`raw-assets/atlas/`](../raw-assets/atlas/). White 120 px
icons accept a tint from the theme.

### Audio

Put sound files in `public/assets/audio/` and register each alias and file in
[`AudioData.ts`](../src/data/AudioData.ts). Set `maxInstances` to limit overlapping effects.
The demo uses synthesized sounds and a placeholder music loop.

```ts
AudioMng.playSfx(AudioAlias.Click);
AudioMng.playMusic(AudioAlias.Music, { volume: 0.5, fadeDuration: 800 });
AudioMng.duckMusic({ volume: 0.3, hold: 1200 });
```

[`AudioMng`](../src/audio/AudioMng.ts) belongs to the game, so music, fades and crossfades
can continue across scene transitions. It manages separate music and effects volumes, plus
mute requests from the shell, pauses and the platform. `AudioSettings` persists the player's
music and effects switches between sessions.

### Fonts

The game bundles Ubuntu's Latin, Latin Extended and Cyrillic subsets. Japanese, Korean and
Chinese use device fonts. To change the bundled face, install a
[Fontsource](https://fontsource.org) package and import the CSS for each subset and weight in `src/index.ts`. Update `Config.FONT` and
`Config.FONT_WEIGHTS` in `src/data/Config.ts`. Startup waits up to three seconds for the
fonts before continuing with fallback faces.

## Development notes

### Debugging

- Open [localhost:9100/#debug](http://localhost:9100/#debug) to inspect FPS, SDK, pause, ad and
  save status alongside on-screen errors. The panel works in portal drafts too. `LogMng` prints warnings and errors
  in every build. Verbose messages are available in development with `#debug`.
- Open [localhost:9100/?scene=GameScene](http://localhost:9100/?scene=GameScene) to skip
  the menu in a development build. The preloader still loads game assets first.
- See [`AGENTS.md`](../AGENTS.md) for project conventions and common changes.

### Host page events

The host page can send and receive custom events on `window`. Register the listener before
startup to receive the game's `LOADED` event.

```js
window.addEventListener('gameEvent', (event) => {
  if (event.detail.type === 'LOADED') {
    window.dispatchEvent(new CustomEvent('shellEvent', { detail: { type: 'MUTE', muted: true } }));
  }
});
```

[`ShellBridge`](../src/events/ShellBridge.ts) accepts incoming event types listed in
`ShellInEvent` and ignores other types. Send `muted: false` to release the host's mute request.

### Build and browser checks

```sh
npm run check
npm run build:all
npm run check:builds
npx playwright install chromium
npm run test:e2e
```

The Chromium installation is only needed on the first run or after a browser version change.
`npm run check` verifies generated atlas types, TypeScript, lint, formatting and unit tests.
The browser suite opens each build with [mock SDKs](../e2e/mocks/) and checks startup,
loading events and layout. The Yandex tests also cover an unavailable or late SDK, failed
asset loads and retry, cloud recovery, overlapping ad pauses and touch input in a short window.
When replacing the demo, update the round and button positions in `e2e/ads.spec.ts` and
`e2e/mobile.spec.ts`, and the language picker, atlas and save fields in `e2e/yandex.spec.ts`.
Test the actual SDK and ad behavior separately in the target portal.

### Deployment

Serve `dist/web/` as a static site or choose the appropriate `dist/<platform>/` directory
for a game portal. Game assets use relative paths, so the build can live in a subfolder.
The portal SDK URL remains specific to its host. `npm run zip` validates each existing build
and packs it as `dist/<name>-<platform>-<version>.zip` with `index.html` at the root.

[`scripts/release.ts`](../scripts/release.ts) checks SDK isolation, relative paths, required
assets and development markers. For Yandex it also checks the asynchronous SDK tag and
scans page text and source translations for platform mentions. Check images, generated text
and actual SDK behavior in a draft using the [release checklist](YANDEX_RELEASE_CHECKLIST.md).

## Roadmap

See [ROADMAP.md](ROADMAP.md) for planned improvements, known limitations and checks that
still need a real device or portal.

## License

[MIT](../LICENSE)
