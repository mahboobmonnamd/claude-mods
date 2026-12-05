# chat-handoff

Writes a handoff of the chat from a cache-reading fork, saves it under ~/.claude/token-mods/handoffs/, copies it, and reminds you once when the context window is 70% full (change or turn off with nudge). An earlier token-count nudge setting is ignored.

Command: `/handoff, /handoff nudge <percent>`

## Install

```
/plugin marketplace add mahboobmonnamd/claude-mods
/plugin install chat-handoff@claude-mods
```

See the repo README for the pack and its limits.
