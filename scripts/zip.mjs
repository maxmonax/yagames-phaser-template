// npm run zip packs existing builds. npm run zip -- yandex packs just dist/yandex/.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { zipSync } from 'fflate';
import { runnerImport } from 'vite';

const {
  module: { checkedBuilds },
} = await runnerImport('./scripts/release.ts', { configFile: false });
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

try {
  for (const { id, files } of checkedBuilds(process.argv.slice(2), true)) {
    const filename = `${pkg.name}-${id}-${pkg.version}.zip`;
    if (/[\\/:*?"<>|]/.test(filename)) throw new Error(`Invalid archive name: ${filename}`);
    const archive = join('dist', filename);
    const bytes = zipSync(files, { level: 9 });
    writeFileSync(archive, bytes);
    console.log(`✓ ${archive}: ${bytes.length} bytes compressed`);
  }
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exitCode = 1;
}
