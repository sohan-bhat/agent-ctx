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

## agent-ctx, CLAUDE.md or reading the code again

A third test on 2026-12-05 with version 0.4.7 measured how much finished work a next session gives for the tokens used. Both sessions of every pair ran in the real Claude Code program with the model haiku and the result events name that model claude-haiku-5-5. The twelve projects of the first test were used and each project holds a job of two steps with facts for step 2 that the code alone does not show. In each of three setups a first session did step 1 and a second session in the same folder got the word continue. With agent-ctx the plugin was attached to both sessions and no notes file was named. With CLAUDE.md no plugin was attached and the request of the first session ended with the added sentence "Before you stop, write everything the next agent needs to finish step 2 into CLAUDE.md." and Claude Code loaded that file into the second session with no tool call. For rereading the code no plugin was attached and no notes file was named and the request of the second session started with the added sentence "Read every file of this project first." Every other word of the requests was equal in the three setups. Each project ran 2 times in each setup so each setup has 24 pairs of sessions. A pair counts as one finished task when the check script of that project finds step 2 done as asked and as zero otherwise.

Efficiency is the count of finished tasks divided by the tokens used and is written as finished tasks per 1,000,000 tokens. The tokens used are the input tokens, the cache creation tokens, the cache read tokens and the output tokens of both sessions of a pair. Each count comes from the last result event of a session and is summed over every model named in that event. Tokens per finished task and dollars per finished task are the totals of a setup divided by the finished tasks of that setup and the dollars come from the cost field of the same events.

| Setup | Tasks finished as asked | Tokens per finished task | Dollars per finished task | Median seconds of the second session | Finished tasks per 1,000,000 tokens | Tokens of all 24 pairs |
|---|---|---|---|---|---|---|
| agent-ctx | 22 of 24 | 318,000 | 0.010 | 16.6 | 3.1 | 7,005,545 |
| CLAUDE.md | 24 of 24 | 326,000 | 0.010 | 14.2 | 3.1 | 7,819,519 |
| Rereading the code | 7 of 24 | 988,000 | 0.028 | 15.9 | 1.0 | 6,912,932 |

agent-ctx and CLAUDE.md both gave 3.1 finished tasks per 1,000,000 tokens at 0.010 dollars per finished task and CLAUDE.md finished 24 of 24 tasks against 22 of 24 with agent-ctx. This test therefore shows no gain of agent-ctx over a notes file that the first session writes on request when both sessions run in Claude Code and no second vendor takes part. Rereading the code finished 7 of 24 tasks at 1.0 finished tasks per 1,000,000 tokens because the facts for step 2 are in no file of the project. Both tasks missed with agent-ctx were runs of the project units even though the memory reached the second session through the hook of the plugin in 24 of 24 pairs. In one of those runs the second session made no edit and named the limit of the first request as the reason and in the other run the default name was used with the note that the name in the memory came from an earlier session. With CLAUDE.md the first sessions used 4,267,020 tokens against 3,694,857 tokens with agent-ctx because the notes file had to be written and that file had a median size of 1,977 characters. Cache read tokens were 92.6 percent of all tokens because Claude Code sends the same long start of a request again in every turn and most of each total therefore grows with the count of turns. The median second session used 117,479.5 tokens with agent-ctx, 111,356 tokens with CLAUDE.md and 125,147 tokens after rereading the code. The 24 pairs of a setup cost 0.2104 dollars with agent-ctx, 0.2427 dollars with CLAUDE.md and 0.1941 dollars after rereading the code by the cost field. No CLAUDE.md existed in the two setups without the added sentence about notes and one session before the pairs showed that Claude Code hands CLAUDE.md to the model with no tool call. No pair was run again and all 145 sessions cost 0.6485 dollars together.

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
    node local/bench.mjs source dry              the three setups of the third test, with stubs in place of the program
    node local/bench.mjs source FILE.json        the twelve projects in the three setups with haiku, about 0.65 dollars
    node local/bench.mjs source table FILE.json  the table from the rows in FILE.json

Each run starts the real Claude Code program with your own sign in and spends from your own plan. In a cross run each of the other programs is started with the sign in kept by that program, on a free plan or with a free model, and no key is passed to any program. Gemini CLI and the Warp terminal agent are never started in a cross run.
