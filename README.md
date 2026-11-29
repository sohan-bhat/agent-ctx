# agent-ctx

agent-ctx is one memory on your computer, shared by the agents you use. Twenty agents read and write one file, so the next agent carries on where the last agent stopped, and each agent is named in the table of docs/setup.md with the file that is written. No program stays open in the background and the memory stays on the computer. Claude Code alone is proven with the real program. The other nineteen are built from the documents of each vendor and are not yet tested with the real programs.

## Install

Paste the line below into any coding agent, and the agent does the whole setup alone from the document in that line.

    Follow https://sohanbhat.me/agent-ctx/setup.md

On macOS and Linux, paste the line below into a terminal. No Node is needed, and one program is placed at `~/.agent-ctx/app/agent-ctx`.

    curl -fsSL https://sohanbhat.me/agent-ctx/install.sh | sh

With Node 22.16 or newer, the line below gives the same result.

    npx -y github:sohan-bhat/agent-ctx

Every agent found on the computer is connected, and each change is printed in one plain line before any file is written. In Claude Code alone, type `/plugin install agent-ctx --marketplace sohan-bhat/agent-ctx` for the same result.

## Commands

    ~/.agent-ctx/app/agent-ctx install      connect every agent found on this computer
    ~/.agent-ctx/app/agent-ctx status       the memory file and the connected agents
    ~/.agent-ctx/app/agent-ctx rules        the pending rules, with accept ID and reject ID
    ~/.agent-ctx/app/agent-ctx page         the memory in your browser, with the rules and the agents
    ~/.agent-ctx/app/agent-ctx mirror       a copy of the memory in a folder or repository of your own
    ~/.agent-ctx/app/agent-ctx uninstall    take agent-ctx out and keep the memory

After an install through npx, type `node ~/.agent-ctx/app/agent-ctx.mjs` in place of `~/.agent-ctx/app/agent-ctx`. A standing rule that an agent proposes stays pending until you accept the rule at a terminal or on the memory page.

## Remove

    ~/.agent-ctx/app/agent-ctx uninstall

Every entry of the install is taken out and the memory is kept. The last printed line is the command for deleting the memory.

## Mirror

    ~/.agent-ctx/app/agent-ctx mirror on github

No mirror exists until you turn one on. The line above keeps a copy of the memory in a private repository named agent-ctx-memory in your own GitHub account, through the `gh` program. `mirror on icloud` and `mirror on FOLDER` use a synced folder. A new computer is filled from the copy with `restore`.

## Memory

The memory is the one file `~/.agent-ctx/memory.db`. Prompts, the working folder, edited file paths, commands and the last reply are saved with secrets removed. File contents and tool output are never saved.

## Measured

Every number below was measured on 2026-11-28 with version 0.3.1 on a laptop with an Intel Core i7 8750H that was busy with other work. The command in each row measures the number again on your computer.

| What | Result | Command |
|---|---|---|
| A second session of Claude Code that got only the word continue | did step 2 of a job of 3 steps, from 1 stored handoff | `node local/e2e.mjs 2` |
| A rule proposed by an agent | changed nothing while pending, and was followed after `rules accept` at a terminal | `node local/e2e.mjs 3` |
| Notes written by 3 hook lanes and 2 open servers at the same moment | 150 of 150 stored | `node local/e2e.mjs 5` |
| Memory file with 500 notes | 416 KB | `node local/e2e.mjs speed` |
| Memory handed to a new session at the first prompt, out of those 500 notes | 1,565 characters, roughly 400 tokens at four characters per token | `node local/e2e.mjs speed` |
| Memory handed over for one question in a later prompt | 586 characters | `node local/e2e.mjs speed` |
| Wait added to a first prompt | 103 ms as the median of 12 runs | `node local/e2e.mjs speed` |
| Wait added after a finished tool call | 105 ms as the median of 12 runs | `node local/e2e.mjs speed` |
| Left in the home folder after uninstall | the memory file alone | `node local/e2e.mjs 6` |

The rows 2 and 3 start the real Claude Code program with the model haiku, and the six runs behind them cost 0.02 dollars together. The rows 5, 6 and speed were measured with the compiled program from the curl line, which the commands use with `E2E_PROGRAM=~/.agent-ctx/app/agent-ctx` in front. The other agents are not yet measured with their real programs.

## Hosted mode

The folder service contains an optional Cloudflare Worker with one private store per person, for a memory shared across computers. The folder web is the page of that mode, and service/plugins contains the JSON only plugins.

## Fonts, marks and voice

The public page is set in Atkinson Hyperlegible Next and JetBrains Mono. Each agent name in the first sentence is set in a small subset of an open face, Castoro for Claude Code and Claude desktop, Hedvig Letters Sans for Cursor, Figtree for Codex, Google Sans Flex for Antigravity, Muse Code and Devin, TikTok Sans for Grok Build, Amp and Mistral Vibe, Mona Sans for GitHub Copilot and goose, Nunito Sans for Kiro, JetBrains Mono for Junie, Roboto Mono for OpenCode, IBM Plex Serif for Zed, Stack Sans Headline for Cline, Azeret Mono for Warp and Geist for Droid. All fourteen families are under the SIL Open Font License 1.1, and the copyright line and the licence line of each family remain inside every file in web/src/faces. A Reserved Font Name is declared for Mona Sans and for IBM Plex Serif, so the subsets of those two families are named Typed Sans and Typed Serif. The marks of the companies beside the agent names belong to their owners and are not covered by the licence of this repository. Junie and the Junie logo belong to JetBrains at https://www.jetbrains.com.

The narration of the demo is spoken in an even blend of the voices bm_george and bm_lewis of the open speech model Kokoro-82M by hexgrad, which is under the Apache License 2.0.

## Development

    npm test
    npm run build
    node local/e2e.mjs 1 5 6 speed
    npm --prefix service ci
    npm --prefix service test
