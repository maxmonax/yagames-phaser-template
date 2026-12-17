import { detectLang, LocaleMng } from './locale/LocaleMng';
import { failStartup, updateStartup } from './startup';

// Keep the retry screen independent of the engine and the platform adapter.
document.dispatchEvent(new Event('gameEntry'));
LocaleMng.getInstance().setLang(detectLang());
updateStartup();
if (document.querySelector('#startup[aria-busy="true"]')) {
  void import('./index').then(({ boot }) => boot()).catch(failStartup);
}
