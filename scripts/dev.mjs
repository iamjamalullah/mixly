import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const isWindows = process.platform === 'win32';

function launch(name, subDir) {
  const cwd = path.join(rootDir, subDir);
  const child = isWindows
    ? spawn('cmd.exe', ['/c', 'npm', 'run', 'dev'], {
        cwd,
        stdio: ['ignore', 'inherit', 'inherit'],
      })
    : spawn('npm', ['run', 'dev'], {
        cwd,
        stdio: ['ignore', 'inherit', 'inherit'],
      });

  child.on('exit', (code) => {
    if (code !== null && code !== 0) {
      console.error(`[${name}] exited with code ${code}`);
    }
  });

  return child;
}

const backend = launch('backend', 'backend');
const frontend = launch('frontend', 'frontend');

function shutdown() {
  backend.kill();
  frontend.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
