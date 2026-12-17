import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Phaser from 'phaser';
import { FrontEvent } from '@/events/FrontEvent';
import { PauseMng } from '@/pause/PauseMng';

// The real AudioMng and EventBus need Phaser, which needs a browser.
const setMuted = vi.hoisted(() => vi.fn());
vi.mock('@/audio/AudioMng', () => ({ AudioMng: { setMuted } }));
vi.mock('@/events/EventBus', async () => {
  const { EventEmitter } = await import('node:events');
  return { EventBus: new EventEmitter() };
});

const { EventBus } = await import('@/events/EventBus');
const { bindGamePause } = await import('@/pause/bindGamePause');

function fakeGame() {
  const keyboard = { resetKeys: vi.fn() };
  return {
    pause: vi.fn(),
    resume: vi.fn(),
    events: { once: vi.fn() },
    input: { enabled: true, keyboard: { enabled: true }, pointers: [{ reset: vi.fn() }] },
    scene: { getScenes: () => [{ input: { keyboard } }] },
  };
}

describe('bindGamePause', () => {
  let game: ReturnType<typeof fakeGame>;

  beforeEach(() => {
    vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false }));
    vi.stubGlobal('window', new EventTarget());
    PauseMng.reset();
    setMuted.mockClear();
    game = fakeGame();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    EventBus.removeAllListeners();
  });

  it('only mutes the audio while the game is loading: the loading must go on', () => {
    bindGamePause(game as unknown as Phaser.Game);

    PauseMng.pause('orientation');

    expect(setMuted).toHaveBeenLastCalledWith(true, 'pause');
    expect(game.pause).not.toHaveBeenCalled();
  });

  it('stops the game once it has loaded, if a pause is still on', () => {
    bindGamePause(game as unknown as Phaser.Game);
    PauseMng.pause('orientation');

    EventBus.emit(FrontEvent.GAME_LOADED);

    expect(game.pause).toHaveBeenCalledTimes(1);
  });

  it('stops and resumes the game after it has loaded', () => {
    bindGamePause(game as unknown as Phaser.Game);
    EventBus.emit(FrontEvent.GAME_LOADED);

    PauseMng.pause('ad');
    expect(game.pause).toHaveBeenCalledTimes(1);
    expect(setMuted).toHaveBeenLastCalledWith(true, 'pause');

    PauseMng.resume('ad');
    expect(game.resume).toHaveBeenCalledTimes(1);
    expect(setMuted).toHaveBeenLastCalledWith(false, 'pause');
  });

  it('stops the game but not the sound while it waits for an ad', () => {
    bindGamePause(game as unknown as Phaser.Game);
    EventBus.emit(FrontEvent.GAME_LOADED);

    PauseMng.pause('adWait');
    expect(game.pause).toHaveBeenCalledTimes(1);
    expect(setMuted).not.toHaveBeenCalled();

    PauseMng.pause('ad');
    expect(setMuted).toHaveBeenLastCalledWith(true, 'pause');
  });

  it('a pause that ends before the game has loaded leaves the game running', () => {
    bindGamePause(game as unknown as Phaser.Game);
    PauseMng.pause('platform');
    PauseMng.resume('platform');

    EventBus.emit(FrontEvent.GAME_LOADED);

    expect(game.pause).not.toHaveBeenCalled();
    expect(game.resume).not.toHaveBeenCalled();
  });

  it('clears held input, blocks new presses and restores the original switches only when free', () => {
    game.input.keyboard.enabled = false;
    bindGamePause(game as unknown as Phaser.Game);
    EventBus.emit(FrontEvent.GAME_LOADED);
    window.dispatchEvent(new Event('blur'));
    PauseMng.pause('platform');
    expect(game.input.enabled).toBe(false);
    expect(game.input.pointers[0].reset).toHaveBeenCalledTimes(1);
    expect(game.scene.getScenes()[0].input.keyboard.resetKeys).toHaveBeenCalledTimes(1);
    expect(PauseMng.activeReasons()).toEqual(['blur', 'platform']);
    window.dispatchEvent(new Event('focus'));
    expect(game.input.enabled).toBe(false);
    PauseMng.resume('platform');
    expect(game.input.enabled).toBe(true);
    expect(game.input.keyboard.enabled).toBe(false);
    expect(game.resume).toHaveBeenCalledTimes(1);
  });

  it('does not strand the game when an ad iframe takes focus', () => {
    bindGamePause(game as unknown as Phaser.Game);
    EventBus.emit(FrontEvent.GAME_LOADED);
    PauseMng.pause('adWait');
    window.dispatchEvent(new Event('blur'));
    PauseMng.pause('ad');
    PauseMng.resume('adWait');
    PauseMng.resume('ad');
    expect(PauseMng.isPaused()).toBe(false);
    window.dispatchEvent(new Event('blur'));
    expect(PauseMng.has('blur')).toBe(true);
    window.dispatchEvent(new Event('pointerdown'));
    expect(PauseMng.isPaused()).toBe(false);
  });

  it('a hidden tab stays paused across focus, resume and input events', () => {
    bindGamePause(game as unknown as Phaser.Game);
    EventBus.emit(FrontEvent.GAME_LOADED);
    window.dispatchEvent(new Event('blur'));
    Object.assign(document, { hidden: true });
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    window.dispatchEvent(new Event('keydown'));
    expect(PauseMng.activeReasons()).toEqual(['hidden']);
    expect(game.resume).not.toHaveBeenCalled();
    Object.assign(document, { hidden: false });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(game.resume).toHaveBeenCalledTimes(1);
    game.events.once.mock.calls[0][1]();
    window.dispatchEvent(new Event('blur'));
    expect(PauseMng.isPaused()).toBe(false);
  });
});
