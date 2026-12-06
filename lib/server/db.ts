import postgres from "postgres";

const globalForDb = globalThis as unknown as { sql?: postgres.Sql };

export function getSql(): postgres.Sql {
  if (globalForDb.sql) {
    return globalForDb.sql;
  }

  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }

  // Supabase のトランザクションプーラー (port 6543) は prepared statement を使えない
  globalForDb.sql = postgres(url, {
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 10,
  });

  return globalForDb.sql;
}
