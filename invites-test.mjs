import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { relay, relayRequest } from './relay.mjs'
import { deriveInvite, randomId, seal, exchange, openPacket } from './invite.mjs'
import { issue, serveJob } from './host.mjs'

const fake = 'TEST_ONLY_SECRET'
function makeDB(t) {
  const sql = new DatabaseSync(':memory:')
  t.after(() => sql.close())
  sql.exec(readFileSync(new URL('./relay.sql', import.meta.url), 'utf8'))
  return {
    prepare: (s) => ({
      bind: (...args) => ({
        first: () => sql.prepare(s).get(...args),
        run: () => ({ meta: sql.prepare(s).run(...args) }),
      }),
    }),
  }
}
const result = {
  response: 'Would you like to get coffee?',
  tip: 'Give them a choice.',
  example: 'How about Sunday?',
}
test('encrypted invite relay binds a pass to one account and isolates the SDK token', async (t) => {
  const db = makeDB(t)
  const start = Date.now()
  let now = start,
    runs = 0
  const host = await issue(2, start)
  const guest = await deriveInvite(host.code)
  const run = async (prompt, key, instructions) => {
    assert.equal(key, fake)
    assert.ok(!prompt.includes(key))
    assert.match(instructions, /communication/)
    runs++
    return JSON.stringify(result)
  }
  const send = async (data) => {
    for (const secret of ['coffee', fake, host.code, host.proof])
      assert.ok(!JSON.stringify(data).includes(secret))
    return relay(db, 'guest1', data, now)
  }
  const wait = async () => {
    now += 2500
    const claim = { action: 'claim', proofs: [host.proof] }
    assert.equal((await relay(db, null, { ...claim, proofs: [host.tag] }, now)).job, null)
    const { job } = await relay(db, null, claim, now)
    assert.ok(job)
    assert.equal((await relay(db, null, claim, now)).job, null)
    assert.ok(!JSON.stringify(job).includes('coffee'))
    const answer = await serveJob(host, job, fake, run, now)
    assert.ok(!JSON.stringify(answer).includes(fake))
    assert.equal(await serveJob(host, job, fake, run, now), undefined)
    assert.deepEqual(await relay(db, null, { ...answer, proof: host.tag }, now), { ok: false })
    assert.deepEqual(await relay(db, null, answer, now), { ok: true })
    await assert.rejects(relay(db, 'other', { action: 'receive', tag: host.tag, ticket: job.ticket }, now))
  }
  const pair = await exchange(guest, { kind: 'join' }, send, wait)
  assert.equal(pair.ok, true)
  assert.equal(pair.left, 2)
  assert.equal(runs, 0)
  const ask = { kind: 'coach', message: 'How should I invite my date to coffee?' }
  await assert.rejects(exchange(guest, ask, (data) => relay(db, 'guest2', data, now), wait))
  assert.deepEqual((await exchange(guest, ask, send, wait)).result, result)
  assert.equal(runs, 1)
  const other = await exchange(guest, { kind: 'practice', message: 'How about coffee?', id: 0 }, send, wait)
  assert.deepEqual(other.result, result)
  assert.equal(other.left, 0)
  assert.match((await exchange(guest, ask, send, wait)).error, /no requests/)
  assert.equal(runs, 2)
  assert.equal(
    (await db.prepare('SELECT packet FROM coach_inbox WHERE tag=?').bind(host.tag).first()).packet,
    '',
  )
})
test('expired invitations, invalid codes, altered packets, and mismatched responses fail closed', async () => {
  const pass = await issue(1)
  const ticket = randomId()
  const packet = await seal(pass.key, ticket, 'ask', {
    kind: 'coach',
    message: 'What is a good first date?',
  })
  const job = { ticket, tag: pass.tag, packet }
  await assert.rejects(deriveInvite('nope'))
  await assert.rejects(openPacket(pass.key, ticket, 'reply', packet))
  await assert.rejects(openPacket(pass.key, randomId(), 'ask', packet))
  assert.equal(await serveJob(pass, job, fake, () => assert.fail(), pass.until), undefined)
  assert.equal(
    await serveJob(pass, { ...job, packet: packet.slice(1) }, fake, () => assert.fail()),
    undefined,
  )
  await assert.rejects(issue(0))
  await assert.rejects(issue(11))
  const o = await serveJob(pass, job, fake, async () => {
    throw Error(fake)
  })
  const content = await openPacket(pass.key, ticket, 'reply', o.packet)
  assert.equal(content.left, 0)
  assert.ok(!JSON.stringify(content).includes(fake))
})
test('relay refuses unsigned guest access, foreign origins and malformed host credentials', async (t) => {
  const db = makeDB(t)
  const req = (action, origin) =>
    new Request('https://example.org/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(origin && { origin }) },
      body: JSON.stringify(action),
    })
  assert.equal((await relayRequest(req({ action: 'queue' }), db, null)).status, 401)
  assert.equal(
    (await relayRequest(req({ action: 'queue' }, 'https://other.example.org'), db, 'user')).status,
    403,
  )
  assert.equal((await relayRequest(req({ action: 'claim', proofs: ['bad'] }), db, null)).status, 400)
  const pass = await issue()
  const resp = await relayRequest(req({ action: 'claim', proofs: [pass.proof] }), db, null)
  assert.equal(resp.status, 200)
  assert.deepEqual(await resp.json(), { job: null })
})
