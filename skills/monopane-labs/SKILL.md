---
name: monopane-labs
description: For a coding agent working in a repository, not a chat. Write a product's half of a Monopane lab, a hands-on activity done in the real product and checked by its own backend. Read the product's code, propose the steps and what proves each, write the functions that make a place for each person, check, solve, reset and remove it, run the lab's test, fix and repeat. Use when someone wants a hands-on lab, practice in their own product or a check endpoint for one, or when a lab fails its test.
license: MIT
---

# A lab in the product you work on

In a lab, a person does something in the real product and the product's own
backend says whether they did. Monopane shows the steps, signs each request and
keeps the results. You write the product's half, in its own repository.

Beside this file are:

- `lab-backend.mjs`: the handler to copy into the product as it is. It checks the
  signature, calls a function for each action and checks the shape of the answer.
  No dependencies; it runs in Node 20 or later, Cloudflare Workers, Deno and Bun.
- `example.mjs`: a whole lab of three steps in a made-up product.

Read both first. They are also at
https://github.com/monopane-io/agent-skills/tree/main/skills/monopane-labs, and
the guide is https://monopane.io/docs/labs.md. For a backend in another language,
write the same from the guide.

## The check secret is not yours to see

Every request is signed with the environment's check secret. Whoever has it can
sign as Monopane.

- **Never put it in code, a file you commit, a command, a log or the chat**, and
  do not make, rotate or read it. If it turns up in any of these, say so and ask
  for it to be rotated.
- An owner or admin of the project makes it in the Monopane console (Settings,
  Webhooks, under Lab checks) and puts it themselves where the backend keeps its
  secrets, as `LAB_CHECK_SECRET`. Ask for that, and only whether it is done.
- The code reads it from the environment by its name. For tests of your own, use
  a made-up value.

## 1. Read the product, then propose

Find out what a person has of their own in it (an account, a workspace, a
project), how the code makes and deletes one, and where what they do is stored.

Then propose the lab and wait for a yes before writing it:

| Step | What the person is asked for | What proves it | What solves it |
|---|---|---|---|
| `beta-only` | Beta testers see the feature, nobody else does | The flag's audience is `beta` | Set the audience |

- **Ask for an outcome, not a route.** What is true at the end, unless the way
  there is the skill being taught.
- **Prove it from the product's own data**, as it is now: not that a page was
  opened or a button pressed.
- **A step's proof must be false before its own work.** If step 1 also makes
  step 2 pass, join them or ask for something more.
- Three to five steps. Say what you guessed, and what the product cannot tell.

## 2. Write the functions

Copy `lab-backend.mjs`. Write the functions beside it, in the product's own style
and with its own services, as in `example.mjs`:

- `start` makes a place for this run: a test account or tenant named after
  `runId`, never a customer's. If that takes more than a few seconds, answer
  `preparing` and let `status` say when it is `ready`. Each answer has ten seconds.
- `check` looks in the run's place and changes nothing. The `message` is for the
  person: what is missing, not the solution. `authorMessage` is for the builder:
  what was found. A place that is gone or unusable is `state: "broken"`.
- `solve` does the step as a person would, through the same code. Only a test asks.
- `reset` puts the place back to the start, all of it.
- `end` removes it and everything it made. Return `done` only once it is gone.

Rules for all of them:

- **Find the place by `runId` only.** In a test there is no person: `userId` and
  `externalId` are null.
- **Any request can arrive twice.** A second `start` finds the first one's place;
  `end` of one that is gone is `done`.
- **Let errors throw.** The handler answers 500, which counts for neither pass nor
  fail. Never catch one and return `passed: false`.
- Whatever a place may cost has a limit, and the product's own clean-up removes
  places older than a day or so, whether or not `end` came.

Mount one public `https` route for the handler. It needs the **body as it was
sent**: put the route before anything that parses JSON, and leave out the
product's sign-in and CSRF check, since the signature takes their place.

Then test the functions in the product's own test suite, with a made-up `runId`:
start; each step's check is not passed, its solve is done, its check passes; reset;
no check passes; end twice; nothing is left.

## 3. Make the lab, as a draft

Use the product's staging backend and a project environment of its own, if there
are any: each environment has its own check secret. With the Monopane connector
(`https://mcp.monopane.io/mcp`), `create_activity` with type `lab` takes the config
`example.mjs` shows; without it, `POST
/projects/{projectId}/courses/{courseId}/lessons/{lessonId}/activities`. The
addresses must be public `https`: Monopane does not call `localhost`. Deploying is
the person's decision; ask first.

## 4. Run the lab's test, fix, repeat

`test_lab` starts a test, and `list_lab_tests` reads it (`POST` and `GET
/projects/{projectId}/activities/{activityId}/tests`). It starts a place, and for
each step asks the check, solves it and asks again; then it resets, checks every
step again and ends. Read `problems`:

| `code` | Look at |
|---|---|
| `environment_not_ready` | `start` and `status`; the address, the secret, the log |
| `always_passes` | The check: it does not look at the work, or looks in another place |
| `passes_after_earlier_step`, `passes_before_solution` | The step's proof is true too early: ask for more, or join the steps |
| `not_solved` | `solve`; its `message` says why |
| `never_passes` | `check` and `solve` do not mean the same thing, or read and write different places |
| `could_not_check` | `check` threw or took more than ten seconds (see the log), or said `state: "broken"` |
| `reset_failed`, `reset_leaves_work` | `reset` |
| `not_removed` | `end`; the place may still be there, so remove it |

Fix the cause, deploy and test again until `state` is `passed`. Do not change a
check until it agrees with a wrong `solve`: the check says what the person was
asked for. A `did_not_finish` says nothing about the lab; run it again. After
three rounds on the same problem, stop and say what you found.

A test believes an `end` that says `done`, so look in the product that the test's
place is gone.

## 5. Hand it over

Say which steps there are and what proves each, that the test passed and when, where
a place is made and what removes it, and what you could not check. Leave publishing
to the person. Once published in production the lab is tested every night, and each
test makes one place: `testSchedule` can be `weekly` or `never`.
