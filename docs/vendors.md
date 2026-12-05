# Sign in by vendor

Cursor was renamed Grok Build on 2026-11-30, as reported on two news pages of The Decoder and of TestingCatalog that were read on that day and are listed under Pages. No change to the folders `.cursor` and `~/.cursor` is named on either page, so as far as is known from the two pages, the Grok Build desktop app, named Cursor until 2026-11-30, has the settings folders of Cursor. The facts read earlier on cursor.com stay as read, and below the first table the terminal app of Grok Build is meant where Grok Build alone is named.

Below is how each agent product signs in to agent-ctx, as published by each vendor on 2026-11-26. The four metadata documents are saved unchanged in service/test/vendors.json, and every row is tested against those documents in service/test/signin.test.ts. PORT stands for any port chosen by the product.

| Product | How the product is identified | Redirect form | Result |
|---|---|---|---|
| Claude Code | Metadata document https://claude.ai/oauth/claude-code-client-metadata under the key claude-code.2026-11-26 | http://localhost:PORT/callback and http://127.0.0.1:PORT/callback | Signed in as Claude Code with the loopback warning, a token with method none and tools loaded in both protocol eras |
| Codex | Metadata document https://chatgpt.com/oauth/codex/client.json under the key codex.2026-11-26 | http://127.0.0.1:PORT/callback and http://localhost:PORT/callback | Signed in as Codex with the loopback warning, a token with method none and tools loaded in both protocol eras. For a callback path not listed in the document, a plain page with the words Invalid redirect URI is shown |
| ChatGPT | Metadata document https://chatgpt.com/oauth/client.json under the key chatgpt.2026-11-26 | https://chatgpt.com/connector_platform_oauth_redirect | Signed in as ChatGPT as published, with a token with method none or with private_key_jwt signed by a key from the document's jwks_uri. A broken assertion results in 401, and tools are loaded in both protocol eras |
| Antigravity | Metadata document https://antigravity.google/oauth/client-metadata.json under the key antigravity.2026-11-26 | https://antigravity.google/oauth-callback | Signed in as Antigravity with a token with method none and tools loaded in both protocol eras |
| Claude apps | Self registration | https://claude.ai/api/mcp/auth_callback | Signed in as Claude |
| Grok Build web and cloud agents | Self registration with both Grok Build callbacks | https://www.cursor.com/agents/mcp/oauth/callback | Signed in as Grok Build |
| Grok Build desktop app | Self registration with both Grok Build callbacks | http://localhost:8787/callback | Signed in as unverified Cursor with the loopback warning, since any app on the computer may be the listener there |
| Grok Build desktop app in older versions | Self registration with cursor://anysphere.cursor-mcp/oauth/callback | cursor://anysphere.cursor-mcp/oauth/callback | Sign in fails. In the sign in library, codes are sent only to https or loopback addresses, so the person sees a plain page with the words Invalid redirect URI. The current Grok Build desktop app has no documented custom scheme |
| VS Code desktop | Self registration | http://127.0.0.1:33418 | Signed in under the word unverified and the registered name, with the loopback warning |
| VS Code web | Self registration | https://vscode.dev/redirect | Signed in as VS Code |
| Gemini CLI | Self registration | http://localhost:PORT/oauth/callback | Signed in under the word unverified and the registered name, with the loopback warning |
| Amp | Self registration | http://localhost:8976/oauth/callback | Signed in under the word unverified and the registered name, with the loopback warning |

From the form on the consent page, the browser may be sent on to the origin of the matched redirect address and to no other place. Every row above falls inside that limit.

## Settings on one computer by vendor

Below is what each vendor published about three more agent products, read on 2026-11-27. The entries written by the installer for these three are built from the facts below alone, and none of the three was tested with the real program. A fact marked third party was found only on a page of another publisher. On a computer, Antigravity is found by one of the folders `~/.gemini/antigravity-cli`, `~/.gemini/antigravity` and `~/.gemini/config`, Grok Build by `~/.grok` and Muse Code by `~/.config/muse`.

| Product | MCP settings for one user | Vendor command for adding a server | How the product is found |
|---|---|---|---|
| Antigravity | `~/.gemini/config/mcp_config.json`, named for the CLI and the IDE, with the path in the app copied through Copy Config File Path. JSON with the key `mcpServers`, and a stdio entry has `command`, `args`, `env` and `cwd`. One workspace has `.agents/mcp_config.json` | None. A server is added in the `/mcp` panel or by an edit of the file | The CLI is the program `agy` at `~/.local/bin/agy`, or in `AppData\Local\agy\bin` on Windows. CLI settings lie in `~/.gemini/antigravity-cli`, conversations in `~/.gemini/antigravity` and shared settings in `~/.gemini/config` |
| Grok Build | `~/.grok/config.toml`, or `$GROK_HOME/config.toml`. TOML with one table `[mcp_servers.NAME]`, and a stdio table has `command`, `args`, `env` and `cwd` | `grok mcp add NAME -- COMMAND ARGS` | The program `grok` is put on PATH by the install script, with no folder named. The settings folder is `~/.grok` |
| Muse Code | `~/.config/muse/settings.json`, JSON that must contain `"schema_version": 1`, with the key `mcp_servers`. A stdio entry has `transport`, `command`, `args` and `env`, and `enabled` and `mode` are allowed in every entry | `muse mcp add` and `muse mcp add-json`, named in the changelog of 1.4.15 with no syntax | The program `muse` is put on PATH by the install script, with no folder named. `~/.local/bin/muse` is a third party fact |

| Product | Hook with text for the model | Variable set by the product | Written by the installer |
|---|---|---|---|
| Antigravity | `SessionStart` and `PreInvocation` in `~/.gemini/config/hooks.json`, with `injectSteps` as the output | None documented, neither for a session nor for a hook | The server entry in `~/.gemini/config/mcp_config.json` and one hook named agent-ctx in `~/.gemini/config/hooks.json` |
| Grok Build | None. Hooks exist in `~/.grok/hooks/*.json`, but the output of every event other than `PreToolUse` is ignored | `GROK_HOOK_EVENT`, `GROK_HOOK_NAME`, `GROK_SESSION_ID` and `GROK_WORKSPACE_ROOT` in every hook process. None documented for a shell command of the agent | The table `[mcp_servers.agent-ctx]` in `~/.grok/config.toml` and no hook |
| Muse Code | None documented in full. 17 events are named, with no hook entry and no input shown | `MUSE_SESSION_ID` and `MUSE_THREAD_ID` in shell commands, monitors and hook commands, and `MUSE_SESSION_ID` in stdio servers | The server entry under `mcp_servers` in `~/.config/muse/settings.json` and no hook |

### Antigravity

`~/.gemini/config/hooks.json` is listed for the app, the CLI and the IDE. Each top level key is the name of one hook, and each event under that name contains a list. Under `PreToolUse` and `PostToolUse` the list contains groups with `matcher` and `hooks`. Under `SessionStart`, `PreInvocation`, `PostInvocation` and `Stop` the list contains the handlers directly. A handler has `type` with the one value `command`, `command` as a shell command and `timeout` in seconds with 30 as the default. The hook written by the installer has the form below, where HOOK stands for the hook command of the installed program.

    {
      "agent-ctx": {
        "PreInvocation": [{ "type": "command", "command": "HOOK --agent antigravity --event PreInvocation" }],
        "PostToolUse": [{ "matcher": "write_to_file|replace_file_content|multi_replace_file_content|run_command", "hooks": [{ "type": "command", "command": "HOOK --agent antigravity --event PostToolUse" }] }],
        "Stop": [{ "type": "command", "command": "HOOK --agent antigravity --event Stop" }]
      }
    }

The input arrives as JSON on stdin. Every event has `conversationId`, `workspacePaths`, `transcriptPath`, `artifactDirectoryPath`, `modelName` and `lastUserInput`. `PreInvocation` has `invocationNum` and `initialNumSteps` as well. `PostToolUse` has `toolCall` with `name` and `args`, `stepIdx` and `error` as well, and `error` is empty after a success. `Stop` has `executionNum`, `terminationReason`, `error` and `fullyIdle` as well. No field contains the name of the event, so the name is written into each command as `--event NAME`. The path of a changed file is taken from `TargetFile` of `write_to_file`, `replace_file_content` and `multi_replace_file_content`, and a command from `CommandLine` of `run_command`.

Text for the model is given on `SessionStart` and on `PreInvocation` through the output below, and `{}` is the output of `PostToolUse`.

    { "injectSteps": [{ "systemMessage": { "systemMessage": "TEXT" } }] }

Nothing is stated about an empty output, a failed command or a timeout, about a size limit, or about whether `PreInvocation` comes once per prompt or before every model call. For that reason `{}` is printed where no text is added, the text is cut at 7,500 characters, and a prompt is stored again only when the words of `lastUserInput` change. At an uninstall the folder `~/.gemini/config` is removed when no file is left there.

### Gemini CLI

Google wrote on 2026-05-19 that requests from Gemini CLI are no longer served from 2026-06-18 for Google AI Pro and Ultra and for free use through Gemini Code Assist for individuals. Gemini CLI stays reachable with paid Gemini API keys and Gemini Enterprise Agent Platform keys, and access under a Gemini Code Assist Standard or Enterprise licence stays unchanged. Antigravity CLI is named as the successor. In Gemini CLI the MCP servers lay inside `~/.gemini/settings.json`, and for Antigravity the servers are read from `~/.gemini/config/mcp_config.json`. So the agent gemini stays in the installer for a home with `~/.gemini/settings.json` or with the program `gemini` in a folder of `PATH`. A Gemini CLI that was installed and never set up has `~/.gemini` with `history`, `tmp` and `projects.json` and no `settings.json`, as seen with version 0.71.1 on 2026-11-30, and is found by the program alone. A home with Antigravity alone has neither sign and gets no Gemini CLI entry, and the three folders of Antigravity are no sign of Gemini CLI.

### Codex

The hook page was read on 2026-12-01, with "Before a non-managed hook can run, Codex requires you to review and trust the exact hook definition." and "If hooks need review at startup, Codex prints a warning that tells you to open `/hooks`." On the same page, "Codex records trust against the hook's current hash, so new or changed hooks are marked for review and skipped until trusted." So after an install that wrote `~/.codex/hooks.json`, and after a later install that changed the program path inside a hook, no agent-ctx hook is run until the person types `/hooks` in a Codex session and trusts each hook. That step is printed in the line before the last line of the install output and is part of step 5 of docs/setup.md. The flag `--dangerously-bypass-hook-trust` is documented for one run, and that flag is used only in the cross run of local/bench.mjs.

### Grok Build

MCP servers from `~/.claude.json`, `.cursor/mcp.json` and project `.mcp.json` files are loaded as well, below `config.toml` in priority, so the table in `~/.grok/config.toml` has priority over an entry of the same name from Claude Code or the Grok Build desktop app. Hook files of Claude Code in `.claude/settings.json` and of the Grok Build desktop app in `.cursor/hooks.json` are read too. A hook of agent-ctx for Claude Code can therefore be started inside Grok Build, and such a run ends with nothing stored when one of the four hook variables is set. Hook input has `hookEventName`, `sessionId`, `cwd` and `workspaceRoot`, and for tool events `toolName` and `toolInput`. No field for the prompt is documented. A settings folder moved with `GROK_HOME` is not found by the installer.

### Muse Code

`mode` has the value `required` as the default and the value `optional`. With a required server that does not start, the whole run ends, so the entry of agent-ctx is written with `"mode": "optional"`. A missing settings file is fine, every command fails with a file that lacks `schema_version`, and a file with another value than 1 is left alone by the installer. In the changelog, plain text printed by a hook at a session start becomes context, and context may also be added on a submitted prompt, but no page has a hook entry or the input, so no hook is written. Claude plugins with hooks can be installed in Muse Code. A hook of agent-ctx for Claude Code can therefore be started inside Muse Code, and such a run ends with nothing stored when `MUSE_SESSION_ID` or `MUSE_THREAD_ID` is set. No date for the beta is given on a vendor page read here.

### Edits in the files of the first eight agents

The entries of agent-ctx are placed in the settings files of Claude Code, the Grok Build desktop app, Codex, Gemini CLI, Antigravity, the Grok Build terminal app, Muse Code and the Claude desktop app through the same text edit as for the twelve later agents, so every byte outside the entries stays as found, numbers and escapes included. In version 0.3.1 each of the JSON files was written new in a standard layout. An entry named `agent-ctx` that is no local command of this program, such as an entry with `url` or with another command, is left alone with one printed line in each of the eight, and for Claude Code no `claude mcp remove` is run for such an entry, which is read from `~/.claude.json`. At a new install over an install of version 0.3.1, the entries of that version are found and changed only where the program path moved, so one entry per agent remains. An install of version 0.3.1 is taken out by a new uninstall as well. With no note of that earlier install in `~/.agent-ctx/made.json`, a key or a hook list that is empty after the uninstall is counted as added by the install, unless that key is in the backup of the file. The key `version` of the Grok Build desktop app and the key `schema_version` of Muse Code are removed at an uninstall only when the key was added by the install. At a later install with no earlier note, such as after a move of the program, only the keys and hook lists with nothing but entries of agent-ctx inside are added to the note, and the rest is settled by the backup or by the rule of 0.3.1. A hook of agent-ctx is found by the form of the hook command, in every form written by this program or by 0.3.1, whatever the program path. A file of Codex or of the Grok Build terminal app with `mcp_servers` as one value at the top level is left alone, every new text of a TOML file is read again with the strict reader before the write, and at an uninstall a file that was broken by an earlier install through a table after such a value is put back from the backup.

## Twelve more agents on one computer

Below is what each vendor published about twelve more agent products, read on 2026-11-28. The entries written by the installer for these twelve are built from the facts below alone, and on 2026-11-28 none of the twelve had been tested with the real program. Since then GitHub Copilot, Kiro, OpenCode, Mistral Vibe and goose were tested with the real programs, and on 2026-12-01 the real programs of Cline and Droid listed the agent-ctx server from the file written by the install. No fact below was found only on a page of another publisher. Each product is found by the settings folder named in the first table, and a folder moved with a variable such as `COPILOT_HOME`, `VIBE_HOME` or `XDG_CONFIG_HOME` is not found by the installer. Seven of the twelve are also found by the program, as written under Found by the program, and Warp has two rows, since the desktop app and the terminal agent have separate files.

| Product | MCP settings for one user | Vendor command for adding a server | How the product is found |
|---|---|---|---|
| GitHub Copilot | `~/.copilot/mcp-config.json`, one file for Copilot CLI and for GitHub Copilot in Visual Studio Code. JSON with the key `mcpServers`, and a local entry has `type`, `command`, `args`, `env` and `tools`. The type is `local` on the GitHub page and `stdio` on the Visual Studio Code page | `copilot mcp add NAME -- COMMAND ARGS` | The folder `~/.copilot`. The program `copilot` comes from npm, Homebrew or an install script, with no folder named |
| Devin | `~/.config/devin/mcp_config.json`, or `%APPDATA%\devin\mcp_config.json` on Windows, for Devin CLI and for Devin Local inside Devin Desktop, the former Windsurf. JSON with the key `mcpServers`, and a stdio entry has `command`, `args`, `env` and `disabled` | `devin mcp add -s user NAME -- COMMAND ARGS` | The folder `~/.config/devin`, or `%APPDATA%\devin` on Windows, or the program `devin` |
| Kiro | `~/.kiro/settings/mcp.json`, shared by Kiro IDE and Kiro CLI. JSON with the key `mcpServers`, and a local entry has `command`, `args`, `env`, `disabled`, `autoApprove` and `disabledTools`. A top level `identityProvider` block may lie beside the servers | `kiro-cli mcp add --name NAME --scope global --command COMMAND --args ARGS` | The folder `~/.kiro` or the program `kiro-cli` |
| Junie | `~/.junie/mcp/mcp.json`, for Junie CLI and the Junie IDE plugin. JSON with the key `mcpServers`, and a local entry has `command`, `args`, `env` and `timeout` | None for a terminal. A server is added on the `/mcp` screen or by an edit of the file | The folder `~/.junie` or the program `junie` |
| OpenCode | `~/.config/opencode/opencode.json` or `opencode.jsonc`, JSON in which comments and trailing commas are allowed. In version 2 the servers lie under `mcp.servers`, and a local entry has `type` with the value `local` and `command` as one list of the program and the arguments. In version 1 the server names lie directly under `mcp`, and a local entry has `type`, `command`, `environment`, `enabled` and `timeout` | `opencode mcp add NAME --global -- COMMAND ARGS` in version 2. In version 1 the person is guided through each value of `opencode mcp add`, and no flag for a command is named | The folder `~/.config/opencode`, or the program `opencode` in a folder of `PATH` or at `~/.opencode/bin/opencode` |
| Zed | `~/.config/zed/settings.json` on macOS and Linux and `%APPDATA%\Zed\settings.json` on Windows, JSON with `//` comments and every other setting of the editor. The servers lie under `context_servers`, and a local entry has `command`, `args` and `env` | None. A server is added in the settings of the editor or by an edit of the file | The folder `~/.config/zed`, or `%APPDATA%\Zed` on Windows |
| Cline | `~/.cline/data/settings/cline_mcp_settings.json`. JSON with the key `mcpServers`, and a local entry has `command`, `args`, `env`, `disabled` and `autoApprove` | `cline mcp add NAME --yes -- COMMAND ARGS` | The folder `~/.cline`, named for the IDE extension, the CLI and the SDK alike, or the program `cline` |
| Warp desktop app | `~/.warp/.mcp.json`. JSON with the key `mcpServers`, and a local entry has `command`, `args` and `env`. A server in this file is started by default | None for a terminal. The same file is written through the skill `/agent-add-mcp` inside Warp | The folder `~/.warp` with any content other than `tui`, or the data folder of the app |
| Warp terminal agent | `~/.warp_cli/.mcp.json` on macOS, in the format of the desktop app. No file is named for Linux or Windows, and no file inside a project is read | None on the pages read | The install folder `~/.warp/tui`, the settings folder `~/.warp_cli` on macOS or `~/.config/warp-terminal/cli` on Linux, or the program `warp` |
| goose | `~/.config/goose/config.yaml` on macOS and Linux and `%APPDATA%\Block\goose\config\config.yaml` on Windows. YAML with the key `extensions`, and a stdio entry has `type`, `name`, `enabled`, `cmd`, `args`, `env_keys`, `envs` and `timeout` | None on the pages read | The folder of the settings file |
| Amp | `~/.config/amp/settings.json` or `settings.jsonc`, with every other setting of Amp. The servers lie under the one top level key `amp.mcpServers`, and a local entry has `command`, `args` and `env` | `amp mcp add NAME -- COMMAND ARGS` | The folder `~/.config/amp` |
| Droid | `~/.factory/mcp.json`. JSON with the key `mcpServers`, and a stdio entry has `type`, `command`, `args`, `env` and `disabled` | `droid mcp add NAME "COMMAND ARGS" --type stdio`, with the whole command in one quoted word | The folder `~/.factory` or the program `droid` |
| Mistral Vibe | `~/.vibe/config.toml`. TOML with one `[[mcp_servers]]` table per server, and a stdio table has `name`, `transport`, `command`, `args` and `env` | `vibe mcp add NAME --transport stdio --command COMMAND --arg ARG`, with `--arg` once per argument | The folder `~/.vibe` or the program `vibe` |

| Product | Hook with text for the model | Variable set by the product | Written by the installer |
|---|---|---|---|
| GitHub Copilot | `sessionStart` and `postToolUse` in a file of `~/.copilot/hooks`, with `additionalContext` as the output. The output of `userPromptSubmitted` is dropped | None documented | The server entry in `~/.copilot/mcp-config.json` and the own hook file `~/.copilot/hooks/agent-ctx.json` |
| Devin | `UserPromptSubmit`, `SessionStart` and `PostToolUse` under `hooks` in `~/.config/devin/config.json`, with `hookSpecificOutput.additionalContext` as the output | `DEVIN_PROJECT_DIR` in every hook process | The server entry in `~/.config/devin/mcp_config.json` and the agent-ctx hooks in `~/.config/devin/config.json` |
| Kiro | `SessionStart` and `UserPromptSubmit` in a file of `~/.kiro/hooks`, documented for Kiro CLI V3, with plain stdout as the output | `USER_PROMPT` in a shell hook on a submitted prompt | The server entry in `~/.kiro/settings/mcp.json` and the own hook file `~/.kiro/hooks/agent-ctx.json` |
| Junie | `UserPromptSubmit` under `hooks` in `~/.junie/config.json`, in the Early Access Program, with `additionalContext` or plain stdout as the output | None documented | The server entry in `~/.junie/mcp/mcp.json` and no hook |
| OpenCode | None as a shell command. A plugin is a code file in `~/.config/opencode/plugins` | None documented | The server entry under `mcp` for version 1 or under `mcp.servers` for version 2, and no hook |
| Zed | None documented | None documented | The server entry under `context_servers` and no hook |
| Cline | None with text for the model. Hook files lie in `~/.cline/hooks` for the CLI, and `PreToolUse` with the output `cancel` and `errorMessage` is the one event with a published form. A plugin is a code file with hook functions inside | None documented | The server entry in `~/.cline/data/settings/cline_mcp_settings.json` and no hook |
| Warp desktop app | None documented | None documented | The server entry in `~/.warp/.mcp.json` and no hook, only when the desktop app is found |
| Warp terminal agent | None documented | None documented | The server entry in `~/.warp_cli/.mcp.json` on macOS and no hook, only when the terminal agent is found. On Linux and Windows nothing is written, and one printed line contains the entry to add by hand |
| goose | None. Hooks exist inside plugins, and most events are observed only | None documented | The block `agent-ctx` under `extensions` and no hook |
| Amp | None as a shell command. A plugin is a code file in `~/.config/amp/plugins` | None documented | The server entry under `amp.mcpServers` and no hook |
| Droid | `UserPromptSubmit` and `SessionStart` in `~/.factory/hooks.json`, with plain stdout or `hookSpecificOutput.additionalContext` as the output | `FACTORY_PROJECT_DIR`, `DROID_PROJECT_DIR` and `CLAUDE_PROJECT_DIR` in every hook process | The server entry in `~/.factory/mcp.json` and the agent-ctx hooks in `~/.factory/hooks.json` |
| Mistral Vibe | `session_start` and `pre_agent` in `~/.vibe/hooks.toml`, with `hook_specific_output.additional_context` as the output | None documented | One `[[mcp_servers]]` table with the name `agent-ctx` in `~/.vibe/config.toml` and four `[[hooks]]` tables in `~/.vibe/hooks.toml` |

Seven of the twelve get a plain entry with the name `agent-ctx` under `mcpServers` in strict JSON, with the fields below, where PROGRAM stands for the installed program. No vendor of the seven states that comments are allowed in the file, so a file that is not strict JSON is left alone with one printed line. The entry is placed by a text edit, so every byte outside the entry stays as found. For all twelve, the new text is read once more before the write, and a text that is not the old settings plus the one entry is not written. In an entry that is already there, only the values of `command` and `args` are changed, so a person who turned the server off or changed the approved tools keeps that choice, and a comment inside the entry stays.

For all twenty agents, a settings file is left alone with one printed line when the file holds bytes outside UTF-8, is larger than 4 MB, is nested too deep, is read only for the account or has a second name on the disk as a hard link. A file that is not valid by the strict rules of the format is left alone as well. For all twenty, an entry named `agent-ctx` that is no local command of this program, such as an entry with `url`, is never replaced and never removed, and at an install and at an uninstall one line is printed about a connection named `agent-ctx` to another place in the file. An empty file takes the entry, as does a servers key with the value `null`, and a byte order mark at the start of a JSON file stays in place.

With `uninstall`, a file comes back byte for byte from the backup when the file, apart from the entry, is still what the install made. In every other case the entry is removed together with each key and each hook list that the install added and that is empty at that time. Those keys and lists are noted at the install in `~/.agent-ctx/made.json`, outside the settings file, so a key that the person had before the install stays, empty or not, and a key with a comment inside stays as well. A comment between the entry and the next comma stays. A file is deleted only when the install made that file and nothing else is in the file.

    GitHub Copilot  { "type": "local", "command": "PROGRAM", "args": ["mcp", "--agent", "copilot"], "tools": ["*"] }
    Devin           { "command": "PROGRAM", "args": ["mcp", "--agent", "devin"] }
    Kiro            { "command": "PROGRAM", "args": ["mcp", "--agent", "kiro"], "disabled": false }
    Junie           { "command": "PROGRAM", "args": ["mcp", "--agent", "junie"] }
    Cline           { "command": "PROGRAM", "args": ["mcp", "--agent", "cline"], "disabled": false, "autoApprove": [] }
    Warp            { "command": "PROGRAM", "args": ["mcp", "--agent", "warp"] }
    Droid           { "type": "stdio", "command": "PROGRAM", "args": ["mcp", "--agent", "droid"], "disabled": false }

### Found by the program

A product that was installed and never started may have no settings folder yet. The install scripts of OpenCode, Droid, Devin, Kiro, Mistral Vibe and Junie were read on 2026-12-01, and the settings folder of the product is created in none of the six, apart from `~/.junie/logs` for an upgrade log of Junie. After `npm i -g cline` no folder `~/.cline` exists, and Gemini CLI has no `settings.json` before the first setup. So Gemini CLI, Devin, Kiro, Junie, OpenCode, Cline, Droid and Mistral Vibe are also found by the program `gemini`, `devin`, `kiro-cli`, `junie`, `opencode`, `cline`, `droid` or `vibe`, under the rules of the OpenCode search. Only absolute folders of `PATH` are searched, the file must be executable, and no program is started. A folder made by the install for such a product is removed again at an uninstall when no file is left in that folder.

For ten products the program is no sign. Wrappers named `codex`, `claude`, `amp`, `grok`, `muse` and `agy` are placed in a folder of `PATH` by the terminal app cmux with no agent behind the name, as seen on a Mac on 2026-12-01. `copilot` is also the program of AWS Copilot, `goose` of a database migration tool and `zed` of the ZFS event daemon, and `agent` is the program of both Grok Build products. The settings folder of the Grok Build terminal app exists after the install in any case, since the program lies in `~/.grok/bin`.

### GitHub Copilot

A type of `stdio` written by Visual Studio Code stays as found, since both spellings are named for the same file. The hook page was read again on 2026-11-30. A user hook file is any `*.json` file in `~/.copilot/hooks`, with `"version": 1` and a `hooks` object, and the hooks of every source are run for the same event. A command hook has `type`, `bash` for macOS and Linux, `powershell` for Windows and `timeoutSec`, with 30 seconds as the default. With an event name in camel case, the input on stdin has `sessionId`, `timestamp` and `cwd` and no name of the event, so the name is written into each command as `--event NAME`. `userPromptSubmitted` has `prompt`, and the output of that event is dropped for a command hook. `postToolUse` has `toolName`, `toolArgs` and `toolResult`, and text for the model is taken there as `{ "additionalContext": "TEXT" }`, placed after the tool result on the same turn. `agentStop` has `transcriptPath`, `stopReason` and `stop_hook_active`, and no field of the last reply. Of the tool inputs only the input of `bash` is shown, with `toolArgs.command`, so commands of `bash` and `powershell` are stored and edited files are not. The hook file written by the installer has the form below, where HOOK stands for the hook command of the installed program, and on Windows each command is a `powershell` field with `&` in front.

    {
      "version": 1,
      "hooks": {
        "userPromptSubmitted": [{ "type": "command", "bash": "HOOK --agent copilot --event userPromptSubmitted", "timeoutSec": 5 }],
        "postToolUse": [{ "type": "command", "bash": "HOOK --agent copilot --event postToolUse", "timeoutSec": 5 }],
        "agentStop": [{ "type": "command", "bash": "HOOK --agent copilot --event agentStop", "timeoutSec": 5 }]
      }
    }

Since the output of a submitted prompt is dropped, the prompt is stored on `userPromptSubmitted`, and the memory for that prompt arrives with the first `postToolUse` that follows, as in the Grok Build desktop app. `postToolUse` has no matcher, so the memory arrives after a tool of any kind. `sessionStart` has `additionalContext` as an output as well, but the sources there are `startup`, `resume` and `new`, and text from agent-ctx is given at a session start only after a clear or a compaction, so no `sessionStart` hook is written. No variable of a session is documented. A file named `agent-ctx.json` with a hook of another program is left alone with one printed line, and at an uninstall the file is removed, together with the folder `~/.copilot/hooks` when that folder was made by the install.

The hook page was read once more on 2026-12-01. Hooks of the policy, of the user, of the project and of plugins are loaded in that order and combined, and the project place is any `*.json` file in `.github/hooks` at the root of the repository. On the same page a failed hook, with an exit code other than 0 and 2 or with a timeout, is logged and skipped for most events. A file with a structural error is skipped whole, and for each skipped file or entry the line `! Invalid hook configuration in FILE: REASON` is printed when the repository hooks are loaded. So in the hooks proof of local/bench.mjs the hook file of the installer lies in `.github/hooks/agent-ctx.json` of a temp repository, with `AGENT_CTX_HOME` set inside each command.

### Devin

The hooks written by the installer have the form below under `hooks` in `config.json`, where HOOK stands for the hook command of the installed program.

    {
      "hooks": {
        "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "HOOK --agent devin" }] }],
        "PostToolUse": [{ "matcher": "^exec$", "hooks": [{ "type": "command", "command": "HOOK --agent devin" }] }],
        "Stop": [{ "hooks": [{ "type": "command", "command": "HOOK --agent devin" }] }]
      }
    }

The input arrives as JSON on stdin with `hook_event_name`, `session_id` and `prompt_id`. `UserPromptSubmit` has `prompt`, `PostToolUse` has `tool_name`, `tool_input` and `tool_response`, and `Stop` has `stop_hook_active` alone. No field contains the working folder, so the folder is taken from `DEVIN_PROJECT_DIR`, and a run without that variable ends with nothing stored. Of all tools, only `exec` has a documented input, with `command`, so commands are stored and edited files are not. The last reply is not part of any input. Text for the model is printed in the JSON form with `hookSpecificOutput.hookEventName` and `additionalContext`, since plain stdout is not documented.

By default, MCP servers and hooks from the Claude Code files `~/.claude.json` and `~/.claude/settings.json` are loaded in Devin as well, and both files contain agent-ctx after the curl install line. On the Devin page, hooks "are collected from all sources and all run", so the Claude Code hook of agent-ctx is started inside Devin as well. Such a run ends with nothing stored and nothing printed when `DEVIN_PROJECT_DIR` is set, so one prompt is counted once, under the name devin. On the same page, server entries "are merged by name" across the settings levels, and a tool is named `mcp__SERVER__TOOL`, so the entry in `mcp_config.json` has the name `agent-ctx` of the Claude Code entry, and two servers of one name have no place in that naming. Whether an entry from a Claude Code file is merged in the same way, and which of the two entries has priority, is stated on no page, so calls from Devin may arrive under the name claude-code. After the npx install line the plugin of Claude Code is used, and plugins are named on no page as a source for Devin.

### Kiro

The hook pages were read again on 2026-11-30. A global hook file is any `.json` file in `~/.kiro/hooks`, loaded by Kiro CLI V3 in every workspace beside the hooks of the workspace, and the IDE is documented for hooks inside a project. A file has `"version": "v1"` and a list `hooks`, each with `name`, `trigger`, an optional `matcher`, an `action` with `type` and `command`, and `timeout` in seconds with 60 as the default. The example of the prompt input was empty in the Markdown form of the page, and in the CLI tab of the HTML page the same example has `hook_event_name`, `cwd`, `session_id` and `prompt`. On the page of examples the prompt is read with `jq -r '.prompt'` from that input as well, so the prompt is taken from `prompt`. `USER_PROMPT` is still not on the list of session signs, since the name is too general. On `SessionStart` and `UserPromptSubmit`, stdout with exit 0 is added to the context, and with a JSON block decision in that stdout the prompt is rejected in Kiro CLI 3.7 or later, so a text with `{` as the first character and `}` as the last is printed in the JSON form of Droid instead. `Stop` has `hook_event_name`, `cwd` and `session_id` and no text of the last reply. `PostToolUse` has `tool_name`, `tool_input` and `tool_response`, and only the input of `read_file` is shown, with `path`. The path of a file written through `fs_write`, `fs_append` or `str_replace` is taken from the same field `tool_input.path`, nothing is stored when that field is absent, and commands are not stored, since no input of `execute_bash` is shown. The matcher `write` is the tag of the write tools. In Kiro CLI 3.6 or later an output above 3,000 characters is saved to a file, and the agent gets the first part with the path of that file. The hook file written by the installer has the form below.

    {
      "version": "v1",
      "hooks": [
        { "name": "agent-ctx", "trigger": "UserPromptSubmit", "action": { "type": "command", "command": "HOOK --agent kiro" }, "timeout": 5 },
        { "name": "agent-ctx-tool", "trigger": "PostToolUse", "matcher": "write", "action": { "type": "command", "command": "HOOK --agent kiro" }, "timeout": 5 },
        { "name": "agent-ctx-stop", "trigger": "Stop", "action": { "type": "command", "command": "HOOK --agent kiro" }, "timeout": 5 }
      ]
    }

The memory arrives with each prompt as plain stdout, so no `SessionStart` hook is written. A file named `agent-ctx.json` with a hook of another program is left alone with one printed line, and at an uninstall the file is removed, together with the folder `~/.kiro/hooks` when that folder was made by the install.

The hook page was read once more on 2026-12-01, with "Project Hook configurations are JSON files stored in `.kiro/hooks/`." and "Global and workspace Hooks run alongside each other." The workspace place is `.kiro/hooks` in the project root, in the format of IDE 1.0 and CLI V3. On the troubleshooting page nothing is stated about the words shown for a failed hook, apart from "Review STDERR output for error messages". So in the hooks proof of local/bench.mjs the hook file of the installer lies in `.kiro/hooks/agent-ctx.json` of a temp project, with `AGENT_CTX_HOME` set inside each command.

### Junie

Hooks are part of the Early Access Program, so no hook is written. For a later version, the place of a hook is the `hooks` object in `~/.junie/config.json` in the nested form of Claude Code, with `UserPromptSubmit`, `PostToolUse` and `Stop`. The stdin has `hook_event_name`, `session_id`, `cwd` and `project_path`, and the prompt hook has `prompt`. On `UserPromptSubmit`, `additionalContext` or plain stdout is put in front of the prompt. Servers in `~/.jetbrains/mcp/mcp.json` are shared with the agents of JetBrains Air, and that file is not written.

### OpenCode

The pages of both versions were read again on 2026-11-30, and the pages of version 1 lie under https://opencode.ai/v1/docs in the table below. In version 2 a server name directly under `mcp` is not read, `disabled` is used in place of `enabled`, and a local entry may also have `cwd`, `codemode`, `protocol` and `pool`. In version 1 a local entry lies directly under `mcp`, as in the cross bench of 2026-11-29 with OpenCode 1.19.6, where 18 of 18 details were carried through such an entry. On the command page of version 1, `--version` and `-v` are named for the version number, and the output of OpenCode 1.19.6 is the one line `1.19.6`. In the help of `opencode mcp add` on that version, `--url`, `--env` and `--header` are the only options, with no `--global` and no command form.

So the program `opencode` found first on PATH, or else `~/.opencode/bin/opencode`, is started with `--version`, a wait of 5 seconds and no shell, and the major version is taken from the one line in the form of a version. For version 1 the entry `{ "type": "local", "command": ["PROGRAM", "mcp", "--agent", "opencode"], "enabled": true }` is placed under `mcp`, and for version 2 the entry `{ "type": "local", "command": ["PROGRAM", "mcp", "--agent", "opencode"] }` under `mcp.servers`, both through the text edit in which every other byte and every comment stay as found. With no version known, the entry of version 2 is written only into a file that already has an object under `mcp.servers`, and in every other case nothing is written and one printed line contains the JSON entry of each version to add by hand. The vendor command `opencode mcp add agent-ctx --global -- PROGRAM mcp --agent opencode` is printed only for version 2, where that form is documented. Two settings files side by side are left alone. At an uninstall the entry is removed from both places, whatever the version.

### Zed and Amp

Both settings files may contain comments and every other setting of the product, so the entry is placed by a text edit, and every byte outside the entry stays as found. A missing key `context_servers` or `amp.mcpServers` is added with the entry. The key is removed again with the entry when the key was added by the install, and a key from before the install stays as an empty object. The Zed entry has `command`, `args` and `"env": {}`, and the Amp entry has `command` and `args`. With both `settings.json` and `settings.jsonc` in the Amp folder, which file is read is stated on no page, so both are left alone.

### Warp

The pages of both Warp products were read again on 2026-12-01, and a separate MCP file is read for each product. For the desktop app the global file is `~/.warp/.mcp.json`, with no system named beside that path. For the terminal agent the configuration page has "on macOS, the file is `~/.warp_cli/.mcp.json`" and "Project-scoped MCP config files in repositories are not detected." The settings file of the terminal agent is `~/.warp_cli/settings.toml` on macOS and `~/.config/warp-terminal/cli/settings.toml` on Linux, and no MCP file is named for Linux or Windows. So on Linux and Windows nothing is written for the terminal agent, and one printed line contains the entry to add by hand. On the page about uninstalling, `~/.warp/.mcp.json` is listed as MCP config shared with other Warp agent surfaces, which differs from the configuration page, and the configuration page is taken as the rule for the terminal agent.

The terminal agent is started with the program `warp` and is installed into `~/.warp/tui` on macOS and Linux and into `%LOCALAPPDATA%\Warp\tui` on Windows, with a link at `~/.local/bin/warp`. So the terminal agent is found by the install folder, by the settings folder or by the program `warp` in a folder of `PATH`. The desktop app is found by the folder `~/.warp` with any content other than `tui` and the Finder file `.DS_Store`, or by a data folder from the page about uninstalling, which is `~/Library/Group Containers/2BBY89MBSN.dev.warp` on macOS, `~/.local/state/warp-terminal` or `~/.local/share/warp-terminal` on Linux and `%LOCALAPPDATA%\warp\Warp` or `%APPDATA%\warp\Warp` on Windows. An entry is written only for a product that is found, both entries have the same form, and both are removed at an uninstall, together with the folder `~/.warp_cli` when that folder was made by the install.

Servers from `~/.claude.json`, `~/.codex/config.toml` and `~/.agents/.mcp.json` are found by the desktop app as well and are started only after the person turns on Auto-spawn servers from third-party agents. With that switch on, the agent-ctx entries of Claude Code and Codex are started inside the desktop app too, and how one server name in two files is treated is stated on no page.

### Cline

The pages were read again on 2026-12-01. On the CLI reference the flag `--hooks-dir` is a "Directory path to additional hooks for runtime hook injection" with the default `~/.cline/hooks`, the variable `CLINE_HOOKS_DIR` is an "Additional hooks directory", and the command `cline hook` has the text "Handle a hook payload from stdin." `hooks` is one target of `cline config`. The page about hooks consists of the one sentence "See details under SDK Plugins page.", and on that page a hook is a function inside a plugin file, such as `beforeRun`, `afterTool` or `onEvent`. So no hook is written for Cline.

### Cline hooks for a later version

The one hook file with a published form is `PreToolUse.sh`, on the page about `.clineignore`. For the CLI the file lies in `.cline/hooks` of a project, in `~/.cline/hooks` or in a folder given with `--hooks-dir`. For the IDE extension the file lies in `.clinerules/hooks`, has the name of the event with no ending, a shebang line and the executable bit. The input arrives as JSON on stdin, with `tool_call.name` and `tool_call.input` in the CLI, `preToolUse.toolName` and `preToolUse.parameters` in the extension and `workspaceRoots` in both. The output is JSON on stdout with `cancel` and `errorMessage`. Hooks are off in the CLI under `--yolo`, and a line of the type `hook_event` with `hookEventName`, `agentId` and `taskId` is part of the JSON output of a run. No event for a submitted prompt, no event after a tool and no output with text for the model has a published form, so a Cline hook is written only after those three forms are published.

### goose

The block written by the installer has the form of the stdio example of the vendor, with the key `agent-ctx` and below that key the lines `type: stdio`, `name: agent-ctx`, `enabled: true`, `cmd: "PROGRAM"`, `args: ["mcp", "--agent", "goose"]`, `env_keys: []`, `envs: {}` and `timeout: 300`. The block is added by a text edit at the end of the `extensions` block, or with a new `extensions` key at the end of a file without that key. An empty value of `extensions`, written as `{}`, `null` or `~`, is replaced by the block, and a document start mark in the first row stays. After the last extension is removed, an `extensions` key from before the install stays with the value `{}`, and a key that was added by the install is removed. A value on the row below a key, such as `description:` with an indented text on the next row, is read as the value of that key. A row of spaces or a tab inside a block text is part of the text when the row is longer than the indent of the text. A file that is not valid by the strict rules of YAML is left alone, such as a value with `%` or `@` as the first character, an unknown escape in a quoted text, an alias with no anchor and a comment inside a text over several rows. A file with another layout, such as a JSON object, a list under `extensions`, an anchor on `extensions` or a tab as indent, is left alone. The libyaml reader inside goose reads the first row of a file with a byte order mark one column to the right, so such a file is edited only when the first row is a comment or the lone key `extensions`, and is left alone in every other case. A block saved again by the goose program in another form, with a plain `cmd` and one argument per line, is read as the same entry.

### Droid

`~/.factory/hooks.json` has the event names at the top level, with the nested groups of Claude Code below each name. The hooks written by the installer have the form below.

    {
      "UserPromptSubmit": [{ "hooks": [{ "type": "command", "command": "HOOK --agent droid" }] }],
      "PostToolUse": [{ "matcher": "Create|Edit|Execute", "hooks": [{ "type": "command", "command": "HOOK --agent droid" }] }],
      "Stop": [{ "hooks": [{ "type": "command", "command": "HOOK --agent droid" }] }]
    }

The input arrives as JSON on stdin with `session_id`, `transcript_path`, `cwd`, `permission_mode` and `hook_event_name`. `UserPromptSubmit` has `prompt`, `PostToolUse` has `tool_name`, `tool_input` and `tool_response`, and `Stop` has no text of the last reply. The path of a changed file is taken from `file_path` of `Create` and `Edit`, and a command from `command` of `Execute`. Plain stdout with exit 0 is added as context on `UserPromptSubmit`, and a text with `{` as the first character and `}` as the last is printed in the JSON form instead, because such a text is read as JSON by Droid.

Under two rules of Droid, hooks of the person would be turned off by a new entry, so the hook file is left alone in both cases with one printed line. The same event in `settings.json` of the same folder is replaced by an event in `hooks.json`, and the older file `hooks/hooks.json` is read only while `hooks.json` is absent. Comments and a byte order mark are accepted by Droid in `hooks.json`, so the hooks are placed by a text edit that keeps every other byte of the file. The same text edit is used for `config.json` of Devin. Claude plugins can be installed in Droid, so a hook of agent-ctx for Claude Code can be started inside Droid, and such a run ends with nothing stored when `FACTORY_PROJECT_DIR` or `DROID_PROJECT_DIR` is set.

### Mistral Vibe

The table written by the installer has the form below and is added at the end of the file, as on the vendor page. An empty list at the root, `mcp_servers = []`, is what Vibe writes after the last server is removed, and a table after such a line is not valid TOML. So the entry is written into the brackets of that line as one inline table. In a list at the root with servers as inline tables, the entry is added as one more inline table at the end of the list, and at an uninstall that table is taken out with one comma, while a comment next to the table stays. A list at the root with an item of another kind, a plain table `[mcp_servers]` and a file that is not valid by the strict rules of TOML are left alone, such as a key or a table that appears twice, a number with a leading zero, a time without seconds, a trailing comma in an inline table, the escape `\e` and a control byte in a string. A table of the installer that Vibe saved again with one argument per row is read as the same entry.

    [[mcp_servers]]
    name = "agent-ctx"
    transport = "stdio"
    command = "PROGRAM"
    args = ["mcp", "--agent", "vibe"]

A hook is one `[[hooks]]` table in `~/.vibe/hooks.toml` with `name`, `type` and `command`. The installer writes four such tables, `agent-ctx` for `pre_agent`, `agent-ctx-start` for `session_start`, `agent-ctx-tool` for `post_tool` and `agent-ctx-reply` for `post_agent`, since in the real program of 2026-11-29 the tools of a server lie behind a tool search and the instructions of a server are not shown to the model, so the memory reaches the model through the `pre_agent` hook alone. The stdin has `session_id`, `parent_session_id`, `transcript_path`, `cwd` and `hook_event_name`. The type `pre_agent` has `prompt` and comes once per turn, and `post_agent` has `response_text`. Text for the model is returned on `pre_agent` and `session_start` as `{ "hook_specific_output": { "additional_context": "TEXT" } }`, and any other text on stdout counts as a failed hook. In the real program the value of `hook_event_name` equals the type of the hook, `post_tool` has `tool_name` such as `file_system.write_file` or `file_system.bash`, `tool_input` and `tool_status`, and `session_start` has `source` and `model`.

## Slash commands by vendor

Below is what each vendor published about slash commands from files and about the prompts of an MCP server as slash commands, read on 2026-12-01. The words are status, memory, rules, continue, save, mirror and uninstall, and the tables give the form for status. Each sentence of a vendor page is set as code, word for word and with the backticks and the bold marks of the page left out. One place is written per agent, and where no vendor page names a place or a typed form, nothing is written and that fact is in the cell. `~/.agents/skills` is named as a user folder on the vendor pages of eleven agents in the table, so one set of seven skills there is shared by those agents and is removed when the last of those agents is disconnected. Each skill file has `name`, `description` and `disable-model-invocation: true` in the frontmatter, and the key `disable-model-invocation` is documented by Anthropic, xAI, GitHub, Factory and Mistral AI.

| Product | Written by the installer | Typed for status | Sentence on the vendor page |
|---|---|---|---|
| Claude Code after the npx line | `commands/status.md` inside the plugin | `/agent-ctx:status` | `Save a command at commands/<file>.md and it becomes /<plugin>:<file>.` |
| Claude Code after the curl line | `~/.claude/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `.claude/skills/deploy-staging/SKILL.md → /deploy-staging, or /deploy with name: deploy` |
| The Grok Build desktop app | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Type / followed by the skill name in chat to run it (e.g., /write-tests)` |
| Codex | `~/.agents/skills/agent-ctx-status/SKILL.md` | `$agent-ctx-status` | `In Codex CLI or the IDE extension, run /skills or type $ to mention a skill.` |
| Gemini CLI | `~/.gemini/commands/agent-ctx/status.toml` | `/agent-ctx:status` | `A file at <project>/.gemini/commands/git/commit.toml becomes the namespaced command /git:commit.` |
| Antigravity | `~/.gemini/config/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Type /<skill-name> in the message box to explicitly invoke a skill.` |
| The Grok Build terminal app | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Any user-invocable skill can also appear as a slash command, for example /<skill-name>.` |
| Muse Code | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `In an interactive session, invoke a skill with its slash shortcut.` |
| GitHub Copilot | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `To tell Copilot to use a specific skill, include the skill name in your prompt, preceded by a forward slash.` |
| Devin | `~/.config/devin/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Users can invoke skills with /skill-name in the chat.` |
| Kiro | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Type / followed by the skill name to invoke it directly.` |
| Junie | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `every enabled skill is advertised as a /<skill-name> command.` |
| OpenCode | `~/.config/opencode/commands/agent-ctx-status.md` | `/agent-ctx-status` | `Put global commands in ~/.config/opencode/commands/ and project commands in .opencode/commands/ .` |
| Zed | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Slash command: type / in the message editor and select a skill by name` |
| Cline | `~/.cline/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Select the skill command you want to run (for example, /aws-deploy).` |
| Warp | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `If you know the skill name, invoke /deploy or /add-feature-flag directly.` |
| goose | No file | `/prompt status` | `/prompt <n> [--info] [key=value...] - Get prompt info or execute a prompt` |
| Amp | No file | No slash form | `You do not need a slash command or any special syntax.` |
| Droid | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `A valid enabled skill with user-invocable enabled appears as /skill-name.` |
| Mistral Vibe | `~/.agents/skills/agent-ctx-status/SKILL.md` | `/agent-ctx-status` | `Type /skill-name followed by your request, for example /code-review focus on error handling.` |
| The Claude desktop app | No file | No slash form | `You can access these by clicking the "Add files, connectors, and more /" indicator` |

The folder of each row is named on the vendor page as below.

| Product | Sentence on the vendor page about the folder | Page | Read on |
|---|---|---|---|
| Claude Code | The row Personal has `~/.claude/skills/<skill-name>/SKILL.md` and `All your projects on this machine, but not Cowork or cloud sessions` | https://code.claude.com/docs/en/skills.md | 2026-12-01 |
| Claude Code plugins | `Put every other plugin file at the plugin root, not inside .claude-plugin/. That includes skills/, commands/, and hooks/.` | https://code.claude.com/docs/en/plugins/manifest-reference.md | 2026-12-01 |
| The Grok Build desktop app and terminal app | The row User has `~/.agents/skills/ and ~/.cursor/skills/` for the desktop app and `~/.grok/skills/ and ~/.agents/skills/` for the terminal app | https://docs.grok.com/build/agents-window/skills.md | 2026-12-01 |
| Codex | The row USER has `$HOME/.agents/skills` | https://learn.chatgpt.com/docs/build-skills | 2026-12-01 |
| Gemini CLI | `Located in ~/.gemini/commands/.` | https://geminicli.com/docs/cli/custom-commands.md | 2026-12-01 |
| Antigravity | The row for the CLI has `~/.gemini/config/skills/<skill-folder>/` and `Global (all workspaces, shared with the Antigravity App)` | https://antigravity.google/docs/skills.md | 2026-12-01 |
| Muse Code | `your account-wide skills in $XDG_CONFIG_HOME/muse/skills and ~/.agents/skills, available in every project.` | https://dev.meta.ai/docs/muse-code/extending.md | 2026-12-01 |
| GitHub Copilot | `create a ~/.copilot/skills or ~/.agents/skills directory in your local home directory.` | https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills | 2026-12-01 |
| Devin | `live in ~/.config/devin/skills/` and `use %APPDATA%\devin\skills\<name>\SKILL.md` | https://docs.devin.ai/cli/extensibility/skills/overview.md | 2026-12-01 |
| Kiro | `In Kiro CLI 3.7.1 or later, Kiro also loads skills from .agents/skills/ in the workspace and ~/.agents/skills/ in your home directory.` | https://kiro.dev/docs/skills.md | 2026-12-01 |
| Junie | `.agents/skills/ directories: <projectRoot>/.agents/skills/ (in a trusted project) and ~/.agents/skills/` | https://junie.jetbrains.com/docs/agent-skills.html | 2026-12-01 |
| OpenCode 1 | `Global: ~/.config/opencode/commands/` | https://opencode.ai/v1/docs/commands/ | 2026-12-01 |
| OpenCode 2 | `Put global commands in ~/.config/opencode/commands/ and project commands in .opencode/commands/ .` | https://opencode.ai/docs/commands/ | 2026-12-01 |
| Zed | `To install a skill, copy the skill's folder into ~/.agents/skills/ for global use, or into your project's .agents/skills/ folder for project-local use.` | https://zed.dev/docs/ai/skills.md | 2026-12-01 |
| Cline | `Place skill directories in .cline/skills/ (workspace) or ~/.cline/skills/ (global) and Cline will detect them automatically.` | https://docs.cline.bot/customization/skills.md | 2026-12-01 |
| Warp | `Use the same supported directories under your home directory, such as ~/.agents/skills/ (recommended) or ~/.warp/skills/.` | https://docs.warp.dev/agents/capabilities/skills/ | 2026-12-01 |
| Droid | The row Personal compatibility has `~/.agents/skills/**/SKILL.md, ~/.agent/skills/**/SKILL.md` | https://docs.factory.com/harness/skills.md | 2026-12-01 |
| Mistral Vibe | `User-level skills in ~/.vibe/skills/ or ~/.agents/skills/.` | https://docs.mistral.ai/llms/vibe/code/cli/skills/llms.txt | 2026-12-01 |

Four older ways are left out on purpose. For custom prompts of Codex in `~/.codex/prompts`, `Custom prompts are deprecated.` is written on https://learn.chatgpt.com/docs/custom-prompts. For workflows of Antigravity, `Workflows are deprecated, and a new workflows system is on the way.` is written on https://antigravity.google/docs/ide/workflows.md. A custom slash command of goose is one entry under `slash_commands` in `config.yaml` beside a recipe file, as written on https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/context-engineering/slash-commands.md, and the prompt of the server is reached with less. A user folder for command files of Claude Code is named in no sentence of the skills page, where `Custom commands have been merged into skills.` is written. `~/.agents/skills` is not read by Kiro older than 3.7.1, and the prompts of the server remain there.

The prompts of the agent-ctx server are continue, save, status, memory, rules, mirror and uninstall. The table below has every agent with a vendor sentence about prompts of a server, and no vendor page was found for Codex, Antigravity, the Grok Build terminal app, Muse Code, GitHub Copilot, Junie, OpenCode 1, Cline, Warp, Amp, Droid and Mistral Vibe.

| Product | Typed for the prompt status | Sentence on the vendor page | Page |
|---|---|---|---|
| Claude Code | `/mcp__agent-ctx__status` | `Claude Code lists each MCP prompt as /servername:promptname (MCP). Typing /mcp__servername__promptname also runs it.` | https://code.claude.com/docs/en/mcp.md |
| Devin | `/mcp__agent-ctx__status` | `For example, a linear server that publishes a bug_report prompt becomes /mcp__linear__bug_report.` | https://docs.devin.ai/cli/extensibility/mcp/overview.md |
| Gemini CLI | `/status` | `Once a prompt is discovered, you can invoke it using its name as a slash command.` | https://geminicli.com/docs/tools/mcp-server.md |
| Kiro CLI 3 | `/status` | `In V3, workspace, global, and MCP prompts are also advertised as direct slash commands with argument hints` | https://kiro.dev/docs/reference/slash-commands.md |
| OpenCode 2 | `/agent-ctx:status` | `MCP prompts become commands named <server>:<prompt> with the same normalization.` | https://opencode.ai/docs/mcp-servers/ |
| goose | `/prompt status` | `/prompt <n> [--info] [key=value...] - Get prompt info or execute a prompt` | https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/goose-cli-commands.md |
| The Claude desktop app | The menu behind the plus button, then agent-ctx, then status | `You can access these by clicking the "Add files, connectors, and more /" indicator` | https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-remote-servers |
| The Grok Build desktop app | No typed form on a vendor page | The row Prompts has `Supported` and `Templated messages and workflows for users` | https://docs.grok.com/build/agents-window/mcp.md |
| Zed | No typed form on a vendor page | `Zed currently supports MCP's [Tools] and [Prompts] features.` | https://zed.dev/docs/ai/mcp.md |

### Steps left to the person after an install

Each row has what the vendor asks of a person after another program wrote a server, a hook or a skill into the settings, read on 2026-12-01. No step is added by agent-ctx.

| Product | Step | Sentence on the vendor page | Read on |
|---|---|---|---|
| Claude Code | A new session after the plugin install, and the trust question of the folder before a hook runs | `After you add a component, run /reload-plugins in a running session or start a new one so Claude Code loads it.` and `Claude Code holds back hooks from every settings file, including your own ~/.claude/settings.json, until you accept the workspace trust dialog for the folder` | 2026-12-01 |
| The Grok Build desktop app | A restart of the app | `Save the file and restart Grok Build.` | 2026-12-01 |
| Codex | `/hooks` in a new session and trust of each agent-ctx hook | `Before a non-managed hook can run, Codex requires you to review and trust the exact hook definition.` | 2026-12-01 |
| Gemini CLI | A new session, or `/commands reload` and `/mcp reload` in an open session | `After creating or modifying .toml command files, run /commands reload` | 2026-12-01 |
| Antigravity | A new conversation in the CLI, and an answer to the question before a tool of the server runs | `If you add a skill while the CLI is running, run /skills reload or start a new conversation to update the slash commands.` and `By default, unconfigured MCP tools run in Ask mode, requiring your approval before execution.` | 2026-12-01 |
| The Grok Build terminal app | A new session, or `r` in `/mcps` | `refresh after config edits with r` | 2026-12-01 |
| Muse Code | A new session | `Muse Code discovers and validates hooks at session startup.` | 2026-12-01 |
| GitHub Copilot | A new session, or `/skills reload` | `Start a CLI session, or if you are currently in a CLI session enter /skills reload.` | 2026-12-01 |
| Devin | An answer to the question before a tool of the server runs | `MCP tools default to prompting for approval.` | 2026-12-01 |
| Kiro | A new chat session for the skills | `Skills are discovered automatically when you start a new chat session.` | 2026-12-01 |
| Junie | None | `Junie CLI imports manually added Junie configurations and enables them by default.` | 2026-12-01 |
| OpenCode | None | `OpenCode reloads command files and configuration changes automatically.` | 2026-12-01 |
| Zed | An answer to the question before a tool of the server runs | `"confirm" (default) — Prompts for approval before running any tool action, including MCP tool calls` | 2026-12-01 |
| Cline | An answer to the question before a tool of the server runs | `Review tool calls before approval` | 2026-12-01 |
| Warp | None for the file in `~/.warp` | `file-based servers are defined in config files that Warp detects and can spawn automatically.` | 2026-12-01 |
| goose | A restart of goose | `Direct edits to config files usually require restarting goose to take effect for existing sessions.` | 2026-12-01 |
| Amp | None | `MCP servers in your global settings (~/.config/amp/settings.json) or passed via --mcp-config do not require approval.` | 2026-12-01 |
| Droid | A new session where a skill is not yet listed | `Start a new Droid session if the skill is not already visible.` | 2026-12-01 |
| Mistral Vibe | The next run, or `/reload` | `Declare them in a hooks.toml file and they take effect on the next run.` | 2026-12-01 |
| The Claude desktop app | A full quit and a new start of the app | `After saving the configuration file, completely quit Claude Desktop and restart it.` | 2026-12-01 |

A question from the server to the person, named elicitation in the protocol, is documented for Claude Code, Codex behind `approval_policy.granular.mcp_elicitations`, the Grok Build desktop app, Kiro CLI from 2.34, OpenCode 2, goose and Amp. Elicitation is named as missing on the Zed page, and no vendor page was found for the other agents. With no such question, a pending rule is answered on the memory page.

### Update of the Claude Code plugin

During an install over a plugin of an older version, two commands of Claude Code are run in the order `claude plugin marketplace update agent-ctx` and then `claude plugin update agent-ctx@agent-ctx`. The sentences below were read on 2026-12-02, and the record file under the home folder of a person was never opened for these facts.

| Fact | Sentence on the vendor page | Page | Read on |
|---|---|---|---|
| The first command | `Refresh one marketplace, or every marketplace, from its source to fetch new plugins and versions.` | https://code.claude.com/docs/en/plugins/cli-reference.md | 2026-12-02 |
| The second command | `Update a plugin to the latest version its marketplace offers. The new version loads in your next session, or after you run /reload-plugins in a running one.` | https://code.claude.com/docs/en/plugins/cli-reference.md | 2026-12-02 |
| The result of a command | `Exit codes: 0 on success and 1 on failure.` | https://code.claude.com/docs/en/plugins/cli-reference.md | 2026-12-02 |
| A plugin with no newer version | `When nothing is newer, it prints formatter is already at the latest version (1.0.0). and exits 0` | https://code.claude.com/docs/en/plugins/cli-reference.md | 2026-12-02 |
| The scope of the update | `If you omit --scope, the command updates the plugin at the most specific scope it's installed at for your current project, checking local, project, user, then managed.` | https://code.claude.com/docs/en/plugins/cli-reference.md | 2026-12-02 |
| The place of both commands | `Run claude plugin <subcommand> from your shell or a script, outside a Claude Code session.` | https://code.claude.com/docs/en/plugins/cli-reference.md | 2026-12-02 |
| The record file | `installed_plugins.json records each install with its scope, installPath, and version` | https://code.claude.com/docs/en/plugins/loading.md | 2026-12-02 |
| The recorded version | `The version field in the plugin's manifest comes first` and, with no version field, the row for a relative path inside a marketplace on a Git host has `The commit SHA of the installed directory` | https://code.claude.com/docs/en/plugins/loading.md | 2026-12-02 |
| An update with the same version | `claude plugin update and background auto-update compute the version again and don't replace the cached copy when it matches what installed_plugins.json records.` | https://code.claude.com/docs/en/plugins/loading.md | 2026-12-02 |
| Open sessions | `After you install, update, enable, or disable a plugin outside the /plugin panel, run /reload-plugins in the session or start a new session` | https://code.claude.com/docs/en/plugins/loading.md | 2026-12-02 |

The JSON layout of `~/.claude/plugins/installed_plugins.json` is shown on no vendor page read here. In the reader of the installer the layout of the earlier tests is assumed, with the key `plugins`, one key per plugin id and a list of installs under that key, and the fields `scope` and `version` are read as named on the vendor page. Only installs of the user scope under the id `agent-ctx@agent-ctx` are compared, because the plugin is installed by the installer in the user scope, and with no `--scope` an install of a project in the working folder would be updated first. With a recorded version below the version of the program, both commands are run. With a recorded version that lacks the form 1.2.3, such as a commit SHA or `unknown`, both commands are run as well, because an update of a current plugin ends with exit code 0 and changes nothing. With a recorded version equal to the version of the program or above, no command is run. After a failed command the install goes on with one printed line, and the plugin stays at the older version until the next install.

### Lines for Codex, Amp and Gemini CLI on the hosted page

In the Add agent list of the hosted page, the person pastes one line into Codex, Amp or Gemini CLI, and the agent runs the command of the vendor for a remote server. The pages below were read on 2026-12-02. Each vendor names shell commands as work of the agent, and on no page read is the own `mcp add` command named as usable or as unusable from inside a session. So each line is built from the sentences of the row, and none of the three lines was tested with the real program.

| Product | Line pasted into the agent | Sentences on the vendor pages | Pages |
|---|---|---|---|
| Codex | `Run the command codex mcp add agent-ctx --url ADDRESS` and then `Run the command codex mcp login agent-ctx` | `those commands run inside a constrained environment instead of running with full access by default`, `When it needs to go beyond them, the approval flow takes over.` and `For a server that supports OAuth, run codex mcp login <server-name>.` | https://learn.chatgpt.com/docs/sandboxing.md and https://learn.chatgpt.com/docs/extend/mcp.md |
| Amp | `Run the command amp mcp remote --personal add agent-ctx ADDRESS` | `Amp runs tools and shell commands on your behalf to inspect code, run tests, and iterate quickly.` and `You can manage them in MCP server settings or with amp mcp remote.` | https://ampcode.com/docs/markdown/tools and https://ampcode.com/docs/markdown/customize/mcp |
| Gemini CLI | `Run the command gemini mcp add --transport http agent-ctx ADDRESS` | `The run_shell_command tool allows the Gemini model to execute commands directly on your system's shell.` and `The add command configures a new MCP server in your settings.json.` | https://geminicli.com/docs/tools/shell.md and https://geminicli.com/docs/tools/mcp-server.md |

Under the Codex sentences the person may be asked for an approval before either command is run, because the settings file of Codex lies outside the project folder.

## Runs with the real home folder

In proofs 2, 3 and 4 of local/e2e.mjs and in the real runs of local/bench.mjs, agent programs are started with the real home folder, and the flags for leaving the global servers and hooks out of one run were read on 2026-11-30. In Claude Code the user settings are left out with `--setting-sources project`, together with the hooks in `~/.claude/settings.json`. With `--strict-mcp-config` the servers of `~/.claude.json` and of every plugin are left out, the plugin of the run included, and with `--bare` or `--safe-mode` every plugin, hook and server is left out. An installed plugin with no entry in `enabledPlugins` is enabled through the default value of `defaultEnabled`. In GitHub Copilot one server is left out by name with `--disable-mcp-server NAME`, the server of the run under the same name included, and `disableAllHooks` is a key in a file and no flag. For Kiro, OpenCode, goose, Antigravity, Mistral Vibe and the Grok Build desktop app no such flag is named on the pages read, and with `--pure` of OpenCode only external plugins are left out. So a run is stopped before the start when an entry named agent-ctx is found by the reader of the installer, apart from Claude Code hooks in `~/.claude/settings.json`.

## Pages

| Product | Page | Publisher | Read on |
|---|---|---|---|
| Antigravity | https://antigravity.google/docs/cli/gcli-migration.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/mcp.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/hooks.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/cli/reference.md | Google | 2026-11-30 |
| Antigravity | https://antigravity.google/docs/cli/using.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/cli/troubleshooting.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/getting-started.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/install.md | Google | 2026-11-27 |
| Antigravity | https://antigravity.google/docs/sandbox.md | Google | 2026-11-27 |
| Gemini CLI | https://developers.googleblog.com/en/an-important-update-transitioning-gemini-cli-to-antigravity-cli/ | Google | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/overview | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/features/mcp-servers.md | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/features/hooks | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/settings.md | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/settings/reference | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/cli/reference | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/features/sandbox.md | xAI | 2026-11-27 |
| Grok Build | https://docs.x.ai/build/cli/headless-scripting.md | xAI | 2026-11-27 |
| Grok Build | `https://the-decoder.com/spacexsi-absorbs-cursor-into-grok-build-retiring-the-brand-it-bought-for-60-billion-in-august/` | The Decoder | 2026-11-30 |
| Grok Build | https://www.testingcatalog.com/cursor-becomes-grok-build-with-a-rewritten-agents-window/ | TestingCatalog | 2026-11-30 |
| Muse Code | https://dev.meta.ai/docs/muse-code.md | Meta | 2026-11-27 |
| Muse Code | https://dev.meta.ai/docs/muse-code/extending.md | Meta | 2026-11-27 |
| Muse Code | https://dev.meta.ai/docs/muse-code/configuration.md | Meta | 2026-11-27 |
| Muse Code | https://dev.meta.ai/docs/muse-code/permissions.md | Meta | 2026-11-27 |
| Muse Code | https://dev.meta.ai/docs/muse-code/changelog.md | Meta | 2026-11-27 |
| Muse Code | https://codersera.com/blog/muse-code-complete-guide-2026/ | Third party | 2026-11-27 |
| GitHub Copilot | https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-mcp-servers | GitHub | 2026-11-28 |
| GitHub Copilot | https://docs.github.com/en/copilot/reference/hooks-configuration | GitHub | 2026-12-01 |
| GitHub Copilot | https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/use-hooks | GitHub | 2026-11-30 |
| GitHub Copilot | https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-config-dir-reference | GitHub | 2026-11-28 |
| GitHub Copilot | https://code.visualstudio.com/docs/agents/reference/mcp-configuration | Microsoft | 2026-11-28 |
| Devin | https://docs.devin.ai/cli/extensibility/mcp/configuration | Cognition | 2026-11-28 |
| Devin | https://docs.devin.ai/cli/extensibility/hooks/overview | Cognition | 2026-11-28 |
| Devin | https://docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks | Cognition | 2026-11-28 |
| Devin | https://docs.devin.ai/cli/reference/configuration/read-config-from | Cognition | 2026-11-28 |
| Devin | https://docs.devin.ai/cli/reference/configuration/global-vs-local | Cognition | 2026-11-28 |
| Kiro | https://kiro.dev/docs/mcp/configuration | Amazon Web Services | 2026-11-28 |
| Kiro | https://kiro.dev/docs/hooks | Amazon Web Services | 2026-12-01 |
| Kiro | https://kiro.dev/docs/hooks/troubleshooting/ | Amazon Web Services | 2026-12-01 |
| Kiro | https://kiro.dev/docs/hooks/types | Amazon Web Services | 2026-11-30 |
| Kiro | https://kiro.dev/docs/hooks/actions | Amazon Web Services | 2026-11-30 |
| Kiro | https://kiro.dev/docs/hooks/examples | Amazon Web Services | 2026-11-30 |
| Kiro | https://kiro.dev/docs/cli/v3/hooks-migration | Amazon Web Services | 2026-11-30 |
| Kiro | https://kiro.dev/docs/tools | Amazon Web Services | 2026-11-30 |
| Junie | https://junie.jetbrains.com/docs/junie-cli-mcp-configuration.html | JetBrains | 2026-11-28 |
| Junie | https://junie.jetbrains.com/docs/junie-cli-hooks.html | JetBrains | 2026-11-28 |
| OpenCode | https://opencode.ai/docs/mcp-servers/ | Anomaly | 2026-11-30 |
| OpenCode | https://opencode.ai/docs/config/ | Anomaly | 2026-11-30 |
| OpenCode | https://opencode.ai/docs/cli/ | Anomaly | 2026-11-30 |
| OpenCode | https://opencode.ai/docs/ | Anomaly | 2026-11-28 |
| OpenCode | https://opencode.ai/v1/docs/mcp-servers/ | Anomaly | 2026-11-30 |
| OpenCode | https://opencode.ai/v1/docs/config/ | Anomaly | 2026-11-30 |
| OpenCode | https://opencode.ai/v1/docs/cli/ | Anomaly | 2026-11-30 |
| Zed | https://zed.dev/docs/ai/mcp | Zed Industries | 2026-11-28 |
| Zed | https://zed.dev/docs/configuring-zed | Zed Industries | 2026-11-28 |
| Cline | https://docs.cline.bot/mcp/mcp-overview | Cline Bot | 2026-11-28 |
| Cline | https://docs.cline.bot/getting-started/config | Cline Bot | 2026-11-28 |
| Cline | https://docs.cline.bot/cli/cli-reference.md | Cline Bot | 2026-12-01 |
| Cline | https://docs.cline.bot/customization/hooks.md | Cline Bot | 2026-12-01 |
| Cline | https://docs.cline.bot/sdk/plugins.md | Cline Bot | 2026-12-01 |
| Cline | https://docs.cline.bot/customization/clineignore.md | Cline Bot | 2026-12-01 |
| Warp | https://docs.warp.dev/agents/capabilities/mcp/ | Warp | 2026-12-01 |
| Warp | https://docs.warp.dev/agents/cli/ | Warp | 2026-12-01 |
| Warp | https://docs.warp.dev/agents/cli/configuration/ | Warp | 2026-12-01 |
| Warp | https://docs.warp.dev/agents/cli/quickstart/ | Warp | 2026-12-01 |
| Warp | https://docs.warp.dev/support-and-community/troubleshooting-and-support/logging-out-and-uninstalling/ | Warp | 2026-12-01 |
| goose | https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/config-files.md | Agentic AI Foundation | 2026-11-28 |
| goose | https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/context-engineering/hooks.md | Agentic AI Foundation | 2026-11-28 |
| Amp | https://ampcode.com/docs/customize/mcp | Amp | 2026-11-28 |
| Amp | https://ampcode.com/docs/cli/settings | Amp | 2026-11-28 |
| Droid | https://docs.factory.com/harness/mcp | Factory | 2026-11-28 |
| Droid | https://docs.factory.com/harness/hooks | Factory | 2026-11-28 |
| Mistral Vibe | https://docs.mistral.ai/vibe/code/cli/mcp-servers | Mistral AI | 2026-11-28 |
| Mistral Vibe | https://docs.mistral.ai/vibe/code/cli/hooks | Mistral AI | 2026-11-28 |
| Mistral Vibe | https://docs.mistral.ai/vibe/code/cli/configuration | Mistral AI | 2026-11-30 |
| Claude Code | https://code.claude.com/docs/en/cli-reference | Anthropic | 2026-11-30 |
| Claude Code | https://code.claude.com/docs/en/hooks | Anthropic | 2026-11-30 |
| Claude Code | https://code.claude.com/docs/en/settings-reference | Anthropic | 2026-11-30 |
| Claude Code | https://code.claude.com/docs/en/headless | Anthropic | 2026-11-30 |
| GitHub Copilot | https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference | GitHub | 2026-11-30 |
| Kiro | https://kiro.dev/docs/reference/cli-commands | Amazon Web Services | 2026-11-30 |
| Kiro | https://kiro.dev/docs/cli/headless | Amazon Web Services | 2026-11-30 |
| goose | https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/goose-cli-commands.md | Agentic AI Foundation | 2026-11-30 |
| Grok Build | https://cursor.com/docs/cli/reference/parameters | Cursor | 2026-11-30 |
| Codex | https://learn.chatgpt.com/docs/hooks | OpenAI | 2026-12-01 |
| Gemini CLI | https://geminicli.com/docs/get-started/installation | Google | 2026-12-01 |
| OpenCode | https://opencode.ai/install | Anomaly | 2026-12-01 |
| Droid | https://app.factory.ai/cli | Factory | 2026-12-01 |
| Devin | https://cli.devin.ai/install.sh | Cognition | 2026-12-01 |
| Kiro | https://cli.kiro.dev/install | Amazon Web Services | 2026-12-01 |
| Mistral Vibe | https://mistral.ai/vibe/install.sh | Mistral AI | 2026-12-01 |
| Junie | https://junie.jetbrains.com/install.sh | JetBrains | 2026-12-01 |
| Claude Code | https://code.claude.com/docs/en/skills.md | Anthropic | 2026-12-01 |
| Claude Code | https://code.claude.com/docs/en/plugins/components.md | Anthropic | 2026-12-01 |
| Claude Code | https://code.claude.com/docs/en/plugins/manifest-reference.md | Anthropic | 2026-12-01 |
| Claude Code | https://code.claude.com/docs/en/mcp.md | Anthropic | 2026-12-01 |
| The Claude desktop app | https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-remote-servers | Model Context Protocol project | 2026-12-01 |
| The Claude desktop app | https://modelcontextprotocol.io/docs/2026-07-28/develop/connect-local-servers | Model Context Protocol project | 2026-12-01 |
| Codex | https://learn.chatgpt.com/docs/build-skills | OpenAI | 2026-12-01 |
| Codex | https://learn.chatgpt.com/docs/custom-prompts | OpenAI | 2026-12-01 |
| Codex | https://learn.chatgpt.com/docs/config-file/config-reference.md | OpenAI | 2026-12-01 |
| Gemini CLI | https://geminicli.com/docs/cli/custom-commands.md | Google | 2026-12-01 |
| Gemini CLI | https://geminicli.com/docs/tools/mcp-server.md | Google | 2026-12-01 |
| Antigravity | https://antigravity.google/docs/skills.md | Google | 2026-12-01 |
| Antigravity | https://antigravity.google/docs/ide/workflows.md | Google | 2026-12-01 |
| Antigravity | https://antigravity.google/docs/slash-commands.md | Google | 2026-12-01 |
| Grok Build | https://docs.grok.com/build/agents-window/skills.md | xAI | 2026-12-01 |
| Grok Build | https://docs.grok.com/build/agents-window/help/customization/skills.md | xAI | 2026-12-01 |
| Grok Build | https://docs.grok.com/build/agents-window/help/customization/mcp.md | xAI | 2026-12-01 |
| Grok Build | https://docs.grok.com/build/agents-window/mcp.md | xAI | 2026-12-01 |
| Grok Build | https://docs.grok.com/build/modes-and-commands.md | xAI | 2026-12-01 |
| Grok Build | https://docs.grok.com/build/features/mcp-servers.md | xAI | 2026-12-01 |
| Muse Code | https://dev.meta.ai/docs/muse-code/extending.md | Meta | 2026-12-01 |
| GitHub Copilot | https://docs.github.com/en/copilot/how-tos/copilot-cli/customize-copilot/add-skills | GitHub | 2026-12-01 |
| Devin | https://docs.devin.ai/cli/extensibility/skills/overview.md | Cognition | 2026-12-01 |
| Devin | https://docs.devin.ai/cli/extensibility/mcp/overview.md | Cognition | 2026-12-01 |
| Kiro | https://kiro.dev/docs/skills.md | Amazon Web Services | 2026-12-01 |
| Kiro | https://kiro.dev/docs/reference/slash-commands.md | Amazon Web Services | 2026-12-01 |
| Kiro | https://kiro.dev/docs/mcp/usage.md | Amazon Web Services | 2026-12-01 |
| Junie | https://junie.jetbrains.com/docs/agent-skills.html | JetBrains | 2026-12-01 |
| OpenCode | https://opencode.ai/docs/commands/ | Anomaly | 2026-12-01 |
| OpenCode | https://opencode.ai/v1/docs/commands/ | Anomaly | 2026-12-01 |
| Zed | https://zed.dev/docs/ai/skills.md | Zed Industries | 2026-12-01 |
| Cline | https://docs.cline.bot/customization/skills.md | Cline Bot | 2026-12-01 |
| Warp | https://docs.warp.dev/agents/capabilities/skills/ | Warp | 2026-12-01 |
| goose | https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/context-engineering/slash-commands.md | Agentic AI Foundation | 2026-12-01 |
| goose | https://github.com/aaif-goose/goose/blob/main/documentation/docs/guides/mcp-elicitation.md | Agentic AI Foundation | 2026-12-01 |
| Amp | https://ampcode.com/docs/prompting | Amp | 2026-12-01 |
| Amp | https://ampcode.com/docs/customize/skills | Amp | 2026-12-01 |
| Droid | https://docs.factory.com/harness/skills.md | Factory | 2026-12-01 |
| Mistral Vibe | https://docs.mistral.ai/llms/vibe/code/cli/skills/llms.txt | Mistral AI | 2026-12-01 |
| Claude Code | https://code.claude.com/docs/en/plugins/cli-reference.md | Anthropic | 2026-12-02 |
| Claude Code | https://code.claude.com/docs/en/plugins/loading.md | Anthropic | 2026-12-02 |
| Codex | https://learn.chatgpt.com/docs/extend/mcp.md | OpenAI | 2026-12-02 |
| Codex | https://learn.chatgpt.com/docs/sandboxing.md | OpenAI | 2026-12-02 |
| Amp | https://ampcode.com/docs/markdown/tools | Amp | 2026-12-02 |
| Amp | https://ampcode.com/docs/markdown/customize/mcp | Amp | 2026-12-02 |
| Gemini CLI | https://geminicli.com/docs/tools/shell.md | Google | 2026-12-02 |

## Fonts and marks

The public page is set in Atkinson Hyperlegible Next and JetBrains Mono. Each agent name in the first sentence of the public page is set in a small subset of an open face, Castoro for Claude Code and Claude desktop, Figtree for Codex, Google Sans Flex for Antigravity, Muse Code and Devin, TikTok Sans for Grok Build, Amp and Mistral Vibe, Mona Sans for GitHub Copilot and goose, Nunito Sans for Kiro, JetBrains Mono for Junie, Roboto Mono for OpenCode, IBM Plex Serif for Zed, Stack Sans Headline for Cline, Azeret Mono for Warp and Geist for Droid. All thirteen families are under the SIL Open Font License 1.1, and the copyright line and the licence line of each family remain inside every file in web/src/faces. A Reserved Font Name is declared for Mona Sans and for IBM Plex Serif, so the subsets of those two families are named Typed Sans and Typed Serif. The marks of the companies beside the agent names belong to their owners and are not covered by the licence of this repository. Junie and the Junie logo belong to JetBrains at https://www.jetbrains.com.
