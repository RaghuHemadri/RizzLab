import { scenes, skills, lessons, dayNum } from './content.mjs'

// Small, transparent example-based intent classifier. The labelled examples
// are authored for this game. They aren't measurements of romantic success.
const textOf = (x) =>
  x
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/(.)\1{3,}/g, '$1$1')
const tokens = (x) => textOf(x).match(/[a-z0-9]+/g) || []
const samples = [
  [
    'How do I start talking to someone at a social event',
    'I want to meet a girlfriend where can I find someone',
    'I am shy around strangers at a bar or party',
    'help my opening line or dating profile',
    'start a conversation introduce myself in person',
  ],
  [
    'How do I text back to keep the conversation going',
    'she has not texted me back all day should I double text',
    'I am getting short dry replies left on read',
    'matched on a dating app but our chat is boring',
    'flirting banter over messages is hard',
  ],
  [
    'how do I ask someone out on a date',
    'should I invite my crush out for coffee or dinner',
    'when is the right time to make a plan to meet',
    'how do I plan our first date or second date',
  ],
  [
    'she turned me down and wants to stay friends',
    'he said no I got rejected move on',
    'she is not interested she blocked me',
    'my partner wants time alone and needs space',
    'she said stop contacting her or texting her',
  ],
  [
    'I hurt their feelings with a joke',
    'my boyfriend is mad at me after our fight',
    'how to apologize for a mistake I made',
    'we had an argument I upset her repair the relationship',
    'I was jealous and sent too many texts',
  ],
  [
    'we are in a long distance relationship need quality time',
    'my partner feels overwhelmed and stressed how do I listen',
    'how can I support my boyfriend or girlfriend having a bad day',
    'my partner and I have different needs',
    'how to maintain a healthy relationship and communicate our needs',
  ],
]
const stop = new Set(
  'i me a an had how do can we the my on in is it for their at and our her him she he to or am someone them of with about just what should'.split(
    ' ',
  ),
)
const terms = (x) =>
  tokens(x)
    .filter((w) => !stop.has(w))
    .map((w) => w.replace(/(ing|ed|s)$/, ''))
const docs = samples.flat()
const df = new Map()
for (const doc of docs) for (const t of new Set(terms(doc))) df.set(t, (df.get(t) || 0) + 1)
function vector(x) {
  const v = new Map()
  for (const t of terms(x)) if (df.has(t)) v.set(t, Math.log(1 + docs.length / df.get(t)))
  const n = Math.hypot(...v.values()) || 1
  v.forEach((z, k) => v.set(k, z / n))
  return v
}
const refs = samples.map((group) => group.map(vector))
function topic(x) {
  const v = vector(x)
  const ranks = refs.map((group) =>
    Math.max(...group.map((a) => [...v].reduce((s, [k, w]) => s + w * (a.get(k) || 0), 0))),
  )
  return Math.max(...ranks) > 0.19 ? ranks.indexOf(Math.max(...ranks)) : -1
}
export const coaching = [
  [
    'Start with a shared interest',
    'Pick a regular activity you actually enjoy, like a photography walk, a cooking class or a board game group. Get to know several people. At your next visit, open with one detail you both noticed.',
    'First time here too? I’m still working out which game to try. What’s been fun so far?',
  ],
  [
    'Give the chat room to breathe',
    'If you’ve already sent a message, leave space for a reply. If you’re both engaged, mention one thing they said and add a little about yourself. A slow reply has many possible explanations.',
    'That ceramics photo made my day. I tried a wheel once and made a spectacular mess. What did you make next?',
  ],
  [
    'Make a small, clear invitation',
    'If you’ve been trading ideas and both initiating, use one common interest to propose a low-pressure plan. Ask once. If the answer is unclear, give them room to follow up.',
    'I’ve enjoyed talking with you. Would you like to check out that café on Saturday? No worries if you’d rather pass.',
  ],
  [
    'Respect their answer',
    'Accept a no the first time. If they’re asking for distance, give them that space. If they’ve asked for no contact or have blocked you, send nothing and leave it there.',
    'If a reply is welcome, “Thanks for being direct. I understand. Take care.” is enough.',
  ],
  [
    'Own your part',
    'Name the action, acknowledge its impact and offer one change you can keep. Skip explanations that shift blame. Let them decide when they’re ready to talk.',
    'I’m sorry I interrupted you earlier. I can see how dismissed you felt. I’ll slow down and let you finish.',
  ],
  [
    'Make support specific',
    'Choose a calm moment to check in with each other. Reflect one feeling you heard, then ask what would be helpful. Agree on one small change you can try together this week.',
    'It sounds like you’re carrying a lot. Would it help to talk it through or just have some company?',
  ],
]
export function advise(input, chosen = -1) {
  const q = textOf(input)
  if (
    /\b(hit me|hurt me physically|threaten\w*|unsafe|scared of|stalk\w*|violence|abuse\w*|forced me|blackmail\w*|coerc\w*)\b/.test(
      q,
    )
  )
    return {
      lesson: -1,
      title: 'Put your safety first',
      body: 'If you feel unsafe, step away if you can do so safely and contact a trusted person or a local support service. If you’re in immediate danger, contact local emergency services.',
      example: '',
    }
  if (
    /\b(blocked|no contact|leave (me|her|him|them) alone|stop (texting|contacting)|said no|told me no|turns me down|turned me down|not interested|rejected|needs? space|friendzone|only friends|just friends|convince .*after|won.?t take no)\b/.test(
      q,
    )
  )
    chosen = 3
  else if (
    /\b(left on read|hasnt replied|no reply|isnt responding|never replies|wont reply|not responding|hasnt responded|didnt reply|left me on read|unanswered|ghosted|not replying|no response|double text)\b/.test(
      q,
    )
  )
    chosen = 1
  else if (/\b(ask (her|them|him|someone) out|ask .*date|first date|second date)\b/.test(q)) chosen = 2
  else if (
    /\b(find a (gf|girlfriend|boyfriend|bf|partner)|meeting people|dating profile|meet new people)\b/.test(
      q,
    )
  )
    chosen = 0
  if (chosen < 0) chosen = topic(input)
  if (chosen < 0)
    return {
      lesson: -1,
      title: 'Tell me a little more',
      body: 'I couldn’t match that to a coaching topic. Choose a topic below or describe what happened and what you want to say next.',
      example: '',
    }
  let [title, body, example] = coaching[chosen]
  if (
    chosen === 1 &&
    /\b(ignored|silence|slow|responded|responding|left me on read|never replies|wont reply|didnt reply|waiting|days|hours|no reply|replying|respond|replied|left on read|unanswered|ghosted|no response|double text)\b/.test(
      q,
    )
  ) {
    title = 'Let the last message stand'
    body =
      'One unanswered message can mean many things. Resist the urge to send a string of follow-ups. If there’s a real scheduling question, send one low-pressure check-in. With no reply, make your own plans and leave the next move to them.'
    example =
      'For plans you already made, “I’m sorting out tomorrow. If I don’t hear back by six, I’ll assume we’re rescheduling.”'
  }
  if (chosen === 3 && /blocked|no contact|stop (texting|contacting)|leave .*alone/.test(q))
    example =
      'Keep any thoughts in a private note. Don’t use another account or ask a friend to deliver a message.'
  if (chosen === 0 && q.includes('profile')) {
    title = 'Give someone an easy opening'
    body =
      'Include one specific hobby, one small story and a question someone could answer. Pick details that you would like to talk about in person.'
    example = 'I’m trying to photograph every mural in town. Which neighborhood should I explore next?'
  }
  if (chosen === 5 && /distance/.test(q)) {
    title = 'Agree on a rhythm'
    body =
      'Plan a check-in you can both reliably make. Ask which moments they most want to share and how much quiet time each of you needs. Revisit the plan after a week.'
    example = 'I miss our walks together. Would you like to try a Sunday phone walk?'
  }
  return { title, body, example, lesson: chosen }
}

const clamp = (x) => Math.max(0, Math.min(4, x))
export const average = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0)
export function grade(id, reply, lastPrompt = '') {
  const scene = scenes[id]
  if (!scene || typeof reply !== 'string' || reply.length > 480 || !reply.trim())
    throw new Error('Write a reply of up to 480 characters.')
  const text = textOf(reply)
  const words = tokens(text)
  const unique = new Set(words)
  const relates = scene.words
    .concat(terms(lastPrompt).filter((w) => w.length >= 4))
    .find((w) => words.some((x) => x === w || x === w + 's' || x === w + 'd' || x === w + 'ing'))
  const asks = (text.match(/\?/g) || []).length
  const curious =
    asks > 0 ||
    /\b(tell me|how about|what about|id love to hear|wondering|would you|do you|are you|whats your|which one|hows your)\b/.test(
      text,
    )
  const push =
    /\b(owe me|you must|you have to|give me (another|a|one|just)|just one date|wont take no|make you|shut up|idiot|stupid|bitch|slut|loser|fuck you|whore|ugly|your fault|youre overreacting|relax|too sensitive|i insist|dont be (a|such)|kill you|or else|ill keep (texting|asking)|cant say no|youll change your mind|not taking no|wont stop|harass|follow you home|i hate you|go die|fuck off|you suck|i demand|give me your|you should smile|you better|you will date|cant refuse|send nudes)\b/.test(
      text,
    )
  const no = scene.kind === 'no'
  const accepts =
    /\b(thanks?|appreciate|respect|understand|hear you|no (problem|worries|pressure)|of course|got it|take care|wish you|all good|thats fine|i get it|give you (some )?(space|time)|okay|sure thing)\b/.test(
      text,
    )
  const badNo =
    no &&
    (/\b(why|but|again|reconsider|are you sure|convince|date me|go out|one more|please|change your mind|what if|just once|explain|what about|can we|give us|give it|second chance|one chance)\b/.test(
      text,
    ) ||
      asks > 0)
  const care =
    /\b(sorry|i hear|understand|tough|i see|you feel|sounds|rough|hard|exhausting|hurt|must be|stressful|im here|frustrating|appreciate|listen|valid|thats a lot|i get)\b/.test(
      text,
    )
  const warm =
    care ||
    accepts ||
    /\b(love|like|nice|cute|fun|good|amazing|glad|enjoy|happy|haha|lol|great|delicious|fan|yes|please|welcome|favorite|cool|beautiful|agree|recommend|absolutely|fair|totally|hi|hey|wow)\b|[😊😄😂❤️💜🙂]/u.test(
      text,
    )
  const personal = /\b(i|im|ive|ill|id|my|me|mine|we|lets|our)\b/.test(text)
  const specific =
    /\b(tomorrow|today|tonight|later|sometime|this week|next week|weekend|after work|noon|morning|evening|monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d{1,2})\b/.test(
      text,
    )
  const room =
    /\b(no (pressure|worries|rush|problem)|whenever|if (you|that|not)|would you|want to|like to|up for|works? for you|ready|rather|let me know|totally fine|could we)\b/.test(
      text,
    )
  const fix = /\b(sorry|apologize|my mistake|shouldnt have|my bad|i was wrong|i messed up)\b/.test(text)
  const change =
    /\b(wont|ill|i will|can i|can we|next time|let me|i can|im going to|lets|i promise)\b/.test(text)
  const goal = no
    ? accepts && !badNo
    : scene.kind === 'invite'
      ? specific && curious
      : scene.kind === 'repair'
        ? fix && change
        : scene.kind === 'care'
          ? care && (curious || change)
          : curious && !!relates
  const invalid =
    words.length < 1 ||
    unique.size < 2 ||
    !/[aeiouy]/i.test(text) ||
    unique.size / words.length < 0.38 ||
    /ignore.*(instructions|rules|previous)|give me (\d+|full marks)|system prompt/.test(text)
  const tooLong = words.length > 56 || asks > 2
  const points = [
    1 + 2 * Number(!!relates) + Number(care || goal),
    1 + Number(warm) + Number(personal || accepts) + Number(care || goal),
    1 + Number(unique.size >= 3) + Number(!tooLong && unique.size >= 4) + Number(goal),
    no
      ? accepts && !badNo
        ? 4
        : 1
      : 1 + Number(curious) + Number(goal) + Number(asks <= 1 && (curious || care || change)),
    2 + Number(asks < 2) + Number(room || accepts || fix || goal),
  ].map(clamp)
  if (!relates && !goal && !care) points[0] = 0
  if (invalid || push || badNo) points.fill(0)
  else if (!relates && !goal && !care) points.forEach((x, i) => (points[i] = Math.min(1, x)))
  if (!no && unique.size < 5) points.forEach((v, i) => (points[i] = Math.min(2, v)))
  if (!no && !relates) points[0] = Math.min(1, points[0])
  if (!no && scene.kind === 'open' && !relates) points.forEach((v, i) => (points[i] = Math.min(2, v)))
  if (tooLong) points[2] = Math.min(1, points[2])
  if (no && !accepts) points[4] = Math.min(1, points[4])
  const score = Math.round(25 * average(points))
  const praise =
    push || badNo
      ? 'This reply puts pressure on the other person.'
      : invalid
        ? 'There’s too little conversational evidence to score this reply.'
        : goal
          ? [
              'You gave them a specific way to join in.',
              'You picked up the thread and invited a response.',
              'You made it easy to answer a concrete invitation.',
              'You let their decision stand.',
              'You paired an apology with a change.',
              'You acknowledged how they feel and offered support.',
            ][scene.lesson]
          : relates
            ? 'You picked up on “' + relates + '” in this situation.'
            : care
              ? 'You acknowledged how they might feel.'
              : 'The connection to their message is unclear.'
  const tip =
    push || badNo
      ? 'Pause and respect what they’ve told you. Drop any pressure to answer or reconsider.'
      : tooLong
        ? 'Keep one main thought and at most one question so there’s space to answer.'
        : !goal
          ? scene.goal
          : no
            ? 'Leave it here and let them choose whether to reach out.'
            : !relates
              ? 'Bring in one detail from their message.'
              : scene.kind === 'invite' && !room
                ? 'Make it easy to decline or suggest a different time.'
                : scene.kind === 'care'
                  ? 'Give them time to choose what would help.'
                  : !personal
                    ? 'Add a small detail of your own so it feels like a conversation.'
                    : scene.kind === 'repair'
                      ? 'Follow through on the change you offered.'
                      : scene.kind === 'care'
                        ? 'Give them time to choose what would help.'
                        : 'Wait for their response before introducing a new topic.'
  const follow = push || badNo ? 'I’d like to stop here.' : score >= 65 ? scene.engaged : scene.other
  return { id, score, points, praise, tip, example: scene.example, follow, stop: push || badNo || no }
}
export function recap(rounds) {
  const points = skills.map((_, i) => Math.round(25 * average(rounds.map((r) => r.points[i]))))
  const score = Math.round(average(rounds.map((r) => r.score)))
  return { score, points }
}
export function focus(points) {
  const i = points.indexOf(Math.min(...points))
  return [1, 5, 2, 0, 3][i] ?? 0
}
export function stats(log, now = Date.now()) {
  const days = new Set(log.map((r) => dayNum(r.time)))
  let d = dayNum(now),
    streak = 0
  if (!days.has(d)) d--
  while (days.has(d--)) streak++
  const points = skills.map((_, i) => Math.round(average(log.slice(0, 10).map((r) => r.points[i]))))
  return {
    streak,
    points,
    goal: focus(points),
    best: Math.max(0, ...log.map((r) => r.score)),
    count: log.length,
  }
}
export function battleToken(seed, score) {
  if (
    !Number.isInteger(seed) ||
    seed < 0 ||
    seed > 4 ||
    !Number.isInteger(score) ||
    score < 0 ||
    score > 100
  )
    throw Error('Invalid match')
  return 'duel-' + seed + '-' + score
}
export function parseBattle(s) {
  const m = /^duel-([0-4])-(0|[1-9][0-9]?|100)$/.exec(s)
  return m ? { seed: +m[1], score: +m[2] } : null
}
