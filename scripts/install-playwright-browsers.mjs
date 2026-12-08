import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const browserCache = join(projectRoot, 'node_modules', '.playwright-browsers');
const playwrightCli = join(projectRoot, 'node_modules', '@playwright', 'test', 'cli.js');

const result = spawnSync(process.execPath, [playwrightCli, 'install', 'chromium'], {
  cwd: projectRoot,
  env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: browserCache },
  stdio: 'inherit',
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
