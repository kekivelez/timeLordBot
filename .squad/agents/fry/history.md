# Project Context

- **Owner:** Cristian Velez
- **Project:** timeLordBot — A Discord bot that monitors channels for messages containing time references and replies with Discord-formatted timestamps (`<t:unix:format>`)
- **Stack:** Node.js, Discord.js, deployed on Azure B-series VPS
- **Created:** 2026-03-26

## Key Requirements

- Monitor a Discord channel for messages containing time mentions
- Parse times like "12 utc", "19:30 UTC", "at 20"
- Reply with Discord markdown timestamp format (e.g., `<t:1234567890:F>`)
- Assume all times are UTC
- Smart date inference: if the time has passed today, assume tomorrow
- Bot must not reply to itself

## Learnings

<!-- Append new learnings below. Each entry is something lasting about the project. -->
