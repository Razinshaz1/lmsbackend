import app from './app';
import { closeDatabasePool, verifyDatabaseConnection } from './config/db';
import { env } from './config/env';

async function bootstrap(): Promise<void> {
  try {
    await verifyDatabaseConnection();
    console.log('[DB] Connected to MySQL database');
  } catch (err) {
    console.warn(
      '[DB] Warning: Could not verify database connection at startup. Ensure DB_* env vars are configured.',
      err instanceof Error ? err.message : err
    );
  }

  const server = app.listen(env.PORT, () => {
    console.log(`[SERVER] LMS API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  const shutdown = (signal: string) => {
    console.log(`[SERVER] Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      try {
        await closeDatabasePool();
        console.log('[DB] Connection pool closed');
      } catch (err) {
        console.error('[DB] Error closing connection pool:', err);
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

void bootstrap();
