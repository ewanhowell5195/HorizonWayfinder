let schemaReady = null

const ADDED_COLUMNS = [
  ["guesses", "mode", "TEXT"],
  ["guesses", "seconds", "REAL"],
  ["guesses", "time_limit", "INTEGER"],
  ["totals", "seconds", "REAL NOT NULL DEFAULT 0"],
  ["totals", "timed", "INTEGER NOT NULL DEFAULT 0"]
]

async function addColumn(db, table, column, type) {
  const { results } = await db.prepare(`PRAGMA table_info(${table})`).all()
  if (results.some(row => row.name === column)) {
    return
  }
  await db.prepare(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`).run().catch(error => {
    if (!/duplicate column/i.test(error.message)) {
      throw error
    }
  })
}

async function createSchema(db) {
  await db.batch([
    db.prepare("CREATE TABLE IF NOT EXISTS guesses (id INTEGER PRIMARY KEY, name TEXT NOT NULL, score INTEGER NOT NULL, game TEXT NOT NULL, x REAL NOT NULL, y REAL NOT NULL, mode TEXT, seconds REAL, time_limit INTEGER)"),
    db.prepare("CREATE TABLE IF NOT EXISTS totals (name TEXT PRIMARY KEY, count INTEGER NOT NULL, total INTEGER NOT NULL, distance REAL NOT NULL DEFAULT 0, seconds REAL NOT NULL DEFAULT 0, timed INTEGER NOT NULL DEFAULT 0)"),
    db.prepare("CREATE INDEX IF NOT EXISTS guesses_name ON guesses (name)")
  ])
  for (const [table, column, type] of ADDED_COLUMNS) {
    await addColumn(db, table, column, type)
  }
}

export function ensureGuesses(db) {
  schemaReady ??= createSchema(db).catch(error => {
    schemaReady = null
    throw error
  })
  return schemaReady
}
