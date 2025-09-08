import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import dotenv from 'dotenv'
dotenv.config()

const DB_FILE = process.env.DB_FILE || './data/messages.sqlite'

// asegurar carpeta
fs.mkdirSync(path.dirname(DB_FILE), { recursive: true })

export const db = new Database(DB_FILE, { verbose: undefined })

// init schema y pragmas
const schema = fs.readFileSync(path.join(process.cwd(), 'src', 'schema.sql'), 'utf-8')
db.exec(schema)

// statements preparados
export const insertMessage = db.prepare(`
    INSERT INTO messages (text, source, room_code, status, sender_hash, sender_name)
    VALUES (?, 'wa', ?, 'approved', ?, ?)
  `)
  
  export const listFeed = db.prepare(`
    SELECT id, text, source, created_at, sender_name
    FROM messages
    WHERE status = 'approved' AND room_code = ?
    ORDER BY datetime(created_at) DESC
    LIMIT ?
  `)

export const deleteLastN = db.prepare(`
  DELETE FROM messages
  WHERE id IN (
    SELECT id FROM messages
    WHERE room_code = ?
    ORDER BY datetime(created_at) DESC
    LIMIT ?
  )
`)
