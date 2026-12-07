// Copy the whole local SQLite database (server/store.db) into Supabase (PostgreSQL),
// keeping the same tables, columns, ids and values.
//
//   1. Put your Supabase connection string in server/.env as DATABASE_URL=...
//   2. node server/migrate-to-supabase.mjs            (refuses if Supabase already has store data)
//      node server/migrate-to-supabase.mjs --reset    (drops the store tables in Supabase first)
//
// Everything runs in one transaction: either all data arrives or nothing changes.
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'
import { openDb, toPg, supabaseEnv } from './db.js'

const dir = path.dirname(fileURLToPath(import.meta.url))
if (fs.existsSync(path.join(dir, '.env'))) process.loadEnvFile(path.join(dir, '.env'))
supabaseEnv()
const url = process.env.POSTGRES_URL_NON_POOLING || process.env.DATABASE_URL
if (!url) { console.error('DATABASE_URL is not set. Add it to server/.env first (see server/.env.example).'); process.exit(1) }
const reset = process.argv.includes('--reset')

const lite = new DatabaseSync(path.join(dir, 'store.db'), { readOnly: true })
const objects = lite.prepare("SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all()
const tables = objects.filter((o) => o.type === 'table')
const indexes = objects.filter((o) => o.type === 'index')

const pg = await openDb({ url })
const host = new URL(url).hostname
console.log(`Connected to ${host}`)

const existing = (await pg.prepare("SELECT table_name FROM information_schema.tables WHERE table_schema = current_schema()").all()).map((r) => r.table_name)
const clash = tables.map((t) => t.name).filter((n) => existing.includes(n))
if (clash.length && !reset) {
  const counts = await Promise.all(clash.map(async (n) => `${n}: ${(await pg.prepare(`SELECT count(*) AS n FROM "${n}"`).get()).n}`))
  console.error('Supabase already has these store tables:\n  ' + counts.join('\n  '))
  console.error('Nothing was changed. Re-run with --reset to replace them with the local data.')
  await pg.close(); process.exit(1)
}

const started = Date.now()
await pg.tx(async () => {
  if (reset) for (const t of [...tables].reverse()) await pg.exec(`DROP TABLE IF EXISTS "${t.name}" CASCADE`)
  for (const t of tables) {
    await pg.exec(toPg(t.sql))
    // Supabase publishes the public schema through its Data API (anon key in the browser).
    // Row level security with no policies keeps these tables (password hashes, orders) private;
    // this server connects as the database owner, which is not affected.
    await pg.exec(`ALTER TABLE "${t.name}" ENABLE ROW LEVEL SECURITY`)
  }
  for (const i of indexes) await pg.exec(toPg(i.sql))

  for (const t of tables) {
    const cols = lite.prepare(`PRAGMA table_info("${t.name}")`).all().map((c) => c.name)
    const rows = lite.prepare(`SELECT * FROM "${t.name}" ORDER BY rowid`).all()
    const colList = cols.map((c) => `"${c}"`).join(', ')
    // a few hundred rows per statement, under PostgreSQL's 65535-parameter limit
    const per = Math.max(1, Math.floor(60000 / cols.length))
    for (let i = 0; i < rows.length; i += Math.min(per, 500)) {
      const chunk = rows.slice(i, i + Math.min(per, 500))
      const vals = [], params = []
      for (const r of chunk) {
        vals.push('(' + cols.map((c) => { params.push(r[c] ?? null); return '$' + params.length }).join(', ') + ')')
      }
      await rawQuery(`INSERT INTO "${t.name}" (${colList}) VALUES ${vals.join(', ')}`, params)
    }
    // keep new ids continuing after the copied ones
    if (cols.includes('id') && /\bid INTEGER PRIMARY KEY\b/i.test(t.sql)) {
      await rawQuery(`SELECT setval(pg_get_serial_sequence('"${t.name}"', 'id'), COALESCE((SELECT MAX(id) FROM "${t.name}"), 0) + 1, false)`)
    }
    console.log(`  ${t.name.padEnd(16)} ${rows.length} rows`)
  }
})

// verify: every table has the same number of rows on both sides
let bad = 0
for (const t of tables) {
  const a = lite.prepare(`SELECT count(*) AS n FROM "${t.name}"`).get().n
  const b = (await pg.prepare(`SELECT count(*) AS n FROM "${t.name}"`).get()).n
  if (a !== b) { bad++; console.error(`  MISMATCH ${t.name}: local ${a}, Supabase ${b}`) }
}
console.log(bad ? `\n${bad} table(s) did not match.` : `\nDone in ${((Date.now() - started) / 1000).toFixed(1)}s: ${tables.length} tables copied, all row counts match.`)
await pg.close()
lite.close()
process.exit(bad ? 1 : 0)

// Plain parameterised query through the adapter, so it runs inside the transaction.
async function rawQuery(text, params = []) {
  // These statements are already PostgreSQL and contain no '?' or SQLite-only syntax,
  // so the adapter's translation leaves them as they are.
  return pg.prepare(text).all(...params)
}
