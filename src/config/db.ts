import fs from 'fs';
import path from 'path';
import mysql, { PoolOptions } from 'mysql2/promise';
import { env } from './env';

function buildSslConfig(): PoolOptions['ssl'] | undefined {
  if (!env.DB_SSL) {
    return undefined;
  }

  let ca: string | undefined;

  if (env.DB_CA_CERT && env.DB_CA_CERT.trim().length > 0) {
    ca = env.DB_CA_CERT.replace(/\\n/g, '\n');
  } else if (env.DB_SSL_CA_PATH && env.DB_SSL_CA_PATH.trim().length > 0) {
    const resolvedPath = path.resolve(env.DB_SSL_CA_PATH);
    ca = fs.readFileSync(resolvedPath, 'utf8');
  }

  return {
    ca,
    minVersion: 'TLSv1.2',
    rejectUnauthorized: env.DB_SSL_REJECT_UNAUTHORIZED,
  };
}

export const pool = mysql.createPool({
  host: env.DB_HOST,
  port: env.DB_PORT,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  database: env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  timezone: 'Z',
  ssl: buildSslConfig(),
});

export async function verifyDatabaseConnection(): Promise<void> {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}

export async function closeDatabasePool(): Promise<void> {
  await pool.end();
}
