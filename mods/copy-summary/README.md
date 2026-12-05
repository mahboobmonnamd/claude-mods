# copy-summary

After a task that used tools, Claude ends with a plain-text summary that is copied to the clipboard.

While installed it adds a reply style (plain text, no markdown) to the system prompt of every session, and each copy overwrites the clipboard. It is not part of the pack, so `/switches` does not control it; disable it with `/plugin`.

## Install

```
/plugin marketplace add mahboobmonnamd/claude-mods
/plugin install copy-summary@claude-mods
```
