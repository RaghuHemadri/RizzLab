import React, { useEffect, useRef, useState } from 'react'
import { KeyRound, Sparkles, Check, Download } from 'lucide-react'
import { api, ErrorText } from './shared'
import { deriveInvite, exchange, validPass } from './invite.mjs'
import { browserState, prepareBrowser } from './inference.mjs'

const send = (data) => api('coach', data)
const hosted = 'https://rizzlab.leftbamboo35.chatgpt.site/#coach'
export function useCoaching(cap, server, offline, now) {
  const [state, setState] = useState('checking')
  const [mode, setMode] = useState('guide')
  const [pass, setPass] = useState(null)
  const [progress, update] = useState(null)
  const [failure, setFailure] = useState('')
  const downloading = useRef(null)
  useEffect(() => {
    let mounted = true
    browserState(window.LanguageModel).then((s) => {
      if (mounted) setState(s)
    })
    return () => {
      mounted = false
      downloading.current?.abort()
    }
  }, [])
  async function install() {
    if (downloading.current) return
    const controller = new AbortController()
    downloading.current = controller
    update(0)
    setFailure('')
    try {
      await prepareBrowser(window.LanguageModel, controller.signal, update)
      setState('available')
      setMode('browser')
    } catch {
      if (!controller.signal.aborted)
        setFailure('Setup could not finish. Check storage and Wi-Fi, then try again.')
      setState(await browserState(window.LanguageModel))
    } finally {
      downloading.current = null
      update(null)
    }
  }
  const hasPass = pass && pass.left > 0 && pass.until > now
  const available = !!(hasPass || cap.ai) && !offline
  const copilot = available && mode === 'copilot'
  const native = !copilot && mode === 'browser' && state === 'available'
  async function join(value) {
    const keys = await deriveInvite(value)
    const x = await exchange(keys, { kind: 'join' }, send)
    if (!x.ok || x.left <= 0 || x.until <= Date.now())
      throw Error('This pass has expired or has no requests left.')
    setPass({ key: keys.key, tag: keys.tag, left: x.left, until: x.until })
    setMode('copilot')
  }
  async function generate(data) {
    if (
      !copilot ||
      /github_pat_|gh[pousr]_[a-z0-9]{20,}|RL-[a-z0-9_-]{75}/i.test(data.message + String(data.prior || ''))
    )
      throw Error('Use the free guide.')
    if (cap.ai) return send(data)
    if (!hasPass || Date.now() >= pass.until) throw Error('No active pass.')
    const result = await exchange(pass, data, send)
    setPass((old) => (old?.tag === pass.tag ? { ...old, left: result.left } : old))
    if (!result.result) throw Error('Try the free guide.')
    return result.result
  }
  return {
    server,
    cap,
    hasPass,
    pass,
    available,
    native,
    copilot,
    state,
    install,
    progress,
    failure,
    offline,
    cancel: () => downloading.current?.abort(),
    setMode,
    join,
    generate,
    forget: () => {
      setMode('guide')
      setPass(null)
    },
  }
}

export function AIControls({ ai, disabled = false }) {
  const [value, edit] = useState('')
  const [joining, busy] = useState(false)
  const [err, error] = useState('')
  const { pass, cap, hasPass, available, copilot, native, server, state, progress } = ai
  async function redeem(e) {
    e.preventDefault()
    if (joining || disabled) return
    error('')
    const code = value.trim()
    if (!validPass(code)) {
      error('Use the RL- pass from your host. Never enter a GitHub token.')
      edit('')
      return
    }
    busy(true)
    edit('')
    try {
      await ai.join(code)
    } catch (e) {
      error(
        e.message?.startsWith('Your host')
          ? e.message
          : 'Couldn’t activate this pass. Check your code, account and host connection.',
      )
    } finally {
      busy(false)
    }
  }
  const locked = joining || disabled || progress !== null
  return (
    <div className="ai-settings">
      <div className="ai-heading" aria-live="polite">
        <Sparkles size={16} />
        {copilot ? 'GitHub Copilot' : native ? 'Browser AI' : 'Free on-device coaching'}
      </div>
      {available && (
        <div className="optin">
          <label>
            <input
              type="checkbox"
              checked={copilot}
              disabled={locked}
              onChange={(e) => ai.setMode(e.target.checked ? 'copilot' : 'guide')}
            />
            Use GitHub Copilot
          </label>
          <p className="fine">
            Coach and Simulator send messages to the host and GitHub. Each message can use the host’s
            credits. Keep personal details out.
          </p>
        </div>
      )}
      {pass && (
        <div className="pass-info">
          <span>
            {hasPass
              ? pass.left +
                ' request' +
                (pass.left === 1 ? '' : 's') +
                ' left · Ends ' +
                new Date(pass.until).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
              : 'Pass ended. Free coaching is active.'}
          </span>
          <button type="button" className="inline" disabled={locked} onClick={ai.forget}>
            Forget pass
          </button>
        </div>
      )}
      {!copilot && state === 'available' && (
        <div className="optin">
          <label>
            <input
              type="checkbox"
              checked={native}
              disabled={locked}
              onChange={(e) => ai.setMode(e.target.checked ? 'browser' : 'guide')}
            />
            Generate replies on this device
          </label>
          <p className="fine">
            Your browser’s language model writes Coach and Simulator replies. Messages stay here. AI can
            make mistakes.
          </p>
        </div>
      )}
      {!copilot && (state === 'downloadable' || state === 'downloading') && (
        <div className="optin">
          <p className="fine">
            Use your browser’s language model to write custom replies for free. Setup may download several
            GB. Use Wi-Fi.
          </p>
          {progress === null ? (
            <button className="inline" disabled={locked || ai.offline} onClick={ai.install}>
              <Download size={16} />
              {state === 'downloading' ? 'Continue browser AI setup' : 'Set up browser AI'}
            </button>
          ) : (
            <div className="pass-info">
              <span role="status">Setting up browser AI · {progress}%</span>
              <button className="inline" onClick={ai.cancel}>
                Cancel
              </button>
            </div>
          )}
          <ErrorText msg={ai.failure} />
        </div>
      )}
      {!available && !pass && !ai.offline && (!server || cap.invites) && (
        <details className="invite">
          <summary>
            <KeyRound size={15} />
            Have a Copilot invite?
          </summary>
          {!server ? (
            <p className="fine">
              Use your private pass in the{' '}
              <a href={hosted} rel="noreferrer">
                hosted AI Coach
              </a>
              . Free play works here without signing in.
            </p>
          ) : !cap.auth ? (
            <p className="fine">
              <a href="/signin-with-chatgpt?return_to=%2F%23coach" target="_top">
                Sign in with ChatGPT
              </a>{' '}
              to link a pass to your account. Free coaching needs no sign-in.
            </p>
          ) : (
            <form onSubmit={redeem}>
              <p className="fine">
                Only use a pass from someone you trust. Your host and GitHub can read messages sent with
                Copilot. The first account to activate a pass keeps it until it expires.
              </p>
              <label>
                RizzLab pass
                <input
                  type="password"
                  value={value}
                  onChange={(e) => edit(e.target.value)}
                  spellCheck={false}
                  autoCapitalize="none"
                  autoComplete="off"
                  placeholder="RL-…"
                  maxLength={100}
                  disabled={locked}
                />
              </label>
              <p className="fine">
                Never enter a GitHub token. Refreshing clears the pass from this device.
              </p>
              <button className="secondary" disabled={!value.trim() || locked}>
                <Check size={16} />
                {joining ? 'Contacting host…' : 'Activate and use Copilot'}
              </button>
              <ErrorText msg={err} />
            </form>
          )}
        </details>
      )}
    </div>
  )
}
