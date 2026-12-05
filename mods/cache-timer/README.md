# cache-timer

Shows a countdown to the main chat's prompt cache going cold, counted from when the last request was sent. The cache length is the one the API reports; `ttl` is the fallback when it reports none. Keep-warm pings 45 s before expiry and stops at the break-even against one cold restart (11 pings on a 5 minute cache, 19 on 1 hour), after two hours, or when you send a message. Chats under 20k tokens never ping. Subagent turns are ignored.

Command: `/cache-timer ttl 5m|1h, /cache-timer warm on|off`

## Install

```
/plugin marketplace add mahboobmonnamd/claude-mods
/plugin install cache-timer@claude-mods
```

See the repo README for the pack and its limits.
