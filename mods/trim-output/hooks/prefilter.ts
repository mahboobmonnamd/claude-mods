// Keys whose value is a picture: avatars, thumbnails, icons, logos, images.
const IMAGE_KEY =
  /avatar|gravatar|thumb(nail)?s?(_?url)?$|(^|[_-])(icon|photo|picture|logo|banner|img|image)s?([_-]?(url|uri|src))?$|(icon|photo|picture|logo|image|img)(url|uri|src)$/i
// Keys that carry transport or bookkeeping data, not content.
const META_KEY =
  /^(_links|_embedded|_meta|links|__typename|node_?id|etag|self|cursor|start_?cursor|end_?cursor|has_?(next|previous)_?page|request_?id|trace_?id|x-.*|rate_?limit.*|site_?admin|gravatar_?id|permissions|performed_?via_?github_?app|author_?association|reactions)$/i
// `*_url` keys are API plumbing, except the ones that are a reference to read.
const URL_KEY = /(_url|Url|_uri|Uri)$/
const KEEP_URL_KEY = /^(html|web|permalink|canonical|browse|issue|pull_?request|diff)_?url$/i
const IMAGE_VALUE =
  /^(data:image\/|https?:\/\/\S+\.(png|jpe?g|gif|webp|svg|ico|bmp)(\?\S*)?$|https?:\/\/(avatars?[.\d-]*\.|[^/]*gravatar\.com|ui-avatars\.com|[^/]*\.googleusercontent\.com\/a\/))/i

const DROP = Symbol('drop')

type Strip = { extra: RegExp | null; removed: Set<string> }

const clean = (value: unknown, key: string, strip: Strip): unknown => {
  if (value === null || value === undefined) return DROP
  if (typeof value === 'string') {
    const text = value.trim()
    if (text === '' || IMAGE_VALUE.test(text)) return DROP
    if (/^https?:\/\/\S*[{}]\S*$/.test(text)) return DROP
    if (URL_KEY.test(key) && !KEEP_URL_KEY.test(key) && /^https?:\/\//.test(text)) return DROP

    return text
  }
  if (Array.isArray(value)) {
    const kept = value.map(v => clean(v, key, strip)).filter(v => v !== DROP)

    return kept.length === 0 ? DROP : kept
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (IMAGE_KEY.test(k) || META_KEY.test(k) || strip.extra?.test(k)) {
        strip.removed.add(k)
        continue
      }
      const kept = clean(v, k, strip)
      if (kept === DROP) strip.removed.add(k)
      else out[k] = kept
    }

    return Object.keys(out).length === 0 ? DROP : out
  }

  return value
}

const parseJson = (text: string): { prefix: string; json: unknown } | undefined => {
  const trimmed = text.trim()
  const start = trimmed.search(/[{[]/)
  if (start < 0) return undefined
  const end = Math.max(trimmed.lastIndexOf('}'), trimmed.lastIndexOf(']'))
  if (end <= start) return undefined
  try {
    return { prefix: trimmed.slice(0, start).trim(), json: JSON.parse(trimmed.slice(start, end + 1)) }
  } catch {
    return undefined
  }
}

const squeeze = (text: string) =>
  text
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()

export type Filtered = { text: string; note: string }

// Deterministic. Only connector JSON loses fields, and the note names them. Files and shell output are data the caller
// asked for as written (a settings file's "permissions", a manifest's "image"), so they only lose trailing blanks.
export const prefilter = (tool: string, text: string, extra: RegExp | null): Filtered => {
  const parsed = tool.startsWith('mcp__') ? parseJson(text) : undefined
  if (parsed === undefined) return { text: squeeze(text), note: 'Only trailing blanks and repeated empty lines were removed.' }
  const removed = new Set<string>()
  const kept = clean(parsed.json, '', { extra, removed })
  const body = kept === DROP ? '' : JSON.stringify(kept)
  const filtered = parsed.prefix === '' ? body : `${parsed.prefix}\n${body}`
  // A non-JSON tail after the closing bracket is rare; never lose it.
  const tail = text.trim().slice(text.trim().lastIndexOf(parsed.json instanceof Array ? ']' : '}') + 1).trim()
  const names = [...removed].slice(0, 30).join(', ')

  return {
    text: tail === '' ? filtered : `${filtered}\n${tail}`,
    note: `Empty values, image links and API bookkeeping were removed from this JSON${names ? ` (fields: ${names}${removed.size > 30 ? ', …' : ''})` : ''}. For the raw payload, ask the user to run /trim-output off, then call the tool again.`,
  }
}

