import { nativeResponse } from './inference.mjs'
import Timing from './Timing'
import React, { useState, useEffect, useRef } from 'react'
import {
  House,
  Flame,
  ChartNoAxesColumn,
  MessageCircleHeart,
  Swords,
  GraduationCap,
  BookOpen,
  Download,
  Play,
  Clock3,
  Zap,
  X,
  ChevronRight,
  Sparkles,
  Target,
  Check,
  Settings2,
  Lightbulb,
  Microscope,
  RotateCcw,
  Activity,
  CheckCircle2,
  Trophy,
  Share,
  WifiOff,
  Gamepad2,
} from 'lucide-react'
import {
  api,
  Logo,
  PaperLink,
  LessonGrid,
  icon,
  src,
  Head,
  saved,
  store,
  Bars,
  Back,
  ErrorText,
} from './shared'
import { scenes, lessons, modes, descriptions, dayNum, todayScene, testIds, skills } from './content.mjs'
import { stats, recap, advise, parseBattle } from './engine.mjs'
import { Session, Composer, Results } from './Solo'
import { Battle } from './Battle'

const nav = [
  ['home', 'Home', House],
  ['practice', 'Practice', Gamepad2],
  ['battle', 'Battle', Swords],
  ['coach', 'Coach', MessageCircleHeart],
  ['progress', 'Progress', ChartNoAxesColumn],
]
function Home({ now, go, start, log, complete, test }) {
  const id = todayScene(now),
    s = scenes[id]
  const done = log.find((v) => v.name === 'Daily challenge' && dayNum(v.time) === dayNum(now))
  const time = new Date(86400000 - (now % 86400000)).toISOString().slice(11, 19)
  const actions = [test, () => go('battle'), () => go('sim'), () => go('coach')]
  return (
    <>
      <section className="hero">
        <img className="heroart" alt="" src={src('hero')} fetchPriority="high" />
        <div className="herocopy">
          <div className="daily">
            <span>
              <Zap size={17} fill="currentColor" />
              Daily challenge
            </span>
            <span className="clock" title="Time until the next challenge">
              <Clock3 size={15} />
              {time}
            </span>
          </div>
          <h1>{s.title}</h1>
          <p>
            {done
              ? 'You scored ' + done.score + '/100 today. Give a different reply a try.'
              : id === 0
                ? 'You’ve caught their eye in the coffee line. What’s your opening move?'
                : s.context}
          </p>
          <button className="start" onClick={() => start({ name: 'Daily challenge', ids: [id] })}>
            {done ? <RotateCcw size={18} /> : <Play fill="currentColor" size={17} />}
            {done ? 'Play again' : 'Start challenge'}
          </button>
        </div>
      </section>
      <div className="sectiontitle">
        <h2>Choose a mode</h2>
      </div>
      <div className="modes">
        {modes.map((m, i) => (
          <button className={'mode m' + i} onClick={actions[i]} key={m}>
            <div className="modeart">{icon(i)}</div>
            <h3>{m}</h3>
            <p>{descriptions[i]}</p>
          </button>
        ))}
      </div>
      <div className="sectiontitle">
        <h2>
          <GraduationCap />
          Rizz Academy
        </h2>
        <button className="inline" onClick={() => go('academy')}>
          View all <ChevronRight size={16} />
        </button>
      </div>
      <LessonGrid show={(i) => go('lesson', i)} ids={[0, 1, 2]} complete={complete} />
    </>
  )
}
function Practice({ go, test, complete, academy }) {
  return (
    <>
      <Head
        back={() => go('home')}
        title={academy ? 'Rizz Academy' : 'Practice'}
        sub={
          academy
            ? 'Short lessons and a chance to put each one into words.'
            : 'Try five situations or focus on one conversation.'
        }
      />
      {!academy && (
        <>
          <div className="menu twowide">
            {[0, 2].map((i) => (
              <button key={i} onClick={i === 0 ? test : () => go('sim')}>
                {icon(i)}
                <div>
                  <h3>{modes[i]}</h3>
                  <p>
                    {i === 0
                      ? 'Get a score out of 100 and a skill breakdown.'
                      : 'Choose a scene and practice a few turns.'}
                  </p>
                </div>
              </button>
            ))}
          </div>
          <div className="sectiontitle">
            <h2>
              <GraduationCap />
              Rizz Academy
            </h2>
          </div>
        </>
      )}
      <LessonGrid show={(i) => go('lesson', i)} ids={lessons.map((_, i) => i)} complete={complete} />
    </>
  )
}
function Lesson({ go, n, start }) {
  const l = lessons[n]
  return (
    <div className="narrow">
      <Back text="Rizz Academy" onClick={() => go('academy')} />
      <article className="surface">
        <img className="cover" alt="" src={src('lesson-' + n)} />
        <div className="pad stack">
          <div className="eyebrow">
            {l.category} · {l.minutes} min
          </div>
          <h1>{l.title}</h1>
          <h3>{l.intro}</h3>
          <p>{l.body}</p>
          <div className="model muted">
            <b>First draft</b>
            <p>“{l.before}”</p>
          </div>
          <div className="model">
            <b>Try instead</b>
            <p>“{l.after}”</p>
          </div>
          <div className="idea">
            <Microscope />
            <div>
              <b>
                §{l.section} · {l.concept}
              </b>
              <p>{l.why}</p>
            </div>
          </div>
          <div>
            <h3>Your next move</h3>
            <p>{l.mission}</p>
          </div>
          <button
            className="primary"
            onClick={() => start({ name: 'Academy practice', ids: [l.scene], lesson: n })}
          >
            <Play size={17} />
            Practice this lesson
          </button>
          <PaperLink />
        </div>
      </article>
    </div>
  )
}
function Sim({ go, start, ai, enabled, toggle }) {
  const [filter, set] = useState(-1)
  return (
    <>
      <Head
        back={() => go('practice')}
        label="Practice"
        title="Simulator"
        image={2}
        sub="Pick a scene. Reply in your own words for up to three turns, then get feedback."
      />
      {ai && <Choice enabled={enabled} toggle={toggle} />}
      <div className="filters">
        {['All scenes', ...lessons.map((l) => l.category)].map((s, i) => (
          <button key={s} className={filter === i - 1 ? 'selected' : ''} onClick={() => set(i - 1)}>
            {s}
          </button>
        ))}
      </div>
      <div className="menu twowide">
        {scenes
          .filter((s) => filter === -1 || s.lesson === filter)
          .map((s) => (
            <button
              key={s.id}
              onClick={() =>
                start({ name: 'Simulator', ids: Array(s.kind === 'no' ? 1 : 3).fill(s.id), sim: true })
              }
            >
              <img className="thumb" alt="" src={src('lesson-' + s.lesson)} />
              <div>
                <h3>{s.title}</h3>
                <p>{s.context}</p>
              </div>
            </button>
          ))}
      </div>
      <p className="fine">
        All characters are fictional adults. A clear boundary ends the scene.{' '}
        {enabled
          ? 'Copilot generates responses when available.'
          : 'On-device scenes use scripted follow-ups.'}
      </p>
    </>
  )
}
function Choice({ enabled, toggle }) {
  return (
    <div className="optin">
      <label>
        <input type="checkbox" checked={enabled} onChange={(e) => toggle(e.target.checked)} />
        Use GitHub Copilot
      </label>
      <p className="fine">
        Sends Coach and Simulator messages to the server and GitHub for this visit. Usage may count toward
        the host’s plan. Keep personal details out.
      </p>
    </div>
  )
}
function Coach({ go, report, ai, enabled, toggle }) {
  const [tip, set] = useState(null),
    [pending, wait] = useState(false),
    [chosen, select] = useState(-1),
    [err, error] = useState('')
  const response = useRef(null)
  const [native, allowNative] = useState(false),
    [available, ready] = useState(false),
    [alt, swap] = useState(false)
  useEffect(() => {
    if (window.LanguageModel?.availability)
      window.LanguageModel.availability()
        .then((state) => ready(state === 'available'))
        .catch(() => {})
  }, [])
  useEffect(() => {
    if (tip) response.current?.scrollIntoView({ block: 'nearest' })
  }, [tip])
  async function ask(message) {
    error('')
    select(-1)
    swap(false)
    let t = advise(message)
    if (native && !enabled && t.lesson >= 0 && t.lesson !== 3 && t.intent !== 'silence') {
      wait(true)
      try {
        t = { ...t, body: await nativeResponse(window.LanguageModel, message, t), localGen: true }
      } catch {
        error('Browser writing assistance was unavailable. Here’s the original guide.')
      }
      wait(false)
    }
    if (enabled && t.lesson !== 3 && t.title !== 'Put your safety first') {
      wait(true)
      try {
        const x = await api('coach', { kind: 'coach', message })
        t = {
          ...t,
          title: 'Your next move',
          body: x.response + ' ' + x.tip,
          example: x.example,
          alternative: null,
          live: true,
        }
      } catch {
        error('Copilot was unavailable. Here’s the on-device suggestion.')
      }
      wait(false)
    }
    set(t)
  }
  return (
    <div className="narrow">
      <Head
        back={() => go('home')}
        title="AI Coach"
        image={3}
        sub="What’s going on? Ask about dating or a relationship. Leave out names and private details."
      />
      <div className="surface pad stack">
        {ai && <Choice enabled={enabled} toggle={toggle} />}
        {available && !enabled && (
          <div className="optin">
            <label>
              <input type="checkbox" checked={native} onChange={(e) => allowNative(e.target.checked)} />
              Personalize the guide with browser AI
            </label>
            <p className="fine">Uses your browser’s installed language model. It may make mistakes.</p>
          </div>
        )}
        <Composer
          pending={pending}
          submit={ask}
          placeholder="We’ve been texting for a week. How do I ask her out?"
          limit={750}
          label="Get advice"
        />
        <small>Or pick a topic</small>
        <div className="filters">
          {[
            'Meeting people',
            'Texting',
            'Asking someone out',
            'Rejection',
            'Making amends',
            'Relationships',
          ].map((t, i) => (
            <button
              key={i}
              disabled={pending}
              className={chosen === i ? 'selected' : ''}
              onClick={() => {
                error('')
                select(i)
                swap(false)
                set(advise('', i))
              }}
            >
              {t}
            </button>
          ))}
        </div>
      </div>
      <div ref={response} aria-live="polite">
        <ErrorText msg={err} />
        {tip ? (
          <div className="surface pad stack recommend">
            <div className="eyebrow">
              <Sparkles />
              {tip.live
                ? 'GitHub Copilot'
                : tip.localGen
                  ? 'Browser AI'
                  : tip.intent
                    ? 'On-device AI'
                    : 'Coach’s guide'}
            </div>
            <h2>{tip.title}</h2>
            <p>{tip.body}</p>
            {tip.example && (
              <div className="model">
                <b>{tip.lesson === 3 ? 'Keep in mind' : 'For example'}</b>
                <p>{alt ? tip.alternative : tip.example}</p>
                {tip.alternative && (
                  <button
                    className="inline"
                    style={{ color: '#95f8e0', marginTop: 12 }}
                    onClick={() => swap(!alt)}
                  >
                    <RotateCcw size={16} />
                    {alt ? 'First example' : 'Another example'}
                  </button>
                )}
              </div>
            )}
            {tip.lesson >= 0 && (
              <>
                <div className="idea">
                  <Lightbulb />
                  <div>
                    <b>From the paper · {lessons[tip.lesson].concept}</b>
                    <p>{lessons[tip.lesson].why}</p>
                  </div>
                </div>
                <button className="secondary" onClick={() => go('lesson', tip.lesson)}>
                  <GraduationCap />
                  {lessons[tip.lesson].title}
                </button>
              </>
            )}
          </div>
        ) : (
          report.count > 0 && (
            <div className="surface pad stack recommend">
              <div className="eyebrow">
                <Target />
                Based on your recent scores
              </div>
              <h3>{lessons[report.goal].title}</h3>
              <p>{lessons[report.goal].mission}</p>
              <button className="secondary" onClick={() => go('lesson', report.goal)}>
                Practice this skill
              </button>
            </div>
          )
        )}
      </div>
      <Timing />
      <p className="fine">
        {enabled
          ? 'Copilot may make mistakes. Topic buttons stay local.'
          : 'A small neural network runs on this device to match your question to one of 21 written guides. It can misread context.'}{' '}
        Advice is for adult conversation practice. It can’t predict how someone feels.
      </p>
    </div>
  )
}
function Progress({ go, log, report, test, about }) {
  const [more, expand] = useState(false)
  return (
    <div className="narrow">
      <Head
        back={() => go('home')}
        title="Your progress"
        sub="Results on this device. Each practice day resets at midnight UTC."
      />
      {!log.length ? (
        <div className="surface pad center handover">
          {icon(0)}
          <h2>Get your first score</h2>
          <p>Reply to five prompts to see what’s working and what to practice next.</p>
          <button className="primary" onClick={test}>
            Start Rizz Test
          </button>
        </div>
      ) : (
        <>
          <div className="surface pad stack">
            <div className="numbers">
              {[
                [report.streak, 'Day streak'],
                [report.count, 'Sessions'],
                [report.best, 'Best score'],
              ].map(([n, t]) => (
                <div key={t}>
                  <h1>{n}</h1>
                  <small>{t}</small>
                </div>
              ))}
            </div>
            <h3>
              Skills over your last {Math.min(10, report.count)} {report.count > 1 ? 'sessions' : 'session'}
            </h3>
            <Bars values={report.points} />
            <button className="inline" onClick={about}>
              How scores work
            </button>
            <div className="idea">
              <Target />
              <div>
                <b>Practice next · {lessons[report.goal].title}</b>
                <p>{lessons[report.goal].mission}</p>
                <button className="inline" onClick={() => go('lesson', report.goal)}>
                  Open lesson <ChevronRight size={16} />
                </button>
              </div>
            </div>
          </div>
          <div className="sectiontitle">
            <h2>History</h2>
            <button className="inline" onClick={test}>
              Take test
            </button>
          </div>
          <div className="surface pad leader">
            {log.slice(0, more ? log.length : 6).map((l, i) => (
              <div key={i} className="row">
                <span>
                  {l.name}
                  <small>
                    {new Date(l.time).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                    {l.outcome ? ' · ' + l.outcome : ''}
                  </small>
                </span>
                <b>
                  {l.score}
                  <small>/100</small>
                </b>
              </div>
            ))}
            {log.length > 6 && (
              <button className="inline" onClick={() => expand(!more)}>
                {more ? 'Show less' : 'All sessions'}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
function Dialog({ type, close, alias, setAlias, clear, install }) {
  const el = useRef(null),
    [input, change] = useState(alias),
    [warn, confirm] = useState(false)
  useEffect(() => {
    const dialog = el.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const valid = !input.trim() || /^[\p{L}\p{N} ._-]{1,18}$/u.test(input.trim())
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone
  return (
    <dialog
      ref={el}
      onCancel={close}
      aria-labelledby="dialog-title"
      onClick={(e) => {
        if (e.target === el.current) close()
      }}
    >
      <div className="pad stack">
        <div className="row">
          <h2 id="dialog-title">
            {type === 'settings'
              ? 'Settings'
              : type === 'install'
                ? 'Install RizzLab'
                : 'How scoring works'}
          </h2>
          <button className="circle" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {type === 'settings' ? (
          <>
            <label>
              Battle nickname
              <input
                maxLength={18}
                placeholder="Player"
                value={input}
                onChange={(e) => change(e.target.value)}
              />
            </label>
            <small>
              {valid
                ? 'This name is visible in multiplayer rooms.'
                : 'Use letters, numbers, spaces, periods, dashes or underscores.'}
            </small>
            <button
              className="primary"
              disabled={!valid}
              onClick={() => {
                setAlias(input.trim())
                close()
              }}
            >
              Save changes
            </button>
            <h3>Local data</h3>
            <p>
              RizzLab keeps your nickname and up to 200 results on this device. Clearing them won’t reset
              online ratings or remove submitted scores from rooms.
            </p>
            {warn ? (
              <div className="actions">
                <button
                  className="danger"
                  onClick={() => {
                    clear()
                    close()
                  }}
                >
                  Delete local data
                </button>
                <button className="secondary" onClick={() => confirm(false)}>
                  Cancel
                </button>
              </div>
            ) : (
              <button className="secondary" onClick={() => confirm(true)}>
                Clear local data
              </button>
            )}
          </>
        ) : type === 'install' ? (
          <>
            {installed ? (
              <p>RizzLab is running as an installed app.</p>
            ) : (
              <>
                {location.protocol === 'file:' && (
                  <p>Open the published HTTPS link to install. Local files only support a preview.</p>
                )}
                {install && (
                  <button className="primary" onClick={install}>
                    <Download />
                    Install app
                  </button>
                )}
                <h3>iPhone</h3>
                <p>
                  Open the app in Safari. Tap Share, choose Add to Home Screen, turn on Open as Web App if
                  shown, then tap Add.
                </p>
                <h3>Android</h3>
                <p>
                  Open the app in Chrome. Tap the three-dot menu, then Add to Home screen or Install app.
                  Confirm Install.
                </p>
                <p className="fine">
                  On the GitHub Pages edition, open the app online once to save solo activities for offline
                  use.
                </p>
              </>
            )}
          </>
        ) : (
          <>
            <p>
              Write your reply in English. The same rules score everyone, including players in a battle.
            </p>
            <div className="rules">
              {[
                'Pick up a relevant detail.',
                'Acknowledge a feeling or show kindness.',
                'Keep the next step clear and concise.',
                'Invite a response when it’s welcome.',
                'Give them space and respect a no.',
              ].map((s, i) => (
                <p key={i}>
                  <b>{skills[i]}</b> · {s}
                </p>
              ))}
            </div>
            <p>
              Each skill earns 0–4 points. Add the five scores and multiply by 5. A session averages the
              replies. Pressure after a refusal, abusive phrasing or too little text can score zero.
            </p>
            <p>
              The rubric uses wording and context clues. It can miss nuance. Treat the result as feedback on
              this round. It cannot measure attractiveness or predict consent.
            </p>
            <h3>The paper behind RizzLab</h3>
            <p>
              Inspired by Ethan Bilderbeek’s “On the Existence and Uniqueness of Romantic Equilibria”
              (2026). The dating model is playful mathematics. The scoring rules are original to this game
              and have no clinical or scientific validation.
            </p>
            <div className="actions">
              <PaperLink />
              <a href="https://vt.tiktok.com/ZSgCkGa64/" target="_blank" rel="noreferrer">
                Original post
              </a>
            </div>
            <small>The paper guide links to the original post.</small>
          </>
        )}
      </div>
    </dialog>
  )
}
export default function RizzLab({ server = false }) {
  const [route, setRoute] = useState({ page: 'home' }),
    [log, setLog] = useState([]),
    [alias, rename] = useState(''),
    [modal, show] = useState(''),
    [now, time] = useState(20812 * 86400000)
  const [cap, update] = useState({ online: false, auth: false, ai: false }),
    [enabled, toggle] = useState(false),
    [install, setPrompt] = useState(null),
    [offline, off] = useState(false),
    [lost, failed] = useState(false)
  const [nonce, restart] = useState(0)
  const { page, data } = route
  const report = stats(log, now),
    complete = log.map((v) => v.lesson)
  function go(page, data) {
    if (location.hash)
      try {
        history.replaceState(null, '', location.href.split('#')[0])
      } catch {}
    setRoute({ page, data })
    restart((x) => x + 1)
    window.scrollTo(0, 0)
  }
  const start = (plan) => go('session', plan)
  const test = () =>
    start({ name: 'Rizz Test', ids: testIds(log.filter((x) => x.name === 'Rizz Test').length) })
  const save = (record) => {
    const updated = [{ ...record, time: Date.now() }, ...log].slice(0, 200)
    setLog(updated)
    failed(!store('log', updated))
  }
  const finish = (rounds) => {
    save({ name: data.name, lesson: data.lesson, ...recap(rounds) })
    go('result', { plan: data, rounds })
  }
  const about = () => show('about')
  useEffect(() => {
    const tick = () => time(Date.now())
    tick()
    const interval = setInterval(tick, 1000)
    const historyLog = saved('log', []),
      name = saved('alias', '')
    if (Array.isArray(historyLog))
      setLog(
        historyLog
          .filter(
            (x) =>
              x &&
              Number.isFinite(x.time) &&
              Number.isInteger(x.score) &&
              Array.isArray(x.points) &&
              x.points.length === 5 &&
              typeof x.name === 'string',
          )
          .slice(0, 200),
      )
    if (typeof name === 'string') rename(name)
    const onHash = () => {
      const h = location.hash.slice(1),
        duel = parseBattle(h)
      const room = /^room-([A-Z2-9]{10})$/.exec(h),
        single = /^try-(\d{1,2})$/.exec(h)
      if (duel || room) setRoute({ page: 'battle', data: { duel, room: room?.[1] } })
      else if (single && scenes[+single[1]])
        setRoute({ page: 'session', data: { name: 'Friend challenge', ids: [+single[1]] } })
      else setRoute({ page: 'home' })
      restart((x) => x + 1)
      window.scrollTo(0, 0)
    }
    if (location.hash) onHash()
    const net = () => {
      off(!navigator.onLine)
      if (server && navigator.onLine)
        fetch('./api/coach', { cache: 'no-store' })
          .then((r) => r.json())
          .then((c) => update(c))
          .catch(() => update({ online: false, auth: false, ai: false }))
    }
    net()
    const prompt = (e) => {
      e.preventDefault()
      setPrompt(e)
    }
    const installed = () => setPrompt(null)
    const events = {
      hashchange: onHash,
      online: net,
      offline: net,
      beforeinstallprompt: prompt,
      appinstalled: installed,
    }
    for (const [k, fn] of Object.entries(events)) window.addEventListener(k, fn)
    if (
      process.env.NODE_ENV === 'production' &&
      'serviceWorker' in navigator &&
      location.protocol !== 'file:' &&
      window.isSecureContext
    )
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {})
    return () => {
      clearInterval(interval)
      for (const [k, fn] of Object.entries(events)) window.removeEventListener(k, fn)
    }
  }, [server])
  const props = {
    go,
    start,
    log,
    report,
    complete,
    test,
    about,
    ai: cap.ai && !offline,
    enabled: cap.ai && enabled && !offline,
    toggle,
  }
  const active = ['sim', 'academy', 'lesson'].includes(page) ? 'practice' : page
  const clear = () => {
    setLog([])
    rename('')
    try {
      for (const k of Object.keys(localStorage)) if (k.startsWith('rl-v1-')) localStorage.removeItem(k)
    } catch {
      failed(true)
    }
    go('home')
  }
  return (
    <>
      <header className="top">
        <div className="wrap topinside">
          <button aria-label="RizzLab home" onClick={() => go('home')}>
            <Logo />
          </button>
          <nav aria-label="Main">
            {nav.map(([v, t, I]) => (
              <button key={v} aria-current={active === v ? 'page' : undefined} onClick={() => go(v)}>
                <I />
                {t}
              </button>
            ))}
          </nav>
          <div className="tools">
            <button
              className="flame"
              aria-label={report.streak + ' day streak'}
              title="Practice streak"
              onClick={() => go('progress')}
            >
              <Flame />
              {report.streak}
            </button>
            <button
              className="circle"
              title="Install RizzLab"
              aria-label="Install RizzLab"
              onClick={() => show('install')}
            >
              <Download />
            </button>
            <button
              className="circle"
              title="Settings"
              aria-label="Settings"
              onClick={() => show('settings')}
            >
              <Settings2 />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap" key={nonce}>
        {offline && (
          <div className="notice">
            <WifiOff size={16} />
            Offline · Solo practice and pass & play are available.
          </div>
        )}
        {lost && (
          <p className="error">
            Browser storage is unavailable. Progress may be lost when you close this window.
          </p>
        )}
        {page === 'home' ? (
          <Home {...props} now={now} />
        ) : page === 'practice' || page === 'academy' ? (
          <Practice {...props} academy={page === 'academy'} />
        ) : page === 'lesson' ? (
          <Lesson {...props} n={data} />
        ) : page === 'sim' ? (
          <Sim {...props} />
        ) : page === 'session' ? (
          <Session
            plan={data}
            quit={() => go(data.sim ? 'sim' : 'home')}
            finish={finish}
            online={props.enabled}
          />
        ) : page === 'result' ? (
          <Results {...props} result={data} />
        ) : page === 'coach' ? (
          <Coach {...props} />
        ) : page === 'progress' ? (
          <Progress {...props} />
        ) : (
          <Battle
            {...{ cap: { ...cap, online: cap.online && !offline }, go, save, alias, initial: data }}
          />
        )}
      </main>
      <footer className="wrap">
        <PaperLink />
        <button onClick={about}>How scoring works</button>
        <button onClick={() => show('install')}>
          <Download size={16} />
          Install app
        </button>
      </footer>
      {modal && (
        <Dialog
          type={modal}
          close={() => show('')}
          alias={alias}
          setAlias={(name) => {
            rename(name)
            failed(!store('alias', name))
          }}
          clear={clear}
          install={
            install
              ? async () => {
                  try {
                    await install.prompt()
                    await install.userChoice
                  } finally {
                    setPrompt(null)
                    show('')
                  }
                }
              : null
          }
        />
      )}
    </>
  )
}
