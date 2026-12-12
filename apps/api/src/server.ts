import { createApplication } from './app.js';

const runtime = createApplication();
const port = Number(process.env.API_PORT ?? 3001);
runtime.server.listen(port, process.env.API_HOST || '127.0.0.1', () => {
  console.log(`API: http://127.0.0.1:${port}/api/health`);
  if (!process.env.DATABASE_URL)
    console.warn(
      'DATABASE_URL is missing: only the in-memory service API is available. Configure PostgreSQL and seed accounts for the full application.',
    );
});
for (const signal of ['SIGINT', 'SIGTERM'] as const)
  process.once(signal, () => {
    void runtime.close().then(() => process.exit(0));
  });
