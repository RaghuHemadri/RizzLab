import { battleIds } from './content.mjs'
import { grade, recap } from './engine.mjs'
const bad = (message) => {
  throw Error(message)
}
const lifetime = 86400000
const codeBook = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(10)), (n) => codeBook[n % codeBook.length]).join('')
const fresh = (code, player, alias, seed, size, mode, points, now) => ({
  code,
  mode,
  rating: points,
  opened: 1,
  deadline: now + lifetime,
  version: 0,
  state: JSON.stringify({ seed, size, players: [{ player, alias, points }] }),
})
const info = (row, who) => {
  const m = JSON.parse(row.state)
  const mine = m.players.findIndex((p) => p.player === who)
  if (mine < 0) bad('Join this room to see the results.')
  const done = m.players.length === m.size && m.players.every((p) => p.result)
  return {
    code: row.code,
    mode: row.mode,
    seed: m.seed,
    size: m.size,
    deadline: row.deadline,
    done,
    me: mine,
    players: m.players.map((p) => ({
      alias: p.alias,
      played: !!p.result,
      ...(done ? { result: p.result, delta: p.delta } : {}),
    })),
  }
}
export async function roomAction(db, player, request, now = Date.now()) {
  const { action } = request
  if (!player) bad('Sign in to play online.')
  const alias = (request.alias || 'Player').trim().slice(0, 18)
  if (!/^[\p{L}\p{N} ._-]{1,18}$/u.test(alias)) bad('Pick a name using letters, numbers or spaces.')
  const query = (sql, ...args) => db.prepare(sql).bind(...args)
  const rank = (await query('SELECT * FROM players WHERE player=?', player).first()) || {
    points: 1000,
    games: 0,
  }
  if (action === 'rank') return { points: rank.points, games: rank.games }
  if (action === 'create' || action === 'find') {
    await query('DELETE FROM matches WHERE deadline<=?', now).run()
    const ranked = action === 'find'
    if (ranked) {
      const candidates = await query(
        'SELECT * FROM matches WHERE opened=1 AND mode=? AND rating BETWEEN ? AND ? ORDER BY ABS(rating-?), deadline LIMIT 50',
        'ranked',
        rank.points - 180,
        rank.points + 180,
        rank.points,
      ).all()
      const mine = candidates.results.find((r) => JSON.parse(r.state).players[0].player === player)
      if (mine) return info(mine, player)
      for (const can of candidates.results) {
        try {
          return await roomAction(db, player, { action: 'join', code: can.code, alias, ranked: true }, now)
        } catch (e) {
          if (!['That room is full.', 'Room expired or not found.'].includes(e.message)) throw e
        }
      }
    }
    const size = ranked ? 2 : request.size
    if (!Number.isInteger(size) || size < 2 || size > 6) bad('Choose two to six players.')
    const limit = await query(
      'SELECT count(*) AS n FROM matches WHERE json_extract(state,?)=? AND deadline>?',
      '$.players[0].player',
      player,
      now,
    ).first()
    if (limit.n >= 30) bad('Daily room limit reached. Join an existing game instead.')
    const row = fresh(
      newCode(),
      player,
      alias,
      Math.floor(Math.random() * 5),
      size,
      ranked ? 'ranked' : 'friends',
      rank.points,
      now,
    )
    await query(
      'INSERT INTO matches(code,mode,rating,opened,deadline,version,state) VALUES(?,?,?,?,?,?,?)',
      ...Object.values(row),
    ).run()
    return info(row, player)
  }
  const code = String(request.code || '').toUpperCase()
  if (!/^[A-Z2-9]{10}$/.test(code)) bad('Enter a 10-character room code.')
  for (let retry = 0; retry < 4; retry++) {
    const row = await query('SELECT * FROM matches WHERE code=? AND deadline>?', code, now).first()
    if (!row) bad('Room expired or not found.')
    const m = JSON.parse(row.state),
      me = m.players.find((p) => p.player === player)
    if (action === 'status' || (me && action === 'join') || (action === 'submit' && me?.result))
      return info(row, player)
    if (action === 'join') {
      if (m.players.length >= m.size) bad('That room is full.')
      if (row.mode === 'ranked' && (!request.ranked || Math.abs(rank.points - row.rating) > 180))
        bad('Use ranked matchmaking to join.')
      m.players.push({ player, alias, points: rank.points })
    } else if (action === 'submit') {
      if (!me) bad('Join the room before submitting.')
      const answers = request.answers
      if (
        !Array.isArray(answers) ||
        answers.length !== 3 ||
        answers.some((x) => typeof x !== 'string' || x.length > 480 || !x.trim())
      )
        bad('Finish all three rounds.')
      const rounds = battleIds(m.seed).map((id, i) => grade(id, answers[i]))
      me.result = { ...recap(rounds), rounds: rounds.map((r) => r.score) }
    } else bad('Unknown action.')
    const finish = m.players.length === m.size && m.players.every((p) => p.result)
    if (finish && row.mode === 'ranked') {
      const [a, b] = m.players
      const outcome = a.result.score === b.result.score ? 0.5 : Number(a.result.score > b.result.score)
      a.delta = Math.round(32 * (outcome - 1 / (1 + 10 ** ((b.points - a.points) / 400))))
      b.delta = -a.delta
    }
    const encoded = JSON.stringify(m),
      open = Number(m.players.length < m.size)
    const commands = [
      query(
        'UPDATE matches SET state=?,version=version+1,opened=? WHERE code=? AND version=?',
        encoded,
        open,
        code,
        row.version,
      ),
    ]
    // SQLite changes() guards rating writes if a competing submission won the update.
    if (finish && row.mode === 'ranked')
      for (const p of m.players)
        commands.push(
          query(
            'INSERT INTO players(player,points,games) SELECT ?,?,1 WHERE changes()=1 ON CONFLICT(player) DO UPDATE SET points=players.points+?, games=players.games+1',
            p.player,
            1000 + p.delta,
            p.delta,
          ),
        )
    const [update] = await db.batch(commands)
    if (update.meta.changes === 1) return info({ ...row, state: encoded }, player)
  }
  bad('The room just changed. Please try again.')
}

export async function battleRequest(req, db, player) {
  const send = (body, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
  if (!player) return send({ error: 'Sign in to play online. You can always play on one device.' }, 401)
  if (!db) return send({ error: 'Online rooms are unavailable here.' }, 503)
  if (
    req.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    Number(req.headers.get('content-length')) > 10000
  )
    return send({ error: 'Invalid request.' }, 400)
  try {
    const raw = await req.text()
    if (raw.length > 6000) throw Error('Request too long.')
    const data = JSON.parse(raw)
    return send(await roomAction(db, player, data))
  } catch (e) {
    const message = String(e?.message || '')
    return send(
      {
        error:
          /^(Enter |Choose |Finish |The room |That room |Room expired|Use ranked|Pick a |Join |Daily room |Write a reply|Request too)/.test(
            message,
          )
            ? message
            : 'Could not update the match. Try again.',
      },
      400,
    )
  }
}
