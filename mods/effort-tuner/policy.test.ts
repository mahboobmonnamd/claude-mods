import { expect, test } from 'claude-code/testing'

import { effortFor } from './hooks/policy.ts'

test('a subagent keeps its own effort', async () => {
  expect(effortFor({ agentId: 'a1', effort: 'high' }, { level: 'low', onlyRaise: false })).toBe(null)
  expect(effortFor({ effort: 'high' }, { level: 'low', onlyRaise: false })).toBe('low')
})

test('a hard-work pick never lowers a higher level', async () => {
  const hard = { level: 'high' as const, onlyRaise: true }
  expect(effortFor({ effort: 'max' }, hard)).toBe(null)
  expect(effortFor({ effort: 'low' }, hard)).toBe('high')
  expect(effortFor({}, hard)).toBe('high')
})
