# effort-tuner

In suggest mode (default) names the effort level when local rules can tell, with no model call. In auto mode it also asks Haiku about unclear prompts and sets the level on the main chat; subagents keep their own. A "hard work" match only raises the level. Changing effort can force a prompt cache rewrite on some models. Not in the bundle.

Command: `/effort-tuner off|suggest|auto`

## Install

```
/plugin marketplace add mahboobmonnamd/claude-mods
/plugin install effort-tuner@claude-mods
```

See the repo README for the pack and its limits.
