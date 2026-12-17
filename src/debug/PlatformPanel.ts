import { AdMng } from '../ads/AdMng';
import { LocaleMng } from '../locale/LocaleMng';
import { PauseMng } from '../pause/PauseMng';
import { PlatformMng } from '../platform/PlatformMng';
import { SaveMng } from '../save/SaveMng';

/** Inspect a draft without opening DevTools. Never display player IDs or save contents. */
export function attachPlatformPanel(): () => void {
  const panel = document.createElement('output');
  panel.className = 'platform-panel';
  panel.setAttribute('aria-hidden', 'true');
  document.body.append(panel);

  let platformLanguage: string | undefined;
  const update = () => {
    const sdk = PlatformMng.diagnostics;
    if (sdk.status === 'ready') platformLanguage ??= PlatformMng.getLangs()[0] ?? '—';
    const save = SaveMng.diagnostics;
    const ad = AdMng.status();
    const next = ad.retryMs > 0 ? Math.ceil(ad.retryMs / 1000) + 's' : 'off';
    const language = LocaleMng.getInstance().getLang();
    const reasons = PauseMng.activeReasons().join(', ') || '—';
    const lines = [
      `SDK   ${sdk.build} → ${sdk.active} · ${sdk.status}`,
      `Lang  ${platformLanguage ?? '—'} → ${language}`,
      `Ready ${sdk.loaded} · Gameplay ${sdk.playing}`,
      `Pause ${reasons} · mute ${PauseMng.isMuted()}`,
      `Ads   ${ad.busy ? 'busy' : ad.rewardedReady ? 'ready' : next} · ${ad.lastRewarded ?? '—'}`,
      `Save  ${save.status}${save.dirty ? ' · pending' : ''}${save.lastError ? ' · ' + save.lastError : ''}`,
      `Error ${sdk.lastError ?? '—'}`,
    ];
    const text = lines.join('\n');
    if (text !== panel.textContent) panel.textContent = text;
  };

  update();
  // Diagnostics must stay live while the Phaser clock is paused.
  const timer = window.setInterval(update, 350);
  return () => {
    window.clearInterval(timer);
    panel.remove();
  };
}
