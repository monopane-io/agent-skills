# Monopane skills for coding agents

Skills that teach a coding agent how to build on [Monopane](https://monopane.io),
which keeps courses, the progress of the people taking them (users, in the
API), quiz grades and certificates for whatever you build that teaches, and
can host it.
Install them once, and the agent keeps knowing how Monopane works after
setup.

| Skill | What it covers |
| --- | --- |
| [`monopane-content`](skills/monopane-content/SKILL.md) | Modelling a course: courses, modules, lessons and activities, their order, and publishing |
| [`monopane-old-course`](skills/monopane-old-course/SKILL.md) | Rebuilding an old Flash or SCORM course from its files as a draft course, with a report of what was taken from the original, what the agent wrote and what was left out |
| [`monopane-user-flow`](skills/monopane-user-flow/SKILL.md) | Users, enrollments, progress, completion and credentials; keeping the API key on a server and giving the browser a user token |
| [`monopane-quizzes`](skills/monopane-quizzes/SKILL.md) | Writing quizzes, keeping their answers out of the browser, and submitting answers for grading |
| [`monopane-certifications`](skills/monopane-certifications/SKILL.md) | Turning a certification program someone describes into rules, trying them on made-up people before a person publishes, and saying why someone is or is not certified |
| [`monopane-labs`](skills/monopane-labs/SKILL.md) | The product's half of a hands-on lab: a handler to copy, a worked example, and how to choose the steps, write the functions and run the lab's test until it passes |
| [`monopane-starter`](skills/monopane-starter/SKILL.md) | Deploying the starter to monopane.dev and changing a copy of it |
| [`monopane-own-header`](skills/monopane-own-header/SKILL.md) | Putting the company's own website header on the site (a copy of the starter, or one Monopane runs from its template), fed by `academyNav` |
| [`hand-in-assistant`](skills/hand-in-assistant/SKILL.md) | A teaching assistant for an instructor: follows the work handed in for a course, drafts feedback and a grade, and grades only once the instructor says yes |
| [`course-guide`](skills/course-guide/SKILL.md) | A template for a skill of your own: recommends one or two courses from your site's `/catalog.json`, and teaches one through its user connector |

## Install

As a plugin, in every coding agent installed on the machine that takes one
(Claude Code, Cursor, Codex, GitHub Copilot CLI, VS Code and others):

```sh
npx plugins add monopane-io/agent-skills
```

In Claude Code alone, from its own plugin manager:

```sh
claude plugin marketplace add monopane-io/agent-skills
claude plugin install monopane@monopane
```

As standalone skills, for an agent without plugins:

```sh
npx skills add monopane-io/agent-skills
```

To update, run the same command again (or `claude plugin update monopane@monopane`).

## From the connector

The Monopane MCP server (`https://mcp.monopane.io/mcp`) serves the same
skills to a client that takes skills over MCP (protocol revision 2026-07-28,
the `io.modelcontextprotocol/skills` extension): with it connected, there is
nothing to install.

## Connecting the agent to a project

The skills describe how Monopane works; they do not connect the agent to a
project. https://monopane.io/get-started.md is the setup guide written for
an agent: it connects the Monopane MCP server and adds the SDK to a
codebase.

## Every sample runs

Each skill's code is run against the Monopane API, with `@monopane/sdk` as
npm installs it, before this repository is updated, so a skill does not
describe a call that no longer works.

## More

- Guides: https://monopane.io/llms.txt
- API reference: https://api.monopane.io/docs
- TypeScript SDK: https://www.npmjs.com/package/@monopane/sdk
- Python SDK: https://pypi.org/project/monopane/
- The starter: https://github.com/monopane-io/astro-academy

This repository is published from Monopane's own and is overwritten on each
update; changes made here directly are lost.

MIT licensed.
