import { expect, test } from 'claude-code/testing'

import { prefilter } from './hooks/prefilter.ts'

const settings = '{"permissions": {"allow": []}, "image": "node:22", "name": null}'

test('a file or shell result keeps every JSON field', async () => {
  for (const tool of ['Read', 'Bash']) expect(prefilter(tool, settings, null).text).toBe(settings)
})

test('connector JSON says which fields were removed', async () => {
  const out = prefilter('mcp__x__get', '{"title": "t", "etag": "abc", "name": null}', null)
  expect(out.text).toBe('{"title":"t"}')
  expect(out.note).toContain('etag')
  expect(out.note).toContain('name')
})
