# agent-pane

Shows the session's subagents. `/agent-pane` opens a side pane with the parent and child tree and, for each agent, its status, task, model, effort, running time, context in use and estimated cost. While any agent runs, one line above the prompt names them. It opens only when asked, makes no model call, starts no server and writes no file.

Limits: it shows what Claude Code's agent list reports, read once a second. Cost is an estimate, not a bill. An agent that left the list before reporting how it ended shows as `ended`. Time for a finished agent ends when the pane first saw it finished. Workflow agents the list does not name are not shown.

Command: `/agent-pane`, `/agent-pane clear`

## Install

```
/plugin marketplace add mahboobmonnamd/claude-mods
/plugin install agent-pane@claude-mods
```

Not in the bundle. See the repo README for the pack and its limits.
