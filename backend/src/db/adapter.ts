import { AsyncLocalStorage } from 'node:async_hooks';
import { Pool, type PoolClient } from 'pg';
import { env } from '../config/env.js';
import { getDb, runMigrations } from './database.js';
import { POSTGRES_ANALYTICS_INIT_SQL, POSTGRES_INIT_SQL } from './postgresSchema.js';

let pgPool: Pool | null = null;
let initializedPromise: Promise<void> | null = null;
const pgTxClientStorage = new AsyncLocalStorage<PoolClient>();

export function isPostgresMode(): boolean {
  return Boolean(env.databaseUrl);
}

function parseSafeDbMeta(rawUrl: string): { host: string; port: string; normalizedUrl: string } {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname || 'unknown';
    const port = u.port || '5432';
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (!isLocal && u.searchParams.has('sslmode')) {
      u.searchParams.delete('sslmode');
    }
    return { host, port, normalizedUrl: u.toString() };
  } catch {
    return { host: 'invalid-url', port: 'unknown', normalizedUrl: rawUrl };
  }
}

function getPool(): Pool {
  if (pgPool) return pgPool;
  const { host, port, normalizedUrl } = parseSafeDbMeta(env.databaseUrl);
  const isLocal = host === 'localhost' || host === '127.0.0.1';
  console.log(`[db] Initializing PostgreSQL pool (host=${host}, port=${port}, vercel=${env.isVercel})`);

  pgPool = new Pool({
    connectionString: normalizedUrl,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: env.isVercel ? 4 : 5,
    connectionTimeoutMillis: 15000,
    query_timeout: 20000,
    idleTimeoutMillis: 10000,
    allowExitOnIdle: env.isVercel,
  });

  pgPool.on('error', (err) => {
    const pgErr = err as { code?: string; message?: string };
    console.error(`[db] Pool idle client error: code=${pgErr.code || 'UNKNOWN'} msg=${pgErr.message || String(err)}`);
  });

  return pgPool;
}

export async function checkDatabaseHealth(): Promise<{
  connected: boolean;
  mode: 'postgres' | 'sqlite';
  host: string;
  port: string;
  latencyMs: number;
  errorCode?: string;
  errorMessage?: string;
}> {
  const start = Date.now();
  if (!isPostgresMode()) {
    try {
      const db = getDb();
      db.prepare('SELECT 1 AS ok').get();
      return {
        connected: true,
        mode: 'sqlite',
        host: 'local-sqlite',
        port: 'file',
        latencyMs: Date.now() - start,
      };
    } catch (err) {
      const e = err as { code?: string; message?: string };
      return {
        connected: false,
        mode: 'sqlite',
        host: 'local-sqlite',
        port: 'file',
        latencyMs: Date.now() - start,
        errorCode: e.code || 'SQLITE_ERROR',
        errorMessage: e.message || 'SQLite check failed',
      };
    }
  }

  const { host, port } = parseSafeDbMeta(env.databaseUrl);
  try {
    await Promise.race([
      getPool().query('SELECT 1 AS ok'),
      new Promise((_, reject) =>
        setTimeout(() => reject(Object.assign(new Error('Database health check timed out after 5000ms'), { code: 'ETIMEDOUT' })), 5000)
      ),
    ]);
    const latencyMs = Date.now() - start;
    console.log(`[db] Health SELECT 1 OK in ${latencyMs}ms (host=${host}, port=${port})`);
    return {
      connected: true,
      mode: 'postgres',
      host,
      port,
      latencyMs,
    };
  } catch (err) {
    const e = err as { code?: string; message?: string };
    const latencyMs = Date.now() - start;
    console.error(
      `[db] Health SELECT 1 FAILED in ${latencyMs}ms (host=${host}, port=${port}) code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`
    );
    return {
      connected: false,
      mode: 'postgres',
      host,
      port,
      latencyMs,
      errorCode: e.code || 'DB_CONNECT_ERROR',
      errorMessage: e.message || 'Unable to connect to PostgreSQL',
    };
  }
}

function toPgSql(sql: string, forInsertId = false): string {
  let idx = 0;
  let converted = sql
    .replace(/datetime\('now'\)/gi, 'NOW()')
    .replace(/INSERT\s+OR\s+IGNORE\s+INTO/gi, 'INSERT INTO')
    .replace(
      /\b([a-zA-Z_][a-zA-Z0-9_]*\.)?(is_active|is_featured|is_new_arrival|is_bestseller|is_in_stock|is_primary|enable_colors|enable_sizes|enable_designs|show_newsletter|delivery_enabled|is_approved)\s*=\s*([01])\b/gi,
      (_m, prefix = '', col, val) => `CAST(${prefix}${col} AS INTEGER) = ${val}`
    )
    .replace(/\?/g, () => `$${++idx}`);

  if (/INSERT\s+OR\s+IGNORE\s+INTO/i.test(sql)) {
    converted += ' ON CONFLICT DO NOTHING';
  }

  if (forInsertId && /^\s*INSERT\s+INTO/i.test(converted) && !/RETURNING\s+/i.test(converted) && !/ON\s+CONFLICT/i.test(converted)) {
    converted += ' RETURNING id';
  }

  return converted;
}

export async function dbGet<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T | undefined> {
  if (!isPostgresMode()) {
    const db = getDb();
    return db.prepare(sql).get(...(params as never[])) as unknown as T | undefined;
  }
  try {
    const runner = pgTxClientStorage.getStore() || getPool();
    const res = await runner.query(toPgSql(sql), params);
    return res.rows[0] as T | undefined;
  } catch (err) {
    const e = err as { code?: string; message?: string };
    console.error(`[dbGet] Error code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`);
    throw err;
  }
}

export async function dbAll<T = Record<string, unknown>>(
  sql: string,
  params: unknown[] = []
): Promise<T[]> {
  if (!isPostgresMode()) {
    const db = getDb();
    return db.prepare(sql).all(...(params as never[])) as unknown as T[];
  }
  try {
    const runner = pgTxClientStorage.getStore() || getPool();
    const res = await runner.query(toPgSql(sql), params);
    return res.rows as T[];
  } catch (err) {
    const e = err as { code?: string; message?: string };
    console.error(`[dbAll] Error code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`);
    throw err;
  }
}

export async function dbRun(
  sql: string,
  params: unknown[] = [],
  client?: PoolClient
): Promise<{ lastInsertRowid: number; changes: number }> {
  if (!isPostgresMode()) {
    const db = getDb();
    const res = db.prepare(sql).run(...(params as never[]));
    return {
      lastInsertRowid: Number(res.lastInsertRowid || 0),
      changes: Number(res.changes || 0),
    };
  }
  const runner = client || pgTxClientStorage.getStore() || getPool();
  const nonIdTable = /^\s*INSERT\s+INTO\s+(analytics_visitors|analytics_sessions|analytics_daily_aggregates|analytics_product_metrics|analytics_order_attributions|order_sequences)\b/i.test(sql);
  const isInsert =
    /^\s*INSERT\s+INTO/i.test(sql) &&
    !nonIdTable &&
    !/ON\s+CONFLICT/i.test(sql) &&
    !/INSERT\s+OR\s+IGNORE/i.test(sql);
  const pgSql = toPgSql(sql, isInsert);
  const res = await runner.query(pgSql, params);
  return {
    lastInsertRowid: Number(res.rows[0]?.id || 0),
    changes: Number(res.rowCount || 0),
  };
}

export async function dbExec(sql: string): Promise<void> {
  if (!isPostgresMode()) {
    getDb().exec(sql);
    return;
  }
  const runner = pgTxClientStorage.getStore() || getPool();
  await runner.query(sql);
}

let sqliteTxQueue: Promise<unknown> = Promise.resolve();

export async function dbTransaction<T>(fn: () => Promise<T>): Promise<T> {
  if (!isPostgresMode()) {
    const runTx = async () => {
      const db = getDb();
      db.exec('BEGIN IMMEDIATE;');
      try {
        const result = await fn();
        db.exec('COMMIT;');
        return result;
      } catch (err) {
        db.exec('ROLLBACK;');
        throw err;
      }
    };
    const next = sqliteTxQueue.then(runTx, runTx);
    sqliteTxQueue = next.catch(() => {});
    return next;
  }
  const existingClient = pgTxClientStorage.getStore();
  if (existingClient) {
    return fn();
  }
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    const result = await pgTxClientStorage.run(client, fn);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback error
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function ensureDbInitialized(seedFn: () => Promise<void>): Promise<void> {
  if (initializedPromise) return initializedPromise;
  initializedPromise = (async () => {
    const start = Date.now();
    try {
      if (isPostgresMode()) {
        const pool = getPool();
        const tblRes = await pool.query(
          "SELECT to_regclass('public.products') AS products_tbl, to_regclass('public.orders') AS orders_tbl"
        );
        const hasCoreTables = Boolean(tblRes.rows[0]?.products_tbl && tblRes.rows[0]?.orders_tbl);

        if (!hasCoreTables) {
          console.log('[db] Core Postgres tables missing — running POSTGRES_INIT_SQL');
          await pool.query(POSTGRES_INIT_SQL);
        } else {
          const colRes = await pool.query(
            `SELECT table_name, column_name FROM information_schema.columns
             WHERE table_schema = 'public'
               AND ((table_name = 'hero_slides' AND column_name = 'description')
                 OR (table_name = 'product_variants' AND column_name IN ('stock_quantity', 'design_id'))
                 OR (table_name = 'product_colors' AND column_name = 'hex')
                 OR (table_name = 'product_designs' AND column_name = 'display_order')
                 OR (table_name = 'products' AND column_name IN ('product_mode', 'shipping_within_city', 'shipping_out_of_city'))
                 OR (table_name = 'pdp_settings' AND column_name IN ('store_origin_city', 'default_within_city_shipping', 'default_out_of_city_shipping', 'free_shipping_threshold'))
                 OR (table_name = 'orders' AND column_name = 'acquisition_source'))`
          );
          const boolCheck = await pool.query(
            `SELECT 1 FROM information_schema.columns
             WHERE table_schema = 'public'
               AND ((data_type = 'boolean' AND column_name IN ('is_active','is_featured','is_new_arrival','is_bestseller','is_in_stock','is_primary'))
                 OR (table_name = 'product_sizes' AND column_name = 'product_id' AND is_nullable = 'NO'))
             LIMIT 1`
          );
          if (colRes.rows.length < 13 || boolCheck.rows.length > 0) {
            console.log(`[db] Schema sync needed (cols=${colRes.rows.length}/13, bools=${boolCheck.rows.length}) — running POSTGRES_INIT_SQL`);
            await pool.query(POSTGRES_INIT_SQL);
          }
        }

        // Ensure analytics tables exist on existing production databases
        const analyticsTblRes = await pool.query(
          "SELECT to_regclass('public.analytics_sessions') AS ses_tbl, to_regclass('public.analytics_events') AS evt_tbl, to_regclass('public.analytics_settings') AS set_tbl, to_regclass('public.analytics_order_attributions') AS ord_tbl"
        );
        if (
          !analyticsTblRes.rows[0]?.ses_tbl ||
          !analyticsTblRes.rows[0]?.evt_tbl ||
          !analyticsTblRes.rows[0]?.set_tbl ||
          !analyticsTblRes.rows[0]?.ord_tbl
        ) {
          console.log('[db] Analytics Postgres tables missing — running POSTGRES_ANALYTICS_INIT_SQL');
          await pool.query(POSTGRES_ANALYTICS_INIT_SQL);
        }

        // Hero headings are optional: drop the legacy non-empty CHECK on existing databases.
        await pool.query(
          'ALTER TABLE hero_slides DROP CONSTRAINT IF EXISTS hero_slides_title_check'
        );

        console.log(`[db] Postgres schema ready in ${Date.now() - start}ms`);
      } else {
        runMigrations();
      }
      try {
        await seedFn();
      } catch (err) {
        const e = err as { code?: string; message?: string };
        console.error(`[seed] Seed failed (non-fatal): code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`);
      }
    } catch (err) {
      const e = err as { code?: string; message?: string };
      console.error(`[db] Initialization failed after ${Date.now() - start}ms: code=${e.code || 'UNKNOWN'} msg=${e.message || String(err)}`);
      initializedPromise = null;
      throw err;
    }
  })();
  return initializedPromise;
}
