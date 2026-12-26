// RizzLab's outbound-only Copilot host. No inbound port or public token.
import { randomBytes } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { setTimeout as sleep } from 'node:timers/promises'
import { createInterface } from 'node:readline/promises'
import { Writable } from 'node:stream'
import { deriveInvite, digest, openPacket, randomId, seal } from './invite.mjs'
import { coach } from './coach.mjs'
import { sdkPing, runSDK, verifyAccess } from './copilot.mjs'

const site = 'https://rizzlab.leftbamboo35.chatgpt.site'
const validQuota = (n) => Number.isInteger(n) && n >= 1 && n <= 10
export async function issue(limit = 5, now = Date.now()) {
  if (!validQuota(limit)) throw Error('Choose 1 to 10 requests per guest.')
  const proof = randomBytes(32).toString('base64url')
  const code = 'RL-' + (await digest(proof)) + randomId()
  const invite = await deriveInvite(code)
  return { ...invite, proof, code, until: now + 3600000, left: limit, seen: new Set(), last: 0 }
}
// Limits live on the trusted host, independently of anything a guest submits.
// Reserve before invoking the provider. Failed attempts are never auto-retried.
export async function serveJob(pass, job, token, run = runSDK, now = Date.now()) {
  if (
    !pass ||
    job.tag !== pass.tag ||
    now >= pass.until ||
    !/^[\w-]{32}$/.test(job.ticket) ||
    pass.seen.has(job.ticket) ||
    pass.seen.size >= 70
  )
    return
  let request
  try {
    request = await openPacket(pass.key, job.ticket, 'ask', job.packet)
  } catch {
    return
  }
  pass.seen.add(job.ticket)
  let response
  if (request?.kind === 'join') response = { ok: true }
  else if (pass.left <= 0) response = { error: 'This pass has no requests left.' }
  else if (pass.last && now - pass.last < 2000)
    response = { error: 'Give it a moment before asking again.' }
  else {
    try {
      const result = await coach(request, token, async (...args) => {
        if (Date.now() >= pass.until || pass.left <= 0) throw Error('Expired')
        pass.last = now
        pass.left--
        return run(...args)
      })
      response = { result }
    } catch {
      response = { error: 'Copilot could not answer. Try the free guide.' }
    }
  }
  const packet = await seal(pass.key, job.ticket, 'reply', {
    ...response,
    left: pass.left,
    until: pass.until,
  })
  return { action: 'answer', proof: pass.proof, ticket: job.ticket, packet }
}
async function post(data) {
  const response = await fetch(site + '/api/coach', {
    method: 'POST',
    redirect: 'error',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(9000),
    body: JSON.stringify(data),
  })
  if (!response.ok) throw Error('Relay unavailable')
  return response.json()
}
async function readSecret() {
  if (process.env.COPILOT_GITHUB_TOKEN) {
    const value = process.env.COPILOT_GITHUB_TOKEN.trim()
    delete process.env.COPILOT_GITHUB_TOKEN
    return value
  }
  if (!process.stdin.isTTY) throw Error('A secure terminal or a secret manager is required.')
  const term = createInterface({
    input: process.stdin,
    output: new Writable({
      write(chunk, encoding, cb) {
        cb()
      },
    }),
    terminal: true,
    historySize: 0,
  })
  term.on('SIGINT', () => term.close())
  process.stdout.write('Fresh GitHub token with Copilot Requests permission (hidden): ')
  try {
    return (await term.question('')).trim()
  } finally {
    term.close()
    process.stdout.write('\n')
  }
}
async function main() {
  const [n, limit] = [Number(process.argv[2] || 1), Number(process.argv[3] || 5)]
  if (!Number.isInteger(n) || n < 1 || n > 6 || !validQuota(limit) || process.argv.length > 4) {
    console.error('Use npm run host -- <1–6 guests> <1–10 messages each>')
    process.exitCode = 1
    return
  }
  console.log(
    'Each person gets a different pass for one hour. GitHub Copilot usage is metered.\nMaximum ' +
      n * limit +
      ' attempts. This is not a currency or token limit. Press Ctrl+C to stop.',
  )
  if (!(await sdkPing())) throw Error('Runtime unavailable.')
  const token = await readSecret()
  if (!/^github_pat_[a-zA-Z0-9_]{30,}$/.test(token)) {
    console.error('Use a fresh fine-grained Copilot token in this terminal only.')
    process.exitCode = 1
    return
  }
  if (!(await verifyAccess(token))) {
    console.error(
      'No Copilot models were available. Check the token, Copilot Requests permission and your plan.',
    )
    process.exitCode = 1
    return
  }
  const passes = await Promise.all(Array.from({ length: n }, () => issue(limit)))
  const poll = { action: 'claim', proofs: passes.map((p) => p.proof) }
  await post(poll)
  console.log('Coach link: ' + site + '/#coach')
  console.log(
    'Send one code privately to each trusted person. The first signed-in account to redeem it gets the pass.',
  )
  passes.forEach((p, i) => console.log('Pass ' + (i + 1) + '  ' + p.code))
  console.log('Keep this window open. Stop with Ctrl+C to disable every pass here.')
  let errors = 0
  while (passes.some((p) => p.left > 0 && p.until > Date.now())) {
    try {
      const { job } = await post(poll)
      if (job) {
        const index = passes.findIndex((p) => p.tag === job.tag)
        const answer = await serveJob(passes[index], job, token)
        if (answer) {
          await post(answer)
          console.log('Pass ' + (index + 1) + ' · ' + passes[index].left + ' requests left.')
        }
      }
      if (errors) console.log('Relay reconnected.')
      errors = 0
    } catch {
      if (!errors++) console.error('Relay unavailable. Reconnecting without resending prompts.')
    }
    await sleep(errors ? 6000 : 2300)
  }
  console.log('Expired or used all passes. Host stopped.')
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(() => {
    console.error(
      'Could not start the host. Check Node, npm ci, connectivity and the installed SDK runtime.',
    )
    process.exitCode = 1
  })
}
