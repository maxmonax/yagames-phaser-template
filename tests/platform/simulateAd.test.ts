import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Config } from '@/data/Config';
import { simulateAd } from '@/platform/web/simulateAd';

describe('dev ad simulator', () => {
  const overlay = { style: {}, remove: vi.fn() };
  const started = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('document', { createElement: () => overlay, body: { appendChild: vi.fn() } });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.clearAllMocks();
    vi.useRealTimers();
  });

  it.each(['1', 'skip'])('shows and removes an overlay for mode %s', async (mode) => {
    const result = simulateAd('rewarded', mode, started);
    await vi.advanceTimersToNextTimerAsync();
    expect(started).toHaveBeenCalledOnce();
    expect(document.body.appendChild).toHaveBeenCalledWith(overlay);
    await vi.runAllTimersAsync();
    await expect(result).resolves.toBe(mode !== 'skip');
    expect(overlay.remove).toHaveBeenCalledOnce();
  });

  it.each([
    ['interstitial', Config.ADS.START_TIMEOUT_MS],
    ['rewarded', Config.ADS.REWARDED_START_TIMEOUT_MS],
  ] as const)('opens a slow %s ad one second after its deadline', async (kind, timeout) => {
    const result = simulateAd(kind, 'slow', started);
    await vi.advanceTimersByTimeAsync(timeout + 999);
    expect(started).not.toHaveBeenCalled();
    expect(document.body.appendChild).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(started).toHaveBeenCalledOnce();
    expect(document.body.appendChild).toHaveBeenCalledWith(overlay);
    await vi.runAllTimersAsync();
    await expect(result).resolves.toBe(true);
    expect(overlay.remove).toHaveBeenCalledOnce();
  });

  it('distinguishes no fill and failure without opening an ad', async () => {
    const missing = simulateAd('interstitial', 'none', started);
    const error = expect(simulateAd('rewarded', 'error', started)).rejects.toThrow('Simulated');
    await vi.runAllTimersAsync();
    await expect(missing).resolves.toBe(false);
    await error;
    expect(started).not.toHaveBeenCalled();
    expect(document.body.appendChild).not.toHaveBeenCalled();
  });
});
