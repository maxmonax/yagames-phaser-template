// Shared by check:builds and zip. Check exactly the bytes passed to the ZIP writer.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, posix, relative, sep } from 'node:path';
import { ATLASES } from '../src/data/Assets';
import { AUDIO_LOAD_DATA } from '../src/data/AudioData';
import { LOCALES } from '../src/locale/LocaleMng';
import { PLATFORMS, type PlatformId } from '../src/platform/platforms';

type Files = Record<string, Uint8Array>;

const SDK_GLOBALS: Record<PlatformId, string | null> = {
  web: null,
  yandex: 'YaGames',
  crazygames: 'CrazyGames',
  poki: 'PokiSDK',
};
const SKIP = new Set(['.DS_Store', 'Thumbs.db', 'Desktop.ini']);
const DEV_CODE =
  /dev-ad-simulator|\/@vite\/client|sourceMappingURL=data:|\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?=[:/?#"'\x60]|$)|sdk\.games\.s3\.yandex\.net/i;
const BRAND = /яндекс|\byandex(?:games)?\b/i;
const utf8 = new TextDecoder();

/** Check player-facing strings, not adapter identifiers, log messages or the README. */
export function checkPlayerText(html: string, locales: Record<string, Record<string, string>>) {
  const page = html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, '');
  const labels = page.match(/\s(?:alt|title|placeholder|aria-label)\s*=\s*(?:"[^"]*"|'[^']*')/gi);
  if (BRAND.test(page.replace(/<[^>]+>/g, ' ')) || labels?.some((label) => BRAND.test(label))) {
    throw new Error('index.html names Yandex in the title or page text.');
  }
  for (const [lang, texts] of Object.entries(locales)) {
    for (const [key, text] of Object.entries(texts)) {
      if (BRAND.test(text)) throw new Error(`${lang}.${key} names Yandex in a translation.`);
    }
  }
}

export function checkRelease(platform: PlatformId, files: Files) {
  function requireFile(name: string) {
    if (!files[name]?.length) throw new Error(`Missing or empty file: ${name}`);
  }

  // A build may be served from any subfolder. Only the portal SDK is host-relative or remote.
  function checkPath(from: string, ref: string) {
    if (/^(data:|#)/i.test(ref)) return;
    const path = decodeURIComponent(ref.split(/[?#]/)[0]);
    if (!path || /^\/|\\|^[\w+.-]+:/.test(path)) {
      throw new Error(`${from} needs a relative URL: ${ref}`);
    }
    const target = posix.join(posix.dirname(from), path);
    if (target.startsWith('../')) throw new Error(`${from} points outside the game: ${ref}`);
    requireFile(target);
  }

  requireFile('index.html');
  const html = utf8.decode(files['index.html']).replace(/<!--[\s\S]*?-->/g, '');
  const sdk = PLATFORMS[platform].sdk;
  let sdkCount = 0;
  let entry = false;
  for (const [tag, kind] of html.matchAll(/<(script|link|img|source|audio|video)\b[^>]*>/gi)) {
    const ref = tag.match(/\s(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!ref) continue;
    const url = ref[1] ?? ref[2] ?? ref[3];
    if (kind.toLowerCase() === 'script') {
      if (url === sdk) {
        if (platform === 'yandex' && !/\sasync(?=[\s=>])/i.test(tag)) {
          throw new Error('The /sdk.js script must load asynchronously.');
        }
        sdkCount++;
        continue;
      }
      if (/\stype\s*=\s*["']module["']/i.test(tag)) entry = true;
    }
    checkPath('index.html', url);
  }
  if (sdk && sdkCount !== 1) throw new Error(`Expected exactly one SDK script: ${sdk}`);
  if (!entry) throw new Error('index.html is missing its game module.');
  if (Object.hasOwn(files, 'sdk.js')) throw new Error('Remove the local copy of sdk.js.');

  // Game assets loaded at runtime are not referenced in the HTML.
  for (const key of ATLASES) {
    requireFile(`assets/atlases/${key}.png`);
    requireFile(`assets/atlases/${key}.json`);
  }
  for (const { file } of AUDIO_LOAD_DATA) requireFile(`assets/audio/${file}`);

  const globals = new Set<string>();
  for (const [name, data] of Object.entries(files)) {
    if (
      /[\\:*?"<>|]/.test(name) ||
      name.split('/').some((part) => !part || part === '..' || part === '.')
    ) {
      throw new Error(`Invalid archive path: ${name}`);
    }
    if (/\.map$/i.test(name)) throw new Error(`Source map in the release: ${name}`);
    if (!/\.(?:m?js|html|css)$/i.test(name)) continue;
    const text = utf8.decode(data);
    const dev = text.match(DEV_CODE);
    if (dev) throw new Error(`Development code or URL in ${name}: ${dev[0]}`);
    if (name.endsWith('.css')) {
      for (const [, url] of text.matchAll(/url\(\s*["']?([^)"'\s]+)/gi)) checkPath(name, url);
    }
    if (!name.endsWith('.js') && !name.endsWith('.mjs')) continue;
    for (const marker of Object.values(SDK_GLOBALS)) {
      if (marker && text.includes(marker)) globals.add(marker);
    }
    // Vite emits static imports and dynamic imports of the selected adapter.
    for (const [, url] of text.matchAll(/\b(?:from|import\s*\(?)\s*["'`]([^"'`]+\.m?js)["'`]/g))
      checkPath(name, url);
  }
  const own = SDK_GLOBALS[platform];
  if (own && !globals.delete(own)) throw new Error(`Missing SDK adapter: ${own}`);
  if (globals.size) throw new Error(`Foreign SDK adapter: ${[...globals].join(', ')}`);
  if (platform === 'yandex') checkPlayerText(html, LOCALES);
}

function readBuild(dir: string): Files {
  const files: Files = Object.create(null);
  for (const file of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (file.isDirectory() || SKIP.has(file.name)) continue;
    const path = join(file.parentPath, file.name);
    if (!file.isFile()) throw new Error(`Not a regular file: ${path}`);
    files[relative(dir, path).split(sep).join('/')] = readFileSync(path);
  }
  return files;
}

/** By default CI checks every platform. The ZIP command packs only existing builds. */
export function* checkedBuilds(requested: string[], existingOnly = false) {
  const targets = requested.length
    ? requested
    : Object.keys(PLATFORMS).filter((id) => !existingOnly || existsSync(join('dist', id)));
  if (!targets.length) throw new Error('Nothing to pack. Run a platform build first.');
  console.log(`Game languages (src/locale): ${Object.keys(LOCALES).join(', ')}`);

  for (const id of targets) {
    if (!Object.hasOwn(PLATFORMS, id)) throw new Error(`Unknown platform: ${id}`);
    const dir = join('dist', id);
    if (!existsSync(join(dir, 'index.html')))
      throw new Error(`${dir}/index.html is missing. Build ${id} first.`);
    const files = readBuild(dir);
    try {
      checkRelease(id as PlatformId, files);
    } catch (error) {
      throw new Error(`${dir}: ${(error as Error).message}`, { cause: error });
    }
    const sizes = Object.values(files).map((file) => file.byteLength);
    console.log(
      `✓ ${dir}: ${sizes.length} files, ${sizes.reduce((sum, n) => sum + n, 0)} bytes unpacked`
    );
    yield { id, files };
  }
}
