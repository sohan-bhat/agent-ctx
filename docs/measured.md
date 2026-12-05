# Measured

Claude Code, Antigravity, GitHub Copilot, Kiro, OpenCode, Mistral Vibe, goose and the desktop app of Grok Build, which was named Cursor until 2026-11-30, were tested with the real programs on 2026-11-29, with the counts below. On 2026-12-01 the real programs of Codex, Gemini CLI, Cline and Droid listed the agent-ctx server from the file written by the install, with no model run, and the new hook files stored a prompt, a tool use and the end of a turn in one real session each of GitHub Copilot and Kiro. The terminal app of Grok Build, Muse Code, Devin, Junie, Zed, Warp, Amp and the Claude desktop app are built from the documents of each vendor and are not yet tested with the real programs.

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

## The next session, with and without agent-ctx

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

## Another agent as the next session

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
