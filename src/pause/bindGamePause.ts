import type * as Phaser from 'phaser';
import { AudioMng } from '../audio/AudioMng';
import { EventBus } from '../events/EventBus';
import { FrontEvent } from '../events/FrontEvent';
import { PauseMng } from './PauseMng';

/**
 * Connects `PauseMng` to the game: while paused, the game loop stops, and the audio is
 * muted (except while the game only waits for an ad to start, see `PauseReason`). Also
 * tracks hidden tabs and loss of focus separately from portal and ad pauses.
 *
 * Until the game has loaded (`FrontEvent.GAME_LOADED`) a pause only mutes the audio:
 * a stopped loop would also stop the loading, and a phone held the wrong way at startup
 * would start loading only after it is rotated.
 *
 * Call once, right after the game is created.
 */
export function bindGamePause(game: Phaser.Game): void {
  let loaded = false;
  let inputEnabled = true;
  let keyboardEnabled = true;
  const apply = (paused: boolean) => {
    if (!loaded) return;
    // Phaser's DOM input listeners can still receive events while its loop is stopped.
    const input = game.input;
    if (paused) {
      inputEnabled = input.enabled;
      input.enabled = false;
      if (input.keyboard) {
        keyboardEnabled = input.keyboard.enabled;
        input.keyboard.enabled = false;
      }
      for (const pointer of input.pointers) pointer.reset();
      for (const scene of game.scene.getScenes(false)) scene.input?.keyboard?.resetKeys();
      game.pause();
    } else {
      input.enabled = inputEnabled;
      if (input.keyboard) input.keyboard.enabled = keyboardEnabled;
      game.resume();
    }
  };
  const mute = (muted: boolean) => AudioMng.setMuted(muted, 'pause');

  const offPause = PauseMng.onChange(apply);
  const offMute = PauseMng.onMuteChange(mute);
  if (PauseMng.isMuted()) mute(true);
  const onLoaded = () => {
    loaded = true;
    if (PauseMng.isPaused()) apply(true);
  };
  EventBus.once(FrontEvent.GAME_LOADED, onLoaded);

  // An embedded game can open without focus. Wait for a real blur, never gate
  // startup on hasFocus(). An ad iframe can steal focus without returning it.
  const onBlur = () => {
    if (document.hidden || PauseMng.has('platform') || PauseMng.has('ad') || PauseMng.has('adWait'))
      return;
    PauseMng.pause('blur');
  };
  const onFocus = () => PauseMng.resume('blur');
  const onVisibilityChange = () => {
    PauseMng.set('hidden', document.hidden);
    if (document.hidden) onFocus(); // The hidden reason now owns this pause.
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  // Portals sometimes return control to the game without a window focus event.
  window.addEventListener('pointerdown', onFocus, true);
  window.addEventListener('keydown', onFocus, true);
  onVisibilityChange();

  game.events.once('destroy', () => {
    offPause();
    offMute();
    EventBus.off(FrontEvent.GAME_LOADED, onLoaded);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pointerdown', onFocus, true);
    window.removeEventListener('keydown', onFocus, true);
  });
}
