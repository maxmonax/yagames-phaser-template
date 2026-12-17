# Yandex Games release checklist

Use this list for each release. Record the version, ZIP, draft URL, devices and results in
your release notes. Keep a separate list of checks still waiting for a real device or SDK.

## Build the upload

Run from the repository root with Node.js 22.12 or newer.

```sh
npm ci
npm run check
npm run build:yandex
npm run zip -- yandex
```

- [ ] Upload the newly created `dist/<name>-yandex-<version>.zip`. Check the reported file
      count and compressed and unpacked sizes against the current console limits.
      After a failed check, rebuild before using any older ZIP left in `dist/`.
- [ ] To repeat the checks without writing a ZIP, run `npm run check:builds -- yandex`.
      Both commands check the root `index.html`, the asynchronous `/sdk.js` tag,
      SDK isolation, development markers, relative asset references, atlases and audio.
      Review names and credits in the actual game too. The checks for platform mentions
      cover HTML text and the current locale dictionaries. Images and generated text need
      a visual check.
- [ ] For the complete browser suite, run `npm run build:all`, `npm run check:builds`
      and `npm run test:e2e`. Install Chromium once with `npx playwright install chromium`.
      Browser tests use mock SDKs. Repeat the checks below in the real draft.

## Prepare the console entry

- [ ] Compare the languages printed from `src/locale` with the console selection. List
      only supported translations you have actually checked. A fallback to English
      does not count as a translation. Check Turkish characters such as ı, İ, ğ and ş.
- [ ] Match the game name in the page title, menu, loading screen, store listing and
      promotional materials for each language. Check the age rating, controls, screen
      orientation, screenshots, video, asset rights and any required disclosures.
- [ ] Enable cloud saves in the draft when using player data. Give the game its own
      `Config.SAVE.KEY` and keep that key stable across updates.
- [ ] If using leaderboards, create a descending numeric leaderboard and match its
      technical name to `Config.YANDEX_LEADERBOARD`. Leave the setting empty to opt out.
      Confirm monetization and the ad formats you intend to use in the console.

## Exercise loading and recovery

- [ ] Open the uploaded draft with the platform's [SDK diagnostics](https://yandex.ru/dev/games/doc/ru/requirements/1/19)
      (`debug-mode=16`). Use the game's `#debug` overlay to compare local SDK state
      with the portal panel. Check console and network errors with a cold cache.
- [ ] Throttle the network. The HTML loading screen should appear while the SDK and
      game download. Test a stalled SDK request, a late reply and a missing SDK.
      The game must still start, keep the selected language stable and avoid replaying
      duplicate loading or gameplay events.
- [ ] Block a required atlas on a test build. Check the localized error, no Game Ready
      signal and a working retry after unblocking it. On success, expect exactly one
      `LoadingAPI.ready()` when the first interactive screen is visible.
- [ ] Start with cleared language preferences in a browser whose language differs from
      the SDK. Check the automatic choice, then change languages and reload. Check the
      title, buttons, plural forms and longest translations, including the error screen.

## Play a full round on desktop and phone

- [ ] Use a real Android phone and iPhone as well as a desktop browser. Try a short
      landscape iframe, a narrow window and an ultrawide display. Check rotations,
      safe areas around cutouts, reachable buttons and the desktop 2:1 field limit.
- [ ] From the first loading frame, test long presses, rapid taps, two fingers, image
      dragging, right-click and pull-to-refresh. Check that the page stays in place,
      no browser menu or text selection appears, and one tap triggers one action.
- [ ] Watch gameplay start when the player gains control and stop in menus, pauses
      and results. Hold a control while switching tabs, losing focus, locking the phone
      and rotating. Check that sound and timers stop, no input stays held, and clearing
      one pause reason cannot override another. Respect the player's mute setting.
- [ ] Earn a record, change audio settings and reload immediately. Repeat as a guest
      and a signed-in player. On a second device check that an older save cannot erase
      newer progress. Interrupt the network, play locally and reconnect. Verify the
      game's merge policy, including saves from the previous release.
- [ ] If enabled, test a first score, an improvement and a worse result. Confirm the
      record in the portal and check that a guest can keep playing.

## Exercise ad outcomes

- [ ] In `npm run dev`, exercise `?ads=1`, `?ads=skip`, `?ads=none`, `?ads=error` and
      `?ads=slow`. Verify that the production build never shows the simulator.
- [ ] In the draft, trigger interstitials only at natural breaks. Check a real ad,
      a declined request and a return from the background during playback. Sound
      and gameplay should stop during the ad and resume only when all pauses clear.
- [ ] Check that the rewarded offer clearly identifies the ad and the reward. A deliberate
      tap should start at most one request. Confirm one reward after SDK confirmation,
      none on a skip or error, and a useful retry state after no fill. A late response
      must not start a second request or duplicate the reward.
- [ ] Record unavailable ad inventory separately from a successful playback test.
      Disable diagnostics and replay the final draft before submission.
