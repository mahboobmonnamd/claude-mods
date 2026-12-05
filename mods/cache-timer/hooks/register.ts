import type { EngineInterface, Register } from 'claude-code'

import { isMain, ttlFrom } from './policy.ts'
import type { Ttl } from './policy.ts'
import { fmt, isOn, ledger } from './shared.ts'

const NAME = 'cache-timer'
const MINUTE = 60_000
const LEAD = 45_000
// Under this a cold restart is cheap enough that pinging is not worth a call.
const MIN_TOKENS = 20_000
const MAX_FAILS = 3

// Prices as multiples of the base input price: a cache write costs 1.25x (5 min) or 2x (1 hour),
// a read 0.1x. A cold restart pays the write once; each ping pays a read. Past the break-even
// number of pings, letting the cache go cold would have been cheaper.
const WRITE = { '5m': 1.25, '1h': 2 } as const
const READ = 0.1
const breakEven = (ttl: Ttl) => Math.floor((WRITE[ttl] - READ) / READ)

const ttlMs = (t: Ttl) => (t === '1h' ? 60 * MINUTE : 5 * MINUTE)

/** m:ss for a number of milliseconds, never below zero. */
function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.trunc(total / 60)
  const seconds = total - minutes * 60
  return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`
}

type Warm = { pings: number; fails: number; startedAt: number; sending: boolean }

// Module state: a reload starts it over, which only ever turns keep-warm off.
let ttl: Ttl | undefined
let reported: Ttl | undefined
// When the last main-loop request was sent: the moment the cache lifetime counts from.
let lastSent = 0
let tokens = 0
let working = false
let warm: Warm | null = null
let stop: { cancel: () => void } | undefined

// What the API last reported wins; the stored setting covers providers that report no lifetime.
async function ttlNow($: EngineInterface): Promise<Ttl> {
  ttl ??= ((await $.store.get('ttl')) as Ttl | undefined) ?? '5m'
  return reported ?? ttl
}

async function draw($: EngineInterface) {
  if (!lastSent || !(await isOn($, NAME))) return $.ui.status(undefined)
  const t = await ttlNow($)
  const left = lastSent + ttlMs(t) - (await $.clock.now())
  const note = warm ? ` · keeping warm (${warm.pings}/${breakEven(t)})` : ''
  $.ui.status(left > 0 ? `cache ${clock(left)}${note}` : `cache cold (${fmt(tokens)} tokens to rewrite)`)
}

async function stopWarm($: EngineInterface, why: string) {
  if (!warm) return
  await ledger($, { mod: NAME, kind: 'event', note: `keep-warm off after ${warm.pings} pings: ${why}` })
  warm = null
  $.ui.toast(`Keep warm stopped: ${why}`)
}

async function tick($: EngineInterface) {
  await draw($)
  if (!warm || warm.sending || working) return
  if (!(await isOn($, NAME))) return stopWarm($, 'switched off')
  const t = await ttlNow($)
  const now = await $.clock.now()
  if (warm.pings >= breakEven(t)) return stopWarm($, `${warm.pings} pings is the break-even against one cold restart`)
  if (now - warm.startedAt >= 2 * 60 * MINUTE) return stopWarm($, 'two hours')
  if (now < lastSent + ttlMs(t) - LEAD) return
  const mine = warm
  mine.sending = true
  try {
    const sent = await $.clock.now()
    const r = await $.model.fork({ prompt: 'Reply with the single word: ok' })
    if (!r.isAnswered) throw new Error(r.reason)
    mine.pings += 1
    mine.fails = 0
    lastSent = sent
    await ledger($, { mod: NAME, kind: 'event', note: `ping ${mine.pings}`, helper: { model: 'fork', in: r.usage.input_tokens + (r.usage.cache_read_input_tokens ?? 0), out: r.usage.output_tokens } })
  } catch (err) {
    mine.fails += 1
    if (mine.fails >= MAX_FAILS) await stopWarm($, `${MAX_FAILS} pings in a row failed (${String(err).slice(0, 80)})`)
  } finally {
    mine.sending = false
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({ name: NAME, description: 'Cache clock: ttl 5m|1h, warm on|off, status' })
    stop?.cancel()
    stop = $.clock.every(1000, () => {
      void tick($).catch(() => undefined)
    })
    return next(e)
  })

  on('command.run', { command: NAME }, async ($, e) => {
    const [verb = 'status', arg = ''] = e.args.trim().toLowerCase().split(/\s+/)
    const t = await ttlNow($)
    if (verb === 'ttl') {
      if (arg !== '5m' && arg !== '1h') return { text: `Usage: /${NAME} ttl 5m|1h (now ${t}). The cache length is whatever your plan uses; 1h costs more to write.` }
      ttl = arg
      await $.store.set('ttl', arg)
      return { text: `Cache length set to ${arg}. It applies when the API reports none${reported ? ` (it currently reports ${reported})` : ''}.` }
    }
    if (verb === 'warm') {
      if (arg === 'off') {
        await stopWarm($, 'turned off')
        return { text: 'Keep warm is off.' }
      }
      if (!lastSent) return { text: "Nothing to keep warm yet. It works after Claude's first reply." }
      if (tokens < MIN_TOKENS) return { text: `This chat is under ${fmt(MIN_TOKENS)} tokens. A cold restart costs less than the pings, so keep warm stays off.` }
      warm = { pings: 0, fails: 0, startedAt: await $.clock.now(), sending: false }
      return { text: `Keep warm is on: one small ping about 45 s before the cache goes cold, at most ${breakEven(t)} (the break-even against one cold restart) or two hours. Sending a message stops it.` }
    }
    return { text: `Cache length ${t}. ${lastSent ? `Last request ${clock((await $.clock.now()) - lastSent)} ago, ${fmt(tokens)} tokens in context.` : 'No reply yet.'} Keep warm is ${warm ? `on (${warm.pings} pings)` : 'off'}.` }
  })

  on('turn.start', async ($, e, next) => {
    if (isMain(e as { agentId?: string })) working = true
    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (!isMain(e)) return yield* next(e)
    const sent = await $.clock.now()
    const result = yield* next(e)
    if (result.usage) {
      lastSent = sent
      reported = ttlFrom(result.usage) ?? reported
    }
    return result
  })

  on('turn.complete', async ($, e, next) => {
    if (!isMain(e)) return next(e)
    working = false
    tokens = (await $.session.usage()).context.tokens ?? 0
    await draw($)
    return next(e)
  })

  // A message from the person is a real request: the cache is theirs to use, and a ping would only get in the way.
  on('prompt.submit', async ($, e, next) => {
    if (warm && !e.isMeta) await stopWarm($, 'you sent a message')
    return next(e)
  })
}
