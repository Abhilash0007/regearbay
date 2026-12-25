import fs from 'node:fs'
import { randomUUID } from 'node:crypto'

const args = process.argv.slice(2)
const apply = args.includes('--apply')
const file = args.find(arg => !arg.startsWith('--'))
  || 'data/trade-in/device-catalogue.csv'

function parseCSV(input) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  let closed = false

  const finishField = () => {
    row.push(field.trim())
    field = ''
    closed = false
  }

  const finishRow = () => {
    finishField()
    if (row.some(Boolean)) rows.push(row)
    row = []
  }

  input = input.replace(/^\uFEFF/, '')

  for (let i = 0; i < input.length; i++) {
    const c = input[i]

    if (quoted) {
      if (c === '"' && input[i + 1] === '"') {
        field += '"'
        i++
      } else if (c === '"') {
        quoted = false
        closed = true
      } else {
        field += c
      }
    } else if (c === '"') {
      if (field || closed) throw new Error('Invalid CSV quoting')
      quoted = true
    } else if (c === ',') {
      finishField()
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && input[i + 1] === '\n') i++
      finishRow()
    } else {
      if (closed && c.trim()) {
        throw new Error('Unexpected character after closing quote')
      }
      field += c
    }
  }

  if (quoted) throw new Error('Unclosed CSV quote')
  if (field || row.length || closed) finishRow()

  return rows
}

const rows = parseCSV(fs.readFileSync(file, 'utf8'))
const header = rows.shift() || []
const required = ['category', 'brand', 'model', 'variant']

for (const name of required) {
  if (!header.includes(name)) {
    throw new Error(`Missing CSV column: ${name}`)
  }
}

const unique = new Map()
let duplicates = 0

for (const [i, row] of rows.entries()) {
  if (row.length !== header.length) {
    throw new Error(`Invalid column count at row ${i + 2}`)
  }

  const item = Object.fromEntries(
    header.map((name, index) => [name, row[index]])
  )

  for (const name of required) {
    if (!item[name]) {
      throw new Error(`Missing ${name} at row ${i + 2}`)
    }
  }

  const year = item.release_year ? Number(item.release_year) : null

  if (year !== null &&
      (!Number.isInteger(year) || year < 1950 || year > 2100)) {
    throw new Error(`Invalid release year at row ${i + 2}`)
  }

  const device = {
    category: item.category,
    brand: item.brand,
    model: item.model,
    variant: item.variant,
    releaseYear: year,
  }

  const key = JSON.stringify(
    required.map(name => device[name].toLowerCase())
  )

  if (unique.has(key)) {
    duplicates++
    continue
  }

  unique.set(key, device)
}

console.log('CSV file:', file)
console.log('Valid unique devices:', unique.size)
console.log('Duplicate rows skipped:', duplicates)

if (!apply) {
  console.log('DRY RUN: No database connection or writes.')
  process.exit(0)
}

if (!unique.size) {
  throw new Error('No devices to import.')
}

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is missing.')
}

const { Pool } = await import('pg')
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  connectionTimeoutMillis: 15000,
})

let client

try {
  client = await pool.connect()
  await client.query('BEGIN')

  let inserted = 0
  let skipped = 0

  for (const device of unique.values()) {
    const result = await client.query(`
      INSERT INTO trade_in_device_catalogue
        (id, category, brand, model, variant, release_year)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (category, brand, model, variant)
      DO NOTHING
    `, [
      randomUUID(),
      device.category,
      device.brand,
      device.model,
      device.variant,
      device.releaseYear,
    ])

    if (result.rowCount) inserted++
    else skipped++
  }

  await client.query('COMMIT')

  console.log('Inserted:', inserted)
  console.log('Existing entries skipped:', skipped)
} catch (error) {
  if (client) await client.query('ROLLBACK')
  console.error('Import failed:', error.message)
  process.exitCode = 1
} finally {
  client?.release()
  await pool.end()
}
