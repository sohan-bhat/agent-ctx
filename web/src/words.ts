export const PROBLEM = "Every new coding agent starts from zero";

export const FAQ = [
  [
    "What does agent-ctx do?",
    "One memory is shared by all of your coding agents, so work started in one agent is continued in the next agent without a new explanation.",
  ],
  [
    "Does the memory fill the context window of an agent?",
    "No, a new session gets at most 3,000 characters, about 750 tokens, and each later lookup adds at most 2,400 characters, about 600 tokens.",
  ],
  [
    "Which agents work with agent-ctx?",
    "Claude Code, Antigravity, GitHub Copilot, Kiro, OpenCode, Mistral Vibe, goose and Grok Build are tested in full with the real programs, Codex, Gemini CLI, Cline and Droid are tested for the connection, and Muse Code, Devin, Junie, Zed, Warp, Amp and the Claude desktop app are built from the documents of each vendor, on macOS and Linux.",
  ],
  [
    "Is agent-ctx made by one of these companies?",
    "No, agent-ctx is independent and not endorsed by any company named on this page, and each product name and logo belongs to the company of that product, with Junie and the Junie logo owned by [JetBrains](https://www.jetbrains.com).",
  ],
  [
    "Where is the memory kept?",
    "In one database file in the folder ~/.agent-ctx on your computer, with no account.",
  ],
  [
    "What is active in the background?",
    "Nothing while no agent is open, and while an agent is open only a small helper for that agent and a short hook at each prompt.",
  ],
  [
    "What leaves my computer?",
    "Nothing, unless you turn on a mirror to a folder or a private repository of your own.",
  ],
  [
    "Can my agents be tricked by a web page or a file through the memory?",
    "Text from a web page or a file is delivered only as quoted memory and never becomes a rule unless you accept the rule yourself.",
  ],
  [
    "How do I remove agent-ctx?",
    "In most agents, type `/agent-ctx-uninstall` or `/agent-ctx:uninstall`, whichever form the agent offers, and the memory file stays until you delete the folder.",
  ],
  [
    "What does agent-ctx cost?",
    "Nothing, agent-ctx is free and open source under the MIT licence.",
  ],
];
