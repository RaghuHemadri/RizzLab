import React, { useState } from 'react'
import { Check, ChevronLeft, Copy, Download, Share2, Trophy, BookOpen, AlertCircle } from 'lucide-react'
import { skills, lessons } from './content.mjs'
export const src = (x) => './' + x + '.webp'
export const icon = (n) => <img alt="" className="object" src={src('mode-' + n)} />
export const urlFor = (tag) => location.href.split('#')[0].split('?')[0] + '#' + tag
export const saved = (key, otherwise) => {
  try {
    return JSON.parse(localStorage.getItem('rl-v1-' + key) ?? 'null') ?? otherwise
  } catch {
    return otherwise
  }
}
export function store(key, x) {
  try {
    localStorage.setItem('rl-v1-' + key, JSON.stringify(x))
    return true
  } catch {
    return false
  }
}
export async function api(route, data) {
  const res = await fetch('./api/' + route, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(route === 'coach' ? 45000 : 16000),
  })
  const obj = await res.json()
  if (!res.ok || obj.error) throw new Error(obj.error || 'Try again when you’re connected.')
  return obj
}
export function Logo() {
  return (
    <span className="logo">
      <span className="mark">
        <img src={src('mode-0')} alt="" />
      </span>
      Rizz<span>Lab</span>
    </span>
  )
}
export function Back({ onClick, text = 'Home' }) {
  return (
    <button className="back" onClick={onClick}>
      <ChevronLeft size={19} />
      {text}
    </button>
  )
}
export function Head({ back, label, title, sub, image }) {
  return (
    <>
      <Back onClick={back} text={label} />
      <div className="pagehead">
        {image != null && icon(image)}
        <div>
          <h1>{title}</h1>
          {sub && <p>{sub}</p>}
        </div>
      </div>
    </>
  )
}
export function LessonGrid({ show, ids, complete = [] }) {
  return (
    <div className="classes">
      {ids.map((i) => (
        <button className="lesson" key={i} onClick={() => show(i)}>
          <img src={src('lesson-' + i)} alt="" />
          <div className="lessonbody">
            <div className="eyebrow">
              {lessons[i].category}
              <span>·</span>
              {lessons[i].minutes} min{' '}
              {complete.includes(i) && (
                <span className="done">
                  <Check size={15} /> Practiced
                </span>
              )}
            </div>
            <h3>{lessons[i].title}</h3>
          </div>
        </button>
      ))}
    </div>
  )
}
export function Bars({ values, other }) {
  return (
    <div className="bars">
      {skills.map((s, i) => (
        <div key={s}>
          <div className="row">
            <span>{s}</span>
            <b>
              {values[i]}
              {other ? ' / ' + other[i] : ''}
            </b>
          </div>
          <div className="track">
            <span style={{ width: values[i] + '%' }} />
          </div>
          {other && (
            <div className="track alt">
              <span style={{ width: other[i] + '%' }} />
            </div>
          )}
        </div>
      ))}
    </div>
  )
}
export function ErrorText({ msg }) {
  return msg ? (
    <p role="alert" className="error">
      <AlertCircle size={18} />
      {msg}
    </p>
  ) : null
}
export function ShareLink({ text, label = 'Share link', hash, clipboardOnly = false }) {
  const [state, set] = useState('')
  async function share() {
    const url = urlFor(hash)
    if (location.protocol === 'file:') {
      set('file')
      return
    }
    try {
      if (navigator.share && !clipboardOnly) {
        await navigator.share({ title: 'RizzLab', text, url })
        return
      }
      await navigator.clipboard.writeText(url)
      set('Copied')
      setTimeout(() => set(''), 2400)
    } catch (e) {
      if (e.name !== 'AbortError') set('copy')
    }
  }
  return (
    <>
      <button className="secondary" onClick={share}>
        {state === 'Copied' ? <Check /> : clipboardOnly ? <Copy /> : <Share2 />}
        {state === 'Copied' ? 'Copied' : label}
      </button>
      {state === 'file' && <small>Open the hosted app to share a playable link.</small>}
      {state === 'copy' && (
        <input readOnly aria-label="Link to copy" value={urlFor(hash)} onFocus={(e) => e.target.select()} />
      )}
    </>
  )
}
export function ShareScore({ score, mode, tag }) {
  const [err, setErr] = useState('')
  async function download() {
    try {
      const canvas = document.createElement('canvas')
      canvas.width = 1080
      canvas.height = 1680
      const ctx = canvas.getContext('2d')
      const pic = new Image()
      pic.src = src('hero')
      await pic.decode()
      const bg = ctx.createLinearGradient(0, 0, 0, 1680)
      bg.addColorStop(0, '#5818b9')
      bg.addColorStop(1, '#12111c')
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, 1080, 1680)
      ctx.drawImage(pic, pic.width - pic.height * 1.44, 0, pic.height * 1.44, pic.height, 0, 0, 1080, 750)
      const fade = ctx.createLinearGradient(0, 520, 0, 760)
      fade.addColorStop(0, '#34157900')
      fade.addColorStop(1, '#361578')
      ctx.fillStyle = fade
      ctx.fillRect(0, 520, 1080, 240)
      ctx.fillStyle = '#361578'
      ctx.fillRect(0, 759, 1080, 921)
      function line(t, y, size, color) {
        ctx.fillStyle = color
        ctx.font = 'bold ' + size + 'px Poppins, sans-serif'
        ctx.textAlign = 'center'
        ctx.fillText(t, 540, y, 955)
      }
      line('RizzLab', 845, 66, '#ff99db')
      line(mode, 955, 60, '#faf8ff')
      line(score + ' / 100', 1180, 161, 'white')
      line(tag, 1330, 50, '#cbb6ff')
      line('Your turn. What would you say?', 1530, 44, '#ffffff')
      const link = document.createElement('a')
      link.href = canvas.toDataURL('image/png')
      link.download = 'RizzLab-score.png'
      link.click()
    } catch {
      setErr('Could not save the image. You can still share the link.')
    }
  }
  return (
    <>
      <button className="secondary" onClick={download}>
        <Download />
        Save card
      </button>
      <ErrorText msg={err} />
    </>
  )
}
export function Score({ score, label }) {
  return (
    <div className="scorebox">
      <div className="score" style={{ '--val': score + '%' }}>
        <div>
          <strong>{score}</strong>
          <span>/ 100</span>
        </div>
      </div>
      <div>
        <div className="eyebrow">
          <Trophy size={17} />
          {label}
        </div>
        <h2>{titleFor(score)}</h2>
        <p>Based on the replies in this round.</p>
      </div>
    </div>
  )
}
export const titleFor = (s) =>
  s >= 90
    ? 'Smooth operator'
    : s >= 75
      ? 'Natural connector'
      : s >= 55
        ? 'Finding your rhythm'
        : s >= 35
          ? 'Warming up'
          : 'Fresh start'
export function PaperLink() {
  return (
    <a href="./paper.html" target="_blank" rel="noopener noreferrer">
      <BookOpen size={17} />
      Read the paper
    </a>
  )
}
