let schemaReady = null

async function createSchema(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS guesses (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score INTEGER NOT NULL, game TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, mode TEXT)"),
    db.prepare("CREATE TABLE IF NOT EXISTS totals (name TEXT PRIMARY KEY, count INTEGER NOT NULL, total INTEGER NOT NULL, distance REAL NOT NULL DEFAULT 0)"),
    db.prepare("CREATE INDEX IF NOT EXISTS guesses_name ON guesses (name)")
  ])
  const { results } = await db.prepare("PRAGMA table_info(guesses)").all()
  if (!results.some(column => column.name === "mode")) {
    await db.prepare("ALTER TABLE guesses ADD COLUMN mode TEXT").run().catch(error => {
      if (!/duplicate column/i.test(error.message)) {
        throw error
      }
    })
  }
}

export function ensureGuesses(db) {
  schemaReady ??= createSchema(db).catch(error => {
    schemaReady = null
    throw error
  })
  return schemaReady
}
