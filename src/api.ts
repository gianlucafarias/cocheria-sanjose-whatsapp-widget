import express from 'express'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { listFeed, deleteLastN } from './db.js'
dotenv.config()

const app = express()
app.use(cors())
app.use(express.json())

app.get('/api/feed', (req, res) => {
  const sala = (String(req.query.sala || '')).toUpperCase()
  const limit = Math.min(Number(req.query.limit || 100), 200)
  if (!sala) return res.status(400).json({ error: 'missing sala' })
  const rows = listFeed.all(sala, limit)
  res.json(rows)
})

app.post('/api/admin/panic-delete', (req, res) => {
  const token = req.headers['x-admin-token']
  if (token !== process.env.ADMIN_TOKEN) return res.status(401).json({ error: 'unauthorized' })

  const { sala, lastN = 20 } = req.body || {}
  if (!sala) return res.status(400).json({ error: 'missing sala' })
  const n = Math.min(Number(lastN), 200) || 20
  deleteLastN.run(String(sala).toUpperCase(), n)
  res.json({ ok: true })
})

// servir widget
const __dirname = path.dirname(fileURLToPath(import.meta.url))
app.use('/widget', express.static(path.join(process.cwd(), 'public')))

const port = Number(process.env.PORT || 3000)
app.listen(port, () => console.log(`API on :${port}`))
