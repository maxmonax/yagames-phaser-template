import * as Phaser from 'phaser';
import { ATLASES } from '@/data/Assets';
import { AUDIO_LOAD_DATA } from '@/data/AudioData';
import { fitText } from '@/gui/fitText';
import { Theme } from '@/gui/Theme';
import { Config } from '../data/Config';
import { DevParams } from '../data/DevParams';
import { EventBus } from '../events/EventBus';
import { FrontEvent } from '../events/FrontEvent';
import { ShellBridge } from '../events/ShellBridge';
import { PauseMng } from '../pause/PauseMng';
import { failStartup, finishStartup, updateStartup } from '../startup';
import { PlatformMng } from '../platform/PlatformMng';
import { LogMng } from '../utils/LogMng';
import { BaseScene } from './BaseScene';
import { SceneNames } from './SceneNames';

export class PreloaderScene extends BaseScene {
  private failed = false;

  constructor() {
    super(SceneNames.PreloaderScene);
  }

  public preload(): void {
    this.failed = false;
    const bar = document.querySelector('#startup progress');
    if (bar instanceof HTMLProgressElement) bar.hidden = !Config.PRELOADER.BAR;
    this.load.on('loaderror', (file: Phaser.Loader.File) => {
      this.failed = true;
      failStartup(new Error('Cannot load ' + file.key));
    });
    this.load.on('progress', updateStartup);

    // atlases: the list is generated from public/assets/atlases (npm run gen:assets)
    this.load.setPath('./assets/atlases/');
    for (const key of ATLASES) {
      this.load.atlas(key, `${key}.png`, `${key}.json`);
    }

    // audio
    this.load.setPath('./assets/audio/');
    for (let i = 0; i < AUDIO_LOAD_DATA.length; i++) {
      const sndData = AUDIO_LOAD_DATA[i];
      this.load.audio(sndData.alias, sndData.file);
    }
  }

  public create(): void {
    if (this.failed || ATLASES.some((key) => !this.textures.exists(key))) {
      failStartup(new Error('Required game assets are missing'));
      return;
    }
    updateStartup(1);
    if (Config.PRELOADER.DRAW_DEBUG_BORDER) {
      this.add.rectangle(Config.GW / 2, Config.GH / 2, Config.GW, Config.GH, 0x0, 0.1);
      this.add.rectangle(Config.GW / 2, Config.GH / 2, Config.GW_SAFE, Config.GH_SAFE, 0x0, 0.1);
    }

    const devScene = this.devScene();
    if (!devScene && Config.PRELOADER.TAP_TO_START) {
      this.showTapToStart();
      this.afterFirstFrame();
    } else {
      // A scene change is queued. Wait for the target to install its controls.
      const target = devScene ?? SceneNames.MenuScene;
      this.scene.get(target).events.once(Phaser.Scenes.Events.CREATE, () => this.afterFirstFrame());
      this.scene.start(target);
    }
  }

  private afterFirstFrame(): void {
    this.game.events.once(Phaser.Core.Events.POST_RENDER, () => {
      if (!finishStartup()) return;
      EventBus.emit(FrontEvent.GAME_LOADED);
      // A rotate overlay or a startup ad can still cover the first frame.
      void PauseMng.whenRunning().then(() => {
        PlatformMng.loadingFinished();
        ShellBridge.loaded();
      });
    });
  }

  /** `?scene=GameScene` in a dev build: skip the menu and open that scene. */
  private devScene(): string | null {
    if (!import.meta.env.DEV || !DevParams.scene) return null;
    if (this.scene.get(DevParams.scene)) return DevParams.scene;
    LogMng.warn(`?scene=${DevParams.scene}: there is no such scene`);
    return null;
  }

  /**
   * Browsers do not play audio before the first tap, so the game waits for one:
   * the menu music starts right away.
   */
  private showTapToStart(): void {
    const title = this.add
      .text(Config.GW_HALF, Config.GH_HALF - 90, this.t('menu_title'), Theme.text.title)
      .setOrigin(0.5);

    const hint = this.add
      .text(Config.GW_HALF, Config.GH_HALF + 170, this.t('preloader_start'), Theme.text.body)
      .setOrigin(0.5)
      .setAlpha(1);
    // The safe area is always on screen, a portrait one is narrow.
    fitText(title, Config.GW_SAFE - 120);
    fitText(hint, Config.GW_SAFE - 120);
    this.tweens.add({
      targets: hint,
      alpha: { from: 1, to: 0.45 },
      duration: 700,
      delay: 250,
      ease: Phaser.Math.Easing.Sine.InOut,
      yoyo: true,
      repeat: -1,
    });

    this.input.once('pointerdown', () => {
      this.startGame();
    });
  }

  private startGame() {
    this.scene.start(SceneNames.MenuScene);
  }
}
