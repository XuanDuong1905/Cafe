import EmbeddedPostgres from 'embedded-postgres';
import { mkdtemp, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { randomBytes } from 'node:crypto';
import { Redis } from 'ioredis';

const root = process.cwd();
await mkdir(resolve(root, '.test-data'), { recursive: true });
const databaseDir = await mkdtemp(resolve(root, '.test-data', 'postgres-'));
async function availablePort() {
  const probe = createServer();
  await new Promise((resolve) => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}
const port = await availablePort();
const password = randomBytes(24).toString('hex');
const postgres = new EmbeddedPostgres({
  databaseDir,
  port,
  user: 'cafe_test',
  password,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1'],
  onLog: () => {},
  onError: (message) => {
    if (String(message).includes('FATAL')) console.error(String(message));
  },
});
const env = {
  ...process.env,
  DATABASE_URL: `postgresql://cafe_test:${password}@127.0.0.1:${port}/cafe_test?schema=public`,
  ALLOW_DEV_STAFF_HEADERS: 'false',
  NODE_ENV: 'test',
  JWT_SECRET: randomBytes(32).toString('hex'),
  // Keep test dependency optimization separate from a running development web server.
  VITE_CACHE_DIR: resolve(databaseDir, 'vite-cache'),
};
env.API_PORT = String(await availablePort());
env.WEB_PORT = String(await availablePort());
env.RUNNER_MANAGED_SERVERS = 'true';
let redisProcess;
let redisClient;
if (process.env.REDIS_TEST_BINARY) {
  const redisPort = await availablePort();
  redisProcess = spawn(
    resolve(process.env.REDIS_TEST_BINARY),
    [
      '--bind',
      '127.0.0.1',
      '--port',
      String(redisPort),
      '--save',
      '',
      '--appendonly',
      'no',
    ],
    { cwd: databaseDir, stdio: 'ignore', windowsHide: true },
  );
  env.REDIS_URL = `redis://127.0.0.1:${redisPort}`;
  redisClient = new Redis(env.REDIS_URL, {
    retryStrategy: (attempt) => (attempt < 30 ? 100 : null),
  });
  redisClient.on('error', () => {});
  await redisClient.ping();
  console.log('Using isolated real Redis server.');
} else delete env.REDIS_URL;
function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      cwd: root,
      env,
      stdio: 'inherit',
      windowsHide: true,
    });
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0
        ? resolve()
        : reject(new Error(`Command failed with exit ${code}`)),
    );
  });
}
const webProcesses = [];
async function startServer(args, cwd, url) {
  const child = spawn(process.execPath, args, {
    cwd,
    env,
    stdio: 'ignore',
    windowsHide: true,
  });
  webProcesses.push(child);
  for (let attempt = 0; attempt < 100; attempt++) {
    if (child.exitCode !== null)
      throw new Error(`Test server exited with ${child.exitCode}`);
    try {
      if ((await fetch(url)).ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('Test server did not become ready');
}
try {
  console.log('Preparing isolated PostgreSQL 16 database…');
  await postgres.initialise();
  await postgres.start();
  await postgres.createDatabase('cafe_test');
  await run([
    'node_modules/prisma/build/index.js',
    'migrate',
    'deploy',
    '--schema',
    'apps/api/prisma/schema.prisma',
  ]);
  await run(['--import', 'tsx', 'apps/api/prisma/seed.ts']);
  await run([
    '--import',
    'tsx',
    '--test',
    '--test-concurrency=1',
    'apps/api/src/integration/full-flow.test.ts',
    'apps/api/src/integration/review-regressions.test.ts',
  ]);
  if (process.argv.includes('--browser')) {
    await startServer(
      ['--import', 'tsx', 'apps/api/src/server.ts'],
      root,
      `http://127.0.0.1:${env.API_PORT}/api/health`,
    );
    await startServer(
      [
        resolve(root, 'node_modules/vite/bin/vite.js'),
        '--host',
        '127.0.0.1',
        '--port',
        env.WEB_PORT,
        '--strictPort',
      ],
      resolve(root, 'apps/web'),
      `http://127.0.0.1:${env.WEB_PORT}`,
    );
    await run(['node_modules/@playwright/test/cli.js', 'test']);
  }
} finally {
  for (const child of webProcesses) child.kill();
  // pg_ctl shuts down cleanly on Windows; taskkill used by the library can hang in restricted shells.
  if (process.platform === 'win32') {
    const { pg_ctl } = await import('@embedded-postgres/windows-x64');
    await new Promise((resolve, reject) => {
      const child = spawn(
        pg_ctl,
        ['-D', databaseDir, 'stop', '-m', 'fast', '-w'],
        { stdio: 'inherit', windowsHide: true },
      );
      child.once('error', reject);
      child.once('exit', () => resolve());
    });
    // The library's exit hook calls the public stop method again.
    postgres.stop = async () => {};
  } else await postgres.stop();
  if (redisClient) await redisClient.call('SHUTDOWN', 'NOSAVE').catch(() => {});
  redisClient?.disconnect();
  redisProcess?.kill();
}
