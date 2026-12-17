import { describe, expect, it } from 'vitest';
import { checkPlayerText, checkRelease } from '../../scripts/release';
import { ATLASES } from '../../src/data/Assets';
import { AUDIO_LOAD_DATA } from '../../src/data/AudioData';
import { PLATFORMS, type PlatformId } from '../../src/platform/platforms';

const encode = (text: string) => new TextEncoder().encode(text);
const sdk = '<script async src="/sdk.js"></script>';
const body = '<title>Demo</title><script type="module" src="./bundle/main.js"></script>';
const adapter = {
  web: 'console.log("demo")',
  yandex: 'YaGames.init()',
  poki: 'PokiSDK.init()',
  crazygames: 'globalThis.CrazyGames.SDK.init()',
};

function example(id: PlatformId = 'yandex'): Record<string, Uint8Array> {
  const script = PLATFORMS[id].sdk;
  const html = script ? `<script async src="${script}"></script>${body}` : body;
  const files: Record<string, Uint8Array> = {
    'index.html': encode(html),
    'bundle/main.js': encode('import("./adapter.js")'),
    'bundle/adapter.js': encode(adapter[id]),
    'bundle/main.css': encode('@font-face{src:url("./font.woff2?abc")}'),
    'bundle/font.woff2': encode('font'),
  };
  for (const key of ATLASES) {
    files[`assets/atlases/${key}.png`] = encode('image');
    files[`assets/atlases/${key}.json`] = encode('{}');
  }
  for (const { file } of AUDIO_LOAD_DATA) files[`assets/audio/${file}`] = encode('audio');
  return files;
}

describe('release checks before packaging', () => {
  for (const id of Object.keys(PLATFORMS) as PlatformId[]) {
    it(`accepts an isolated ${id} build`, () => {
      expect(() => checkRelease(id, example(id))).not.toThrow();
    });
  }

  it.each([
    [body, /exactly one SDK/],
    ['<script src="/sdk.js"></script>' + body, /asynchronously/],
    [sdk + sdk + body, /exactly one SDK/],
    [sdk, /game module/],
    [
      sdk + body + '<script src="https://sdk.crazygames.com/crazygames-sdk-v3.js"></script>',
      /relative URL/,
    ],
    [sdk + body + '<img src="/assets/logo.png">', /relative URL/],
    [sdk + body + '<img src="../private.png">', /outside/],
    [sdk + body + '<img src="./gone.png">', /gone.png/],
    [sdk + body + '<title>Yandex Games template</title>', /names Yandex/],
    [sdk + body + '<button aria-label="Яндекс Игры"></button>', /names Yandex/],
  ])('rejects invalid HTML %s', (html, message) => {
    const files = example();
    files['index.html'] = encode(html);
    expect(() => checkRelease('yandex', files)).toThrow(message);
  });

  it.each([
    ['bundle/adapter.js', 'export {}', /Missing SDK adapter/],
    ['extra.js', 'PokiSDK.init()', /Foreign SDK/],
    ['sdk.js', 'YaGames', /local copy/],
    ['test.js', 'dev-ad-simulator', /Development/],
    ['test.js', 'http://localhost:9100', /Development/],
    ['test.js', 'https://sdk.games.s3.yandex.net', /Development/],
    ['test.js', '//# sourceMappingURL=data:application/json', /Development/],
    ['main.js.map', '{}', /Source map/],
    ['../other.txt', 'x', /Invalid archive path/],
    ['other.js', 'import("./missing.js")', /missing.js/],
    ['bundle/font.woff2', '', /font.woff2/],
    ['index.html', '', /index.html/],
  ])('rejects %s containing %s', (name, content, message) => {
    const files = example();
    files[name] = encode(content);
    expect(() => checkRelease('yandex', files)).toThrow(message);
  });

  it('distinguishes translations and visible HTML from SDK diagnostics', () => {
    const html = '<script>console.warn("Yandex Games SDK is late")</script><div id="yandex"></div>';
    expect(() => checkPlayerText(html, { en: { title: 'Game' } })).not.toThrow();
    expect(() => checkPlayerText(html, { ru: { policy: 'Профиль Яндекса' } })).toThrow(/ru.policy/);
  });

  it('checks files requested by Phaser at runtime', () => {
    const files = example();
    for (const name of Object.keys(files).filter((key) => key.startsWith('assets/'))) {
      const { [name]: removed, ...rest } = files;
      expect(removed.length).toBeGreaterThan(0);
      expect(() => checkRelease('yandex', rest)).toThrow(name);
    }
  });
});
