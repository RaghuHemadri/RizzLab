import React, { useState } from 'react'
import { Compass } from 'lucide-react'

const cues = [
  ['They declined or asked for space', -1],
  ['My last message has no reply', 0],
  ['They reply, but I do all the asking', 1],
  ['We both initiate and ask questions', 2],
  ['They suggested we meet', 3],
]
const plans = [
  [
    'Wait and give them room',
    'You’ve already opened the door. Let them decide whether to continue. Spend your time on something you enjoy.',
  ],
  [
    'Keep talking if it’s mutual',
    'Pick up one thing they shared. If they keep the exchange going, you can suggest a plan later. Let the chat end if they disengage.',
  ],
  [
    'Try one clear invitation',
    'Use a shared interest and name a time. For example, “Would you like to try that art walk on Saturday?” Accept any answer and leave the choice with them.',
  ],
  [
    'Respect their boundary',
    'Stop asking. If they requested no contact, send nothing. Give them space even if the earlier conversation felt mutual.',
  ],
  [
    'Check a commitment you’ve already made',
    'If you both agreed on a plan and need logistics, check once. If you get no answer, assume the plan is off and leave the next move to them.',
  ],
]
export function decide(cue, common, logistics) {
  if (cue === -1) return 3
  if (cue === 0) return logistics ? 4 : 0
  return cue + Number(common) >= 3 ? 2 : 1
}
export default function Timing() {
  const [cue, pick] = useState(null),
    [detail, change] = useState(false)
  const plan = plans[decide(cue, detail, detail)]
  return (
    <details className="feedback timing">
      <summary>
        <Compass size={20} />
        Is it time to ask them out?
      </summary>
      <div className="fb-body">
        <p>What happened most recently?</p>
        <div className="filters">
          {cues.map(([text, n]) => (
            <button
              key={n}
              aria-pressed={cue === n}
              className={cue === n ? 'selected' : ''}
              onClick={() => {
                pick(n)
                change(false)
              }}
            >
              {text}
            </button>
          ))}
        </div>
        {cue !== null && (
          <>
            {(cue === 0 || cue === 2) && (
              <label className="optin">
                <input type="checkbox" checked={detail} onChange={(e) => change(e.target.checked)} />
                {cue === 0
                  ? 'We already agreed to meet and need to confirm details.'
                  : 'We have a shared activity in mind.'}
              </label>
            )}
            <div className="model" aria-live="polite">
              <b>{plan[0]}</b>
              <p>{plan[1]}</p>
            </div>
            <small>
              Inspired by the stopping rule in §4. This game checks observable cues against a simple
              threshold. Only an actual yes means yes.
            </small>
          </>
        )}
      </div>
    </details>
  )
}
