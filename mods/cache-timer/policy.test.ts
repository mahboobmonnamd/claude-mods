import { expect, test } from 'claude-code/testing'

import { isMain, ttlFrom } from './hooks/policy.ts'

test('subagent turn events are not the main chat', async () => {
  expect(isMain({})).toBe(true)
  expect(isMain({ agentId: 'a1' })).toBe(false)
})

test('the cache lifetime comes from what the request wrote', async () => {
  expect(ttlFrom({ ephemeral_5m_input_tokens: 10, ephemeral_1h_input_tokens: 10 })).toBe('5m')
  expect(ttlFrom({ ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 10 })).toBe('1h')
  expect(ttlFrom({})).toBe(undefined)
  expect(ttlFrom(null)).toBe(undefined)
})
