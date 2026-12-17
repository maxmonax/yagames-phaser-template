// Turns a fresh copy of the template into a new game:
//
//   npm run init -- my-game "My Game"
//
// Sets the package name and version, the page title, the save key and the title on
// the menu screen, keeps both template READMEs under TEMPLATE.* and removes itself.
// The demo round is left in place as a working example: the list of what to delete
// is in docs/GUIDE.md, "Starting a new game".
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const args = process.argv.slice(2);
const force = args.includes('--force');
const [name, title = name] = args.filter((arg) => !arg.startsWith('--'));

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const read = (file) => readFileSync(join(root, file), 'utf8');
const write = (file, text) => writeFileSync(join(root, file), text);

/** Replaces the first match of `pattern`; a file that does not match is a reason to stop. */
function replaceIn(file, pattern, replacement) {
  const text = read(file);
  if (!pattern.test(text)) fail(`${file}: nothing matches ${pattern}, the file is not changed.`);
  write(
    file,
    text.replace(pattern, () => replacement)
  );
  console.log(`✓ ${file}`);
}

/** A TypeScript string literal the way Prettier would write it. */
function quote(text) {
  const escaped = text.replaceAll('\\', '\\\\');
  if (text.includes("'") && !text.includes('"')) return `"${escaped}"`;
  return `'${escaped.replaceAll("'", "\\'")}'`;
}

if (!name || !/^[a-z0-9][a-z0-9._-]*$/.test(name)) {
  fail(
    'Usage: npm run init -- <package-name> ["Game Title"]\n' +
      '  package-name: lower-case letters, digits, "-", "." and "_", e.g. my-game'
  );
}

const pkg = JSON.parse(read('package.json'));
if (pkg.name !== 'yagames-phaser-template' && !force) {
  fail(`The project is already named "${pkg.name}". Pass --force to rename it again.`);
}

// package.json and the lock file
pkg.name = name;
pkg.version = '0.1.0';
pkg.description = title;
delete pkg.scripts.init;
write('package.json', `${JSON.stringify(pkg, null, 2)}\n`);
console.log('✓ package.json');

if (existsSync(join(root, 'package-lock.json'))) {
  const lock = JSON.parse(read('package-lock.json'));
  lock.name = name;
  lock.version = pkg.version;
  if (lock.packages?.['']) {
    lock.packages[''].name = name;
    lock.packages[''].version = pkg.version;
  }
  write('package-lock.json', `${JSON.stringify(lock, null, 2)}\n`);
  console.log('✓ package-lock.json');
}

// The page title, the save key and the title on the menu screen
const htmlTitle = title.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
replaceIn('index.html', /<title>[^<]*<\/title>/, `<title>${htmlTitle}</title>`);
replaceIn('src/data/Config.ts', /KEY: '[^']*'/, `KEY: '${name}'`);
// One file per language: en.ts, ru.ts, ja.ts...
const locales = readdirSync(join(root, 'src/locale')).filter((file) => /^[a-z]{2}\.ts$/.test(file));
for (const locale of locales) {
  replaceIn(`src/locale/${locale}`, /menu_title: (['"]).*\1,/, `menu_title: ${quote(title)},`);
}

// Keep the language switch working after the template gets its own README.
for (const suffix of ['.md', '.en.md']) {
  const file = `TEMPLATE${suffix}`;
  renameSync(join(root, `README${suffix}`), join(root, file));
  write(
    file,
    read(file).replaceAll('README.en.md', 'TEMPLATE.en.md').replaceAll('README.md', 'TEMPLATE.md')
  );
}
write(
  'README.md',
  [
    `# ${title}`,
    '',
    'Built with Phaser 3, TypeScript and Vite.',
    '',
    '[Русский](TEMPLATE.md) · [English](TEMPLATE.en.md) · [Developer guide](docs/GUIDE.md)',
    '',
    '```sh',
    'npm ci',
    'npm run dev        # http://localhost:9100',
    'npm run check      # types, lint, formatting, unit tests',
    'npm run build:all  # dist/<platform>',
    '```',
    '',
  ].join('\n')
);
console.log('✓ README.md (the template guides are now TEMPLATE.md and TEMPLATE.en.md)');

rmSync(fileURLToPath(import.meta.url));

console.log(`
"${title}" is ready. Next:
  - replace the icons in public/assets/icons/
  - set the game size and orientation in src/data/Config.ts
  - translate the title in src/locale/ if it differs between languages
  - see "Starting a new game" in docs/GUIDE.md for the rest, including how to remove the demo`);
