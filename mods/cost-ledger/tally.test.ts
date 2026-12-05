import { expect, test } from 'claude-code/testing'

import { tally } from './hooks/shared.ts'

const route = { t: 1, mod: 'dedupe-reads', kind: 'route' as const, source: '/f', before: 100, after: 10 }

test('a re-read takes back only the latest earlier saving of that source', async () => {
  const t = tally([route, { ...route, t: 2 }, { t: 3, mod: 'dedupe-reads', kind: 'reread', source: '/f' }, { ...route, t: 4 }])
  expect(t.gross).toBe(180)
  expect(t.reread).toBe(90)
  expect(t.rerouted).toBe(1)
})

test('helper tokens come off the net; forks are listed apart', async () => {
  const t = tally([
    { ...route, helper: { model: 'haiku', in: 20, out: 5 } },
    { t: 2, mod: 'chat-handoff', kind: 'event', helper: { model: 'fork', in: 1000, out: 50 } },
  ])
  expect(t.net).toBe(65)
  expect(t.forkIn).toBe(1000)
})
