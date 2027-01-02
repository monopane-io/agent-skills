---
name: monopane-certifications
description: Write, try and publish a Monopane certification from a person's description of their program (what earns it, how long it lasts, what renews it, credits, outside proof, approvals), and explain where someone stands on one. Use when asked to set up a certification, recertification or continuing-education credits, to change one that people hold, or to say why someone is or is not certified.
license: MIT
---

# Certifications in Monopane

A certification (`crt_`) is a set of rules. Monopane works out each person's
status from dated evidence; no call sets a status. Your job is to turn the
program someone describes into rules, prove the rules with made-up people, and
let a person publish.

## What stays a person's decision

- **Publishing.** Show what you wrote and what you tried, and publish once
  they say yes. A published version cannot be changed, only followed by
  another.
- **Anything about one holder**: accepting or refusing proof, approving,
  extending, suspending, revoking. Report what waits and what the evidence
  says. The MCP connector has only the reads for this reason.
- **Claims.** Never write that a certification is accredited or recognized by
  someone unless the person gives you that fact.

## From words to rules

Ask only for what is missing: what earns it, how long it lasts, what renews
it, what happens when it lapses, who approves.

| They say | Write |
| --- | --- |
| "Finish the course and pass the exam with 80%" | a group with `need: "all"` of a `course` and an `activity` with `minScore: 0.8` |
| "Any two of these four" | a group with `need: 2` |
| "In the last year" | `withinMonths: 12` on that requirement |
| "All within six months" | `earnWithinMonths: 6` |
| "Valid for two years" | `term: { type: "months", months: 24 }` |
| "30 credits, at least 5 from events" | `credits` with `total: 30` and `categories: [{ name: "Events", min: 5 }]` |
| "Show us your other certificate" | `proof` with a `name` people will understand |
| "A lead signs it off" | `approval` with `reviewer: "Lead"`; `notGrader: true` when it may not be who graded |
| "Renew from three months before, by credits" | `renewal: { opensMonthsBefore: 3, requirements }` |
| "Two weeks to sort it out" | `graceDays: 14` |
| "Lapsed under a year: only the exam" | a `comeBack` step with `withinMonths: 12` |

Groups nest up to three levels. Use the IDs of published courses and
activities (`listCourses`, `listActivities`); never invent one.

## Write it, try it, show it

Read the key from the environment; it belongs on a server.

```js
const API = "https://api.monopane.io";
const project = process.env.MONOPANE_PROJECT_ID;
const call = async (method, path, body) => {
	const response = await fetch(`${API}/projects/${project}${path}`, {
		method,
		headers: {
			Authorization: `Bearer ${process.env.MONOPANE_API_KEY}`,
			"Content-Type": "application/json",
		},
		body: body && JSON.stringify(body),
	});
	const answer = await response.json();
	if (!response.ok) throw new Error(`${response.status} ${JSON.stringify(answer.error)}`);
	return answer;
};

const all = (...of) => ({ type: "group", need: "all", of });
const earned = [{ type: "proof", name: "Lead exam", at: "2027-01-10T00:00:00Z" }];
const certification = await call("POST", "/certifications", {
	name: "Support Lead",
	draft: {
		earn: all({ type: "proof", name: "Lead exam" }),
		term: { type: "months", months: 12 },
		renewal: { opensMonthsBefore: 2, requirements: all({ type: "credits", total: 10 }) },
		graceDays: 14,
		tests: [
			{ name: "Passed", work: earned, at: "2027-02-01T00:00:00Z", expected: "active" },
			{ name: "Never renewed", work: earned, at: "2028-03-01T00:00:00Z", expected: "expired" },
			{ name: "Did nothing", work: [], at: "2027-02-01T00:00:00Z", expected: "not_certified" },
		],
	},
});

const tried = await call("POST", `/certifications/${certification.id}/try`, {
	work: [...earned, { type: "credits", amount: 10, at: "2027-12-01T00:00:00Z" }],
	dates: ["2027-06-01T00:00:00Z", "2027-12-15T00:00:00Z", "2028-06-01T00:00:00Z"],
});
for (const { at, status, why } of tried.data) console.log(at, status, why.join(" "));
```

Put each case the person described in `tests`: someone who passes, someone
one day late, someone who never renews. A publish runs them, and is refused
while one fails. Show the person the sentences in `why`, not the JSON.

Then, once they say yes:

```js
const version = await call("POST", `/certifications/${certification.id}/publish`, {
	moves: "new",
});
console.log(`Version ${version.version} is published.`);
```

## Changing one that people hold

`PATCH /certifications/{certificationId}` with a new `draft`, then choose
`moves`:

- `new`: people who do not hold it yet. Nobody loses anything.
- `renewal`: also each holder, from their next renewal.
- `date`: everyone, from `movesFrom`. Only this can take it from someone. Call
  `POST .../effect` first, tell the person how many would lose it and when,
  and publish with the `effectId` only after they have seen that.

## Why is someone not certified?

Read `GET /certifications/{certificationId}/holders/{userId}` and answer from
`why`. `next.trace` has each requirement with `met` and, in `notCounted`, why
something did not count: `too_old`, `below_score`, `waiting` for a reviewer.
Do not work the dates out yourself.

The guide, with the public check, badges, emails and events:
https://monopane.io/docs/certifications.md
