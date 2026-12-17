import { t } from './locale/LocaleMng';
import { LogMng } from './utils/LogMng';

/** The page stays usable even if the Phaser chunk or a required atlas never arrives. */
const root = document.getElementById('startup');
const progress = root?.querySelector('progress');
let failed = false;
let watchdog: ReturnType<typeof setTimeout>;

function watch() {
  clearTimeout(watchdog);
  watchdog = setTimeout(() => failStartup(new Error('Startup stalled')), 60_000);
}

export function updateStartup(value?: number): void {
  if (failed || !root?.isConnected) return;
  watch();
  if (progress && value !== undefined) progress.value = value;
}

export function failStartup(error: unknown): void {
  if (failed || !root?.isConnected) return;
  failed = true;
  clearTimeout(watchdog);
  LogMng.error('Game loading failed', error);
  const title = document.createElement('div');
  title.textContent = t('load_error');
  const retry = document.createElement('button');
  retry.textContent = t('load_retry');
  retry.onclick = () => window.location.reload();
  root.setAttribute('role', 'alert');
  root.setAttribute('aria-busy', 'false');
  root.replaceChildren(title, retry);
}

/** A late successful request cannot dismiss the error screen or report game ready. */
export function finishStartup(): boolean {
  if (failed || !root?.isConnected) return false;
  clearTimeout(watchdog);
  root.remove();
  return true;
}
