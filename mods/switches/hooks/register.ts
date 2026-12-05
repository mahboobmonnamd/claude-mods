import type { Register } from 'claude-code'

import { switches, writeSwitches } from './shared.ts'

// The plugins of this pack. Each one checks <data>/switches.json before it acts, so a switch works in every chat
// at once without any of them polling.
const PACK: Record<string, string> = {
  'test-output-trim': 'cuts test runs to their failures and summary',
  'chat-handoff': 'reminds you to hand off a long chat',
  'cache-timer': 'prompt cache countdown and keep-warm',
  'cost-ledger': 'reports what the pack saved',
  'agent-pane': 'shows subagents in a pane and a band (not in the bundle)',
  'trim-output': 'Haiku notes in place of big file, shell and connector output (not in the bundle)',
  'dedupe-reads': 'points at an earlier read instead of repeating an unchanged file (not in the bundle)',
  'effort-tuner': 'suggests or sets the effort level per prompt (not in the bundle)',
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: 'switches', description: 'Switch the token-saving plugins: /switches | /switches off <name> | /switches on <name> | /switches off all' })
    return next(e)
  })

  on('command.run', { command: 'switches' }, async ($, e) => {
    const [verb = '', target = ''] = e.args.trim().toLowerCase().split(/\s+/)
    const map = { ...(await switches($)) }
    if ((verb === 'on' || verb === 'off') && target) {
      const names = target === 'all' ? Object.keys(PACK) : [target]
      const unknown = names.filter(n => !(n in PACK))
      if (unknown.length) return { text: `Unknown: ${unknown.join(', ')}. Known: ${Object.keys(PACK).join(', ')}.` }
      for (const n of names) map[n] = verb === 'on'
      await writeSwitches($, map)
    } else if (verb) {
      return { text: 'Usage: /switches | /switches off <name> | /switches on <name> | /switches off all' }
    }
    const rows = Object.entries(PACK).map(([name, what]) => `${map[name] === false ? 'off' : 'on '}  ${name.padEnd(17)} ${what}`)
    return { text: `${rows.join('\n')}\n\nA switch applies to every chat on its next action.` }
  })
}
