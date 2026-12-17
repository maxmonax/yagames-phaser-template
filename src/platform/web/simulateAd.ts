import { Config } from '../../data/Config';
import { delay } from '../../utils/async';

/** Dev web builds only. The normal mode plays an ad and earns its reward. */
export async function simulateAd(
  kind: 'rewarded' | 'interstitial',
  mode: string | null,
  started: () => void
): Promise<boolean> {
  const timeout =
    kind === 'rewarded' ? Config.ADS.REWARDED_START_TIMEOUT_MS : Config.ADS.START_TIMEOUT_MS;
  await delay(mode === 'slow' ? timeout + 1000 : 250);
  if (mode === 'none') return false;
  if (mode === 'error') throw new Error('Simulated ad error');

  const overlay = document.createElement('div');
  overlay.id = 'dev-ad-simulator';
  overlay.textContent = `DEV · ${kind} · ${mode === 'skip' ? 'skip' : 'play'}`;
  Object.assign(overlay.style, {
    position: 'fixed',
    inset: '0',
    zIndex: '1000',
    display: 'grid',
    placeItems: 'center',
    color: 'white',
    background: 'rgb(12 9 36 / 92%)',
    font: '700 clamp(18px, 4vw, 42px) sans-serif',
    pointerEvents: 'auto',
  });
  document.body.appendChild(overlay);
  try {
    started();
    await delay(1500);
    return mode !== 'skip';
  } finally {
    overlay.remove();
  }
}
