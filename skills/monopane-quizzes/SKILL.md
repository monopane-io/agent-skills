---
name: monopane-quizzes
description: Write Monopane quiz activities (multiple_choice, multi_select, fill_in_blank, short_answer, matching, ordering and numeric questions, a picture on a question, explanations, a passing threshold, attempt limits, a cooldown and question pools), show them without their answers, submit a user's answers for Monopane to grade, and read each question's results, with the Monopane connector's tools or @monopane/sdk. Use when creating or editing quizzes in a Monopane course, or building the page where a user takes one.
license: MIT
---

# Quizzes in Monopane

A quiz is an activity with `type: "quiz"`. Its questions and answer keys are
in the activity's `config`. A user's answers go in a **submission**, which
Monopane grades at once; the grade, not the site, decides whether the quiz
is passed.

## Writing one

`config.questions` holds 1 to 200 questions; `config.passingThreshold` is
the share that must be right, 0 to 1 (0.7 when left out). Each question has
an `id` you choose (unique in the quiz), a `type` and `text`, and may have
an `explanation` (Markdown, up to 2,000 characters) that the user sees with
the result once they have submitted:

| `type` | Answer key | Right when |
| --- | --- | --- |
| `multiple_choice` | `options` (2 to 10), `correctAnswer` | the answer equals `correctAnswer` |
| `multi_select` | `options`, `correctAnswers` | exactly those, no more, no fewer |
| `fill_in_blank` | `acceptedAnswers` | equals one of them |
| `short_answer` | `acceptedPatterns`, `match` | contains one of them (`match: "contains"`, the default), or is one of them (`match: "exact"`) |
| `matching` | `pairs` (2 to 10) of `prompt` and `match`, up to 5 `distractors` | every prompt is paired with its own match |
| `ordering` | `items` (2 to 10), in the right order | the items are in that order |
| `numeric` | `correctValue`, `tolerance` (0 when left out), optional `unit` | the number is within `tolerance` of `correctValue` |

True or false is a `multiple_choice` with the options `True` and `False`.
Prompts, matches and distractors, and an ordering's items, may not repeat.
Any question may have a picture above it: `imageUrl` (https, or a picture
uploaded to the lesson with `purpose: "lesson"`) with `imageAlt`, what it
shows, which is required with it.

Letter case is ignored, and, except for a `contains` short answer, spaces at
either end. Every question weighs the same; an unanswered one is wrong.
`correctAnswer`, and each of `correctAnswers`, must be one of `options`
(compared the same way), or saving the quiz answers 422.

Write questions that test what the lesson taught, with plausible wrong
options, and list several `acceptedAnswers` for a blank (spellings,
abbreviations). Keep `contains` patterns short and distinctive, since any
answer containing one passes ("it is not revoked" passes for "revoke"); use
`match: "exact"` when the answer is one word or phrase. An explanation says
why the right answer is right; write one for every question when the quiz
teaches, and leave them out when it is an exam that may be retaken, since
they give the answers away.

Three optional settings, left out unless asked for:

- `maxAttempts` (1 to 100): submissions allowed per enrollment; the next is
  refused with 409 `ATTEMPTS_EXHAUSTED`. A submission with no `attemptId`, sent
  again after a lost answer, uses another attempt unless it carries an
  `Idempotency-Key` header.
- `cooldownMinutes` (0 to 10,080): the wait after a failed submission; one
  sent sooner is refused with 429 `QUIZ_COOLDOWN` (`details.retryAt`,
  `Retry-After`). A pass is never followed by a wait.
- `drawCount`: each attempt serves that many questions drawn at random (at
  least two questions in the quiz, and no fewer than `drawCount`).

## With the connector

In a chat with the Monopane connector, write the quiz with its tools; no
code is needed.

- `create_activity` with `type: "quiz"` makes a draft. `config` is the
  object above as a JSON string.
- `update_activity` with `status: "published"` publishes it. Its lesson and
  course must be published too before anyone can take it.
- `update_activity` **replaces the whole `config`**. To change a quiz, read
  it with `get_activity` first, change what is asked, and send every question
  and setting back. Keep each question's `id`: results are kept by it.
- `get_activity` returns the answer keys. Never show them to someone who is
  going to take the quiz.
- `get_activity_results` with `type: "quiz"` and no `activity_id` lists
  the quizzes, the lowest first score first and at most 50; with an `activity_id`, it gives each question's results.

## Rules that matter

- **Never send the answer keys to a browser.** Reading a quiz with an API
  key returns them. On a site's server, read it with `query: { answers:
  "omit" }` (`getActivity`, `listActivities`). A user token never gets them.
  A `matching` question then comes as `prompts` and shuffled `options`, an
  `ordering` question's `items` shuffled (never in the right order), and a
  `numeric` one without `correctValue` and `tolerance`. Show matching as one
  select per prompt and ordering as a select of position per item, which
  work by keyboard; never by dragging alone.
- **Grading is Monopane's.** Submit with `createSubmission` to the user's
  enrollment: `activityId` and one answer per question, each with its
  `questionId` and `type`; `multi_select` sends `answers` (a list),
  `matching` sends `matches` (a list of `{ prompt, match }`), `ordering`
  sends `order` (the items in the user's order), every other type `answer`.
  A `numeric` answer is the number as typed: a sign, digits and one `.` or
  `,` as the decimal mark, no thousands separators ("1,5" is 1.5); say so
  next to the box. The reply has `score` (0 to 1), `passed`,
  `attemptNumber` and `results` (which questions were right, with each
  `explanation`), never the correct answers, so it can be shown as it is.
  Explanations are left out by `answers: "omit"` too.
- **A pool is answered through an attempt.** `POST
  /projects/{projectId}/enrollments/{enrollmentId}/activities/{activityId}/attempts`
  (`startQuizAttempt`) returns the questions to show (without answers), the
  same ones until the attempt is submitted, with `attemptsLeft`; the
  submission names it in `attemptId` and is scored on those questions only
  (422 `ATTEMPT_REQUIRED` without it). Any quiz may be answered this way. On
  an SDK release without `startQuizAttempt`, call it with the SDK's own
  `client.post` and that `url`.
- **Giving attempts back:** `POST .../activities/{activityId}/attempts/reset`
  (`resetQuizAttempts`; never with a user token). The submissions stay and
  stop counting.
- **Progress follows the submission.** The quiz's progress record is made or
  updated: `attempts` + 1, `score`, `bestScore`, and `status` `completed`
  when passed (it stays completed) or `attempted` when not. A passed quiz
  counts towards completing the course. Do not `updateProgress` a quiz to
  completed: a user token is refused, and it skips the grading.
- The enrollment must be `active` (422 `INVALID_STATE`); submitting needs
  `progress:write`, reading submissions `analytics:read`.
- **Which questions need work:** `GET
  /projects/{projectId}/activity-results/{activityId}` (`getActivityResults`,
  `analytics:read`; on an SDK release without it, the SDK's own
  `client.get` and that `url`) gives each question's answers right over all
  submissions and over first attempts, its `discrimination` (null under 20
  first attempts; under 0.1, those who did well overall got it wrong as
  often as the rest: check the question and its answer), a choice
  question's options as chosen, with `other` for an option renamed since,
  and a typed answer's most common wrong answers. Results are kept by
  question ID: a new ID starts a question afresh.

## With the SDK

```js
import {
	client,
	createActivity,
	createCourse,
	createEnrollment,
	createLesson,
	createSubmission,
	createUser,
	deleteCourse,
	deleteUser,
	getActivity,
	getEnrollment,
	updateActivity,
	updateCourse,
	updateLesson,
} from "@monopane/sdk";

client.setConfig({
	baseUrl: "https://api.monopane.io",
	auth: () => process.env.MONOPANE_API_KEY,
});
const projectId = process.env.MONOPANE_PROJECT_ID;

const { data: course } = await createCourse({
	throwOnError: true,
	path: { projectId },
	body: { title: "Security basics", slug: "skill-quizzes" },
});
const at = { projectId, courseId: course.id };
const { data: lesson } = await createLesson({ throwOnError: true, path: at, body: { title: "Keys" } });
const inLesson = { ...at, lessonId: lesson.id };
const { data: quiz } = await createActivity({
	throwOnError: true,
	path: inLesson,
	body: {
		title: "Check yourself",
		type: "quiz",
		config: {
			passingThreshold: 0.75,
			questions: [
				{
					id: "where",
					type: "multiple_choice",
					text: "Where does an API key belong?",
					options: ["In the browser", "On the server"],
					correctAnswer: "On the server",
					explanation: "Anyone can read what reaches the browser, and a key acts as the project.",
				},
				{
					id: "prefixes",
					type: "multi_select",
					text: "Which prefixes are API keys?",
					options: ["mpk_live_", "mpk_test_", "crs_"],
					correctAnswers: ["mpk_live_", "mpk_test_"],
				},
				{
					id: "header",
					type: "fill_in_blank",
					text: "The header that carries the key is ____.",
					acceptedAnswers: ["Authorization"],
				},
				{
					id: "leak",
					type: "short_answer",
					text: "What do you do with a key that leaked?",
					acceptedPatterns: ["revoke"],
				},
			],
		},
	},
});
const published = { status: "published" };
await updateActivity({ throwOnError: true, path: { ...inLesson, activityId: quiz.id }, body: published });
await updateLesson({ throwOnError: true, path: inLesson, body: published });
await updateCourse({ throwOnError: true, path: at, body: published });

// What the page may show: the questions without their answers.
const { data: shown } = await getActivity({
	throwOnError: true,
	path: { ...inLesson, activityId: quiz.id },
	query: { answers: "omit" },
});
console.log("correctAnswer" in shown.config.questions[0]); // false

// The user's answers, sent from the server (or from the browser with a user token).
const { data: user } = await createUser({
	throwOnError: true,
	path: { projectId },
	body: { externalId: "skill-quizzes-1" },
});
const { data: enrollment } = await createEnrollment({ throwOnError: true, path: at, body: { userId: user.id } });
const { data: graded } = await createSubmission({
	throwOnError: true,
	path: { projectId, enrollmentId: enrollment.id },
	body: {
		activityId: quiz.id,
		answers: [
			{ questionId: "where", type: "multiple_choice", answer: "On the server" },
			{ questionId: "prefixes", type: "multi_select", answers: ["mpk_test_", "mpk_live_"] },
			{ questionId: "header", type: "fill_in_blank", answer: " authorization " },
			{ questionId: "leak", type: "short_answer", answer: "I would revoke it." },
		],
	},
});
console.log(graded.score, graded.passed); // 1 true
console.log(graded.results[0].explanation); // Anyone can read what reaches the browser, ...

// The quiz was the only activity, so passing it completed the course.
const { data: after } = await getEnrollment({
	throwOnError: true,
	path: { projectId, enrollmentId: enrollment.id },
});
console.log(after.status); // completed

await deleteCourse({ throwOnError: true, path: at });
await deleteUser({ throwOnError: true, path: { projectId, userId: user.id } });
```

## Reference

- The quizzes guide: https://monopane.io/docs/quizzes.md
- Recording progress and completion: the `monopane-user-flow` skill and
  https://monopane.io/docs/user-flow.md
- API reference: https://api.monopane.io/docs
