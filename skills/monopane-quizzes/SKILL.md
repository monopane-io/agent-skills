---
name: monopane-quizzes
description: Write Monopane quiz activities (multiple_choice, multi_select, fill_in_blank, short_answer questions and a passing threshold), show them without their answers, and submit a user's answers for Monopane to grade, with @monopane/sdk. Use when creating or editing quizzes in a Monopane course, or building the page where a user takes one.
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
an `id` you choose (unique in the quiz), a `type` and `text`:

| `type` | Answer key | Right when |
| --- | --- | --- |
| `multiple_choice` | `options` (2 to 10), `correctAnswer` | the answer equals `correctAnswer` |
| `multi_select` | `options`, `correctAnswers` | exactly those, no more, no fewer |
| `fill_in_blank` | `acceptedAnswers` | equals one of them |
| `short_answer` | `acceptedPatterns` | contains one of them |

Letter case is ignored, and, except for `short_answer`, spaces at either
end. Every question weighs the same; an unanswered one is wrong.
`correctAnswer` must be one of `options` word for word.

Write questions that test what the lesson taught, with plausible wrong
options, and list several `acceptedAnswers` for a blank (spellings,
abbreviations). Keep `short_answer` patterns short and distinctive, since
any answer containing one passes.

## Rules that matter

- **Never send the answer keys to a browser.** Reading a quiz with an API
  key returns them. On a site's server, read it with `query: { answers:
  "omit" }` (`getActivity`, `listActivities`). A user token never gets them.
- **Grading is Monopane's.** Submit with `createSubmission` to the user's
  enrollment: `activityId` and one answer per question, each with its
  `questionId` and `type`; `multi_select` sends `answers` (a list), every
  other type `answer`. The reply has `score` (0 to 1), `passed` and
  `results` (which questions were right), never the correct answers, so it
  can be shown as it is.
- **Progress follows the submission.** The quiz's progress record is made or
  updated: `attempts` + 1, `score`, `bestScore`, and `status` `completed`
  when passed (it stays completed) or `attempted` when not. A passed quiz
  counts towards completing the course. Do not `updateProgress` a quiz to
  completed: a user token is refused, and it skips the grading.
- Attempts are unlimited. To limit them, read the progress record's
  `attempts` on the server before showing the quiz again.
- The enrollment must be `active` (422 `INVALID_STATE`); submitting needs
  `progress:write`, reading submissions `analytics:read`.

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
