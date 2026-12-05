# trim-output

Large file reads, read-only shell output and connector results (over about 6,000 tokens) in the main chat are trimmed, then summarised by Haiku or Sonnet. Not in the bundle until measured in live use.

## What it does

1. **Intercepts** results of `Read`, read-only `Bash` commands and `mcp__*` tools (configurable). Web, search and browser results, and everything inside subagents, are left untouched.
2. **Pre-filters deterministically** (no model call). Connector JSON loses empty values, image links and bookkeeping fields, and the result names what was removed. Files and shell output only lose trailing blanks.
3. **Summarizes** what is still too large, and fails open: on any error, timeout or poor saving, the original result is kept.
4. **Tracks savings**: status line, side pane and `/trim-output status`.

Ranged reads (`offset`, `limit`, `pages`) are never summarized, so the exact lines can always be re-read, for example before an edit.

## Commands

`/trim-output` `on` | `off` | `toggle` | `status` | `panel` | `model haiku|sonnet` | `threshold N` | `reset`

Command changes override the config until `reset`. When off, results pass through untouched and the status entry is cleared.

## Config

`enabled`, `model`, `thresholdTokens`, `tools` (comma list, trailing `*` is a prefix), `maxSummaryTokens`, `stripKeys` (extra regex of connector JSON keys to strip).

## Install

At the prompt of a terminal session:

```
/plugin install trim-output --marketplace mahboobmonnamd/claude-mods
```

From a shell:

```
claude plugin install trim-output --marketplace mahboobmonnamd/claude-mods
```

In the desktop app, where `/plugin` does not run: click + next to the prompt box, then Plugins, Add marketplace with `mahboobmonnamd/claude-mods`, then Add plugin.
