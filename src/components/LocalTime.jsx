import { useEffect, useState } from 'react'

const formatters = new Map()
function format(date, timeZone) {
  if (!formatters.has(timeZone))
    formatters.set(timeZone, new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone }))
  return formatters.get(timeZone).format(date)
}

// The time where Carl is, ticking on the minute. Client only: the page is
// prerendered, and a time baked in at build would be wrong by the visit.
export default function LocalTime({ timeZone, place, className = '' }) {
  const [now, setNow] = useState(null)

  useEffect(() => {
    let id
    const tick = () => {
      const date = new Date()
      setNow(date)
      id = setTimeout(tick, 60_000 - (date.getTime() % 60_000) + 50)
    }
    tick()
    return () => clearTimeout(id)
  }, [])

  if (!now) return null
  return (
    <span className={className}>
      <time dateTime={now.toISOString()}>{format(now, timeZone)}</time>
      {` ${place}`}
    </span>
  )
}
