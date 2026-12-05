import { expect, mock, test } from 'claude-code/testing'

const agent = {
  id: 'a1',
  type: 'architect',
  description: 'review diff',
  status: 'running' as const,
  startTime: 0,
  tokenCount: 1000,
}

test('/agent-pane draws each subagent in the pane', async ($, on) => {
  mock.clock(on, { now: 5000 })
  mock.env(on, { HOME: '/h' })
  on('fs.exists', () => ({ value: false }))
  on('session.usage', () => ({ value: { startedAt: 0, context: { window: 200000 }, rateLimits: [] } }))
  on('agent.list', () => ({ value: [agent as never] }))
  on('ui.open', () => ({ value: { isPlaced: true } }))

  await $.command.run({ command: 'agent-pane', args: '' })
  const ui = await $.ui.mount({
    plugin: 'agent-pane',
    surface: 'terminal',
    component: 'Pane',
    requestId: 'agent-pane',
    props: { title: 'Agents', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 20 }, view: {} },
  })
  expect(await ui.find({ type: 'Text', text: /architect/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /1 running/ })).toBeDefined()
  await ui.unmount()
})
