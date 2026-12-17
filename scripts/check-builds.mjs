// Check all platforms in CI, or a single build with npm run check:builds -- yandex.
import { runnerImport } from 'vite';

const {
  module: { checkedBuilds },
} = await runnerImport('./scripts/release.ts', { configFile: false });
try {
  for (const { id } of checkedBuilds(process.argv.slice(2))) {
    console.log(`✓ ${id}: only the expected SDK and production assets`);
  }
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exitCode = 1;
}
