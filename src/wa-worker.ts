import makeWASocket, { useMultiFileAuthState, DisconnectReason } from '@whiskeysockets/baileys'
import qrcode from 'qrcode-terminal'
import crypto from 'node:crypto'
import dotenv from 'dotenv'
import pino from 'pino'
import fs from 'node:fs/promises'
import { insertMessage } from './db.js'
dotenv.config()

// ---- Config ----
const MAX_LEN = Number(process.env.MAX_LEN || 280)
const BLOCKLIST = (process.env.BLOCKLIST || '').split(',').map(s => s.trim()).filter(Boolean)
const RATE = Number(process.env.RATE_LIMIT_PER_MIN || 8)
const DEBUG = process.env.DEBUG_WA === '1'

// Logger
const logger = pino({ level: DEBUG ? 'debug' : 'info' })

// ---- Utils ----
const hits = new Map<string, number>() // rate por remitente/min
const rateKey = (jid: string) => `${jid}:${new Date().toISOString().slice(0, 16)}`
const limited = (jid: string) => {
  const k = rateKey(jid)
  const v = (hits.get(k) || 0) + 1
  hits.set(k, v)
  return v > RATE
}

const sanitize = (t: string) => {
  let s = (t || '').replace(/\s+/g, ' ').trim()
  if (s.length > MAX_LEN) s = s.slice(0, MAX_LEN)
  return s
}
const blocked = (t: string) => {
  const low = t.toLowerCase()
  return BLOCKLIST.some(w => w && low.includes(w.toLowerCase()))
}
const shouldIgnoreJid = (jid: string) =>
  jid === 'status@broadcast' ||
  jid.endsWith('@g.us') ||
  jid.includes('@broadcast') ||
  jid.includes('@newsletter')

// extrae texto desde diferentes “envoltorios”
function extractText(message: any): string {
  if (!message) return ''
  // Desempaquetar capas comunes
  if (message.ephemeralMessage) return extractText(message.ephemeralMessage.message)
  if (message.viewOnceMessage || message.viewOnceMessageV2) {
    const inner = message.viewOnceMessage?.message || message.viewOnceMessageV2?.message
    return extractText(inner)
  }
  if (message.deviceSentMessage) return extractText(message.deviceSentMessage.message)
  if (message.messageContextInfo?.quotedMessage) return extractText(message.messageContextInfo.quotedMessage) // quoted… por si querés
  // Formatos con texto
  return (
    message.conversation ||
    message.extendedTextMessage?.text ||
    message.imageMessage?.caption ||
    message.videoMessage?.caption ||
    message.documentMessage?.caption ||
    ''
  )
}

async function wipeSession () {
  await fs.rm('./.wa-session', { recursive: true, force: true })
  console.log('🧹 sesión borrada (.wa-session)')
}

async function start () {
  const { state, saveCreds } = await useMultiFileAuthState('./.wa-session')

  const sock = makeWASocket({
    auth: state,
    logger,
    shouldIgnoreJid
  })

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr) qrcode.generate(qr, { small: true })

    if (connection === 'close') {
      const code = (lastDisconnect as any)?.error?.output?.statusCode
      const isLoggedOut = code === DisconnectReason.loggedOut || code === 401
      console.log('WA closed', code, 'loggedOut?', isLoggedOut)

      // auto-curar si nos patearon (401/loggedOut)
      if (isLoggedOut) {
        await wipeSession()
      }
      setTimeout(() => { start().catch(console.error) }, 1000)
    } else if (connection === 'open') {
      console.log('WA connected')
    }
  })

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('messages.upsert', async (m) => {
    if (DEBUG) console.log('[DEBUG] upsert type:', m.type, 'count:', m.messages?.length || 0)

    for (const msg of (m.messages || [])) {
      try {
        if (msg.key?.fromMe) { if (DEBUG) console.log('[SKIP] fromMe'); continue }
        const from = msg.key?.remoteJid || 'unknown'
        if (shouldIgnoreJid(from)) { if (DEBUG) console.log('[SKIP] jid ignored:', from); continue }

        const pushName = (msg.pushName || '').trim()
        const textRaw = extractText(msg.message)
        if (DEBUG) console.log('[IN]', { from, pushName, textRaw })

        if (!textRaw) { if (DEBUG) console.log('[SKIP] empty text'); continue }
        if (limited(from)) { if (DEBUG) console.log('[SKIP] rate-limited'); continue }

        // detectar sala por #SXX
        const mcode = textRaw.match(/#([A-Z0-9]{2,10})/i)
        const room = mcode ? mcode[1].toUpperCase() : null
        if (!room) { if (DEBUG) console.log('[SKIP] no room code'); continue }

        const clean = sanitize(textRaw.replace(/#([A-Z0-9]{2,10})/gi, ''))
        if (!clean) { if (DEBUG) console.log('[SKIP] empty after sanitize'); continue }
        if (blocked(clean)) { if (DEBUG) console.log('[SKIP] blocked by list'); continue }

        const hash = crypto.createHash('sha256').update(from).digest('hex')
        insertMessage.run(clean, room, hash, pushName || null)

        if (DEBUG) console.log('[OK] saved', { room, len: clean.length })
        // (Opcional) acuse:
        await sock.sendMessage(from, { text: `Gracias 🙏 tu mensaje fue publicado en #${room}.` })
      } catch (e) {
        console.error('Error handling message:', e)
      }
    }
  })
}

start().catch(console.error)
