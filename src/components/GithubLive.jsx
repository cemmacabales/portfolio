import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'

// How long each caption stays up.
const DWELL_MS = 5000

function Caption({ card, className = '' }) {
  return (
    <span className={`gh-live-line ${className}`}>
      <span className="gh-live-meta">{card.meta}</span>
      <span className="gh-live-text">
        {card.text}
        {card.lines && (
          <span className="gh-live-lines">
            {' '}
            <span className="gh-live-add">+{card.lines.add}</span> −{card.lines.del}
          </span>
        )}
      </span>
    </span>
  )
}

const say = (card) =>
  [card.meta, card.text, card.lines && `${card.lines.add} lines added, ${card.lines.del} removed`]
    .filter(Boolean)
    .join(', ')

/*
 * A caption for the calendar under it: one update at a time, every five
 * seconds, and the calendar lights the days each one is about (onSpot).
 * `visible` is the tile being on screen; `hold` is the visitor's pointer or
 * keyboard in the tile, or the page hidden. Either stops the turning, as does
 * the pause button.
 */
export default function GithubLive({ cards, visible, hold, onSpot }) {
  const [state, setState] = useState({ cur: 0, prev: null, turn: 0 })
  const [paused, setPaused] = useState(false)
  const count = cards.length
  const cur = count ? state.cur % count : 0
  const spot = visible && count ? cards[cur].spot : null
  const running = visible && !hold && !paused && count > 1

  useEffect(() => {
    onSpot(spot)
  }, [spot, onSpot])

  useEffect(() => {
    if (!running) return
    const id = setTimeout(
      () => setState((s) => ({ cur: (s.cur + 1) % count, prev: s.cur % count, turn: s.turn + 1 })),
      DWELL_MS
    )
    return () => clearTimeout(id)
  }, [running, count, state.turn])

  if (!count) return null

  return (
    <div className="gh-live">
      <p className="gh-live-stage" aria-hidden="true">
        {state.prev !== null && cards[state.prev] && (
          <Caption key={`out-${state.turn}`} card={cards[state.prev]} className="is-out" />
        )}
        <Caption key={`in-${state.turn}`} card={cards[cur]} className={state.turn ? 'is-in' : ''} />
      </p>

      <ul className="visually-hidden" aria-label="Recent GitHub activity">
        {cards.map((card) => (
          <li key={card.id}>{say(card)}</li>
        ))}
      </ul>

      {count > 1 && (
        <span className="gh-live-ctrl">
          <span className="gh-live-count" aria-hidden="true">
            {cur + 1}/{count}
          </span>
          <button
            type="button"
            className="gh-live-pause"
            aria-label="Pause recent activity"
            aria-pressed={paused}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? <Play size={11} strokeWidth={2.4} /> : <Pause size={11} strokeWidth={2.4} />}
          </button>
        </span>
      )}
    </div>
  )
}
