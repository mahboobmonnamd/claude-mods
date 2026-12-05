export type Ttl = '5m' | '1h'

/** The cache lifetime a request's writes named; undefined when it named none. The shorter wins when it wrote both. */
export function ttlFrom(usage: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number } | null): Ttl | undefined {
  if ((usage?.ephemeral_5m_input_tokens ?? 0) > 0) return '5m'
  if ((usage?.ephemeral_1h_input_tokens ?? 0) > 0) return '1h'
  return undefined
}

/** Subagents raise the same turn events; only the main loop's say anything about this chat's cache. */
export const isMain = (e: { agentId?: string }) => e.agentId === undefined
