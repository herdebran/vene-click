import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import * as schema from "./schema"; // Asegúrate de que la ruta a tu schema sea correcta

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

// Patrón para evitar múltiples pools de conexión en desarrollo (Next.js HMR)
const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsMysqlPool?: mysql.Pool;
};

export const pool =
  globalForDb.__arenaNextJsMysqlPool ??
  mysql.createPool(databaseUrl);

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsMysqlPool = pool;
}

// Inicializamos drizzle pasando el schema para tener autocompletado y type-safety total
export const db = drizzle(pool, { schema, mode: "default" });