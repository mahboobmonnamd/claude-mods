import { expect, test } from 'claude-code/testing'

import { createMemory } from './hooks/memory.ts'

const text = { print: 'p', tokens: 500 }

test('a subagent never gets a pointer to a read it did not make', async () => {
  const m = createMemory()
  expect(m.remember(undefined, '/f', text)).toBe(false)
  expect(m.remember('a1', '/f', text)).toBe(false)
  expect(m.remember('a1', '/f', text)).toBe(true)
  expect(m.remember(undefined, '/f', text)).toBe(true)
})

test('compaction forgets one loop; an edit forgets the file everywhere', async () => {
  const m = createMemory()
  m.remember(undefined, '/f', text)
  m.remember('a1', '/f', text)
  m.forgetLoop('a1')
  expect(m.remember(undefined, '/f', text)).toBe(true)
  expect(m.remember('a1', '/f', text)).toBe(false)
  m.forgetFile('/f')
  expect(m.remember(undefined, '/f', text)).toBe(false)
})

test('a saving is taken back once', async () => {
  const m = createMemory()
  m.remember(undefined, '/f', text)
  m.remember(undefined, '/f', text)
  expect(m.takeBack('a1', '/f')).toBe(false)
  expect(m.takeBack(undefined, '/f')).toBe(true)
  expect(m.takeBack(undefined, '/f')).toBe(false)
})
