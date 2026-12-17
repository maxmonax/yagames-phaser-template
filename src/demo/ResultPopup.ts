import * as Phaser from 'phaser';
import type { MyTextButton } from '@/gui/basic/MyTextButton';
import { textButton } from '@/gui/buttons';
import { Popup } from '@/gui/popup/Popup';
import { RewardedButton } from '@/gui/RewardedButton';
import { cssColor, Theme } from '@/gui/Theme';
import { t } from '@/locale/LocaleMng';
import { skipNextRoundBreak } from './roundBreak';

export type ResultData = {
  score: number;
  best: number;
  isRecord: boolean;
  /** Offer extra time for a rewarded ad. */
  canContinue: boolean;
  continueSeconds: number;
};

/** `continue`: the player watched a rewarded ad, the round goes on. */
export type ResultAnswer = 'continue' | 'again' | 'menu';

const BUTTON_WIDTH = 560;
const BUTTON_STEP = 150;

/** The end of a demo round: the score, the record and what to do next. */
export class ResultPopup extends Popup<ResultAnswer> {
  protected _className = 'ResultPopup';
  private _score: Phaser.GameObjects.Text;
  private _record: Phaser.GameObjects.Text;
  private _btnContinue?: RewardedButton;
  private _btnAgain: MyTextButton;
  private _btnMenu: MyTextButton;

  constructor(
    scene: Phaser.Scene,
    private readonly info: ResultData
  ) {
    super(scene, 860, info.canContinue ? 940 : 790);
    const top = -this.panelHeight / 2;

    this._score = new Phaser.GameObjects.Text(scene, 0, top + 245, '', {
      ...Theme.text.title,
      color: cssColor(Theme.color.accent),
    }).setOrigin(0.5);
    this._record = new Phaser.GameObjects.Text(scene, 0, top + 350, '', Theme.text.body);
    this._record.setOrigin(0.5);
    if (info.isRecord) this._record.setColor(cssColor(Theme.skin.reward.fill));
    this.content.add([this._score, this._record]);

    let y = top + 490;
    if (info.canContinue) {
      this._btnContinue = new RewardedButton(
        scene,
        () => t('demo_btn_continue', { seconds: info.continueSeconds }),
        () => {
          skipNextRoundBreak();
          this.close('continue');
        },
        BUTTON_WIDTH
      );
      this.content.add(this._btnContinue.setPosition(0, y));
      y += BUTTON_STEP;
    }
    this._btnAgain = textButton(scene, '', () => this.close('again'), this, {
      width: BUTTON_WIDTH,
      skin: Theme.skin.primary,
      icon: 'icons/restart',
    });
    this._btnMenu = textButton(scene, '', () => this.close('menu'), this, {
      width: BUTTON_WIDTH,
      icon: 'icons/home',
    });
    this.content.add([
      this._btnAgain.setPosition(0, y),
      this._btnMenu.setPosition(0, y + BUTTON_STEP),
    ]);

    this.updateTexts();
  }

  protected updateTexts(): void {
    const { score, best, isRecord } = this.info;
    this.setTitle(t('demo_result_title'));
    this._score.setText(t('demo_result_score', { count: score }));
    this._record.setText(isRecord ? t('demo_result_record') : t('demo_best', { count: best }));
    this._btnAgain.setText(t('demo_btn_again'));
    this._btnMenu.setText(t('btn_menu'));
  }

  protected close(result: ResultAnswer): void {
    this._btnContinue?.cancel();
    this._btnAgain.disabled = this._btnMenu.disabled = true;
    super.close(result);
  }
}
