import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { randomBytes, createHash } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, extname } from 'node:path'
import { battleRequest } from './rooms.mjs'
import { available, coach } from './coach.mjs'

const directory = fileURLToPath(new URL('./docs/', import.meta.url))
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ttf': 'font/ttf',
}
const files = new Set(readdirSync(directory).filter((f) => mime[extname(f)]))
export function database(name) {
  const db = new DatabaseSync(name)
  db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL;')
  db.exec(
    readFileSync(new URL('./rooms.sql', import.meta.url), 'utf8')
      .replaceAll('CREATE TABLE ', 'CREATE TABLE IF NOT EXISTS ')
      .replaceAll('CREATE INDEX ', 'CREATE INDEX IF NOT EXISTS '),
  )
  return {
    close() {
      db.close()
    },
    prepare(sql) {
      const stmt = db.prepare(sql)
      return {
        bind(...args) {
          return {
            first: () => stmt.get(...args),
            all: () => ({ results: stmt.all(...args) }),
            run: () => ({ meta: stmt.run(...args) }),
          }
        },
      }
    },
    batch(commands) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const results = commands.map((x) => x.run())
        db.exec('COMMIT')
        return results
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
}
const local = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i
export function makeServer({ filename = 'rizzlab.sqlite', token = '', run, origin = '' } = {}) {
  const db = database(filename)
  const copilot = Boolean(token && (run || available()))
  const windows = new Map()
  let active = 0
  const allowed = (key, max) => {
    const now = Date.now()
    if (windows.size > 2000) for (const [id, v] of windows) if (v.until <= now) windows.delete(id)
    const entry = windows.get(key)
    if (entry && entry.until > now) return ++entry.n <= max
    if (windows.size > 10000) return false
    windows.set(key, { n: 1, until: now + 60000 })
    return true
  }
  const server = createServer(async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('Cache-Control', 'no-store')
    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(data))
    }
    try {
      const host = req.headers.host || ''
      const publicOrigin = origin ? new URL(origin).origin : null
      const expected = publicOrigin || 'http://' + host
      if (publicOrigin ? host !== new URL(publicOrigin).host : !local.test(host))
        return json(403, { error: 'Unrecognized host.' })
      const url = new URL(req.url, expected)
      if (url.origin !== expected) return json(403, { error: 'Invalid origin.' })
      if (url.pathname.startsWith('/api/')) {
        if (req.headers.origin && req.headers.origin !== expected)
          return json(403, { error: 'Origin rejected.' })
        const route = url.pathname.slice(5)
        if (!['battle', 'coach'].includes(route)) return json(404, { error: 'Missing route.' })
        const isPublic = !!publicOrigin
        const ai =
          copilot &&
          !isPublic &&
          local.test(host) &&
          ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
        const sid = req.headers.cookie?.match(/(?:^|;\s*)rl_session=([a-f0-9]{64})(?:;|$)/)?.[1]
        if (req.method === 'GET' && route === 'coach') {
          if (!sid)
            res.setHeader(
              'Set-Cookie',
              'rl_session=' +
                randomBytes(32).toString('hex') +
                '; HttpOnly; Path=/; SameSite=Lax; Max-Age=31536000' +
                (expected.startsWith('https:') ? '; Secure' : ''),
            )
          return json(200, { online: true, auth: true, ai })
        }
        if (req.method !== 'POST') return json(405, { error: 'Use POST.' })
        if (!sid) return json(401, { error: 'Reload and allow first-party cookies to play online.' })
        if (req.headers['content-type']?.split(';')[0] !== 'application/json')
          return json(415, { error: 'Use JSON.' })
        const player = createHash('sha256').update(sid).digest('hex')
        if (!allowed('ip:' + req.socket.remoteAddress, 240) || !allowed(player, 65))
          return json(429, { error: 'Slow down and try again in one minute.' })
        const parts = []
        let bytes = 0
        for await (const piece of req) {
          bytes += piece.length
          if (bytes > 10000) return json(413, { error: 'Message too long.' })
          parts.push(piece)
        }
        const body = Buffer.concat(parts).toString('utf8')
        if (route === 'battle') {
          const result = await battleRequest(
            new Request(url, { method: 'POST', body, headers: { 'Content-Type': 'application/json' } }),
            db,
            player,
          )
          return json(result.status, await result.json())
        }
        if (!ai) return json(503, { error: 'Use local coaching.' })
        if (!allowed('coach', 8) || active >= 2) return json(429, { error: 'Try local coaching for now.' })
        active++
        try {
          return json(200, await coach(JSON.parse(body), token, run))
        } catch {
          return json(503, { error: 'Coach unavailable. Use on-device feedback.' })
        } finally {
          active--
        }
      }
      if (!['GET', 'HEAD'].includes(req.method)) return json(405, { error: 'Method not allowed.' })
      const file = url.pathname.slice(1) || 'index.html'
      if (!files.has(file)) return json(404, { error: 'Not found.' })
      let body = readFileSync(join(directory, file))
      if (file === 'index.html')
        body = Buffer.from(body.toString().replace('<html lang="en">', '<html lang="en" data-server>'))
      res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Content-Length': body.length })
      res.end(req.method === 'HEAD' ? undefined : body)
    } catch {
      if (!res.headersSent) json(400, { error: 'Invalid request.' })
      else res.end()
    }
  })
  server.on('close', () => db.close())
  return server
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const port = Number(process.env.PORT || 3000)
  const origin = process.env.RIZZLAB_ORIGIN || ''
  if (origin && new URL(origin).protocol !== 'https:')
    throw Error('Use a public HTTPS origin behind a reverse proxy.')
  const token = !origin && process.env.RIZZLAB_COPILOT === '1' ? process.env.COPILOT_GITHUB_TOKEN : ''
  const server = makeServer({ origin, token, filename: process.env.RIZZLAB_DB || 'rizzlab.sqlite' })
  server.listen(port, '127.0.0.1', () =>
    console.log('RizzLab listening on ' + (origin || 'http://127.0.0.1:' + port)),
  )
}
