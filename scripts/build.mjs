import { existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(cmd, cwd = rootDir) {
  console.log(`[build] > ${cmd}`);
  execSync(cmd, { cwd, stdio: 'inherit' });
}

if (!existsSync(path.join(rootDir, 'backend', 'node_modules', 'typescript'))) {
  run('npm --prefix backend install --include=dev');
}

if (!existsSync(path.join(rootDir, 'frontend', 'node_modules', 'vite'))) {
  run('npm --prefix frontend install --include=dev');
}

run('npm --prefix backend run build');
run('npm --prefix frontend run build');
