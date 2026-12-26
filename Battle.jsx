import React, { useState, useEffect, useRef } from 'react'
import { Back, Head, ShareLink, ShareScore, api, store, saved, icon, ErrorText, Bars } from './shared'
import { Session, Feedback } from './Solo'
import { battleIds, skills, scenes } from './content.mjs'
import { battleToken, recap } from './engine.mjs'
import {
  Crown,
  Users,
  Medal,
  Smartphone,
  Plus,
  Minus,
  Link2,
  Trophy,
  RotateCcw,
  Swords,
  DoorOpen,
  Globe,
  RefreshCw,
} from 'lucide-react'

const random = () => Math.floor(Math.random() * 5)
const summary = (rounds) => ({ ...recap(rounds), rounds: rounds.map((r) => r.score) })
function Comparison({ players, me, review, again, seed, home, code, ranked }) {
  const other = players
    .map((p, i) => ({ ...p, i }))
    .filter((v) => v.i !== me)
    .sort((a, b) => b.result.score - a.result.score)[0]
  const a = players[me],
    b = other,
    best = Math.max(...players.map((p) => p.result.score)),
    winners = players.filter((p) => p.result.score === best)
  const title = winners.length > 1 ? 'It’s a tie!' : winners[0].alias + ' wins!'
  const canCompare = !!(a.result.points && b?.result?.points)
  const gaps = canCompare ? a.result.points.map((n, i) => n - b.result.points[i]) : []
  const biggest = gaps.reduce((j, n, i) => (Math.abs(n) > Math.abs(gaps[j]) ? i : j), 0)
  const who = gaps[biggest] > 0 ? a : b
  return (
    <div className="narrow">
      <Back onClick={home} />
      <section className="surface pad result battle-result">
        <div className="center">
          {icon(1)}
          <h1>{title}</h1>
          <p>{ranked ? 'Ranked · ' : 'Rizz Battle · '}Three rounds</p>
        </div>
        <div className="leader">
          {players
            .map((p, i) => ({ ...p, i }))
            .sort((a, b) => b.result.score - a.result.score)
            .map((p) => (
              <div key={p.i} className={'row ' + (p.result.score === best ? 'winner' : '')}>
                <span>
                  {p.result.score === best && <Crown />}
                  {p.alias}
                  {p.i === me && players.length > 1 ? ' (you)' : ''}
                </span>
                <b>
                  {p.result.score}
                  <small>/100</small>
                  {ranked && ' · ' + (p.delta >= 0 ? '+' : '') + p.delta + ' rating'}
                </b>
              </div>
            ))}
        </div>
        {canCompare && (
          <>
            <h3>
              {a.alias} vs. {b.alias}
            </h3>
            <p>
              {gaps[biggest]
                ? who.alias +
                  ' had the biggest edge in ' +
                  skills[biggest].toLowerCase() +
                  ' by ' +
                  Math.abs(gaps[biggest]) +
                  ' points.'
                : 'Your skill scores matched across the board.'}
            </p>
            <div className="legend">
              <b>{a.alias}</b>
              <b>{b.alias}</b>
            </div>
            <Bars values={a.result.points} other={b.result.points} />
            <div className="round-table">
              {battleIds(seed).map((id, i) => (
                <div key={i} className="row">
                  <span>{scenes[id].title}</span>
                  <b>
                    {a.result.rounds[i]} / {b.result.rounds[i]}
                  </b>
                </div>
              ))}
            </div>
          </>
        )}
        {!canCompare && (
          <p>
            This link challenge compares overall scores. Only the sender’s score and challenge number were
            in the link.
          </p>
        )}
        <div className="actions">
          <button className="primary" onClick={again}>
            <RotateCcw />
            New battle
          </button>
          <ShareScore
            score={a.result.score}
            mode="Rizz Battle"
            tag={a.result.score === best ? 'Top score' : 'Challenge complete'}
          />
          <ShareLink
            hash={battleToken(seed, a.result.score)}
            text="Can you beat my Rizz Battle score?"
            label="Challenge a friend"
          />
        </div>
      </section>
      {review.length > 0 && (
        <>
          <h2>Your round review</h2>
          {review.map((r, i) => (
            <Feedback key={i} r={r} open={i === 0} />
          ))}
        </>
      )}
      {code && <p className="fine center">Results stay available for 24 hours from room creation.</p>}
    </div>
  )
}
export function Battle({ go, save, cap, initial, alias }) {
  const invite = initial?.duel,
    entry = initial?.room
  const [view, set] = useState(invite ? 'invite' : entry ? 'join' : 'pick'),
    [seed, setSeed] = useState(invite?.seed ?? random),
    [size, count] = useState(2)
  const [people, rename] = useState([
    alias || 'Player 1',
    'Player 2',
    'Player 3',
    'Player 4',
    'Player 5',
    'Player 6',
  ])
  const [results, record] = useState([]),
    [review, keep] = useState([]),
    [room, setRoom] = useState(null),
    [field, setField] = useState(entry || ''),
    [err, fail] = useState(''),
    [busy, lock] = useState(false),
    [rank, showRank] = useState(null)
  const [pending, setPending] = useState(null),
    [recent, remember] = useState(null),
    [kind, choose] = useState(invite ? 'invite' : '')
  const inFlight = useRef(false)
  useEffect(() => {
    remember(saved('room', null))
  }, [])
  useEffect(() => {
    if (cap.online && cap.auth)
      api('battle', { action: 'rank' })
        .then(showRank)
        .catch(() => {})
  }, [cap.online, cap.auth, view === 'done'])
  const home = () => go('home'),
    menu = () => {
      fail('')
      record([])
      keep([])
      choose('')
      setRoom(null)
      setSeed(random())
      setPending(null)
      set('pick')
      window.scrollTo(0, 0)
      if (location.hash) history.replaceState(null, '', location.pathname)
    }
  const move = (v) => {
    set(v)
    fail('')
    window.scrollTo(0, 0)
  }
  async function request(action, args = {}) {
    if (inFlight.current) return
    inFlight.current = true
    lock(true)
    fail('')
    try {
      const match = await api('battle', { action, alias: alias || 'Player', ...args })
      setSeed(match.seed)
      setRoom(match)
      choose('online')
      remember(match.code)
      store('room', match.code)
      if (action === 'submit') setPending(null)
      if (match.done) move('done')
      else if (view !== 'lobby') move('lobby')
      if (match.done && !saved('result-' + match.code, false)) {
        store('result-' + match.code, true)
        const p = match.players[match.me],
          win = p.result.score === Math.max(...match.players.map((p) => p.result.score))
        save({
          name: match.mode === 'ranked' ? 'Ranked battle' : 'Online battle',
          ...p.result,
          outcome: win ? 'Top score' : 'Completed',
          code: match.code,
        })
      }
    } catch (e) {
      fail(e.message || 'Could not reach this room. Try again.')
    } finally {
      lock(false)
      inFlight.current = false
    }
  }
  useEffect(() => {
    if (view !== 'lobby' || !room) return
    const timer = setInterval(() => {
      if (!document.hidden) request('status', { code: room.code })
    }, 6500)
    return () => clearInterval(timer)
  }, [view, room?.code])
  function complete(rounds) {
    if (!results.length) keep(rounds)
    const result = summary(rounds)
    if (kind === 'online') {
      const answers = rounds.map((r) => r.reply)
      setPending(answers)
      move('sending')
      request('submit', { code: room.code, answers })
      return
    }
    const updated = [...results, { alias: people[results.length], result }]
    if (kind === 'invite') updated.push({ alias: 'Challenger', result: { score: invite.score } })
    record(updated)
    if (kind === 'link') {
      save({ name: 'Link challenge', ...result, seed })
      move('sent')
      return
    }
    if (updated.length < size) {
      move('pass')
      return
    }
    save({
      name: 'Rizz Battle',
      ...updated[0].result,
      outcome:
        updated[0].result.score === Math.max(...updated.map((p) => p.result.score))
          ? 'Top score'
          : 'Completed',
    })
    move('done')
  }
  const offline = () => {
    choose('pass')
    move('setup')
  }
  if (view === 'play')
    return (
      <Session
        key={results.length}
        plan={{
          name: 'Rizz Battle',
          player: kind === 'online' ? room.players[room.me].alias : people[results.length],
          ids: battleIds(seed),
          battle: true,
          remote: kind === 'online',
        }}
        finish={complete}
        quit={() => (kind === 'online' ? move('lobby') : menu())}
      />
    )
  if (view === 'done')
    return (
      <Comparison
        {...{
          players: room?.players || results,
          me: room?.me ?? 0,
          review,
          again: menu,
          seed,
          home,
          code: room?.code,
          ranked: room?.mode === 'ranked',
        }}
      />
    )
  if (view === 'pass')
    return (
      <div className="narrow">
        <Back text="Leave battle" onClick={menu} />
        <div className="surface pad center handover">
          {icon(1)}
          <h1>Pass to {people[results.length]}</h1>
          <p>
            Answers locked. Everyone plays the same three prompts. Scores stay hidden until the last turn.
          </p>
          <button className="primary" onClick={() => move('play')}>
            I’m ready
          </button>
        </div>
      </div>
    )
  if (view === 'sent')
    return (
      <div className="narrow">
        <Back text="Battle" onClick={menu} />
        <div className="surface pad center handover">
          {icon(1)}
          <h1>Score locked in</h1>
          <p>
            Send a friend these three prompts. They’ll see your score only after they play. Ask them to
            share the result back.
          </p>
          <div className="actions">
            <ShareLink
              label="Send challenge"
              hash={battleToken(seed, results[0].result.score)}
              text="Three prompts. Think you can beat my score?"
            />
            <ShareLink label="Copy link" hash={battleToken(seed, results[0].result.score)} clipboardOnly />
          </div>
          <p className="fine">
            Friendly links contain your score and challenge number. Anyone with the link and app access can
            play.
          </p>
        </div>
        <h2>Your review</h2>
        {review.map((r, i) => (
          <Feedback key={i} r={r} />
        ))}
      </div>
    )
  if (view === 'pick')
    return (
      <div className="narrow">
        <Head
          back={home}
          title="Rizz Battle"
          image={1}
          sub="Same three prompts. Different replies. Highest average wins."
        />
        <div className="menu">
          <button onClick={offline}>
            <Smartphone />
            <div>
              <h3>Pass & play</h3>
              <p>2–6 friends on one device</p>
            </div>
          </button>
          <button
            onClick={() => {
              choose('link')
              move('invite')
            }}
          >
            <Link2 />
            <div>
              <h3>Challenge by link</h3>
              <p>Play first and send a friend your challenge.</p>
            </div>
          </button>
          {cap.online && cap.auth && (
            <>
              <button
                disabled={busy}
                onClick={() => {
                  choose('online')
                  move('setup')
                }}
              >
                <Users />
                <div>
                  <h3>Private room</h3>
                  <p>Invite 1–5 friends with a room code.</p>
                </div>
              </button>
              <button disabled={busy} onClick={() => move('join')}>
                <DoorOpen />
                <div>
                  <h3>Join a room</h3>
                  <p>Enter a code to play or view results.</p>
                </div>
              </button>
              <button disabled={busy} onClick={() => request('find')}>
                <Trophy />
                <div>
                  <h3>Ranked match</h3>
                  <p>
                    {rank ? 'Rating ' + rank.points + ' · ' + rank.games + ' games · ' : ''}Find a player
                    within 180 points.
                  </p>
                </div>
              </button>
              {recent && (
                <button onClick={() => request('status', { code: recent })}>
                  <RefreshCw />
                  <div>
                    <h3>Last room</h3>
                    <p>{recent}</p>
                  </div>
                </button>
              )}
            </>
          )}
        </div>
        <ErrorText msg={err} />
        <p className="fine">
          {cap.online && !cap.auth ? (
            <>
              <a href="/signin-with-chatgpt?return_to=/">Sign in</a> for private rooms and ranked matches.
            </>
          ) : cap.online ? (
            'Online rooms use a nickname and store scores only. Both players need access to this app.'
          ) : (
            'You can battle on one phone or play asynchronously by link. Live rooms and ranked matches require the included server.'
          )}
        </p>
      </div>
    )
  return (
    <div className="narrow">
      <Back onClick={menu} text="Battle" />
      <section className="surface pad stack">
        {view === 'setup' && (
          <>
            <h1>{kind === 'online' ? 'Private room' : 'Pass & play'}</h1>
            <div className="row">
              <b>Players</b>
              <div className="stepper">
                <button
                  className="circle"
                  aria-label="Remove player"
                  disabled={size === 2}
                  onClick={() => count(size - 1)}
                >
                  <Minus />
                </button>
                {size}
                <button
                  className="circle"
                  aria-label="Add player"
                  disabled={size === 6}
                  onClick={() => count(size + 1)}
                >
                  <Plus />
                </button>
              </div>
            </div>
            {kind === 'pass' ? (
              <>
                {people.slice(0, size).map((n, i) => (
                  <label key={i}>
                    Player {i + 1}
                    <input
                      value={n}
                      maxLength={18}
                      onChange={(e) => rename(people.map((x, j) => (j === i ? e.target.value : x)))}
                    />
                  </label>
                ))}
                <p className="fine">
                  Only Player 1’s score goes into this device’s progress. All replies stay hidden between
                  turns.
                </p>
                <button
                  className="primary"
                  disabled={
                    people.slice(0, size).some((s) => !s.trim()) ||
                    new Set(people.slice(0, size).map((s) => s.trim().toLowerCase())).size !== size
                  }
                  onClick={() => move('play')}
                >
                  Start battle
                </button>
              </>
            ) : (
              <>
                <p>
                  Everyone plays on their own device. The room closes after 24 hours. Players see scores
                  when all {size} finish.
                </p>
                <button className="primary" disabled={busy} onClick={() => request('create', { size })}>
                  Create room
                </button>
              </>
            )}
          </>
        )}
        {view === 'invite' && (
          <>
            <h1>{kind === 'link' ? 'Challenge a friend' : 'You’ve been challenged!'}</h1>
            <p>
              Answer three prompts.{' '}
              {kind === 'link'
                ? 'You’ll get a link to send when you finish. The link includes your score, never your messages.'
                : 'Your friend’s score will be revealed at the end.'}
            </p>
            <button className="primary" onClick={() => move('play')}>
              Start challenge
            </button>
          </>
        )}
        {view === 'join' && (
          <>
            <h1>Join a room</h1>
            <label>
              Room code
              <input
                value={field}
                onChange={(e) => setField(e.target.value.toUpperCase().replace(/[^A-Z2-9]/g, ''))}
                maxLength={10}
                placeholder="10-character code"
              />
            </label>
            <button
              className="primary"
              disabled={busy || field.length !== 10 || !cap.online || !cap.auth}
              onClick={() => request('join', { code: field })}
            >
              Join room
            </button>
            {!cap.online && <p>Open this invite on the host’s online server.</p>}
            {cap.online && !cap.auth && <p>Sign in to the app, then reopen your invite.</p>}
          </>
        )}
        {view === 'sending' && (
          <>
            <h2>{busy ? 'Locking in…' : 'Scores not submitted'}</h2>
            {!busy && (
              <button
                className="primary"
                onClick={() => request('submit', { code: room.code, answers: pending })}
              >
                Try sending again
              </button>
            )}
          </>
        )}
        {view === 'lobby' && room && (
          <>
            <h1>{room.mode === 'ranked' ? 'Ranked match' : 'Private room'}</h1>
            {room.mode === 'friends' ? (
              <>
                <div className="roomcode">{room.code}</div>
                <div className="actions">
                  <ShareLink label="Invite friends" hash={'room-' + room.code} text="Join my Rizz Battle" />
                  <ShareLink clipboardOnly label="Copy link" hash={'room-' + room.code} />
                </div>
              </>
            ) : (
              <p>Matchmaking is open for 24 hours. Finish now and check back from Last room.</p>
            )}
            <div className="leader">
              {room.players.map((p, i) => (
                <div key={i} className="row">
                  <b>
                    {p.alias}
                    {i === room.me ? ' (you)' : ''}
                  </b>
                  <span>{p.played ? 'Locked in' : 'Joined'}</span>
                </div>
              ))}
            </div>
            <p>
              {room.players.length} of {room.size} joined. Scores unlock when everyone has played.
            </p>
            {!room.players[room.me].played && (
              <button className="primary" disabled={busy} onClick={() => move('play')}>
                Play my rounds
              </button>
            )}
            <button
              className="secondary"
              disabled={busy}
              onClick={() => request('status', { code: room.code })}
            >
              <RefreshCw />
              Refresh room
            </button>
          </>
        )}
        <ErrorText msg={err} />
      </section>
    </div>
  )
}
