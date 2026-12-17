import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdMng } from '@/ads/AdMng';
import { Config } from '@/data/Config';
import { PauseMng } from '@/pause/PauseMng';
import { PlatformMng } from '@/platform/PlatformMng';
import { FakePlatform, noMute } from '../platform/FakePlatform';

const START_TIMEOUT_MS = Config.ADS.START_TIMEOUT_MS;
const INTERVAL_MS = Config.ADS.INTERSTITIAL_INTERVAL_MS;

/** An ad the test starts and ends by hand. */
function manualAd<T>(platform: FakePlatform, kind: 'showInterstitial' | 'showRewarded') {
  const ad = { start: () => {}, end: (_value: T) => {} };
  platform[kind].mockImplementation(
    (started: () => void) =>
      new Promise((resolve) => {
        ad.start = started;
        ad.end = resolve as (value: T) => void;
      }) as never
  );
  return ad;
}

describe('AdMng', () => {
  let platform: FakePlatform;

  beforeEach(async () => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    platform = new FakePlatform();
    await PlatformMng.init(noMute, platform);
    AdMng.reset();
    PlatformMng.loadingFinished();
  });

  afterEach(() => {
    PauseMng.reset();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('stops the game from the request on, and the sound only when the ad starts', async () => {
    const ad = manualAd<void>(platform, 'showInterstitial');

    const shown = AdMng.showInterstitial();
    await vi.advanceTimersByTimeAsync(0);
    expect(PauseMng.isPaused()).toBe(true);
    expect(PauseMng.isMuted()).toBe(false);

    ad.start();
    expect(PauseMng.has('ad')).toBe(true);
    expect(PauseMng.isMuted()).toBe(true);

    ad.end();
    await shown;
    expect(PauseMng.isPaused()).toBe(false);
    expect(AdMng.isBusy()).toBe(false);
  });

  it('goes on when the SDK does not start the ad in time', async () => {
    manualAd<void>(platform, 'showInterstitial');

    const shown = AdMng.showInterstitial();
    await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS);
    await shown;

    expect(PauseMng.isPaused()).toBe(false);
    // A missing callback cannot lock out all other ads for the rest of the session.
    expect(AdMng.isBusy()).toBe(false);
    expect(await AdMng.showRewarded()).toBe(true);
  });

  it('stops the game again when the ad starts late', async () => {
    const ad = manualAd<void>(platform, 'showInterstitial');
    const shown = AdMng.showInterstitial();
    await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS);
    await shown;

    ad.start();
    expect(PauseMng.has('ad')).toBe(true);
    expect(PauseMng.isMuted()).toBe(true);

    ad.end();
    await vi.advanceTimersByTimeAsync(0);
    expect(PauseMng.isPaused()).toBe(false);
    expect(AdMng.isBusy()).toBe(false);
  });

  it('pays a video that opens later than the interstitial deadline exactly once', async () => {
    const ad = manualAd<boolean>(platform, 'showRewarded');
    const late = vi.fn();
    const watched = AdMng.showRewarded(late);
    await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS + 100);
    expect(PauseMng.has('adWait')).toBe(true);
    ad.start();
    ad.end(true);
    ad.end(true);
    await expect(watched).resolves.toBe(true);
    expect(late).not.toHaveBeenCalled();
    expect(PauseMng.isPaused()).toBe(false);
  });

  it('releases a silent SDK, then pays a late confirmation only to the same offer', async () => {
    const ad = manualAd<boolean>(platform, 'showRewarded');
    const late = vi.fn();
    const result = AdMng.requestRewarded(late);
    await vi.advanceTimersByTimeAsync(Config.ADS.REWARDED_START_TIMEOUT_MS);
    await expect(result).resolves.toBe('timeout');
    expect(AdMng.status()).toMatchObject({ busy: false, rewardedReady: false });
    expect(PauseMng.isPaused()).toBe(false);
    ad.start();
    expect(PauseMng.isMuted()).toBe(true);
    ad.end(true);
    ad.end(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(late).toHaveBeenCalledTimes(1);
    expect(AdMng.status()).toMatchObject({ lastRewarded: 'earned', rewardedReady: true });
  });

  it('does not give stale rewards or lift a newer pause when a timed-out request wakes up', async () => {
    const old = manualAd<boolean>(platform, 'showRewarded');
    const late = vi.fn();
    const first = AdMng.requestRewarded(late);
    await vi.advanceTimersByTimeAsync(
      Config.ADS.REWARDED_START_TIMEOUT_MS + Config.ADS.REWARDED_RETRY_MS
    );
    await expect(first).resolves.toBe('timeout');
    const next = manualAd<boolean>(platform, 'showRewarded');
    const second = AdMng.requestRewarded();
    old.start();
    expect(PauseMng.has('adWait')).toBe(true);
    next.start();
    old.end(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(PauseMng.has('ad')).toBe(true);
    next.end(false);
    await expect(second).resolves.toBe('skipped');
    expect(late).not.toHaveBeenCalled();
    expect(AdMng.status()).toMatchObject({ lastRewarded: 'skipped', retryMs: 0 });
  });

  it('requires a loaded, unpaused game, and cools down only after an unsuccessful request', async () => {
    await PlatformMng.init(noMute, platform);
    expect(AdMng.isRewardedReady()).toBe(false);
    PlatformMng.loadingFinished();
    PauseMng.pause('platform');
    await expect(AdMng.requestRewarded()).resolves.toBe('busy');
    PauseMng.resume('platform');
    expect(AdMng.isRewardedReady()).toBe(true);
    platform.showRewarded.mockResolvedValueOnce(false);
    await expect(AdMng.requestRewarded()).resolves.toBe('unavailable');
    expect(AdMng.status().retryMs).toBe(Config.ADS.REWARDED_RETRY_MS);
    await expect(AdMng.requestRewarded()).resolves.toBe('unavailable');
    expect(platform.showRewarded).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(Config.ADS.REWARDED_RETRY_MS);
    await expect(AdMng.requestRewarded()).resolves.toBe('earned');
  });

  it('postpones the reward while a hidden tab or the platform still holds the game', async () => {
    const ad = manualAd<boolean>(platform, 'showRewarded');
    const done = vi.fn();
    const result = AdMng.requestRewarded().then(done);
    ad.start();
    PauseMng.pause('platform');
    PauseMng.pause('hidden');
    ad.end(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(PauseMng.activeReasons()).toEqual(['platform', 'hidden']);
    PauseMng.resume('platform');
    await vi.advanceTimersByTimeAsync(0);
    expect(done).not.toHaveBeenCalled();
    PauseMng.resume('hidden');
    await result;
    expect(done).toHaveBeenCalledExactlyOnceWith('earned');
  });

  it('recovers a missing close without muting or unmuting on behalf of the platform', async () => {
    const ad = manualAd<boolean>(platform, 'showRewarded');
    const result = AdMng.requestRewarded();
    ad.start();
    PauseMng.pause('platform');
    await vi.advanceTimersByTimeAsync(Config.ADS.CLOSE_TIMEOUT_MS);
    expect(AdMng.isBusy()).toBe(false);
    expect(PauseMng.isMuted()).toBe(true);
    PauseMng.resume('platform');
    await expect(result).resolves.toBe('timeout');
  });

  it('does not time out an ad that has started', async () => {
    const ad = manualAd<boolean>(platform, 'showRewarded');

    const watched = AdMng.showRewarded();
    await vi.advanceTimersByTimeAsync(0);
    ad.start();
    await vi.advanceTimersByTimeAsync(START_TIMEOUT_MS * 6);
    expect(PauseMng.has('ad')).toBe(true);

    ad.end(true);
    await expect(watched).resolves.toBe(true);
  });

  it('keeps the interval between interstitials, and after loading', async () => {
    platform.interstitialIntervalMs = undefined;
    PlatformMng.loadingFinished();

    await AdMng.showInterstitial();
    expect(platform.showInterstitial).not.toHaveBeenCalled();

    vi.advanceTimersByTime(INTERVAL_MS);
    await AdMng.showInterstitial();
    await AdMng.showInterstitial();
    expect(platform.showInterstitial).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(INTERVAL_MS);
    await AdMng.showInterstitial();
    expect(platform.showInterstitial).toHaveBeenCalledTimes(2);
  });

  it('lets a platform that paces ads itself have every break', async () => {
    platform.interstitialIntervalMs = 0;
    PlatformMng.loadingFinished();

    await AdMng.showInterstitial();
    await AdMng.showInterstitial();

    expect(platform.showInterstitial).toHaveBeenCalledTimes(2);
  });

  it('restarts the interstitial interval after a rewarded ad', async () => {
    platform.interstitialIntervalMs = undefined;
    vi.advanceTimersByTime(INTERVAL_MS);
    expect(AdMng.canShowInterstitial()).toBe(true);

    await AdMng.showRewarded();

    expect(AdMng.canShowInterstitial()).toBe(false);
  });

  it('shows one ad at a time', async () => {
    const ad = manualAd<boolean>(platform, 'showRewarded');

    const first = AdMng.showRewarded();
    expect(AdMng.isBusy()).toBe(true);
    await expect(AdMng.showRewarded()).resolves.toBe(false);
    await AdMng.showInterstitial();
    expect(platform.showInterstitial).not.toHaveBeenCalled();

    ad.start();
    ad.end(true);
    await expect(first).resolves.toBe(true);
    expect(AdMng.isBusy()).toBe(false);
  });

  it('gives no reward and resumes the game when the ad fails', async () => {
    platform.showRewarded.mockRejectedValue(new Error('no fill'));

    await expect(AdMng.showRewarded()).resolves.toBe(false);
    expect(AdMng.status()).toMatchObject({ lastRewarded: 'error', rewardedReady: false });
    expect(PauseMng.isPaused()).toBe(false);
  });

  it('survives an adapter that throws', async () => {
    platform.showInterstitial.mockImplementation(() => {
      throw new Error('SDK bug');
    });

    await AdMng.showInterstitial();

    expect(PauseMng.isPaused()).toBe(false);
    expect(AdMng.isBusy()).toBe(false);
  });

  it('does nothing on a platform without ads', async () => {
    platform.hasAds = false;

    await AdMng.showInterstitial();

    expect(await AdMng.showRewarded()).toBe(false);
    expect(platform.showInterstitial).not.toHaveBeenCalled();
    expect(platform.showRewarded).not.toHaveBeenCalled();
  });
});
