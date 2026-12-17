import { expect, test } from '@playwright/test';
import { openGame } from './game.ts';

// The 1440 × 1080 safe area fills this viewport. Button positions below are in CSS pixels.
test.use({ viewport: { width: 960, height: 720 } });

test('yandex: pause, resume and earn extra time after the portal releases the game', async ({
  page,
}) => {
  test.setTimeout(45_000);
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  const game = await openGame(page, 'yandex');
  await game.loaded();
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));

  const start = 'GameplayAPI.start';
  const stop = 'GameplayAPI.stop';
  const ad = 'showRewardedVideo';
  const events = async () =>
    (await game.sdkCalls()).filter((call) => [start, stop, ad, 'showFullscreenAdv'].includes(call));

  await game.tapCenter(); // Preloader.
  await page.clock.runFor(450);
  await page.mouse.click(480, 433); // Play.
  await page.clock.runFor(1000);
  expect(await events()).toEqual([start]);

  await page.mouse.click(73, 73); // Pause.
  await page.clock.runFor(400);
  expect(await events()).toEqual([start, stop]);
  await page.mouse.click(480, 293); // Resume.
  await page.clock.runFor(500);
  expect(await events()).toEqual([start, stop, start]);

  // Phaser smooths frame deltas and discards a single long jump. Advance in frames
  // below its 200 ms ceiling through the 20-second round and the result animation.
  for (let frame = 0; frame < 150; frame++) await page.clock.fastForward(150);
  expect(await events()).toEqual([start, stop, start, stop]);
  await game.tapCenter(); // Watch an ad for extra time.
  await page.evaluate(() => window.__sdkEvent?.('game_api_pause'));
  await game.tapCenter(); // Input must stay blocked even if the player double taps.
  await page.clock.runFor(1000); // The mock has opened, rewarded and closed the ad.
  expect(await events()).toEqual([start, stop, start, stop, ad]);

  await page.evaluate(() => window.__sdkEvent?.('game_api_resume'));
  await page.clock.runFor(600);
  expect(await events()).toEqual([start, stop, start, stop, ad, start]);
  expect(game.problems).toEqual([]);
});
