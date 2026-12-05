import type { Row } from '../types'

const ACTIVE = new Set(['pending', 'running', 'waiting'])
// A session that spawns hundreds of agents keeps the newest.
const MAX_ROWS = 100

export const isActive = (r: Row) => ACTIVE.has(r.status)

/** The engine drops old tasks from its list, so rows seen earlier are kept and given an end time. */
export function merge(before: Row[], seen: Row[], now: number): Row[] {
  const rows = new Map(before.map(r => [r.id, r]))
  for (const r of seen) {
    const old = rows.get(r.id)
    rows.set(r.id, { ...r, endTime: isActive(r) ? undefined : (old?.endTime ?? now) })
  }
  const listed = new Set(seen.map(r => r.id))
  for (const r of rows.values()) {
    if (!listed.has(r.id) && isActive(r)) rows.set(r.id, { ...r, status: 'ended', endTime: now })
  }
  return cap([...rows.values()].sort((a, b) => a.startTime - b.startTime))
}

/** Over the limit, the oldest finished rows go first; a running one is never dropped. */
function cap(rows: Row[]): Row[] {
  let extra = rows.length - MAX_ROWS
  return rows.filter(r => isActive(r) || extra-- <= 0)
}

/** How an agent's run ended, for one the list dropped before it was seen finished. */
export const settle = (rows: Row[], outcomes: ReadonlyMap<string, string>): Row[] =>
  rows.map(r => (r.status === 'ended' && outcomes.has(r.id) ? { ...r, status: outcomes.get(r.id) as string } : r))

export const outcomeOf = (reason: string) => (reason === 'answer' ? 'completed' : reason === 'aborted' ? 'killed' : 'failed')

/** Parents before their children, each with its depth. A row whose parent is gone stands at the top. */
export function tree(rows: Row[]): { row: Row; depth: number }[] {
  const ids = new Set(rows.map(r => r.id))
  const out: { row: Row; depth: number }[] = []
  const walk = (parent: string | undefined, depth: number) => {
    for (const row of rows) {
      const own = row.parentId !== undefined && ids.has(row.parentId) ? row.parentId : undefined
      if (own !== parent) continue
      out.push({ row, depth })
      walk(row.id, depth + 1)
    }
  }
  walk(undefined, 0)
  return out
}

export const glyph = (status: string) =>
  status === 'running' ? '●' : status === 'pending' || status === 'waiting' || status === 'idle' ? '○' : status === 'failed' ? '✗' : status === 'killed' ? '■' : status === 'completed' ? '✓' : '·'

export function duration(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000))
  if (s < 60) return `${s}s`
  if (s < 3600) return `${Math.floor(s / 60)}m${String(s % 60).padStart(2, '0')}s`
  return `${Math.floor(s / 3600)}h${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`
}

/** claude-sonnet-5-5-20260101 reads as sonnet-5-5. */
export const modelName = (id: string) => id.replace(/^.*?claude-/, '').replace(/-\d{8}.*$/, '')

const count = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n))

export function detail(r: Row, now: number): string {
  return [
    r.status,
    r.model ? modelName(r.model) : undefined,
    r.effort,
    duration((r.endTime ?? now) - r.startTime),
    r.tokens > 0 ? `${count(r.tokens)} tok${r.fill !== undefined ? ` (${r.fill}%)` : ''}` : undefined,
    r.usd !== undefined ? `~$${r.usd.toFixed(2)}` : undefined,
  ]
    .filter(Boolean)
    .join(' · ')
}

export function counts(rows: Row[]): string {
  const running = rows.filter(isActive).length
  const of = (status: string) => rows.filter(r => r.status === status).length
  const [idle, failed, stopped] = [of('idle'), of('failed'), of('killed')]
  return [`${running} running`, `${rows.length - running - idle - failed - stopped} done`, idle && `${idle} idle`, failed && `${failed} failed`, stopped && `${stopped} stopped`]
    .filter(Boolean)
    .join(' · ')
}

export function bandLine(rows: Row[], now: number): string | undefined {
  const active = rows.filter(isActive)
  if (active.length === 0) return undefined
  const names = active.slice(0, 3).map(r => `${r.type} ${duration(now - r.startTime)}`)
  if (active.length > 3) names.push(`+${active.length - 3} more`)
  return `Agents: ${active.length} running · ${names.join(', ')} · /agent-pane`
}
