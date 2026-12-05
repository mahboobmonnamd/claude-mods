import { expect, test } from 'claude-code/testing'

import { bandLine, counts, detail, merge, outcomeOf, settle, tree } from './hooks/tree.ts'
import type { Row } from './types'

const row = (id: string, over: Partial<Row> = {}): Row => ({ id, type: 'reader', task: 't', status: 'running', startTime: 0, tokens: 0, ...over })

test('children follow their parent, and an orphan stands at the top', async () => {
  const out = tree([row('a'), row('b'), row('c', { parentId: 'a' }), row('d', { parentId: 'gone' })])
  expect(out.map(x => `${x.row.id}${x.depth}`)).toEqual(['a0', 'c1', 'b0', 'd0'])
})

test('an agent the engine stops listing is kept and ended', async () => {
  const [kept] = merge([row('a')], [], 5000)
  expect(kept.status).toBe('ended')
  expect(kept.endTime).toBe(5000)
})

test('a finished agent keeps the time it was first seen finished', async () => {
  const done = row('a', { status: 'completed' })
  expect(merge(merge([], [done], 1000), [done], 9000)[0].endTime).toBe(1000)
})

test('a dropped agent takes the outcome its run reported', async () => {
  const ended = merge([row('a'), row('b')], [], 5000)
  const out = settle(ended, new Map([['a', outcomeOf('error')]]))
  expect(out.map(r => r.status)).toEqual(['failed', 'ended'])
})

test('the cap drops finished rows, never a running one', async () => {
  const done = Array.from({ length: 120 }, (_, i) => row(`d${i}`, { status: 'completed', startTime: i + 1 }))
  const out = merge([], [row('old'), ...done], 0)
  expect(out.length).toBe(100)
  expect(out[0].id).toBe('old')
})

test('idle and stopped agents are not counted as done', async () => {
  expect(counts([row('a', { status: 'idle' }), row('b', { status: 'killed' }), row('c', { status: 'completed' })])).toBe('0 running · 1 done · 1 idle · 1 stopped')
})

test('the detail line names what is known', async () => {
  const r = row('a', { model: 'claude-sonnet-5-5-20260101', effort: 'high', tokens: 48200, fill: 24, usd: 0.125 })
  expect(detail(r, 130000)).toBe('running · sonnet-5-5 · high · 2m10s · 48k tok (24%) · ~$0.13')
})

test('the band shows only while something runs', async () => {
  expect(bandLine([row('a', { status: 'completed' })], 0)).toBe(undefined)
  expect(bandLine([row('a')], 35000)).toBe('Agents: 1 running · reader 35s · /agent-pane')
})
