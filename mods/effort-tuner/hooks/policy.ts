export type Level = 'low' | 'medium' | 'high' | 'xhigh' | 'max'

export const LEVELS: readonly Level[] = ['low', 'medium', 'high', 'xhigh', 'max']

export type Applied = { level: Level; onlyRaise: boolean }

/**
 * The level to put on a request, or null to leave it alone. Subagents keep their own effort, and a pick that only says
 * "this is hard" never lowers a level that is already higher.
 */
export function effortFor(step: { agentId?: string; effort?: Level | number }, applied: Applied | null): Level | null {
  if (!applied || step.agentId !== undefined || step.effort === applied.level) return null
  if (applied.onlyRaise) {
    // A numeric level cannot be compared. An absent one means nothing was set, so the pick applies.
    if (typeof step.effort === 'number') return null
    if (step.effort && LEVELS.indexOf(step.effort) >= LEVELS.indexOf(applied.level)) return null
  }
  return applied.level
}
