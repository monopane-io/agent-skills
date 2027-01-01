---
name: monopane-user-flow
description: Build the flow of a person taking a Monopane course (users, enrollments, progress per activity, automatic completion, credentials) with @monopane/sdk, keeping the API key on a server and giving the browser a short-lived user token instead. Use when writing sign-up, enrollment, lesson-player, progress-tracking or certificate code against Monopane, or when deciding where a Monopane key may live.
license: MIT
---

# The user flow in Monopane

A **user** (`usr_`) is a person taking the courses: the customer's customer.
Monopane keeps their records; signing them in is the site's job. People who
sign in to the Monopane console are accounts, not users.

```text
create the user (your own ID as externalId)
  → enroll them in a course                   enrollment: active
    → record progress on each activity        not_started → in_progress → completed
      (a quiz: submit answers instead)
        → last published activity completed   enrollment: completed (automatic)
          → issue a credential                crd_..., verifiable by anyone
```

## Where the key lives

- An **API key** (`mpk_live_` production, `mpk_test_` any other environment)
  acts as the whole project. It belongs on a server only: an environment
  variable or secret store, read at run time. Never put it in client
  bundles, `NEXT_PUBLIC_`/`PUBLIC_`/`VITE_` variables, mobile apps, the
  repository or the conversation. Name only the scopes the code needs
  (`users:write`, `enrollments:write`, `progress:write`, ...).
  To replace one, rotate it rather than making another: the connector's
  `rotate_api_key` (or `monopane keys rotate`, from version 0.4.0 of
  the command line, which writes the env file itself) gives a key like it, and both work for 24 hours unless you say
  otherwise. Put the new one everywhere the old one is used before then.
- When a browser or app should call Monopane directly (read a lesson, record
  progress, submit a quiz), the server signs the person in, then makes a
  **user token** with `createUserToken` and hands that over. The token acts
  as that one user, for 60 seconds to 24 hours (an hour by default), and can
  only read published content and the user's own records, record the user's
  own progress and submit quizzes. It cannot enroll, see other users, change
  content or mark a quiz passed. Make a new one when it expires; deleting the
  user ends it.
- In a paid course, a user's own token gets 402 `PAYMENT_REQUIRED` from the
  activities until the user is enrolled; the outline stays readable.

## Rules that matter

- Pass your own ID for the person as `externalId` (unique in the project and
  environment), so you can find them again (`listUsers` with
  `query.externalId`). `PUT /projects/{projectId}/users/by-external-id/{externalId}`
  creates or updates in one call, for keeping users in step with your own
  system.
- One enrollment per user and course: enrolling again is 409. Look it up
  with `listUserEnrollments` first when unsure.
- One progress record per enrollment and activity: make it when the user
  opens the activity (`createProgress`), then `updateProgress` its `status`;
  or make it done in one call, with `status: "completed"` on `createProgress`.
  A second `createProgress` for the same activity is 409.
- **Completion is automatic.** Do not compute it yourself: when the last
  published activity is completed the enrollment becomes `completed`.
  `listUserEnrollments` with `include: "progress"` gives `{ completed, total }`
  for a progress bar, `started` (any activity opened or done) and
  `onlyActivityType` (the type of a course's one activity, else null).
- A paid course (one with an active offer) enrolls only a user who has paid
  (402 `PAYMENT_REQUIRED`), unless the call sends `grant: true` to give it
  away on purpose, or the user redeems an access code a company was given
  (`POST /projects/{projectId}/access-codes/redeem` with `{ code, userId }`,
  `enrollments:write`; the enrollment's `source` is then `access_code`).
- A course with `prerequisites` enrolls only a user who has completed each
  published one (409 `PREREQUISITES_NOT_MET`, the courses still to do in
  `details.courseIds`, in order); show the person what comes first rather
  than retrying. `grant: true` sets them aside too. An enrollment that
  exists is never held back.
- Credentials: `createCredential` on a completed enrollment (409
  `ENROLLMENT_NOT_COMPLETED` otherwise; asking again returns the same one).
  Its `code` is public: anyone verifies it with `verifyCredential`, no key.
  Only production credentials verify. A valid one is also a signed Open
  Badge 3.0 at its `openBadgeUrl` (text to save as a `.jwt` file, for a
  wallet or a verifier); the field is null when it is revoked or not in
  production.
- Webhooks (`enrollment.completed`, `activity.completed`, ...) tell your
  server when things happen instead of polling.

## With the SDK

On the server: a published course to take, a user, an enrollment, and a
token for that user's browser.

```js
import {
	client,
	createActivity,
	createCourse,
	createCredential,
	createEnrollment,
	createLesson,
	createProgress,
	createUser,
	createUserToken,
	deleteCourse,
	deleteUser,
	getEnrollment,
	listActivities,
	listUserEnrollments,
	listUsers,
	updateActivity,
	updateCourse,
	updateLesson,
	verifyCredential,
} from "@monopane/sdk";

client.setConfig({
	baseUrl: "https://api.monopane.io",
	auth: () => process.env.MONOPANE_API_KEY,
});
const projectId = process.env.MONOPANE_PROJECT_ID;

const { data: course } = await createCourse({
	throwOnError: true,
	path: { projectId },
	body: { title: "Account basics", slug: "skill-user-flow" },
});
const at = { projectId, courseId: course.id };
const { data: lesson } = await createLesson({ throwOnError: true, path: at, body: { title: "Welcome" } });
const inLesson = { ...at, lessonId: lesson.id };
const { data: reading } = await createActivity({
	throwOnError: true,
	path: inLesson,
	body: { title: "Read me", type: "reading", config: { content: "Hello." } },
});
const published = { status: "published" };
await updateActivity({ throwOnError: true, path: { ...inLesson, activityId: reading.id }, body: published });
await updateLesson({ throwOnError: true, path: inLesson, body: published });
await updateCourse({ throwOnError: true, path: at, body: published });

// Your sign-in has identified the person; their ID in your system is externalId.
const { data: user } = await createUser({
	throwOnError: true,
	path: { projectId },
	body: { externalId: "skill-user-flow-1", displayName: "Ada Lovelace", email: "ada@example.com" },
});
const { data: enrollment } = await createEnrollment({
	throwOnError: true,
	path: at,
	body: { userId: user.id },
});
const { data: session } = await createUserToken({
	throwOnError: true,
	path: { projectId, userId: user.id },
	body: { expiresIn: 900 },
});
// Send session.token (and session.expiresAt) to the browser; never the key.
```

In the browser, the same SDK with the user token in place of the key (here
passed per call; a page would call `client.setConfig` with it once):

```js
const asUser = { auth: session.token };
const { data: activities } = await listActivities({ ...asUser, throwOnError: true, path: inLesson });
await createProgress({
	...asUser,
	throwOnError: true,
	path: { projectId, enrollmentId: enrollment.id },
	body: { activityId: activities.data[0].id, status: "completed" },
});

// A user token cannot list other users.
const refused = await listUsers({ ...asUser, path: { projectId } });
console.log(refused.response.status); // 403
```

Back on the server: the enrollment completed by itself, so issue the
credential.

```js
const { data: done } = await getEnrollment({
	throwOnError: true,
	path: { projectId, enrollmentId: enrollment.id },
});
console.log(done.status); // completed

const { data: mine } = await listUserEnrollments({
	throwOnError: true,
	path: { projectId, userId: user.id },
	query: { include: "progress" },
});
console.log(mine.data[0].progress.completed); // 1

const { data: credential } = await createCredential({
	throwOnError: true,
	path: { projectId, enrollmentId: enrollment.id },
});
const { data: check } = await verifyCredential({ throwOnError: true, path: { code: credential.code } });
console.log(check.valid, check.courseTitle); // true Account basics

await deleteCourse({ throwOnError: true, path: at });
await deleteUser({ throwOnError: true, path: { projectId, userId: user.id } });
```

## Reference

- The user flow guide: https://monopane.io/docs/user-flow.md
- User tokens: https://monopane.io/docs/user-tokens.md
- Credentials, scopes and environments: https://monopane.io/docs/authentication.md
- Webhooks: https://monopane.io/docs/webhooks.md
- API reference: https://api.monopane.io/docs
