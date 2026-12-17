import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CloudSaveStorage } from '@/save/CloudSaveStorage';
import type { ISaveStorage, SaveRecord } from '@/save/ISaveStorage';
import { SaveMng } from '@/save/SaveMng';

function memory(initial: SaveRecord | null = null) {
  let value = initial;
  return {
    load: vi.fn(async () => value),
    save: vi.fn(async (data: SaveRecord, _flush: boolean) => {
      value = data;
    }),
  } satisfies ISaveStorage;
}

function snapshot(data: SaveRecord, savedAt = 1) {
  return { version: 1, savedAt, data };
}

describe('CloudSaveStorage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('mirrors a legacy save, upgrading the cloud format only when data changes', async () => {
    const local = memory();
    const cloud = memory({ best: 7 });
    const storage = new CloudSaveStorage(local, cloud);
    await SaveMng.init(storage);
    expect(SaveMng.get('best')).toBe(7);
    expect(await local.load()).toEqual(snapshot({ best: 7 }, 0));
    await SaveMng.flush();
    expect(cloud.save).not.toHaveBeenCalled();

    SaveMng.set('lang', 'ru');
    await SaveMng.flush();
    expect(await cloud.load()).toEqual(
      snapshot({ best: 7, lang: 'ru', music: true, sfx: true }, Date.now())
    );
    expect(await local.load()).toEqual(await cloud.load());
  });

  it('combines the highest score with the latest settings in either direction', async () => {
    for (const [left, right] of [
      [11, 3],
      [3, 11],
    ]) {
      const local = memory(snapshot({ best: left, lang: 'ru' }, 100));
      const cloud = memory(snapshot({ best: right, lang: 'en' }, 50));
      const storage = new CloudSaveStorage(local, cloud);
      expect(await storage.load()).toEqual({ best: 11, lang: 'ru' });
      expect(await local.load()).toEqual(snapshot({ best: 11, lang: 'ru' }, 100));
      expect(await cloud.load()).toEqual(await local.load());
    }
  });

  it('allows a game to choose a different conflict policy', async () => {
    const local = memory(snapshot({ level: 8 }));
    const cloud = memory(snapshot({ level: 2 }, 9));
    const storage = new CloudSaveStorage(local, cloud, (older, newer) => ({
      level: Math.max(Number(older.level), Number(newer.level)),
    }));
    expect(await storage.load()).toEqual({ level: 8 });
  });

  it('uploads local progress only after a successful read of an empty cloud', async () => {
    const cloud = memory();
    const storage = new CloudSaveStorage(memory(snapshot({ best: 4 })), cloud);
    expect(await storage.load()).toEqual({ best: 4 });
    expect(cloud.save).toHaveBeenCalledWith(snapshot({ best: 4 }), false);
  });

  it('ignores a late result without freezing the game or replacing either copy', async () => {
    let resolve!: (value: SaveRecord) => void;
    const local = memory(snapshot({ best: 8 }));
    const cloud = memory();
    cloud.load.mockReturnValue(
      new Promise((done) => {
        resolve = done;
      })
    );
    const storage = new CloudSaveStorage(local, cloud);
    const ready = SaveMng.init(storage);
    await vi.advanceTimersByTimeAsync(5000);
    await ready;
    expect(SaveMng.get('best')).toBe(8);
    SaveMng.set('best', 10);
    await SaveMng.flush();
    resolve(snapshot({ best: 100 }));
    await vi.advanceTimersByTimeAsync(10000);
    expect(SaveMng.diagnostics.status).toBe('timeout');
    expect(SaveMng.get('best')).toBe(10);
    expect(await local.load()).toMatchObject({ data: { best: 10 } });
    expect(cloud.save).not.toHaveBeenCalled();
  });

  it('keeps new progress local after a rejected read and recovers on the next visit', async () => {
    const local = memory();
    const cloud = memory({ best: 10, lang: 'ru', music: false });
    cloud.load.mockRejectedValueOnce(new Error('offline'));
    await SaveMng.init(new CloudSaveStorage(local, cloud));
    expect(SaveMng.diagnostics).toMatchObject({ status: 'failed', lastError: 'read' });
    SaveMng.set('sfx', false);
    await SaveMng.flush();
    expect(cloud.save).not.toHaveBeenCalled();
    await SaveMng.init(new CloudSaveStorage(local, cloud));
    expect(SaveMng.get('best')).toBe(10);
    expect(SaveMng.get('lang')).toBe('ru');
    expect(SaveMng.get('music')).toBe(false);
    expect(SaveMng.get('sfx')).toBe(false);
    expect(await cloud.load()).toMatchObject({ data: { best: 10, sfx: false } });
  });

  it.each([
    ['newer', { version: 2, data: {} }],
    ['invalid', { version: 1, savedAt: 0, data: [] }],
  ])('never overwrites a %s record on either side', async (status, record) => {
    const untouched = memory(record);
    const readable = memory(snapshot({ best: 2 }));
    for (const storage of [
      new CloudSaveStorage(readable, untouched),
      new CloudSaveStorage(untouched, readable),
    ]) {
      expect(await storage.load()).toMatchObject({ best: expect.any(Number) });
      await storage.save({ best: 4 }, true);
      expect(storage.diagnostics.status).toBe(status);
      expect(untouched.save).not.toHaveBeenCalled();
    }
  });

  it('retries the latest snapshot after a write failure and throttles normal writes', async () => {
    const local = memory();
    const cloud = memory();
    cloud.save.mockRejectedValueOnce(new Error('offline'));
    const storage = new CloudSaveStorage(local, cloud);
    await storage.load();
    await storage.save({ best: 3 }, false);
    expect(storage.diagnostics).toMatchObject({ dirty: true, lastError: 'write' });
    await storage.save({ best: 4 }, false);
    await vi.advanceTimersByTimeAsync(5999);
    expect(cloud.save).toHaveBeenCalledTimes(1);
    expect(await local.load()).toMatchObject({ data: { best: 4 } });
    await vi.advanceTimersByTimeAsync(1);
    expect(await cloud.load()).toEqual(await local.load());
    expect(storage.diagnostics).toMatchObject({ dirty: false, lastError: null });
  });

  it('flushes a pending update on hide, including during an earlier write', async () => {
    let finish!: () => void;
    const local = memory();
    const cloud = memory();
    cloud.save.mockReturnValueOnce(
      new Promise((done) => {
        finish = done;
      })
    );
    await SaveMng.init(new CloudSaveStorage(local, cloud));
    SaveMng.set('best', 5);
    await vi.advanceTimersByTimeAsync(1000);
    SaveMng.set('best', 7);
    await vi.advanceTimersByTimeAsync(1000);
    await SaveMng.flush();
    expect(cloud.save).toHaveBeenCalledTimes(1);
    expect(await local.load()).toMatchObject({ data: { best: 7 } });
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(cloud.save).toHaveBeenCalledTimes(2);
    expect(cloud.save).toHaveBeenLastCalledWith(await local.load(), true);
    expect(SaveMng.diagnostics.dirty).toBe(false);
  });
});
