import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { YandexPlatform } from '@/platform/yandex/YandexPlatform';

async function openPlayer(id: string, authorized = true) {
  const player = {
    getUniqueID: vi.fn(() => id),
    isAuthorized: vi.fn(() => authorized),
    getData: vi.fn(async (): Promise<Record<string, unknown>> => ({})),
    setData: vi.fn(async () => {}),
  };
  const sdk = { getPlayer: async () => player, on: vi.fn() };
  vi.stubGlobal('YaGames', { init: async () => sdk });
  const platform = new YandexPlatform();
  await platform.init({ setPaused: vi.fn(), setMuted: vi.fn() });
  return { player, storage: await platform.createStorage('game') };
}

describe('Yandex save identity', () => {
  beforeEach(() => {
    const map = new Map([['game', JSON.stringify({ best: 100 })]]);
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => map.set(key, value),
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps web, guest and player mirrors separate on a shared device', async () => {
    const signedIn = await openPlayer('one');
    signedIn.player.getData.mockResolvedValue({ game: { best: 17 } });
    expect(await signedIn.storage.load()).toEqual({ best: 17 });
    expect(signedIn.player.setData).not.toHaveBeenCalled();

    for (const other of [await openPlayer('two'), await openPlayer('one', false)]) {
      expect(await other.storage.load()).toBeNull();
      expect(other.player.setData).not.toHaveBeenCalled();
    }

    const returning = await openPlayer('one');
    returning.player.getData.mockRejectedValue(new Error('offline'));
    expect(await returning.storage.load()).toEqual({ best: 17 });
    await returning.storage.save({ best: 18 }, true);
    expect(returning.player.setData).not.toHaveBeenCalled();
  });

  it('avoids a shared mirror when the SDK provides no player ID', async () => {
    const guest = await openPlayer('', false);
    expect(await guest.storage.load()).toBeNull();
    await guest.storage.save({ best: 8 }, true);
    expect(guest.player.setData).toHaveBeenCalledTimes(1);
    const next = await openPlayer('', false);
    expect(await next.storage.load()).toBeNull();
    expect(next.player.setData).not.toHaveBeenCalled();
  });

  it('refuses to upload progress to an account that changed mid-session', async () => {
    const { player, storage } = await openPlayer('one');
    await storage.load();
    player.getUniqueID.mockReturnValue('two');
    await storage.save({ best: 9 }, true);
    expect(player.setData).not.toHaveBeenCalled();
    storage.dispose?.();
  });

  it('does not interpret malformed SDK data as an empty cloud', async () => {
    const { player, storage } = await openPlayer('one');
    player.getData.mockResolvedValue({ game: 'invalid' });
    expect(await storage.load()).toBeNull();
    await storage.save({ best: 8 }, true);
    expect(player.setData).not.toHaveBeenCalled();
  });
});
