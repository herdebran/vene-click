import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { getTableConfig } from "drizzle-orm/mysql-core";
import * as schema from "../db/schema";

test("all foreign keys have explicit unique names shorter than 64 characters", () => {
  const names = new Set<string>();
  for (const table of Object.values(schema)) {
    const config = getTableConfig(table);
    for (const key of config.foreignKeys) {
      const name = key.reference().name;
      assert.ok(name, `${config.name}: foreign key name must be explicit`);
      assert.ok(name.length < 64, `${name}: exceeds the identifier limit`);
      assert.equal(key.getName(), name);
      assert.ok(!names.has(name), `${name}: duplicate foreign key name`);
      names.add(name);
    }
    for (const index of config.indexes) {
      assert.ok(index.config.name.length < 64, `${index.config.name}: exceeds the identifier limit`);
    }
    for (const column of config.columns) {
      if (column.isUnique) assert.ok(column.uniqueName && column.uniqueName.length < 64);
    }
  }
  assert.equal(names.size, 21);
});

test("migration constraint names stay below 64 characters", () => {
  const directory = new URL("../../drizzle/", import.meta.url);
  let count = 0;
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".sql"))) {
    const content = readFileSync(new URL(file, directory), "utf8");
    for (const match of content.matchAll(/(?:CONSTRAINT|(?:DROP )?FOREIGN KEY|(?:UNIQUE )?INDEX)\s+`([^`]+)`/g)) {
      assert.ok(match[1].length < 64, `${file}: ${match[1]} exceeds the identifier limit`);
      count++;
    }
  }
  assert.ok(count > 0);
});

test("snapshot foreign keys match the schema and stay below 64 characters", () => {
  type SnapshotTable = { foreignKeys: Record<string, { name: string }> };
  const directory = new URL("../../drizzle/meta/", import.meta.url);
  const files = readdirSync(directory).filter((name) => name.endsWith("_snapshot.json")).sort();
  assert.ok(files.length > 0);
  const snapshots = files.map((file) => {
    const snapshot = JSON.parse(readFileSync(new URL(file, directory), "utf8")) as { tables: Record<string, SnapshotTable> };
    for (const table of Object.values(snapshot.tables)) {
      for (const [name, key] of Object.entries(table.foreignKeys)) {
        assert.equal(key.name, name);
        assert.ok(name.length < 64, `${file}: ${name} exceeds the identifier limit`);
      }
    }
    return snapshot;
  });
  const latest = snapshots.at(-1)!;
  for (const table of Object.values(schema)) {
    const config = getTableConfig(table);
    assert.deepEqual(
      config.foreignKeys.map((key) => key.getName()).sort(),
      Object.keys(latest.tables[config.name].foreignKeys).sort(),
      `${config.name}: snapshot differs from schema`,
    );
  }
});