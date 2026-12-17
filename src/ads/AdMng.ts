import { Config } from '../data/Config';
import { PauseMng } from '../pause/PauseMng';
import { PlatformMng } from '../platform/PlatformMng';
import { LogMng } from '../utils/LogMng';

export type RewardedOutcome = 'earned' | 'skipped' | 'unavailable' | 'busy' | 'timeout' | 'error';

/** One request at a time. An SDK can still open an old ad after the request timed out. */
export class AdMng {
  private static pending: symbol | null = null;
  private static showing = new Set<symbol>();
  private static latestOffer: symbol | null = null;
  private static lastAdAt = -Infinity;
  private static retryAt = -Infinity;
  private static lastRewarded: RewardedOutcome | null = null;

  /** Whether this platform supports ads, even when none can be offered right now. */
  static isAvailable(): boolean {
    return PlatformMng.hasAds;
  }

  static isBusy(): boolean {
    return AdMng.pending !== null || AdMng.showing.size > 0;
  }

  static isRewardedReady(): boolean {
    return AdMng.canRequest() && Date.now() >= AdMng.retryAt;
  }

  static status() {
    return {
      busy: AdMng.isBusy(),
      rewardedReady: AdMng.isRewardedReady(),
      retryMs: Math.max(0, AdMng.retryAt - Date.now()),
      lastRewarded: AdMng.lastRewarded,
    };
  }

  private static canRequest(): boolean {
    return (
      AdMng.isAvailable() &&
      PlatformMng.loadedAt !== null &&
      !AdMng.isBusy() &&
      !PauseMng.isPaused()
    );
  }

  static canShowInterstitial(): boolean {
    const since = Math.max(AdMng.lastAdAt, PlatformMng.loadedAt ?? -Infinity);
    return AdMng.canRequest() && Date.now() - since >= PlatformMng.interstitialIntervalMs;
  }

  /** At a natural break. Wait for any overlapping platform, rotation or browser pause too. */
  static async showInterstitial(): Promise<void> {
    if (AdMng.canShowInterstitial()) await AdMng.run('interstitial');
  }

  /** Simple boolean API. For a bonus tied to one screen use the shared RewardedButton. */
  static async showRewarded(onLateEarned?: () => void): Promise<boolean> {
    return (await AdMng.requestRewarded(onLateEarned)) === 'earned';
  }

  /**
   * Only 'earned' pays. After a timeout the original offer can still receive a late
   * confirmation via onLateEarned, once, unless a newer offer has been requested.
   * Check that the offer still belongs to the player before applying such a bonus.
   */
  static async requestRewarded(onLateEarned?: () => void): Promise<RewardedOutcome> {
    if (AdMng.isBusy() || PauseMng.isPaused()) return 'busy';
    if (!AdMng.isRewardedReady()) return 'unavailable';
    return AdMng.run('rewarded', onLateEarned);
  }

  static reset(): void {
    AdMng.pending = null;
    AdMng.showing.clear();
    AdMng.latestOffer = null;
    AdMng.lastAdAt = -Infinity;
    AdMng.retryAt = -Infinity;
    AdMng.lastRewarded = null;
  }

  private static run(
    kind: 'interstitial' | 'rewarded',
    onLateEarned?: () => void
  ): Promise<RewardedOutcome> {
    const rewarded = kind === 'rewarded';
    const id = Symbol(kind);
    AdMng.pending = id;
    if (rewarded) AdMng.latestOffer = id;
    PauseMng.pause('adWait');

    return new Promise((resolve) => {
      let started = false;
      let finished = false;
      let timedOut = false;
      let timer: ReturnType<typeof setTimeout>;

      const releaseWait = () => {
        if (AdMng.pending !== id) return;
        AdMng.pending = null;
        PauseMng.resume('adWait');
      };

      const answer = (outcome: RewardedOutcome) => {
        clearTimeout(timer);
        const first = !timedOut;
        if (outcome === 'timeout') timedOut = true;
        else finished = true;

        // A no-fill or an error before a rewarded ad opened is not an ad break.
        if (!rewarded || started || outcome === 'earned') AdMng.lastAdAt = Date.now();
        if (AdMng.latestOffer === id && (first || outcome === 'earned' || outcome === 'skipped')) {
          AdMng.lastRewarded = outcome;
          AdMng.retryAt =
            outcome === 'earned' || outcome === 'skipped'
              ? -Infinity
              : Date.now() + Config.ADS.REWARDED_RETRY_MS;
        }
        releaseWait();
        if (AdMng.showing.delete(id) && AdMng.showing.size === 0) PauseMng.resume('ad');

        // A second SDK notification cannot settle the promise again. If an ad really
        // paid after the deadline, deliver that confirmation to its original owner.
        void PauseMng.whenRunning().then(() => {
          if (first) resolve(outcome);
          else if (outcome === 'earned' && AdMng.latestOffer === id) onLateEarned?.();
        });
      };

      const timeout = () => {
        LogMng.warn(`${kind} ad: no ${started ? 'close' : 'start'} from the SDK`);
        answer('timeout');
      };
      timer = setTimeout(
        timeout,
        rewarded ? Config.ADS.REWARDED_START_TIMEOUT_MS : Config.ADS.START_TIMEOUT_MS
      );

      const onStarted = () => {
        if (started || finished) return;
        started = true;
        clearTimeout(timer);
        timer = setTimeout(timeout, Config.ADS.CLOSE_TIMEOUT_MS);
        // Keep overlapping late ads separate. Only the last close can unmute the game.
        AdMng.showing.add(id);
        PauseMng.pause('ad');
        releaseWait();
      };

      const request = async () => {
        if (rewarded) return PlatformMng.showRewarded(onStarted);
        await PlatformMng.showInterstitial(onStarted);
        return false;
      };
      request().then(
        (earned) => answer(earned ? 'earned' : started ? 'skipped' : 'unavailable'),
        (e: unknown) => {
          LogMng.warn(`${kind} ad failed`, e);
          answer('error');
        }
      );
    });
  }
}
