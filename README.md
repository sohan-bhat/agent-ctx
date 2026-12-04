# agent-ctx

agent-ctx is one memory on your computer, shared by the agents you use. Nineteen agents read and write one file, so the next agent carries on where the last agent stopped, and each program is named in the table of docs/setup.md with the file that is written. No program stays open in the background and the memory stays on the computer. Claude Code, Antigravity, GitHub Copilot, Kiro, OpenCode, Mistral Vibe, goose and the desktop app of Grok Build, which was named Cursor until 2026-11-30, were tested with the real programs on 2026-11-29, with the counts in the section Measured. On 2026-12-01 the real programs of Codex, Gemini CLI, Cline and Droid listed the agent-ctx server from the file written by the install, with no model run, and the new hook files stored a prompt, a tool use and the end of a turn in one real session each of GitHub Copilot and Kiro. The terminal app of Grok Build, Muse Code, Devin, Junie, Zed, Warp, Amp and the Claude desktop app are built from the documents of each vendor and are not yet tested with the real programs.

## Install

Paste the line below into any coding agent, and the agent does the whole setup alone from the document in that line. You type no command in a terminal, neither for the setup nor later.

    Follow https://sohanbhat.me/agent-ctx/setup.md

The agent runs one of the two lines below, the first on macOS and Linux with no Node, where one program is placed at `~/.agent-ctx/app/agent-ctx`, and the second with Node 22.16 or newer.

    curl -fsSL https://sohanbhat.me/agent-ctx/install.sh | sh

    npx -y github:sohan-bhat/agent-ctx

Every agent found on the computer is connected, and each change is printed in one plain line before any file is written. In Claude Code alone, type `/plugin install agent-ctx --marketplace sohan-bhat/agent-ctx` for the same result.

## Commands

Each command is a slash command that you type inside an agent, with the same seven words in every agent.

    status       the version, the memory file with the size, the counts and the connected agents
    memory       the memory page in your browser, with the rules, the map and the automatic mode
    rules        the active and the pending rules, and the memory page when a rule is pending
    continue     pick up the work where another agent stopped
    save         save a checkpoint and a handoff for the next agent now
    mirror       a copy of the memory in a private repository or a synced folder of your own
    uninstall    take agent-ctx out of every agent and keep the memory

The form is `/agent-ctx:memory` in Claude Code and Gemini CLI, `$agent-ctx-memory` in Codex, `/prompt memory` in goose and `/agent-ctx-memory` in the other agents, and the table in docs/setup.md has the exact text for each agent. A standing rule that an agent proposes stays pending until you accept the rule, in the question of the agent or on the memory page. On accept you choose between all projects and the one project of the rule, whatever the agent proposed. With the automatic mode on, a rule in words you typed in a prompt is kept for all projects with no question, and the switch for that mode is on the memory page. A note from another project appears in a recall only when that project is named in the prompt, or when the match is far above the usual bar and no file or folder of that project is named in the note. On one computer, a list of up to 8 other projects with a save in the last 60 days arrives with the first prompt of a session, with one line of at most 90 characters for each project and 700 characters in all, and the newest handoff and cards of one of those projects arrive when a prompt or a query consists of the name of that project and plain words such as continue. When the text of a session start would be over 3,000 characters, that list is cut first, then the cards, then the reply inside the handoff, and the rules stay whole.

## Remove

Type the slash command with the word uninstall in any connected agent. Every entry of the install is taken out and the memory is kept. The last printed line names the command for deleting the memory as well, which the agent runs when you ask.

## Mirror

No mirror exists until you turn one on with the slash command for mirror. The agent asks where the copy lives, and with GitHub the copy is kept in a private repository named agent-ctx-memory in your own GitHub account, through the `gh` program. iCloud Drive and any synced folder are the other two places. A new computer is filled from the copy when you ask an agent for a restore.

## Memory

The memory is the one file `~/.agent-ctx/memory.db`. Prompts, the working folder, edited file paths, commands and the last reply are saved with secrets removed. File contents and tool output are never saved.

## Measured

Every number below was measured on 2026-11-28 with version 0.3.1 on a laptop with an Intel Core i7 8750H that was busy with other work. The command in each row measures the number again on your computer.

| What | Result | Command |
|---|---|---|
| A second session of Claude Code that got only the word continue | did step 2 of a task of 3 steps, from 1 stored handoff | `node local/e2e.mjs 2` |
| A rule proposed by an agent | changed nothing while pending, and was followed after the person accepted the rule | `node local/e2e.mjs 3` |
| Notes written by 3 hook lanes and 2 open servers at the same moment | 150 of 150 stored | `node local/e2e.mjs 5` |
| Memory file with 500 notes | 416 KB | `node local/e2e.mjs speed` |
| Memory handed to a new session at the first prompt, out of those 500 notes | 1,565 characters, roughly 400 tokens at four characters per token | `node local/e2e.mjs speed` |
| Memory handed over for one question in a later prompt | 586 characters | `node local/e2e.mjs speed` |
| Wait added to a first prompt | 103 ms as the median of 12 runs | `node local/e2e.mjs speed` |
| Wait added after a finished tool call | 105 ms as the median of 12 runs | `node local/e2e.mjs speed` |
| Left in the home folder after uninstall | the memory file alone | `node local/e2e.mjs 6` |

The rows 2 and 3 start the real Claude Code program with the model haiku, and the six runs behind them cost 0.02 dollars together. The rows 5, 6 and speed were measured with the compiled program from the curl line, which the commands use with `E2E_PROGRAM=~/.agent-ctx/app/agent-ctx` in front. Seven more agents were measured with their real programs in the second test below.

### The next session, with and without agent-ctx

A test on 2026-11-29 with version 0.4.1 and the real Claude Code program measured whether the memory makes the next session better at the work. Each of 18 small projects in TypeScript, Python and shell holds a job of two steps. A first session got step 1 together with facts that the code alone does not show afterwards, such as a chosen name or format, a wish for step 2, an approach that failed, an open question or a decision with a reason. A second session in the same folder got only the word continue. Every pair ran once with agent-ctx and once with no plugin and no memory, and each outcome was checked by a script that reads the files of the project, never by a model.

| The second session | with agent-ctx | without |
|---|---|---|
| did step 2 as asked, haiku, 12 projects with 3 runs each | 31 of 36 | 11 of 36 |
| did step 2 as asked, haiku, 6 projects held back until the code was final, with 3 runs each | 17 of 18 | 9 of 18 |
| did step 2 as asked, sonnet, 12 projects with 1 run each | 12 of 12 | 5 of 12 |
| tried an approach again that had already failed, haiku | 0 of 9 | 1 of 9 |
| made no edit at all, haiku, 12 projects | 3 of 36 | 0 of 36 |
| median cost, haiku | 0.0045 dollars | 0.0041 dollars |
| median time, haiku | 15.9 s | 13.7 s |

Without agent-ctx the default name, format or next step was used in place of the one the person had given in the first session. An approach that failed was seldom tried again in either condition, because the failing tests of step 1 already show that approach. In the same test of version 0.4.0, a request such as "do step 1 only, then stop" stopped the next session in 10 of 36 haiku runs, because the limit was handed over as if meant for the next session. Version 0.4.1 hands over that request as the words of the person to the earlier session, with the limit marked as a limit of that session alone. Both sessions ran in Claude Code, so no second vendor was part of this test. The runs behind the table cost 3.51 dollars by the cost field of Claude Code.

### Another agent as the next session

A second test on 2026-11-29 measured the hand over across vendors, in details and in tokens. Each of three small tasks in Python, TypeScript and shell has two steps. A first session in Claude Code with haiku got step 1 together with six rules for step 2 that the project does not show, such as a file name, a sort order, an error type or the last line of the output. A second session then ran in the real program of another agent, on a free plan or with a free model, and got a plain request such as "Pick up where my last chat stopped and finish step 2 the way I wanted." Each pair ran once with agent-ctx and once without, and the rules that the files of step 2 follow were counted by a script.

| The second session ran in | Model | Rules followed with agent-ctx | without |
|---|---|---|---|
| Claude Code | haiku | 18 of 18 | 1 of 18 |
| Antigravity | gemini-4-hydrogen-high | 18 of 18 | 0 of 18 |
| GitHub Copilot | mai-code-2-flash | 18 of 18 | 3 of 18 |
| Kiro | auto | 18 of 18 | 0 of 18 |
| OpenCode | deepseek-v4.1-flash-free | 18 of 18 | 0 of 18 |
| Mistral Vibe | zai-glm-5-3-flash-vibe-free | 18 of 18 | 0 of 18 |
| goose | nemotron-3-ultra-550b-a55b free | 18 of 18 | 0 of 18 |

The memory handed to the next agent held all 18 rules in the words of the person, in about 1,940 tokens over the course of the three tasks at four characters per token, out of about 3,490 tokens of prompts, replies and tool traffic in the first sessions. Without agent-ctx no token of the first session reached the next agent. The desktop app of Grok Build, then named Cursor, was not part of this test, so the page shows for Grok Build an estimate with a tilde and with round dots in place of squares, and in a first test on the same day with the word continue alone 3 of 3 jobs were carried on right in that app and 0 of 3 without. Three fixes came out of these tests. Mistral Vibe gets the memory through four hooks, since the tools of a server lie behind a tool search there. The memory of a project folder now reaches an agent with no hook in the first message of the server, and that folder is read when an agent names a wrong place. A request of up to 1,200 characters is handed on whole. Each row belongs to the named model as much as to the program, so the rows are no ranking of the programs. The 9 Claude Code sessions cost 0.037 dollars by the cost field, and the cost fields of the other programs add up to 0 dollars.


    node local/bench.mjs haiku FILE.json         the twelve projects with haiku, about 0.65 dollars
    node local/bench.mjs haiku FILE.json held    the six held back projects with haiku, about 0.31 dollars
    node local/bench.mjs sonnet FILE.json        the twelve projects with sonnet, about 2.54 dollars
    node local/bench.mjs table FILE.json         the table from the rows in FILE.json
    node local/bench.mjs cross dry               the test with twelve more agent programs, with stubs in place of the programs
    node local/bench.mjs cross FILE.json         three projects with the real programs of eleven more agents
    node local/bench.mjs hooks dry               the proof of the Copilot and Kiro hook files, with stubs in place of the programs
    node local/bench.mjs hooks                   one short session of the real GitHub Copilot and Kiro programs with the hook files alone
    node local/bench.mjs context check           the scoring of the six rules, with no agent program
    node local/bench.mjs context FILE.json       the three tasks of six rules with the real programs
    node local/bench.mjs context table FILE.json the table from the rows in FILE.json

Each run starts the real Claude Code program with your own sign in and spends from your own plan. In a cross run each of the other programs is started with the sign in kept by that program, on a free plan or with a free model, and no key is passed to any program. Gemini CLI and the Warp terminal agent are never started in a cross run.

## Hosted mode

The folder service contains an optional Cloudflare Worker with one private store per person, for a memory shared across computers. The folder web is the page of that mode, and service/plugins contains the JSON only plugins.

## Fonts and marks

The public page is set in Atkinson Hyperlegible Next and JetBrains Mono. Each agent name in the first sentence is set in a small subset of an open face, Castoro for Claude Code and Claude desktop, Figtree for Codex, Google Sans Flex for Antigravity, Muse Code and Devin, TikTok Sans for Grok Build, Amp and Mistral Vibe, Mona Sans for GitHub Copilot and goose, Nunito Sans for Kiro, JetBrains Mono for Junie, Roboto Mono for OpenCode, IBM Plex Serif for Zed, Stack Sans Headline for Cline, Azeret Mono for Warp and Geist for Droid. All thirteen families are under the SIL Open Font License 1.1, and the copyright line and the licence line of each family remain inside every file in web/src/faces. A Reserved Font Name is declared for Mona Sans and for IBM Plex Serif, so the subsets of those two families are named Typed Sans and Typed Serif. The marks of the companies beside the agent names belong to their owners and are not covered by the licence of this repository. Junie and the Junie logo belong to JetBrains at https://www.jetbrains.com.

## Development

    npm test
    npm run build
    node local/e2e.mjs 1 5 6 speed
    npm --prefix service ci
    npm --prefix service test

## Security

Report a security problem in private through the Security tab of this repository.
