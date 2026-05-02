import { Pool, neonConfig } from "@neondatabase/serverless";
import ws from "ws";

neonConfig.webSocketConstructor = ws;

export interface SqlClient {
  query<T = Record<string, unknown>>(
    text: string,
    params?: unknown[]
  ): Promise<T[]>;
  transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T>;
}

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS entities (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    category TEXT NOT NULL,
    role TEXT,
    relevance TEXT,
    tags TEXT,
    tracking TEXT,
    website TEXT,
    notes TEXT,
    last_verified TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS affiliated_people (
    id SERIAL PRIMARY KEY,
    entity_id INTEGER NOT NULL REFERENCES entities(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    title TEXT,
    bio TEXT,
    linkedin_url TEXT,
    lookup_updated_at TIMESTAMPTZ
  )`,
  `CREATE TABLE IF NOT EXISTS undo_log (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    action_type TEXT NOT NULL,
    payload TEXT NOT NULL
  )`,
];

export async function initSchema(client: SqlClient): Promise<void> {
  for (const stmt of SCHEMA_STATEMENTS) {
    await client.query(stmt);
  }
}

let _pool: Pool | null = null;
let _initPromise: Promise<void> | null = null;

function getPool(): Pool {
  if (!_pool) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL not configured");
    _pool = new Pool({ connectionString: url });
  }
  return _pool;
}

function poolClient(pool: Pool): SqlClient {
  return {
    async query<T>(text: string, params: unknown[] = []) {
      const result = await pool.query(text, params as unknown[]);
      return result.rows as T[];
    },
    async transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T> {
      const conn = await pool.connect();
      try {
        await conn.query("BEGIN");
        const tx: SqlClient = {
          async query<U>(text: string, params: unknown[] = []) {
            const r = await conn.query(text, params as unknown[]);
            return r.rows as U[];
          },
          async transaction() {
            throw new Error("nested transactions not supported");
          },
        };
        const out = await fn(tx);
        await conn.query("COMMIT");
        return out;
      } catch (err) {
        await conn.query("ROLLBACK");
        throw err;
      } finally {
        conn.release();
      }
    },
  };
}

export async function getDb(): Promise<SqlClient> {
  const client = poolClient(getPool());
  if (!_initPromise) {
    _initPromise = initSchema(client).catch((err) => {
      _initPromise = null;
      throw err;
    });
  }
  await _initPromise;
  return client;
}
