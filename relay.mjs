// Backed by a D1 table. The hosting platform supplies the verified guest identity.
// A host claims only an inbox for which it presents a 256-bit preimage.
// The relay never receives an invitation, a plaintext conversation or a Copilot token.
import { digest } from './invite.mjs'
const id = (s) => typeof s === 'string' && /^[\w-]{43}$/.test(s)
const ticketId = (s) => typeof s === 'string' && /^[\w-]{32}$/.test(s)
const encrypted = (s) => typeof s === 'string' && /^[\w-]{40,20000}$/.test(s)
const check = (ok) => {
  if (!ok) throw Error('Invite unavailable.')
}
export async function relay(db, user, data, now = Date.now()) {
  const { action, tag, ticket, packet, proofs, proof } = data
  const q = (sql, ...args) => db.prepare(sql).bind(...args)
  if (action === 'claim') {
    check(Array.isArray(proofs) && proofs.length > 0 && proofs.length <= 6 && proofs.every(id))
    const tags = await Promise.all(proofs.map(digest))
    const slots = tags.map(() => '?').join(',')
    const job = await q(
      `UPDATE coach_inbox SET stage='busy'
     WHERE tag=(SELECT tag FROM coach_inbox WHERE tag IN (${slots}) AND stage='waiting'
       AND until>? AND issued>? ORDER BY issued LIMIT 1) AND stage='waiting'
     RETURNING tag,ticket,packet`,
      ...tags,
      now,
      now - 12000,
    ).first()
    return { job: job || null }
  }
  if (action === 'answer') {
    check(id(proof) && ticketId(ticket) && encrypted(packet))
    const result = await q(
      `UPDATE coach_inbox SET packet=?,stage='ready'
     WHERE tag=? AND ticket=? AND stage='busy' AND until>? AND issued>?`,
      packet,
      await digest(proof),
      ticket,
      now,
      now - 55000,
    ).run()
    return { ok: result.meta.changes === 1 }
  }
  check(user && id(tag) && ticketId(ticket))
  const guest = await digest('guest/' + user)
  if (action === 'queue') {
    check(encrypted(packet))
    await q('DELETE FROM coach_inbox WHERE until<=?', now).run()
    const result = await q(
      `INSERT INTO coach_inbox(tag,guest,until,issued,ticket,stage,packet)
     SELECT ?,?,?,?,?,'waiting',? WHERE
       (SELECT COUNT(*) FROM coach_inbox WHERE guest=?)<8 OR EXISTS (SELECT 1 FROM coach_inbox WHERE tag=?)
     ON CONFLICT(tag) DO UPDATE SET issued=excluded.issued, ticket=excluded.ticket,stage='waiting',packet=excluded.packet
     WHERE guest=excluded.guest AND until>? AND issued<=? AND
       (stage IN ('done','ready') OR (stage='waiting' AND issued<=?) OR issued<=?)`,
      tag,
      guest,
      now + 3600000,
      now,
      ticket,
      packet,
      guest,
      tag,
      now,
      now - 950,
      now - 12000,
      now - 55000,
    ).run()
    check(result.meta.changes === 1)
    return { queued: true }
  }
  if (action === 'receive') {
    const row = await q(
      'SELECT stage,packet FROM coach_inbox WHERE tag=? AND guest=? AND ticket=? AND until>? AND issued>?',
      tag,
      guest,
      ticket,
      now,
      now - 60000,
    ).first()
    check(row)
    if (row.stage !== 'ready') return { waiting: true }
    const used = await q(
      "UPDATE coach_inbox SET stage='done',packet='' WHERE tag=? AND ticket=? AND guest=? AND stage='ready'",
      tag,
      ticket,
      guest,
    ).run()
    check(used.meta.changes === 1)
    return { packet: row.packet }
  }
  throw Error('Unsupported request.')
}
export async function relayRequest(req, db, user) {
  const reply = (status, value) =>
    Response.json(value, { status, headers: { 'Cache-Control': 'no-store' } })
  try {
    if (req.method !== 'POST' || req.headers.get('content-type')?.split(';')[0] !== 'application/json')
      return reply(415, { error: 'Expected JSON.' })
    if (req.headers.get('origin') && req.headers.get('origin') !== new URL(req.url).origin)
      return reply(403, { error: 'Invalid origin.' })
    if (Number(req.headers.get('content-length')) > 24000) return reply(413, { error: 'Message too long.' })
    const body = await req.text()
    if (body.length > 24000) return reply(413, { error: 'Message too long.' })
    const data = JSON.parse(body)
    if (!user && !['answer', 'claim'].includes(data.action))
      return reply(401, { error: 'Sign in to use an invite.' })
    return reply(200, await relay(db, user, data))
  } catch {
    return reply(400, { error: 'This invite is busy, expired or linked to another account.' })
  }
}
