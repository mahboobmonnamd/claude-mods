export type Seen = { print: string; tokens: number }

const key = (agentId: string | undefined, path: string) => `${agentId ?? ''}\n${path}`

/** What each loop (the main chat, or one subagent) was last given for each file. */
export function createMemory() {
  const seen = new Map<string, Seen>()
  const pointed = new Set<string>()
  return {
    /** Records this read; true when the same loop already holds the same text. */
    remember(agentId: string | undefined, path: string, now: Seen): boolean {
      const k = key(agentId, path)
      const same = seen.get(k)?.print === now.print
      seen.set(k, now)
      if (same) pointed.add(k)
      return same
    },
    /** True once, when a loop that was given a pointer comes back for the file's text. */
    takeBack: (agentId: string | undefined, path: string) => pointed.delete(key(agentId, path)),
    forgetFile(path: string) {
      for (const k of [...seen.keys()]) if (k.endsWith(`\n${path}`)) seen.delete(k)
    },
    forgetLoop(agentId: string | undefined) {
      const own = key(agentId, '')
      for (const k of [...seen.keys()]) if (k.startsWith(own)) seen.delete(k)
      for (const k of [...pointed]) if (k.startsWith(own)) pointed.delete(k)
    },
    clear() {
      seen.clear()
      pointed.clear()
    },
  }
}
