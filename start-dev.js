const { spawn } = require('child_process');
const path = require('path');

const rootDir = __dirname;
const backendDir = path.join(rootDir, 'backend');
const frontendDir = path.join(rootDir, 'frontend');

console.log('\x1b[1m\x1b[35m==================================================\x1b[0m');
console.log('\x1b[1m\x1b[33m   ✦ DSS TEXTILES FULLSTACK DEV RUNNER ✦           \x1b[0m');
console.log('\x1b[1m\x1b[35m==================================================\x1b[0m');
console.log('\x1b[36m[BACKEND] \x1b[0mStarting NestJS API in ./backend on port 5000...');
console.log('\x1b[32m[FRONTEND]\x1b[0m Starting Vite Dev Server in ./frontend on port 5173...');
console.log('\x1b[90mPress Ctrl+C to terminate both servers cleanly.\x1b[0m\n');

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

// Spawn Backend
const backend = spawn(npmCmd, ['run', 'start:dev'], {
  cwd: backendDir,
  shell: true,
  stdio: 'pipe',
  env: { ...process.env, FORCE_COLOR: '1' }
});

// Spawn Frontend
const frontend = spawn(npmCmd, ['run', 'dev'], {
  cwd: frontendDir,
  shell: true,
  stdio: 'pipe',
  env: { ...process.env, FORCE_COLOR: '1' }
});

function pipePrefixed(stream, prefix, color) {
  let buffer = '';
  stream.on('data', (data) => {
    buffer += data.toString();
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop(); // keep partial line
    for (const line of lines) {
      if (line.trim().length > 0) {
        console.log(`${color}${prefix}\x1b[0m ${line}`);
      }
    }
  });
}

pipePrefixed(backend.stdout, '[BACKEND] ', '\x1b[36m');
pipePrefixed(backend.stderr, '[BACKEND] ', '\x1b[31m');
pipePrefixed(frontend.stdout, '[FRONTEND]', '\x1b[32m');
pipePrefixed(frontend.stderr, '[FRONTEND]', '\x1b[33m');

function cleanup() {
  console.log('\n\x1b[33mShutting down DSS Textiles servers...\x1b[0m');
  if (isWin) {
    if (backend.pid) spawn('taskkill', ['/pid', backend.pid.toString(), '/f', '/t']);
    if (frontend.pid) spawn('taskkill', ['/pid', frontend.pid.toString(), '/f', '/t']);
  } else {
    backend.kill('SIGINT');
    frontend.kill('SIGINT');
  }
  process.exit();
}

process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);
process.on('exit', cleanup);
