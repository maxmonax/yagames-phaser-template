import { expect, test } from '@playwright/test';
import { en } from '../src/locale/en.ts';
import { tr } from '../src/locale/tr.ts';
import { openGame } from './game.ts';

const ready = 'LoadingAPI.ready';

test('the first HTML frame protects input and offers reload even without the app script', async ({
  page,
}) => {
  const options = { missingEntry: true, nested: true };
  const game = await openGame(page, 'yandex', options);
  const retry = page.getByRole('button', { name: 'Reload' });
  await expect(retry).toBeVisible();
  expect(await game.sdkCalls()).not.toContain(ready);
  expect(
    await page.evaluate(() =>
      ['dragstart', 'selectstart', 'contextmenu', 'gesturestart'].every(
        (type) => !document.body.dispatchEvent(new Event(type, { cancelable: true, bubbles: true }))
      )
    )
  ).toBe(true);

  options.missingEntry = false;
  await retry.click();
  await game.loaded();
  expect((await game.sdkCalls()).filter((call) => call === ready)).toHaveLength(1);
});

test('a missing atlas shows a localized retry and never announces a broken scene', async ({
  page,
}) => {
  await page.addInitScript(() => {
    window.__sdkConfig = { lang: 'tr-TR' };
  });
  const options = { nested: true, missingAtlas: true };
  const game = await openGame(page, 'yandex', options);
  await expect(page.getByRole('alert')).toContainText(tr.load_error, { timeout: 12_000 });
  await expect(page).toHaveTitle(tr.menu_title);
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr');
  expect(await game.sdkCalls()).not.toContain(ready);
  expect(await page.evaluate(() => window.__gameEvents)).not.toContain('LOADED');

  options.missingAtlas = false;
  await page.getByRole('button', { name: tr.load_retry }).click();
  await game.loaded();
  await expect(page.locator('#startup')).toHaveCount(0);
  expect((await game.sdkCalls()).filter((call) => call === ready)).toHaveLength(1);
});

test('a stalled sdk.js cannot block the locally playable build', async ({ page }) => {
  const game = await openGame(page, 'yandex', { sdk: 'stalled', debug: true });
  await game.loaded();
  const panel = page.locator('.platform-panel');
  await expect(panel).toContainText('yandex → web · slow');
  await expect(panel).toContainText('Ready true');
  await game.tapCenter();
  expect(await game.sdkCalls()).toEqual([]);
  expect(game.problems).toEqual([]);
});

test('a late SDK resizes the live field, preserves the language and hears ready once', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1680, height: 600 });
  await page.addInitScript(() => {
    window.__sdkConfig = { lang: 'tr', initDelay: 7000 };
  });
  const game = await openGame(page, 'yandex', { debug: true, nested: true });
  await game.loaded();
  const panel = page.locator('.platform-panel');
  await expect(panel).toContainText('yandex → yandex · ready', { timeout: 10_000 });
  await expect.poll(async () => (await page.locator('canvas').boundingBox())?.width).toBe(1200);
  await expect(panel).toContainText('tr → en');
  await expect(page).toHaveTitle(en.menu_title);
  const calls = await game.sdkCalls();
  expect(calls.filter((call) => call === ready)).toHaveLength(1);
  expect(calls).not.toContain('getPlayer');
  expect(game.problems).toEqual([]);
});

test('a hanging cloud read times out without locking the first screen', async ({ page }) => {
  await page.addInitScript(() => {
    window.__sdkConfig = { read: 'blocked' };
  });
  const game = await openGame(page, 'yandex', { debug: true });
  await game.loaded();
  await expect(page.locator('.platform-panel')).toContainText('Save timeout');
  expect(await game.sdkCalls()).toContain(ready);
  expect(await game.sdkCalls()).not.toContain('setData');
});

test('a failed cloud read protects remote progress while a local language change survives', async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.addInitScript(() => {
    window.__sdkConfig = sessionStorage.getItem('online')
      ? { record: { version: 1, savedAt: 1, data: { best: 42, music: false, lang: 'ru' } } }
      : { read: 'failed' };
  });
  const game = await openGame(page, 'yandex', { debug: true });
  await game.loaded();
  await expect(page.locator('.platform-panel')).toContainText('Save failed');
  await game.tapCenter();
  await page.waitForTimeout(500);
  await page.mouse.click(572, 61); // Language picker.
  await page.waitForTimeout(550);
  await page.mouse.click(288, 158); // English.
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle(en.menu_title);
  await page.waitForFunction(() => {
    const key = Object.keys(localStorage).find((key) => key.endsWith(':yandex:user:test-player'));
    return key && JSON.parse(localStorage.getItem(key) ?? '{}').data?.lang === 'en';
  });
  expect(await game.sdkCalls()).not.toContain('setData');

  await page.evaluate(() => sessionStorage.setItem('online', 'true'));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await game.loaded();
  await expect(page.locator('.platform-panel')).toContainText('Save merged');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const saved = await page.evaluate(() => Object.values(window.__cloudWrite ?? {}));
  expect(saved).toMatchObject([{ version: 1, data: { best: 42, music: false, lang: 'en' } }]);
  expect(game.problems).toEqual([]);
});
