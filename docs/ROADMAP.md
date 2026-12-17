# Roadmap

What could come next for the template, what it does not do well yet, and what has not been
checked. Last reviewed on 2026-12-17.

Remove completed items and add newly discovered limitations.

## Waiting on dependencies

- **TypeScript 7.** The code already type-checks with TypeScript 7.0, but `typescript-eslint`
  (8.73) supports TypeScript below 6.1 only. Update both together once it supports 7.

## Ideas

### Game portals

- **More portals** — VK Play, GameDistribution, GamePush and others fit the same scheme: an
  adapter in `src/platform/<id>/`. See [Adding a platform](GUIDE.md#adding-a-platform).
- **Features of one portal** — reviews on Yandex Games (`feedback.canReview()`,
  `requestReview()`), achievements, more than one leaderboard. They are not in every portal, so
  they are optional parts of `IPlatform`, as `readScore()` and `writeScore()` are.
- **The ad countdown** — `AdShower` ("Ad in 3… 2… 1…") is not used by the demo: every portal
  may decide not to show the ad, and the countdown could end with no ad.

### Localization

- **A font for Chinese, Japanese and Korean** — these languages use a system font of the device
  now, so the look differs between devices, and titles are regular where that font has no bold.
  A subset of a CJK font with only the characters of the locale files, generated at build time,
  would look the same everywhere and stay small. Texts that come from players (names) would still
  need the system font.
- **Numbers inside texts** — `{count}` is inserted as is: "1234 bulles", not "1 234 bulles".
  `t()` could format number parameters for the language, as the HUD does with `formatNumber()`.
- **Locales on demand** — all eleven locale files ship in one bundle. A game with
  hundreds of texts would load the current language only, with a dynamic `import()`.

### Demo

- **Real sounds and music** — the demo audio is synthesized placeholders.

### Tooling and repository

- **A bundle size report** — the webpack setup had `build:analyze`; the Vite build has no
  replacement yet.
- **A playable demo** — a CI job that deploys `dist/web` to GitHub Pages, linked from the README.
- **Versions** — tags and a changelog, so a game made from the template can tell what has changed
  since it was created.
- **Verbose logs in production builds** — `#debug` shows runtime status and errors in
  any build, but `LogMng.debug()` and `info()` print only in dev builds. Turning them on with
  `#debug` would help to debug a portal draft; the open question is whether players should be
  able to do that.

## Known limitations

- **Late SDK.** After five seconds the game can start with web storage. An SDK that joins within
  30 seconds can receive events, show ads and apply the desktop field limit. It leaves the active
  language and storage alone. An unscoped web save cannot safely be assigned to an account.
- **Cloud conflicts.** The demo keeps the highest score and newest preferences. Games with
  purchases, inventories or multiple save slots need their own conflict policy. Cloud writes
  stop for the session after a failed or timed-out read or an unsupported save format.
  A device without a stable player ID has an in-memory mirror only.
- **Late rewards.** A timed-out promise cannot change its result. `RewardedButton` accepts
  a late confirmation only while its original offer remains open and current. Games with
  durable rewards need a way to reconcile payouts after the player leaves that screen.
- **The canvas can be larger than the full area.** On a screen wider or taller than the full area
  the canvas covers the whole window, and the part beyond the full area is rendered transparent.
  Phaser's `scale.max` cannot limit it: Phaser applies `max` both to the canvas size and to its
  CSS size, which stretches the picture on screens taller than 1080 CSS pixels.

## Not verified yet

The automated browser suite uses mock SDKs. Follow the [Yandex release checklist](YANDEX_RELEASE_CHECKLIST.md)
in the actual draft. The following still need manual verification for each release.

- Frame rate, touch targets, display cutouts, rotation with a popup open, keyboard and pointer
  recovery after switching apps, including iOS Safari and tablets.
- Real SDK behavior in a Yandex draft, CrazyGames developer tools and the Poki Inspector.
  Check loading, ad availability, delayed confirmations, guest and signed-in saves on two
  devices, the Yandex leaderboard and Poki level events.
- Fullscreen, embedded layouts and browser-specific behavior, including Firefox.
