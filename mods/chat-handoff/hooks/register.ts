import type { Register } from 'claude-code'

import { appendLine, dataDir, fmt, isOn, ledger } from './shared.ts'

const NAME = 'handoff'
const PLUGIN = 'chat-handoff'
// Percent of the context window at which the reminder shows.
const DEFAULT_NUDGE = 70

const BRIEF = `Write a handoff so a fresh chat can continue this work with no other context.
Use these headings: Goal, State (what is done and what is half-done), Decisions and why, Files touched (paths, one line each), Open problems, Next steps (in order), Commands to run.
Be exact with paths, names and numbers. Leave out anything that is not needed to continue. Reply with the handoff only.`

export const register: Register = on => {
  // Whether this chat was already nudged, so one long chat gets one reminder per threshold crossing.
  let nudged = false

  on('session.start', async ($, e, next) => {
    await $.command.register({ name: NAME, description: 'Write a handoff of this chat, save and copy it. /handoff nudge <percent> sets when to remind (0 turns it off)' })
    return next(e)
  })

  on('command.run', { command: NAME }, async ($, e) => {
    const [verb = '', arg = ''] = e.args.trim().split(/\s+/)
    if (verb === 'nudge') {
      const n = Number(arg)
      if (arg === '' || !Number.isFinite(n) || n < 0 || n > 95) return { text: `Usage: /${NAME} nudge <percent of the context window, up to 95> (0 turns the reminder off)` }
      await $.store.set('nudgePercent', n)
      nudged = false
      return { text: n === 0 ? 'Handoff reminder is off.' : `You will be reminded when the context window is ${n}% full.` }
    }

    // A fork repeats this chat's last request, so it writes from the real conversation and reads it from cache.
    const r = await $.model.fork({ prompt: BRIEF })
    if (!r.isAnswered) return { text: r.reason === 'nothing-to-fork' ? 'Nothing to hand off yet. Send a message first.' : `The handoff could not be written (${r.reason}).` }

    const text = r.text.trim()
    const stamp = new Date(await $.clock.now()).toISOString().slice(0, 19).replace(/[T:]/g, '-')
    const file = `${await dataDir($)}/handoffs/${stamp}.md`
    await appendLine($, file, text)
    const copied = await $.ui.copy({ text }).catch(() => undefined)
    await ledger($, { mod: PLUGIN, kind: 'event', note: `handoff written (${fmt(text.length / 4)} tokens)`, helper: { model: 'fork', in: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0), out: r.usage.output_tokens } })
    return {
      text: `Handoff saved to ${file}${copied?.isCopied ? ' and copied' : ''}. Start a fresh chat and paste it as the first message.\n\n${text}`,
    }
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && (await isOn($, PLUGIN))) {
      const limit = ((await $.store.get('nudgePercent')) as number | undefined) ?? DEFAULT_NUDGE
      const { tokens = 0, window } = (await $.session.usage()).context
      const percent = window > 0 ? (tokens / window) * 100 : 0
      if (limit > 0 && percent >= limit && !nudged) {
        nudged = true
        $.ui.toast(`The context window is ${Math.round(percent)}% full. Type /${NAME} to carry this chat into a fresh one.`)
      }
      if (percent < limit * 0.5) nudged = false
    }
    return next(e)
  })
}
