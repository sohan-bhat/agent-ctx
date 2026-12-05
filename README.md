# agent-ctx

One memory on your computer for all your coding agents so the next agent carries on where the last agent stopped

<img src="docs/status.png" alt="Claude Code with the status of agent-ctx and 13 connected agents">

<img src="docs/memory.png" alt="The memory page with sessions of Claude Code, Kiro, Codex and Grok Build">

## Install

Paste this line into any coding agent.

    Follow https://sohanbhat.me/agent-ctx/setup.md

Or run the curl line in a terminal or the npx line with Node 22.16 or newer.

    curl -fsSL https://sohanbhat.me/agent-ctx/install.sh | sh

    npx -y github:sohan-bhat/agent-ctx

## Commands

Each word is a slash command in every agent such as `/agent-ctx:status` in Claude Code with the form for each agent in [docs/setup.md][setup].

    status       version, memory file and connected agents
    memory       the memory page in your browser
    rules        active and pending rules
    continue     pick up where another agent stopped
    save         save a handoff for the next agent now
    mirror       a copy of the memory in a private repository or a synced folder
    uninstall    take agent-ctx out of every agent and keep the memory

Test results are in [docs/measured.md][measured] and security problems go in private to the Security tab of this repository.

[setup]: docs/setup.md
[measured]: docs/measured.md
