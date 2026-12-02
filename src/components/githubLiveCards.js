// What the GitHub tile's caption turns through: recent public events from
// netlify/functions/github.js, and facts read off the calendar. Each card
// names the calendar cells it is about (`spot`), so the calendar can light
// them while the caption is up.
const MAX_ITEMS = 9

const fmtNum = new Intl.NumberFormat('en-US')
const fmtShort = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const toDate = (day) => new Date(`${day}T00:00:00Z`)
const WEEKDAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']
const plural = (n, word) => `${fmtNum.format(n)} ${word}${n === 1 ? '' : 's'}`

// "feat(chat): add x" reads as "Add x".
function commitText(message) {
  const text = message.replace(/^\w+(?:\([^)]*\))?!?:\s*/, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function eventText(item) {
  switch (item.type) {
    case 'push':
      if (item.pr) return `Merged #${item.pr} into ${item.branch}`
      if (item.message) return commitText(item.message)
      return `Pushed to ${item.branch ?? 'main'}`
    case 'pr':
      return `${item.action === 'merged' ? 'Merged' : 'Opened'} pull request #${item.number}`
    case 'repo':
      return item.description ? `Started it: ${item.description}` : 'Started a new repository'
    case 'release':
      return `Released ${item.tag || 'a new version'}`
    case 'star':
      return `Starred ${item.repo}`
    default:
      return null
  }
}

function eventCard(item, index, timeZone) {
  const text = eventText(item)
  if (!text) return null
  // The calendar counts days where Carl is, so the event lands on Manila's date.
  const day = new Intl.DateTimeFormat('en-CA', { timeZone }).format(new Date(item.at))
  const cell = index.get(day)
  return {
    id: `${item.type}:${item.repo}:${item.at}`,
    meta: `${fmtShort.format(toDate(day))} · ${item.type === 'star' ? 'starred' : item.repo}`,
    text,
    lines:
      item.additions == null
        ? null
        : { add: fmtNum.format(item.additions), del: fmtNum.format(item.deletions ?? 0) },
    spot: cell === undefined ? null : [cell],
  }
}

// Facts the calendar alone can tell, so the caption has something to say
// even when the events feed comes back empty.
function calendarCards(cells) {
  const cards = []
  const n = cells.length
  const sum = (from, to) => cells.slice(from, to).reduce((s, c) => s + c.count, 0)

  const thisWeek = sum(-7)
  const lastWeek = sum(-14, -7)
  cards.push({
    id: 'week',
    meta: 'Last 7 days',
    text:
      thisWeek === lastWeek
        ? `${plural(thisWeek, 'contribution')}, level with the week before`
        : `${plural(thisWeek, 'contribution')}, ${thisWeek > lastWeek ? 'up' : 'down'} from ${fmtNum.format(lastWeek)}`,
    spot: cells.slice(-7).map((c) => c.i),
  })

  const busiest = cells.reduce((best, c) => (c.count > best.count ? c : best), cells[0])
  if (busiest.count > 0)
    cards.push({
      id: 'busiest',
      meta: fmtShort.format(toDate(busiest.day)),
      text: `Busiest day of the year, ${plural(busiest.count, 'contribution')}`,
      spot: [busiest.i],
    })

  let best = { len: 0, end: 0 }
  let run = 0
  cells.forEach((c, i) => {
    run = c.count > 0 ? run + 1 : 0
    if (run > best.len) best = { len: run, end: i }
  })
  if (best.len >= 3) {
    const start = best.end - best.len + 1
    cards.push({
      id: 'streak',
      meta: `${fmtShort.format(toDate(cells[start].day))} – ${fmtShort.format(toDate(cells[best.end].day))}`,
      text: `Longest streak, ${best.len} days in a row`,
      spot: cells.slice(start, best.end + 1).map((c) => c.i),
    })
  }

  const totals = Array(7).fill(0)
  const counts = Array(7).fill(0)
  for (const c of cells) {
    totals[c.weekday] += c.count
    counts[c.weekday] += 1
  }
  const avg = totals.map((t, d) => t / Math.max(1, counts[d]))
  const top = avg.indexOf(Math.max(...avg))
  if (avg[top] > 0 && n >= 28)
    cards.push({
      id: 'weekday',
      meta: WEEKDAYS[top],
      text: `Busiest weekday, ${avg[top].toFixed(1)} contributions on average`,
      spot: cells.filter((c) => c.weekday === top).map((c) => c.i),
    })

  return cards
}

// Newest event first, then events and calendar facts take turns.
export function buildLiveCards(cells, feed = [], timeZone = 'UTC') {
  const index = new Map(cells.map((c) => [c.day, c.i]))
  const events = feed.map((item) => eventCard(item, index, timeZone)).filter(Boolean)
  const facts = calendarCards(cells)
  const out = []
  for (let i = 0; i < events.length || i < facts.length; i++) {
    if (events[i]) out.push(events[i])
    if (facts[i]) out.push(facts[i])
  }
  return out.slice(0, MAX_ITEMS)
}
