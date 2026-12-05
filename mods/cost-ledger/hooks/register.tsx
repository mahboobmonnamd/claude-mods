import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Snapshot, Totals } from '../types'
import { fmt, isOn, loadLedger, short, tally } from './shared.ts'
import type { LedgerEntry } from './shared.ts'

const NAME = 'cost-ledger'
const PANE = 'cost-ledger'
const DAY = 24 * 60 * 60_000
const RECENT = 12

const NONE: Totals = { routed: 0, saved: 0, net: 0, reread: 0, helperIn: 0, helperOut: 0, forkIn: 0, forkOut: 0 }

const EMPTY: Snapshot = {
  chat: NONE,
  today: NONE,
  all: NONE,
  byMod: [],
  recent: [],
}

// Change the tag when the snapshot's fields change: it declines what an earlier version stored.
const snapshot = atom({ plugin: 'cost-ledger', key: 'snapshot' } as const, EMPTY, { shape: 'snapshot-2' })

const totals = (rows: LedgerEntry[]): Totals => {
  const t = tally(rows)
  return { routed: t.routed, saved: t.gross, net: t.net, reread: t.reread, helperIn: t.helperIn, helperOut: t.helperOut, forkIn: t.forkIn, forkOut: t.forkOut }
}

const line = (label: string, t: Totals) =>
  `${label.padEnd(9)} ${String(t.routed).padStart(4)} routed · saved ${fmt(t.saved)}` +
  (t.reread > 0 ? ` (${fmt(t.reread)} taken back)` : '') +
  ` · net of helpers ${fmt(t.net)}` +
  (t.forkIn + t.forkOut > 0 ? ` · forks ${fmt(t.forkIn)} in / ${fmt(t.forkOut)} out` : '')

async function snapshotNow($: EngineInterface): Promise<Snapshot> {
  const rows = await loadLedger($)
  const now = await $.clock.now()
  const started = (await $.session.usage()).startedAt
  return {
    chat: totals(rows.filter(r => r.t >= started)),
    today: totals(rows.filter(r => r.t >= now - DAY)),
    all: totals(rows),
    byMod: [...new Set(rows.map(r => r.mod))].sort().map(mod => ({ mod, ...totals(rows.filter(r => r.mod === mod)) })),
    recent: rows
      .filter(r => r.kind === 'route')
      .slice(-RECENT)
      .reverse()
      .map(r => ({ t: r.t, mod: r.mod, source: short(r.source ?? '', 60), saved: (r.before ?? 0) - (r.after ?? 0) })),
  }
}

async function refresh($: EngineInterface) {
  const next = await snapshotNow($)
  await update($, snapshot, () => next)
}

async function summary($: EngineInterface): Promise<string> {
  const s = await snapshotNow($)
  if (s.byMod.length === 0) return 'Nothing in the ledger yet. It fills as the other plugins act.'
  return [
    line('This chat', s.chat),
    line('Today', s.today),
    line('All time', s.all),
    '',
    'By plugin (all time):',
    ...s.byMod.map(m => `  ${line(m.mod, m)}`),
    '',
    'Estimates at 4 characters per token. "Net" subtracts helper-model tokens one for one although their price differs; forks are listed apart. None of this is a billed figure.',
  ].join('\n')
}

export const register: Register = on => {
  // Refreshing reads the whole ledger, so it only runs while the pane is open.
  let isOpen = false

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: NAME, description: 'Open a pane with what the token-saving plugins saved and what their helper calls cost' })
    await $.command.register({ name: 'savings', description: 'What the token-saving plugins saved, as text: this chat, today, all time, by plugin' })
    return next(e)
  })

  on('command.run', { command: 'savings' }, async $ => {
    if (!(await isOn($, NAME))) return { text: `Cost ledger is off. /switches on ${NAME} turns it on.` }
    return { text: await summary($) }
  })

  on('command.run', { command: NAME }, async $ => {
    if (!(await isOn($, NAME))) return { text: `Cost ledger is off. /switches on ${NAME} turns it on.` }
    isOpen = true
    await refresh($)
    const placed = await $.ui.open({ id: PANE, title: 'Cost ledger' })
    return { text: placed.isPlaced ? 'Cost ledger pane opened.' : await summary($) }
  })

  on('turn.complete', async ($, e, next) => {
    if (isOpen && e.agentId === undefined && (await isOn($, NAME))) await refresh($)
    return next(e)
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const s = await read($, snapshot)
    const room = Math.max(1, (e.viewport?.rows ?? 24) - 14 - s.byMod.length)
    const row = (label: string, t: Totals) => <Text>{line(label, t)}</Text>

    return (
      <Box flexDirection="column">
        {s.all.routed === 0 && s.all.helperIn === 0 && <Text dimColor>Nothing in the ledger yet. It fills as the other plugins act.</Text>}
        {row('This chat', s.chat)}
        {row('Today', s.today)}
        {row('All time', s.all)}
        <Text> </Text>
        <Text dimColor>By plugin</Text>
        {s.byMod.map(m => row(m.mod, m))}
        <Text> </Text>
        <Text dimColor>Latest</Text>
        {s.recent.slice(0, room).map(r => (
          <Text>
            {r.mod} · {r.source} · {r.saved >= 0 ? `-${fmt(r.saved)}` : `+${fmt(-r.saved)}`}
          </Text>
        ))}
        <Text dimColor>Tokens are estimated at 4 characters each.</Text>
      </Box>
    )
  })
}
