import { db } from '../../src/db';

export async function clearAllTables() {
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map(table => table.clear()));
  });
};

export async function clearFs() {
  if (!navigator.storage?.getDirectory) {
    return;
  }

  const root = await navigator.storage.getDirectory();
  for await (const name of root.keys()) {
    await root.removeEntry(name, { recursive: true });
  }
};
