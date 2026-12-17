import { expect, test } from '@playwright/test';
import { openGame } from './game.ts';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 250 } });

test('yandex: touch pause and resume in a short landscape window with a cutout', async ({
  page,
}) => {
  // Set the phone insets before Phaser measures the game container.
  await page.addInitScript(() => {
    document.addEventListener(
      'readystatechange',
      () => {
        const style = document.documentElement.style;
        style.setProperty('--safe-left', '48px');
        style.setProperty('--safe-right', '12px');
        style.setProperty('--safe-top', '14px');
        style.setProperty('--safe-bottom', '20px');
      },
      { once: true }
    );
  });
  await page.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  const game = await openGame(page, 'yandex');
  await game.loaded();
  await page.clock.pauseAt(new Date('2026-01-01T00:01:00Z'));

  expect(await page.locator('canvas').boundingBox()).toEqual({
    x: 48,
    y: 14,
    width: 784,
    height: 216,
  });

  // At 216 CSS pixels high, 1080 game pixels scale by 1/5. The 2400-wide world
  // is centered inside the wider canvas. Its left edge is at 48 + (784 - 480) / 2.
  const tap = (x: number, y: number) => page.touchscreen.tap(200 + x / 5, 14 + y / 5);
  const gameplay = async () =>
    (await game.sdkCalls()).filter((call) => call.startsWith('GameplayAPI.'));
  // Keep the frame delta below Phaser's 200 ms ceiling while advancing each transition.
  const advance = async (ms: number) => {
    for (let elapsed = 0; elapsed < ms; elapsed += 100) await page.clock.fastForward(100);
  };

  await tap(1200, 540); // Tap to start.
  await advance(500);
  await tap(1200, 650); // Play.
  await advance(1200);
  expect(await gameplay()).toEqual(['GameplayAPI.start']);

  await tap(110, 110); // Pause.
  await advance(500);
  expect(await gameplay()).toEqual(['GameplayAPI.start', 'GameplayAPI.stop']);

  await tap(1200, 440); // Resume.
  await advance(500);
  expect(await gameplay()).toEqual(['GameplayAPI.start', 'GameplayAPI.stop', 'GameplayAPI.start']);
  expect(game.problems).toEqual([]);
});
