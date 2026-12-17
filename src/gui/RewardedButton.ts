import * as Phaser from 'phaser';
import { AdMng } from '@/ads/AdMng';
import { Config } from '@/data/Config';
import { LocaleMng, t } from '@/locale/LocaleMng';
import { MyTextButton } from './basic/MyTextButton';
import { fitText } from './fitText';
import { panelTexture } from './shapes';
import { Theme } from './Theme';

/**
 * One offer, one reward. Create only when AdMng.isRewardedReady() is true.
 * The caption describes the reward; the badge always identifies the ad.
 * Call cancel() when leaving the offer before a closing animation.
 */
export class RewardedButton extends MyTextButton {
  protected _className = 'RewardedButton';
  private readonly badge: Phaser.GameObjects.Text;
  private closed = false;

  constructor(
    scene: Phaser.Scene,
    private readonly caption: () => string,
    private readonly onEarned: () => void,
    width = 480
  ) {
    const height = 120;
    super(scene, 0, 0, {
      texture: Theme.atlas,
      frame: 'icons/video',
      imageSize: height / 2,
      imageTint: Theme.skin.reward.ink,
      skin: Theme.skin.reward,
      size: { w: width, h: height },
      hoverScaleFactor: 1.05,
      disabledAlpha: 0.8,
    });
    this.setClickListener(this.watch, this);

    const label = panelTexture(scene, 186, 52, {
      radius: 26,
      fill: Theme.skin.neutral.fill,
      edge: Theme.skin.reward.fill,
      edgeWidth: 4,
    });
    this.badge = new Phaser.GameObjects.Text(
      scene,
      0,
      -height / 2,
      '',
      Theme.text.button
    ).setOrigin(0.5);
    this._dummy.add([new Phaser.GameObjects.Image(scene, 0, -height / 2, label), this.badge]);
    const locale = LocaleMng.getInstance();
    const updateTexts = () => {
      this.badge.setText(t('ad_label'));
      fitText(this.badge, 150, 40);
      this.refresh();
    };
    updateTexts();
    locale.onLangChange(updateTexts);
    // Sample the real SDK cooldown on the scene clock. A hidden tab may skip several seconds.
    const clock = scene.time.addEvent({ delay: 250, loop: true, callback: () => this.refresh() });
    this.once(Phaser.GameObjects.Events.DESTROY, () => {
      this.closed = true;
      clock.remove();
      locale.offLangChange(updateTexts);
    });
  }

  cancel(): void {
    this.closed = true;
    this.disabled = true;
  }

  private refresh(): void {
    if (this.closed) return;
    const { rewardedReady, retryMs } = AdMng.status();
    this.disabled = !rewardedReady;
    let text = this.caption();
    if (retryMs > 0) {
      text =
        retryMs > Config.ADS.REWARDED_RETRY_MS - 2000
          ? t('ad_unavailable')
          : t('ad_retry', { seconds: Math.ceil(retryMs / 1000) });
    }
    if (this._caption.text !== text) this.setText(text);
  }

  private async watch(): Promise<void> {
    if (this.closed || this.disabled || !AdMng.isRewardedReady()) return;
    this.disabled = true;
    const pay = () => {
      if (this.closed) return;
      this.cancel();
      this.onEarned();
    };
    if (await AdMng.showRewarded(pay)) pay();
    else this.refresh();
  }
}
