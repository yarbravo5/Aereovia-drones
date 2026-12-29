#!/usr/bin/env node
/**
 * Aereovia local dev orchestrator.
 *
 * Starts both the FastAPI backend (uvicorn, from the local venv) and the
 * Vite frontend with prefixed, colored output. Run from the repo root:
 *
 *   npm run dev         -> backend + frontend
 *   npm run dev:web     -> frontend only (e.g. backend running in Docker)
 *   npm run dev:api     -> backend only
 *
 * The backend venv is auto-detected in this order (first match wins):
 *   1. AEREOVIA_VENV environment variable
 *   2. backend/.venv (standard location)
 *   3. %LOCALAPPDATA%\Aereovia\venv (machines where creating .venv inside
 *      the repo fails - see docs/development/development-guide.md 3.1)
 *
 * Press Ctrl+C to stop everything. If one process dies, the other is
 * stopped too (on Windows, process trees are killed via taskkill /T).
 */
import { spawn, spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = process.platform === 'win32';
const ONLY = process.argv[2] ?? '';

const COLORS = { api: '\x1b[35m', web: '\x1b[36m', dim: '\x1b[2m', reset: '\x1b[0m' };

const log = (name, color) => (line) => {
  if (line) process.stdout.write(`${color}[${name}]${COLORS.reset} ${line}\n`);
};

function findVenv() {
  const candidates = [];
  if (process.env.AEREOVIA_VENV) candidates.push(process.env.AEREOVIA_VENV);
  candidates.push(path.join(ROOT, 'backend', '.venv'));
  candidates.push(path.join(
    process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local'),
    'Aereovia',
    'venv',
  ));
  const exe = IS_WIN ? path.join('Scripts', 'uvicorn.exe') : path.join('bin', 'uvicorn');
  const py = IS_WIN ? path.join('Scripts', 'python.exe') : path.join('bin', 'python');
  for (const dir of candidates) {
    if (existsSync(path.join(dir, exe))) {
      return { uvicorn: path.join(dir, exe), python: path.join(dir, py) };
    }
  }
  return null;
}

const VENV = findVenv();
if (ONLY !== '--web-only' && !VENV) {
  console.error('[dev] backend venv not found. Create it once (guide 3.1-3.2):');
  console.error('      cd backend');
  console.error('      py -m venv .venv');
  console.error('      .venv\\Scripts\\python -m pip install -r requirements.txt');
  console.error('[dev] Alternative: backend in Docker (docker compose --profile backend up -d)');
  console.error('[dev] and start only the web side: npm run dev:web');
  process.exit(1);
}

// Non-fatal preflight: verify the backend can reach PostgreSQL, so a
// missing one-time bootstrap does not look like a mysterious API failure.
function dbPreflight() {
  let url = null;
  try {
    const env = readFileSync(path.join(ROOT, 'backend', '.env'), 'utf8');
    url = /^DATABASE_URL=(.+)$/m.exec(env)?.[1]?.trim() ?? null;
  } catch {
    // No .env file: uvicorn will surface the real error itself.
  }
  if (!url) {
    log('db', COLORS.dim)('backend/.env not found or has no DATABASE_URL - skipping DB check');
    return;
  }
  const probeCode = 'import sys; import psycopg; '
    + 'psycopg.connect(sys.argv[1].replace("postgresql+psycopg://", "postgresql://"), connect_timeout=3)';
  const res = spawnSync(VENV.python, ['-c', probeCode, url], { timeout: 15000 });
  if (res.status === 0) {
    log('db', COLORS.dim)('PostgreSQL: connection OK');
  } else {
    log('db', COLORS.dim)('PostgreSQL: connection FAILED - one-time bootstrap still pending.');
    log('db', COLORS.dim)('  psql -U postgres -f database/scripts/create-aereovia.sql  (see guide 5.3)');
  }
}

const procs = [];

function run(name, color, cmd, args, cwd) {
  // POSIX: spawn each child as leader of its own process group so shutdown
  // can kill the whole tree (npm -> vite grandchild). Windows relies on
  // taskkill /T instead, so detached stays off there.
  const child = spawn(cmd, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'], detached: !IS_WIN });
  const write = log(name, color);
  createInterface({ input: child.stdout }).on('line', write);
  createInterface({ input: child.stderr }).on('line', write);
  procs.push({ name, child });
}

if (ONLY !== '--web-only') console.log('[dev] api -> http://localhost:8000  (docs: /docs)');
if (ONLY !== '--api-only') console.log('[dev] web -> http://localhost:5173');
console.log('[dev] press Ctrl+C to stop everything');

if (ONLY !== '--web-only') {
  dbPreflight();
  run('api', COLORS.api, VENV.uvicorn, ['app.main:app', '--reload', '--port', '8000'], path.join(ROOT, 'backend'));
}
if (ONLY !== '--api-only') {
  const webCmd = IS_WIN ? 'cmd.exe' : 'npm';
  const webArgs = IS_WIN ? ['/c', 'npm', 'run', 'dev'] : ['run', 'dev'];
  run('web', COLORS.web, webCmd, webArgs, path.join(ROOT, 'frontend'));
}

let shuttingDown = false;
function shutdown(exitCode) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const { child } of procs) {
    if (child.exitCode === null && child.pid) {
      if (IS_WIN) {
        spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F']);
      } else {
        try {
          // Negative pid = the child's whole process group (npm + vite).
          process.kill(-child.pid, 'SIGTERM');
        } catch {
          // Group already exited on its own.
        }
      }
    }
  }
  process.exit(exitCode);
}

for (const { name, child } of procs) {
  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.error(`[dev] "${name}" exited (code ${code}) - shutting down everything.`);
    shutdown(code ?? 1);
  });
}
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) {
  process.on(sig, () => shutdown(0));
}
