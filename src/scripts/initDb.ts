import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import mysql, { ConnectionOptions } from 'mysql2/promise';

dotenv.config();

function getRequiredEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function buildSslConfig(): ConnectionOptions['ssl'] | undefined {
  if (process.env.DB_SSL === 'false') {
    return undefined;
  }

  if (process.env.DB_CA_CERT && process.env.DB_CA_CERT.trim().length > 0) {
    return {
      ca: process.env.DB_CA_CERT.replace(/\\n/g, '\n'),
    };
  }

  if (process.env.DB_SSL_CA_PATH && process.env.DB_SSL_CA_PATH.trim().length > 0) {
    const resolvedPath = path.resolve(process.env.DB_SSL_CA_PATH);
    return {
      ca: fs.readFileSync(resolvedPath, 'utf8'),
    };
  }

  return { rejectUnauthorized: false };
}

async function initDb(): Promise<void> {
  const host = getRequiredEnv('DB_HOST');
  const port = Number(process.env.DB_PORT || '3306');
  const user = getRequiredEnv('DB_USER');
  const password = process.env.DB_PASSWORD ?? '';
  const database = getRequiredEnv('DB_NAME');

  if (!Number.isInteger(port) || port <= 0) {
    throw new Error(`Invalid DB_PORT: ${process.env.DB_PORT}`);
  }

  const schemaPath = path.resolve(__dirname, '../../db/schema.sql');
  const seedPath = path.resolve(__dirname, '../../db/seed.sql');

  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  const seedSql = fs.readFileSync(seedPath, 'utf8');

  const ssl = buildSslConfig();

  console.log(`[db:init] Connecting to ${user}@${host}:${port}/${database} (SSL: ${ssl ? 'enabled' : 'disabled'})...`);

  const connection = await mysql.createConnection({
    host,
    port,
    user,
    password,
    ssl,
    multipleStatements: true,
    timezone: 'Z',
  });

  try {
    const escapedDb = mysql.escapeId(database);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS ${escapedDb} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
    await connection.query(`USE ${escapedDb}`);

    console.log('[db:init] Running schema.sql...');
    await connection.query(schemaSql);
    console.log('[db:init] Schema applied successfully.');

    console.log('[db:init] Running seed.sql...');
    await connection.query(seedSql);
    console.log('[db:init] Seed applied successfully.');

    const [subjectCountRows] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS count FROM subjects'
    );
    const [sectionCountRows] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS count FROM sections'
    );
    const [videoCountRows] = await connection.query<mysql.RowDataPacket[]>(
      'SELECT COUNT(*) AS count FROM videos'
    );

    console.log(
      `[db:init] Done! Database ready (${subjectCountRows[0]?.count ?? 0} subjects, ${sectionCountRows[0]?.count ?? 0} sections, ${videoCountRows[0]?.count ?? 0} videos).`
    );
  } finally {
    await connection.end();
    console.log('[db:init] Connection closed.');
  }
}

initDb().catch((err) => {
  console.error('[db:init] Failed to initialize database:', err instanceof Error ? err.message : err);
  process.exit(1);
});
