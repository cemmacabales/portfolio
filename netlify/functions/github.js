// GitHub activity for the Background bento: the public contribution calendar
// (the same one on the profile page), the most recent public push, and a
// short feed of recent public events.
//
// The calendar has no public JSON API without a token, so this reads the HTML
// fragment GitHub's own profile page loads. The CDN caches the result for an
// hour, so GitHub sees at most a request an hour per edge.
//
// ESM on purpose: package.json sets "type": "module", and `exports.handler`
// fails every git build on Netlify.

const USER = 'cemmacabales'
const TIMEOUT_MS = 8000

const ghHeaders = {
  'User-Agent': `${USER}-portfolio`,
  ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
}

// Returns [[date, count], ...], oldest first.
async function fetchCalendar() {
  const res = await fetch(`https://github.com/users/${USER}/contributions`, {
    headers: { 'User-Agent': ghHeaders['User-Agent'] },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`calendar ${res.status}`)
  const html = await res.text()

  // Each day cell has an id; its count lives in the tooltip that points at it.
  const counts = new Map()
  for (const [, id, text] of html.matchAll(/<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
    const n = text.match(/^([\d,]+) contributions?/)
    counts.set(id, n ? Number(n[1].replace(/,/g, '')) : 0)
  }

  const days = []
  for (const [cell] of html.matchAll(/<td\b[^>]*\bdata-date="[^"]+"[^>]*>/g)) {
    const date = cell.match(/data-date="([^"]+)"/)[1]
    const id = cell.match(/\bid="([^"]+)"/)?.[1]
    days.push([date, counts.get(id) ?? 0])
  }
  if (days.length < 7) throw new Error('calendar markup changed')

  return days.sort((a, b) => (a[0] < b[0] ? -1 : 1))
}

// Recent public events, newest first, for the tile's live-activity card.
// GitHub stopped putting commit messages and PR titles in event payloads, so
// a push's message and line counts come from its head commit (a few calls,
// cached with everything else for an hour).
const FEED_PUSHES = 4
const FEED_SIZE = 6

async function fetchCommit(repo, sha) {
  const res = await fetch(`https://api.github.com/repos/${repo}/commits/${sha}`, {
    headers: { ...ghHeaders, Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`commit ${res.status}`)
  const commit = await res.json()
  const line = commit.commit?.message?.split('\n')[0]?.trim() ?? ''
  return {
    // A merge commit's message names the branch it came from, not the change.
    message: /^Merge (pull request|branch)/.test(line) ? '' : line.slice(0, 120),
    pr: line.match(/^Merge pull request #(\d+)/)?.[1] ?? null,
    additions: commit.stats?.additions ?? null,
    deletions: commit.stats?.deletions ?? null,
  }
}

async function fetchEvents() {
  const res = await fetch(`https://api.github.com/users/${USER}/events/public?per_page=50`, {
    headers: { ...ghHeaders, Accept: 'application/vnd.github+json' },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`events ${res.status}`)
  const events = (await res.json()).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))

  const lastPush = events.find((e) => e.type === 'PushEvent')

  // Centient's org mirror repeats every push, so pushes dedupe by head commit,
  // and one push per repo per day keeps a busy afternoon from filling the card.
  const seen = new Set()
  const feed = []
  for (const e of events) {
    const repo = e.repo.name.split('/').pop()
    const day = e.created_at.slice(0, 10)
    const p = e.payload ?? {}
    let item = null
    if (e.type === 'PushEvent') {
      const key = `push:${repo}:${day}`
      if (seen.has(p.head) || seen.has(key)) continue
      if (feed.filter((f) => f.type === 'push').length >= FEED_PUSHES) continue
      seen.add(p.head).add(key)
      item = { type: 'push', repo, fullRepo: e.repo.name, sha: p.head, branch: p.ref?.replace('refs/heads/', '') }
    } else if (e.type === 'PullRequestEvent' && ['opened', 'merged', 'closed'].includes(p.action)) {
      const merged = p.action === 'merged' || p.pull_request?.merged
      const key = `pr:${repo}:${p.number}`
      if (seen.has(key) || (p.action === 'closed' && !merged)) continue
      seen.add(key)
      item = { type: 'pr', repo, number: p.number, action: merged ? 'merged' : 'opened' }
    } else if (e.type === 'CreateEvent' && p.ref_type === 'repository') {
      item = { type: 'repo', repo, description: p.description ?? '' }
    } else if (e.type === 'ReleaseEvent' && p.action === 'published') {
      item = { type: 'release', repo, tag: p.release?.tag_name ?? '' }
    } else if (e.type === 'WatchEvent') {
      item = { type: 'star', repo: e.repo.name }
    }
    if (!item) continue
    feed.push({ ...item, at: e.created_at })
    if (feed.length >= FEED_SIZE) break
  }

  // A merged PR and the merge commit that pushed it are the same news; the PR
  // keeps it. Commit details are best effort: a push without them still shows.
  const details = await Promise.allSettled(
    feed.map((item) => (item.type === 'push' ? fetchCommit(item.fullRepo, item.sha) : null))
  )
  const out = feed
    .map((item, i) => {
      if (item.type !== 'push') return item
      const { fullRepo, sha, ...rest } = item // eslint-disable-line no-unused-vars
      return details[i].status === 'fulfilled' ? { ...rest, ...details[i].value } : rest
    })
    .filter((item) => !(item.type === 'push' && item.pr && hasPr(feed, item.repo, Number(item.pr))))

  return {
    lastPush: lastPush ? { repo: lastPush.repo.name.split('/').pop(), at: lastPush.created_at } : null,
    feed: out,
  }
}

function hasPr(feed, repo, number) {
  return feed.some((f) => f.type === 'pr' && f.repo === repo && f.number === number)
}

export const handler = async () => {
  const [calendar, events] = await Promise.allSettled([fetchCalendar(), fetchEvents()])

  if (calendar.status === 'rejected') {
    console.error('github activity:', calendar.reason)
    return {
      statusCode: 502,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      body: JSON.stringify({ error: 'GitHub activity is unavailable right now.' }),
    }
  }

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=900',
      'Netlify-CDN-Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
    body: JSON.stringify({
      user: USER,
      days: calendar.value,
      lastPush: events.status === 'fulfilled' ? events.value.lastPush : null,
      feed: events.status === 'fulfilled' ? events.value.feed : [],
    }),
  }
}
