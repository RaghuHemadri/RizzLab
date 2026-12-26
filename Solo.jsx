import React, { useState, useRef, useEffect } from 'react'
import {
  Send,
  Check,
  Sparkles,
  Lightbulb,
  RotateCcw,
  BookOpen,
  Shuffle,
  Swords,
  X,
  Zap,
} from 'lucide-react'
import { scenes, skills, lessons, testIds, todayScene, dayNum } from './content.mjs'
import { grade, recap, focus, advise } from './engine.mjs'
import { fixedGuide, nativePractice } from './inference.mjs'
import { src, ErrorText, Bars, Score, ShareLink, ShareScore, titleFor, Back } from './shared'
export function Feedback({ r, open = false }) {
  return (
    <details open={open} className="feedback">
      <summary>
        <span>{scenes[r.id].title}</span>
        <b>{r.score}/100</b>
      </summary>
      <div className="fb-body">
        {r.prompt && <p>{r.prompt}</p>}
        {r.reply && <blockquote>{r.reply}</blockquote>}
        <p>{r.praise}</p>
        {r.enhanced && <small>Suggestions by {r.enhanced} · Score by the game rubric</small>}
        <div className="idea">
          <Lightbulb />
          <div>
            <b>Try this</b>
            <p>{r.tip}</p>
          </div>
        </div>
        {r.example && (
          <div className="model">
            <b>One way to say it</b>
            <p>“{r.example}”</p>
          </div>
        )}
      </div>
    </details>
  )
}
export function Composer({
  submit,
  pending = false,
  placeholder = 'Type your reply…',
  label = 'Send',
  reset,
  limit = 480,
}) {
  const [text, setText] = useState(''),
    box = useRef(null)
  useEffect(() => {
    setText('')
  }, [reset])
  const send = () => {
    if (!pending && text.trim()) {
      submit(text.trim())
      setText('')
    }
  }
  return (
    <form
      className="composer"
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
    >
      <textarea
        ref={box}
        rows={3}
        maxLength={limit}
        placeholder={placeholder}
        aria-label={placeholder}
        value={text}
        disabled={pending}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (
            e.key === 'Enter' &&
            !e.shiftKey &&
            !e.nativeEvent.isComposing &&
            window.matchMedia('(pointer:fine)').matches
          ) {
            e.preventDefault()
            send()
          }
        }}
      />
      <div className="row">
        <small>
          {text.length} / {limit}
        </small>
        <button type="submit" className="primary" disabled={pending || !text.trim()}>
          <Send size={17} />
          {pending ? 'Thinking…' : label}
        </button>
      </div>
    </form>
  )
}
// Follow-up prompts can have a different conversational goal than the opening.
const followups = [
  [
    'An iced caramel latte might hit the spot. What flavors do you usually go for?',
    'That’s productive. My last espresso just gave me the shakes. Which room is next?',
  ],
  [
    'I’m a fan of dance music too. What song would get you on your feet?',
    'I’ll help! Are we going with disco or a throwback?',
  ],
  [
    'I love that it’s one of a kind. What do you want to make next?',
    'I admire the persistence. Are you sticking with mugs next weekend?',
  ],
  [
    'I’d love to try the spicy one. Would seven on Friday work for you?',
    'Sounds good. Take your time and let me know.',
  ],
  null,
  [
    'That sounds rough. Would it help to talk about work?',
    'Of course. I understand, and I’ll leave work out of the jokes.',
  ],
  [
    'I’m here to listen. Which part was the hardest?',
    'That sounds scary. Do you want to talk about what your team said?',
  ],
  [
    'Let’s keep Saturday flexible. What time do you usually finish work?',
    'Of course, let me know tomorrow. No rush.',
  ],
  null,
  [
    'I’m a fan of mysteries too. Which book is at the top of your stack?',
    'I love a good twist. Which author would you recommend?',
  ],
  [
    'I understand. I’ll give you space during work.',
    'Got it. I’ll send one message and give you time to respond.',
  ],
  [
    'I hear you. I’ll take the lead this weekend. How about a picnic?',
    'I can plan a quiet evening. Would a movie at home feel good?',
  ],
  [
    'Breakfast with a view sounds perfect. What do you usually pack?',
    'I’d love to know what earned a spot in that picnic basket.',
  ],
  [
    'Then I’m officially Croissant. How’s that for a pair?',
    'I like the sound of that. What should we name our bakery?',
  ],
]

export function Session({ plan, quit, finish, ai }) {
  const online = !!ai?.copilot,
    native = !!ai?.native
  const [rounds, setRounds] = useState([]),
    [pending, setPending] = useState(false),
    [warning, setWarning] = useState(''),
    [hint, setHint] = useState(false)
  const idx = rounds.length,
    id = plan.ids[idx],
    s = scenes[id],
    sim = plan.sim,
    anchor = useRef(null)
  const prompt = sim && idx ? rounds[idx - 1].follow : s.prompt
  useEffect(() => {
    if (idx) {
      anchor.current?.scrollIntoView({ block: 'nearest' })
      setHint(false)
    }
  }, [idx])
  async function reply(value) {
    if (pending) return
    const r = { ...grade(id, value, idx && sim ? prompt : ''), prompt, reply: value }
    if (sim && idx === 1) r.follow = s.last
    if (sim && idx > 0) {
      const boundary = (idx === 2 && [3, 5, 7, 10].includes(id)) || (idx === 1 && id === 10)
      const skill = boundary ? 8 : idx === 1 && s.kind === 'repair' ? 6 : idx === 2 && id === 11 ? 11 : id
      const scored = grade(skill, value, prompt)
      Object.assign(r, scored, { id, example: followups[id]?.[idx - 1] || r.example, follow: s.last })
      if (r.score < 70 && !r.stop)
        r.tip = 'Respond to the most recent message. Pick one concrete detail and show you heard it.'
    }
    if (sim && (online || native) && !r.stop && !fixedGuide(advise(value))) {
      setPending(true)
      try {
        const data = {
          kind: 'practice',
          id,
          message: value,
          prior: rounds.map((a) => a.prompt + ' / ' + a.reply).join(' | ') + ' | ' + prompt,
        }
        const extra = online ? await ai.generate(data) : await nativePractice(window.LanguageModel, s, data)
        r.tip = extra.tip
        r.follow = extra.response
        r.example = extra.example
        r.enhanced = online ? 'GitHub Copilot' : 'Browser AI'
      } catch {
        r.localFallback = true
        setWarning('Generation was unavailable. Using the free scene and tips.')
      }
      setPending(false)
    }
    const next = [...rounds, r]
    if (next.length === plan.ids.length || (sim && r.stop)) finish(next)
    else setRounds(next)
  }
  return (
    <div className="narrow">
      <div className="row gamebar">
        <span>{plan.name}</span>
        <button onClick={quit} aria-label="Exit session" className="circle">
          <X />
        </button>
      </div>
      <div className="track big">
        <span style={{ width: ((idx + 1) / plan.ids.length) * 100 + '%' }} />
      </div>
      <div className="round-meta">
        <span>
          {sim ? 'Turn' : 'Round'} {idx + 1} of {plan.ids.length}
        </span>
        <span>{plan.player || lessons[s.lesson].category}</span>
      </div>
      <section className="surface session">
        <div
          className="sessionpic"
          style={{
            backgroundImage:
              'linear-gradient(0deg, #161520 0%,transparent 95%),url(' + src('lesson-' + s.lesson) + ')',
          }}
        >
          <h1>{s.title}</h1>
        </div>
        <div className="pad">
          <p>{s.context}</p>
          <div className="person">
            <span>{s.person[0]}</span>
            {s.person}
            <small>Fictional character</small>
          </div>
          <div className="bubbles" aria-live="polite">
            {sim &&
              rounds.map((r, i) => (
                <React.Fragment key={i}>
                  <div className="bubble">{r.prompt}</div>
                  <div className="bubble you">{r.reply}</div>
                </React.Fragment>
              ))}
            <div className="bubble">{prompt}</div>
          </div>
          <div ref={anchor}>
            {!plan.battle && plan.name !== 'Rizz Test' && (
              <button className="inline hint" onClick={() => setHint(!hint)}>
                <Lightbulb size={16} />
                {hint ? 'Hide hint' : 'Need a hint?'}
              </button>
            )}
            {hint && (
              <p className="hinttext">
                {idx && sim
                  ? 'Build on the last thing they said. Notice whether they’re asking a question or setting a boundary.'
                  : s.goal}
              </p>
            )}
            <Composer
              submit={reply}
              pending={pending}
              reset={idx}
              label={idx === plan.ids.length - 1 ? (plan.battle ? 'Lock in' : 'Get feedback') : 'Send'}
            />
            <ErrorText msg={warning} />
          </div>
        </div>
      </section>
      <p className="fine center">
        {plan.remote
          ? 'All three replies are scored on the server. Other players see scores only.'
          : sim && online
            ? 'Copilot practice sends the conversation to the host and GitHub.'
            : sim && native
              ? 'Your browser generates replies on this device.'
              : sim
                ? 'Scripted scene · Your replies stay on this device.'
                : 'Replies stay on this device. Only your results are saved.'}
      </p>
    </div>
  )
}
export function Results({ result, go, start, about }) {
  const { plan, rounds } = result,
    summary = recap(rounds),
    worst = rounds.reduce((a, b) => (a.score <= b.score ? a : b))
  const next = summary.score >= 85 ? focus(summary.points) : scenes[worst.id].lesson
  return (
    <div className="narrow">
      <Back onClick={() => go('home')} />
      <section className="surface pad result">
        <Score score={summary.score} label={plan.name} />
        {rounds.some((x) => x.localFallback) && (
          <p className="fine">
            Some turns used the free scene and tips because generation was unavailable.
          </p>
        )}
        <Bars values={summary.points} />
        <button className="inline" onClick={about}>
          How scores work
        </button>
        <div className="actions">
          <ShareScore score={summary.score} tag={titleFor(summary.score)} mode={plan.name} />
          <ShareLink
            label="Challenge a friend"
            text={'I scored ' + summary.score + ' on RizzLab. Your turn!'}
            hash={'try-' + worst.id}
          />
        </div>
      </section>
      <h2>Coach’s notes</h2>
      {rounds.map((r, i) => (
        <Feedback r={r} key={i} open={r === worst} />
      ))}
      <div className="surface pad recommend">
        <div className="eyebrow">
          <Sparkles />
          Practice next
        </div>
        <h3>{lessons[next].title}</h3>
        <p>{lessons[next].intro}</p>
        <div className="actions">
          <button className="primary" onClick={() => go('lesson', next)}>
            <BookOpen />
            Open lesson
          </button>
          <button className="secondary" onClick={() => start(plan)}>
            <RotateCcw />
            Retry
          </button>
          <button className="secondary" onClick={() => go('battle')}>
            <Swords />
            Battle
          </button>
        </div>
      </div>
    </div>
  )
}
