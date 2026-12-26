// Shared with the host. The relay stores ciphertext and a random queue handle.
// An invite is never a GitHub credential and is never put in a URL or storage.
const enc = new TextEncoder()
const b64 = (bytes) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '')
const bytes = (s) =>
  Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
export const randomId = () => b64(crypto.getRandomValues(new Uint8Array(24)))
export const digest = async (text) => b64(await crypto.subtle.digest('SHA-256', enc.encode(text)))
export const validPass = (value) => /^RL-[A-Za-z0-9_-]{75}$/.test(value)

export async function deriveInvite(code) {
  if (!validPass(code)) throw Error('Enter a RizzLab invitation starting with RL-.')
  const secret = await crypto.subtle.importKey('raw', bytes(code.slice(46)), 'HKDF', false, ['deriveKey'])
  const key = await crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('RizzLab 1'), info: enc.encode('coach messages') },
    secret,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  )
  return { key, tag: code.slice(3, 46) }
}
function options(iv, ticket, direction) {
  return { name: 'AES-GCM', iv, additionalData: enc.encode('RizzLab 1/' + direction + '/' + ticket) }
}
export async function seal(key, ticket, direction, data) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const encrypted = await crypto.subtle.encrypt(
    options(iv, ticket, direction),
    key,
    enc.encode(JSON.stringify(data)),
  )
  return b64(iv) + b64(encrypted)
}
export async function openPacket(key, ticket, direction, packet) {
  const data = await crypto.subtle.decrypt(
    options(bytes(packet.slice(0, 16)), ticket, direction),
    key,
    bytes(packet.slice(16)),
  )
  return JSON.parse(new TextDecoder().decode(data))
}

export async function exchange(invite, data, send, sleep = (ms) => new Promise((r) => setTimeout(r, ms))) {
  const { tag, key } = invite,
    ticket = randomId()
  const packet = await seal(key, ticket, 'ask', data)
  const started = Date.now(),
    timeout = data.kind === 'join' ? 16000 : 52000
  await send({ action: 'queue', tag, ticket, packet })
  while (Date.now() - started < timeout) {
    await sleep(1100)
    const result = await send({ action: 'receive', tag, ticket })
    if (!result.packet) continue
    const content = await openPacket(key, ticket, 'reply', result.packet)
    if (!Number.isInteger(content.left) || !Number.isSafeInteger(content.until))
      throw Error('Invalid invite response.')
    return content
  }
  throw Error('Your host did not respond. Check the invite and ask them to keep the host running.')
}
