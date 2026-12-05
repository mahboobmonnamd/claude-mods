export type Row = {
  id: string
  parentId?: string
  type: string
  task: string
  status: string
  model?: string
  effort?: string
  startTime: number
  /** When it was first seen finished. */
  endTime?: number
  tokens: number
  /** Share of its context window in use, in percent. */
  fill?: number
  /** Estimated cost in US dollars. */
  usd?: number
}

export type View = { isOn: boolean; now: number; rows: Row[] }

declare module 'claude-code' {
  interface PluginState {
    'agent-pane': { view: Shaped<View> }
  }
}
