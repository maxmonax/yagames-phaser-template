import { DevParams } from '../../data/DevParams';
import { KeyValueSaveStorage } from '../../save/KeyValueSaveStorage';
import { LogMng } from '../../utils/LogMng';
import type { IPlatform } from '../IPlatform';
import { simulateAd } from './simulateAd';

/**
 * No portal: own site, itch.io, local development. Also the fallback
 * when a portal SDK fails to load (then without ads).
 *
 * Language comes from the browser, the state is kept in `localStorage`.
 * In dev builds a visible test ad exercises pause, skip, no fill, error and late start.
 */
export class WebPlatform implements IPlatform {
  readonly id = 'web';

  constructor(readonly hasAds: boolean = import.meta.env.DEV) {}

  async init(): Promise<void> {}

  getLangs(): readonly string[] {
    return [];
  }

  async createStorage(saveKey: string): Promise<KeyValueSaveStorage> {
    return KeyValueSaveStorage.local(saveKey);
  }

  loadingFinished(): void {
    LogMng.debug('platform: loading finished');
  }

  gameplayStart(): void {
    LogMng.debug('platform: gameplay start');
  }

  gameplayStop(): void {
    LogMng.debug('platform: gameplay stop');
  }

  async showInterstitial(started: () => void): Promise<void> {
    if (import.meta.env.DEV && this.hasAds)
      await simulateAd('interstitial', DevParams.ads, started);
  }

  async showRewarded(started: () => void): Promise<boolean> {
    if (import.meta.env.DEV && this.hasAds) return simulateAd('rewarded', DevParams.ads, started);
    return false;
  }
}
