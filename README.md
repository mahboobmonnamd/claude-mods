# claude-mods

Claude Code plugins by mahboob. Add the marketplace once, then install what you want:

```
/plugin marketplace add mahboobmonnamd/claude-mods
/plugin install <name>@claude-mods
```

## The token-saving pack

Plugins that keep tokens out of the chat. The bundle installs the recommended ones:

```
/plugin install mahboobmonnamd@claude-mods
```

| Plugin | What it does | Command |
|---|---|---|
| `test-output-trim` | Cuts long test runs to the failures and the summary. The full log is saved to disk. No model call. | `/test-output-trim` |
| `chat-handoff` | Writes, saves and copies a handoff of a chat. | `/handoff` |
| `cache-timer` | Status-line countdown to the prompt cache going cold; keep-warm stops at break-even. | `/cache-timer` |
| `cost-ledger` | What was saved, as text or a side pane. | `/savings`, `/cost-ledger` |
| `switches` | One panel to turn each plugin of the pack on or off. | `/switches` |
| `mahboobmonnamd` | Installs the five above. | |

Not in the bundle until measured in live use; install one by one:

| Plugin | What it does | Command |
|---|---|---|
| `agent-pane` | Subagents in a side pane and a one-line band: tree, model, effort, time, context, estimated cost. | `/agent-pane` |
| `trim-output` | Big file reads, read-only shell output and connector results are trimmed, then summarised by Haiku. Secrets are masked first. | `/trim-output` |
| `dedupe-reads` | An unchanged file read a second time becomes a one-line pointer to the first. | `/dedupe-reads` |
| `effort-tuner` | Suggests, or sets, the reasoning effort for a prompt. | `/effort-tuner` |

## Other plugins

| Plugin | What it does |
|---|---|
| `copy-summary` | After real work, Claude ends with a plain-text summary copied to the clipboard. |

Needs Claude Code 2.1.311 or newer.

## Limits

- Summaries and test trimming are lossy. For exact text, read a line range, open the saved log, or switch the plugin off.
- Token counts are estimates (4 characters per token). Prompt caching, pricing and retries change real cost; nothing here establishes billed savings.
- Redaction matches known secret patterns only. It is not a data-loss-prevention boundary.
- `dedupe-reads` can point at a read that a rewind removed.
- Each plugin is installed alone, so each carries its own copy of `shared/shared.ts`. After editing it, run `sh tools/sync-shared.sh`; `--check` fails if a copy has drifted.

## Removed plugins

`agent-model-picker` (overrode the models chosen in agent definitions), `trim-web` (also rewrote browser results), `trim-shots` (resized screenshots that clicks are based on) and `savings-meter` (merged into `cost-ledger`) are gone. If you installed any, uninstall it with `/plugin`. Updating the bundle may not remove them by itself, and a 0.1.0 install keeps `trim-output`, `dedupe-reads` and `effort-tuner` too: uninstall or switch off any you do not want.

## Release verification

```sh
sh tools/sync-shared.sh --check
claude plugin validate .
for plugin in mods/*; do claude plugin validate "$plugin"; done
for plugin in trim-output test-output-trim dedupe-reads effort-tuner cache-timer cost-ledger agent-pane; do claude plugin test "mods/$plugin"; done
```

The tests cover pure policy and log handling. **Live acceptance is still required** before any performance claim: run a long mixed session with subagents, then compare token usage and answer quality with the plugins on and off.

## Data

The pack writes under `~/.claude/token-mods/`: `ledger.jsonl`, `switches.json`, `handoffs/` and `test-logs/`. Test logs and handoffs are saved unredacted.
