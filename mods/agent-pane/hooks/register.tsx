import { atom, read, update } from 'claude-code'
import type { AgentInfo, EngineInterface, Register } from 'claude-code'

import type { Row, View } from '../types'
import { isOn, short } from './shared.ts'
import { bandLine, counts, detail, glyph, isActive, merge, outcomeOf, settle, tree } from './tree.ts'

const NAME = 'agent-pane'
const PANE = 'agent-pane'

const view = atom({ plugin: 'agent-pane', key: 'view' } as const, { isOn: true, now: 0, rows: [] } as View, { shape: 'view-1' })

const toRow = (a: AgentInfo): Row => {
  // A request that went out says what it carried, which may be nothing; the configured level counts only before one.
  const effort = a.lastRequest ? a.lastRequest.effort : a.effort
  return {
    id: a.id,
    parentId: a.parentId,
    type: a.type,
    task: a.description,
    status: a.status,
    model: a.lastRequest?.model ?? a.model,
    effort: effort === undefined ? undefined : String(effort),
    startTime: a.startTime,
    tokens: a.tokenCount,
    fill: a.contextWindowSize && a.tokenCount ? Math.round((a.tokenCount / a.contextWindowSize) * 100) : undefined,
    usd: a.cost?.usd,
  }
}

// Module state: a reload starts it over.
// /clear empties the chat and restarts the session's clock.
let startedAt: number | undefined
// What was last drawn, so an idle session is never redrawn.
let drawn = ''
// How each agent's last run ended, by id.
const outcomes = new Map<string, string>()

async function refresh($: EngineInterface) {
  // Off: say so once, keep the rows as they are, and ask for nothing else.
  if (!(await isOn($, NAME))) {
    if (drawn === 'off') return
    await update($, view, v => ({ ...v, isOn: false }))
    drawn = 'off'
    return
  }
  const now = await $.clock.now()
  const started = (await $.session.usage()).startedAt
  const isCleared = startedAt !== undefined && started !== startedAt
  startedAt = started
  if (isCleared) outcomes.clear()
  const seen = (await $.agent.list()).map(toRow)
  // Built from whatever is stored at the write, so a refresh never puts back rows cleared meanwhile.
  const build = (v: View): View => ({ isOn: true, now: Math.max(now, v.now), rows: settle(merge(isCleared ? [] : v.rows, seen, now), outcomes) })
  const { rows } = build(await read($, view))
  // While something runs the clock moves; otherwise only a change in the rows is worth a redraw.
  const print = JSON.stringify([rows, rows.some(isActive) ? Math.floor(now / 1000) : 0])
  if (print === drawn) return
  await update($, view, build)
  drawn = print
}

export const register: Register = on => {
  let stop: { cancel: () => void } | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: NAME, description: 'Show subagents in a side pane; /agent-pane clear drops the finished ones' })
    stop?.cancel()
    stop = $.clock.every(1000, () => {
      void refresh($).catch(() => undefined)
    })
    return next(e)
  })

  // Read the list as soon as an agent starts: a short run can be gone before the next tick.
  on('agent.spawn', async ($, e, next) => {
    const started = await next(e)
    await refresh($).catch(() => undefined)
    return started
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId !== undefined) outcomes.set(e.agentId, outcomeOf(e.reason))
    return next(e)
  })

  on('command.run', { command: NAME }, async ($, e) => {
    if (!(await isOn($, NAME))) return { text: `Agent pane is off. /switches on ${NAME} turns it on.` }
    if (e.args.trim() === 'clear') {
      await update($, view, v => ({ ...v, rows: v.rows.filter(isActive) }))
      drawn = ''
      return { text: 'Finished agents were cleared from the pane. Ones the engine still lists come back.' }
    }
    await refresh($)
    const placed = await $.ui.open({ id: PANE, title: 'Agents' })
    if (placed.isPlaced) return { text: 'Agent pane opened.' }
    const { rows, now } = await read($, view)
    if (rows.length === 0) return { text: 'No subagents yet.' }
    return { text: [counts(rows), ...tree(rows).map(({ row, depth }) => `${'  '.repeat(depth)}${glyph(row.status)} ${row.type}: ${row.task}\n${'  '.repeat(depth)}  ${detail(row, now)}`)].join('\n') }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const v = await read($, view)
    const line = v.isOn && !e.props.hasSurvey ? bandLine(v.rows, v.now) : undefined
    if (line === undefined) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    return (
      <Box flexDirection="column">
        {await next(e)}
        <Text dimColor>{short(line, Math.max(20, e.props.bodyColumns))}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const v = await read($, view)
    if (!v.isOn) return <Text dimColor>Agent pane is off.</Text>
    if (v.rows.length === 0) return <Text dimColor>No subagents yet.</Text>
    const width = e.props.bodyColumns ?? 40
    // Each agent takes two lines; when they do not all fit, the newest are shown.
    const room = Math.max(1, Math.floor((e.props.scroll.bodyRows - 2) / 2))
    const all = tree(v.rows)
    const shown = all.slice(-room)
    return (
      <Box flexDirection="column">
        <Text bold>{counts(v.rows)}</Text>
        {all.length > shown.length && <Text dimColor>{all.length - shown.length} earlier not shown</Text>}
        {shown.map(({ row, depth }) => {
          const indent = '  '.repeat(depth)
          return (
            <Box flexDirection="column">
              <Text>
                {indent}
                {glyph(row.status)} {short(`${row.type}  ${row.task}`, Math.max(12, width - indent.length - 2))}
              </Text>
              <Text dimColor>
                {indent}
                {'  '}
                {short(detail(row, v.now), Math.max(12, width - indent.length - 2))}
              </Text>
            </Box>
          )
        })}
      </Box>
    )
  })
}
