// Server only. Dynamic import keeps the free PWA and standalone tests dependency-free.
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
export function available() {
  try {
    import.meta.resolve('@microsoft/copilot-sdk')
    return true
  } catch {
    return false
  }
}
export function sessionOptions(dir, token, instructions) {
  return {
    workingDirectory: dir,
    enableConfigDiscovery: false,
    github: { token, telemetryEnabled: false },
    systemMessage: { mode: 'replace', content: instructions },
    permissions: { onRequest: () => ({ kind: 'reject' }) },
    tools: { availableTools: [] },
    skills: { enabled: false },
    instructions: { skipCustomInstructions: true },
    execution: { maxToolTurns: 1 },
    state: {
      infiniteSessions: { enabled: false },
      memory: { enabled: false },
      enableCrossSessionStore: false,
    },
  }
}
export async function isolated(task) {
  const { CopilotClient, RuntimeConnection } = await import('@microsoft/copilot-sdk')
  const dir = await mkdtemp(join(tmpdir(), 'rizzlab-'))
  let client, timer
  try {
    const env = {
      HOME: dir,
      USERPROFILE: dir,
      PATH: process.env.PATH,
      COPILOT_TELEMETRY_DISABLED: 'true',
      CI: 'true',
    }
    if (process.platform === 'win32')
      for (const k of ['SystemRoot', 'WINDIR', 'TEMP', 'TMP', 'LOCALAPPDATA', 'APPDATA']) {
        env[k] = ['SystemRoot', 'WINDIR'].includes(k) ? process.env[k] : dir
      }
    client = new CopilotClient({
      mode: 'empty',
      github: { useLoggedInUser: false },
      observability: { logLevel: 'none' },
      runtime: RuntimeConnection.forSpawnedStdio({
        env,
        workingDirectory: dir,
        baseDirectory: dir,
        sessionIdleTimeoutSeconds: 60,
      }),
    })
    return await Promise.race([
      (async () => {
        await client.start()
        return task(client, dir)
      })(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Error('Coach timeout.')), 38000)
      }),
    ])
  } finally {
    clearTimeout(timer)
    await client?.forceStop().catch(() => {})
    await rm(dir, { recursive: true, force: true, maxRetries: 4 })
  }
}
export async function sdkPing() {
  const answer = await isolated((c) => c.ping('rizzlab'))
  return answer?.message === 'pong: rizzlab'
}
export const shape = {
  type: 'object',
  required: ['response', 'tip', 'example'],
  additionalProperties: false,
  properties: { response: { type: 'string' }, tip: { type: 'string' }, example: { type: 'string' } },
}
export async function requestText(client, options, prompt) {
  const session = await client.createSession(options)
  try {
    const reply = await session.sendAndWait({ prompt, responseSchema: shape }, 30000)
    return reply?.data?.content
  } finally {
    await session.disconnect().catch(() => {})
  }
}
export async function runSDK(prompt, token, instructions) {
  if (!token) throw Error('No credential.')
  return isolated((client, dir) => requestText(client, sessionOptions(dir, token, instructions), prompt))
}

// Resolve the account's model catalog before issuing passes, without a generation.
export async function catalogReady(client, options) {
  const session = await client.createSession(options)
  try {
    const listing = await session.rpc.model.list()
    return listing.list?.length > 0
  } finally {
    await session.disconnect().catch(() => {})
  }
}
export async function verifyAccess(token) {
  if (!token) return false
  return isolated((client, dir) =>
    catalogReady(client, sessionOptions(dir, token, 'Check availability only.')),
  ).catch(() => false)
}
