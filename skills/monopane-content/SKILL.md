---
name: monopane-content
description: Model and write course content in Monopane (courses, optional modules, lessons, activities of type reading, video, external_link, embed, quiz, scorm, lab, practice, live_session, hand_in, observation, role_play or taught_session), order it and publish it, with @monopane/sdk or the API. Use when creating, importing, restructuring or publishing courses in a Monopane project, or when code reads course content to show it on a site.
license: MIT
---

# Course content in Monopane

Monopane stores the records of a course; the site that shows it belongs to
the person you work for. Content is a tree inside one project and one
environment:

```text
Course            crs_...   title, slug (unique, lowercase-and-hyphens)
├── Module        mod_...   optional: groups lessons
│   └── Lesson    lsn_...
│       └── Activity  act_...   reading | video | external_link | embed | quiz | scorm | lab | practice | live_session | hand_in | observation | role_play | taught_session
└── Lesson        lsn_...   a lesson may sit directly under the course
    └── Activity  act_...
```

## Rules that matter

- **Everything is created as a `draft`.** A user sees an item only when it
  and everything above it is `published`: the activity, its lesson, the
  lesson's module if it has one, and the course. Publish from the bottom up
  (activities, then lessons, then modules, then the course) so nothing
  appears half-built, or publish a whole course and every draft in it in
  one request: `POST /projects/{projectId}/courses/{courseId}/publish`
  (archived items stay archived). `GET .../courses/{courseId}/drafts` counts
  what is still a draft, activities included, and `GET .../checks`
  (`check_course`) says whether it is `ready` and lists `findings`, each
  with a `severity`. Do not publish while `ready` is false: an `error` (no
  lesson, a lesson with no activity, a module not published holding
  published lessons, an empty reading, a SCORM activity with no package)
  stops it. A `warning` (drafts, no description or cover, a quiz everyone
  passes, each language's items not translated or changed since) weakens
  it; tell the person. Before people take a course, offer to rehearse it
  (`rehearse_course`, or `POST .../rehearsals`): AI readers take its quizzes
  and say which questions the course never answers, which have two right
  answers, which can be guessed and which terms come unexplained. Say about
  what it costs first; its findings are advice. `archived`
  hides an item the way `draft` does.
- **Say what you wrote a lesson from.** When a lesson comes from public pages
  (help pages, release notes, a policy), name them:
  `set_lesson_sources`, or `PUT /projects/{projectId}/lessons/{lessonId}/sources`
  with `{ "urls": [...] }`, at most 10. Monopane reads them again once a week,
  and when one changes in a way that makes the lesson wrong, a person is shown
  what to change. A page behind a sign-in or drawn by a script cannot be
  read: its `problem` says so.
- **A project may ask for approval before publishing** (`contentApproval` on
  the project, turned on by an owner or admin in the site's admin area,
  Settings, Approval, or the console). Then an agent, a key, a partner or a member changes only
  drafts: publishing, and any change to what is published or in review, is
  403 `APPROVAL_REQUIRED`. Submit a draft with `status: "in_review"` (and
  withdraw it with `draft`); an owner or admin publishes it. Over the MCP
  connector nobody approves while approval is on.
- **Completion counts published content only.** An enrollment completes when
  the user has completed every published activity in a published lesson (in
  a published module). A course with no published activity never completes.
- **A course can need others first.** Its `prerequisites` are up to 10
  courses of the same project and environment, in the order to take them,
  set with `PUT /projects/{projectId}/courses/{courseId}/prerequisites`
  (`{ "courseIds": [...] }`, replacing the list). Enrolling a user who has
  not completed every published one is 409 `PREREQUISITES_NOT_MET` (the
  courses still to do in `details.courseIds`) unless the enrollment is a
  grant; a course that needs itself, directly or through others, is 422
  `PREREQUISITE_CYCLE`. Use them when a course assumes another ("Advanced
  reporting" after "Reporting basics"); a learning path holds an order only
  for the people enrolled in it.
- **An API key sees drafts.** A site's server that reads with a key must ask
  for `status: "published"` on every list and check the parents it shows. A
  user's own token sees only published content.
- **Order** is a 0-based `position`. Leave it out and the item goes last. To
  reorder, send all the IDs in order to the collection's `reorder` route
  (`reorderModules`, `reorderLessons`, `reorderActivities`). Lesson
  positions run across the whole course, modules included.
- **Activity `config` depends on `type`**, and the API checks it:
  `reading` takes `content` (Markdown, up to 100,000 characters: a
  callout of a kind starts `> [!TIP]` (or `NOTE`, `IMPORTANT`, `WARNING`,
  `CAUTION`), a block of code names its file as ```` ```ts title="src/app.ts" ````,
  and `![what it shows](url "Caption")` alone on a line has a caption) and
  `estimatedMinutes`; `video` and `external_link` take an `https` `url`
  (a link with `buttonLabel`, such as "Make your own copy", and an `https`
  `imageUrl` shows as a card with a button: a template to copy); `embed`
  takes the `https` `url` of a page hosted elsewhere (a game, a simulation),
  framed in the lesson, with `height` (200 to 2000, default 600) and
  `description`;
  `quiz` takes `questions` and `passingThreshold` (see the
  `monopane-quizzes` skill); `scorm` takes a `description`, and its SCORM
  package (a zip) is uploaded afterwards (`createScormUpload`, a `PUT` of the
  zip, `completeScormUpload`) and played through `launchActivity` (see
  https://monopane.io/docs/content-model.md). `lab` is hands-on work in the
  person's own product: `mode: "check"` with 1 to 20 `steps` (`id`, `title`,
  Markdown `instructions`, and a public `https` `checkUrl` on their backend,
  which Monopane asks, signed, whether the user did the step; optional
  `points`, `hints` and `area`) and optional `sequential`, `passMark`,
  `environmentUrl` (their address that makes each person a place to work) and
  `exam` (`timeLimitMinutes`, `maxAttempts`, `cooldownMinutes`: an unsupervised
  exam, checked at its end; make practice a second lab),
  `mode: "embed"` with a lab provider's `embedUrl`,
  `mode: "lti"` with the `providerId` of a registered lab provider and the
  lab's `launchUrl` there: it opens signed in and sends its score back, or
  `mode: "ai"`, `kind: "find_and_fix"`: a piece of AI work (`format` `text`,
  `table` or `code`, in `parts`) with planted `errors` the person corrects, each
  with what is accepted and an `explanation`, and always a `goodAnswer` and a
  `poorAnswer`, which are tried when it is published, or
  `mode: "ai"`, `kind: "prompt"`: a `description` of a task the person writes a
  prompt for, the `model` that runs it, `examples` they try it on and
  `hiddenCases` it is tested on, each with an `input` and the `checks` its answer
  has to meet, and again both answers, which `test_lab` tries. It needs a budget
  for AI labs. The starter has no page for either kind yet. Checks
  are signed with the environment's check secret, which an owner or admin
  makes (see https://monopane.io/docs/labs.md and the `monopane-labs` skill). Before publishing a lab with an
  `environmentUrl`, test it (`POST /projects/{projectId}/activities/{activityId}/tests`,
  or the connector's `test_lab`): it proves that each step's check fails before
  the work is done and passes after. `practice` is a task on the
  person's own site, graded by their own backend: `url` (`https`, where the
  task is) and `description`; their backend reports each attempt's result
  with a key that has `assessments:write`, and a passed one completes it
  (see https://monopane.io/docs/practice.md). `live_session` is taught at a
  set time in the person's own meeting tool: `description` (Markdown) and
  `emails` (default true); its times are sessions scheduled under it
  (`createLiveSession`: `startsAt`, `timeZone`, `durationMinutes`,
  `capacity`, an `https` `joinUrl` or a `location`, or `meetingProvider:
  "zoom"` when a Zoom account is connected), users register for
  one, and attendance the project's team marks completes it (see
  https://monopane.io/docs/live-sessions.md). `hand_in` is work a user hands
  in on the project's site (text, files or both) for someone on its team
  to grade with written feedback: `instructions` (Markdown), `text` and
  `files` (both true unless set), `maxScore` with `passMark` or neither, and
  `reviewers` (accounts or local admins who can grade); a pass completes it
  (see https://monopane.io/docs/hand-ins.md). `observation` is work someone
  watches the user do and signs by a link on their phone: `instructions`,
  `scoringGuideId` (a published scoring guide, always), `assessors` (`people`,
  `manager`, `outside`: ask who they are, never make up an address) and
  `linkDays` (same guide). `role_play` is a conversation
  by text with a character an AI plays, with feedback only the user sees:
  `situation` (Markdown), `userRole`, `goal`, `characterName`, `character`
  (who they are and want; only the AI reads it), `opening` (their first words),
  `criteria` (1 to 8 things good looks like), and optional `difficulty`
  (`easy_going`, `neutral`, `difficult`), `maxTurns` (3 to 20) and
  `backgroundCourseId`; finishing it completes it, whatever the feedback says. Try
  it (`tryRolePlay`, or the connector's `try_role_play`) before publishing. It needs the
  AI budget of the tutor and role-plays (see
  https://monopane.io/docs/role-plays.md). `taught_session` is the AI tutor
  teaching a subject from your sources: `subject`, `level`, `minutes`,
  `sources` (courses, and PDFs uploaded to the lesson) and an `outline` of
  sections, each with an `id`, a `title`, `goals` and the lessons it is taught
  from. `draftSessionOutline` (the connector's `draft_session_outline`) writes the outline;
  it is published only once tried as it is (`tryTaughtSession`, or
  `try_taught_session`), on the same budget (see
  https://monopane.io/docs/taught-sessions.md). A `video`'s `url`
  is a video host's page, a file elsewhere, or an MP4 (H.264, up to 500 MB)
  kept by Monopane. It also keeps SCORM packages and the pictures and PDFs of
  courses (a course's cover, a reading's picture), and a video's `captions`
  (WebVTT, up to 1 MB). A picture, PDF, video or caption file is uploaded
  with `createUpload`, a `PUT` and `completeUpload` (see "Pictures, PDFs and
  videos" in https://monopane.io/docs/content-model.md).
- **Lessons can open over time.** A lesson or module may have
  `releaseAfterDays` (1 to 3650 days after the user enrolls) or
  `releaseDate` (`2027-01-12`: the start of that day, UTC; or a time with a
  zone), never both; a lesson in a module opens at the later of the two.
  A course with `sequential: true` opens each published lesson once every
  published lesson before it is complete. Until a lesson opens, a user's own
  credential gets 403 `LESSON_NOT_OPEN` for its activities, and recording
  work on them is 409 `LESSON_NOT_OPEN` with any credential. A site asks
  `GET .../enrollments/{enrollmentId}/lessons` (`listEnrollmentLessons`)
  which lessons are `open`, `scheduled` (`opensAt`) or `waiting`
  (`waitingFor`); see https://monopane.io/docs/content-model.md.
- **Deleting a course deletes everything in it**, enrollments, progress and
  credentials included. Ask the person before deleting anything.
- Scopes: `content:read` to read, `content:write` to write. The connector's
  tools (`create_course`, `create_lesson`, `create_activity`,
  `update_course`, ...) do the same as the SDK calls below.

## With the SDK

The API key stays on a server, in an environment variable, never in code
that reaches a browser (see the `monopane-user-flow` skill).

```js
import {
	client,
	createActivity,
	createCourse,
	createLesson,
	createModule,
	deleteCourse,
	listCourses,
	listLessons,
	reorderLessons,
	updateActivity,
	updateCourse,
	updateLesson,
	updateModule,
} from "@monopane/sdk";

client.setConfig({
	baseUrl: "https://api.monopane.io",
	auth: () => process.env.MONOPANE_API_KEY,
});
const projectId = process.env.MONOPANE_PROJECT_ID;

// A course with one module, two lessons in it and a reading in each.
const { data: course } = await createCourse({
	throwOnError: true,
	path: { projectId },
	body: { title: "Platform basics", slug: "skill-platform-basics", tags: ["onboarding"] },
});
const at = { projectId, courseId: course.id };
const { data: module } = await createModule({
	throwOnError: true,
	path: at,
	body: { title: "Getting started" },
});
const lessons = [];
for (const title of ["Signing in", "Your dashboard"]) {
	const { data: lesson } = await createLesson({
		throwOnError: true,
		path: at,
		body: { title, moduleId: module.id },
	});
	const { data: activity } = await createActivity({
		throwOnError: true,
		path: { ...at, lessonId: lesson.id },
		body: { title, type: "reading", config: { content: `# ${title}\n\nHow it works.` } },
	});
	lessons.push({ lesson, activity });
}

// Put the second lesson first: every ID, in the order wanted.
await reorderLessons({
	throwOnError: true,
	path: at,
	body: { order: [lessons[1].lesson.id, lessons[0].lesson.id] },
});

// Publish from the bottom up.
const published = { status: "published" };
for (const { lesson, activity } of lessons) {
	const path = { ...at, lessonId: lesson.id };
	await updateActivity({ throwOnError: true, path: { ...path, activityId: activity.id }, body: published });
	await updateLesson({ throwOnError: true, path, body: published });
}
await updateModule({ throwOnError: true, path: { ...at, moduleId: module.id }, body: published });
await updateCourse({ throwOnError: true, path: at, body: published });

// What a site's server reads: the published course by its slug, its lessons in order.
const { data: found } = await listCourses({
	throwOnError: true,
	path: { projectId },
	query: { slug: "skill-platform-basics", status: "published" },
});
const { data: outline } = await listLessons({
	throwOnError: true,
	path: { projectId, courseId: found.data[0].id },
	query: { status: "published" },
});
console.log(outline.data.map((lesson) => lesson.title)); // [ 'Your dashboard', 'Signing in' ]

await deleteCourse({ throwOnError: true, path: at });
```

Every SDK call returns `{ data, error, response }`; with `throwOnError: true`
it throws the API's error body (`{ error: { code, message } }`) instead.
Lists are `{ data: [...], nextCursor }`: pass `query.cursor` for the next
page.

## Before you build

- Before writing course text, read the project (`get_project`, or the SDK's
  `getProject`) and follow its `writingInstructions` when it is set.
- Ask what the course is for and who takes it, then propose an outline
  (modules only if there are more than a handful of lessons) before
  creating anything.
- A key acts in one environment: `mpk_live_` is `production`, `mpk_test_`
  another (such as `staging`). Draft and try content with a non-production
  key; it never shows on the live site.
- Learning paths (`createPath`, `setPathCourses`) put several courses in
  order; see the user flow guide.
- The person may have the course already, as a PDF, slides or a Word
  file. You can write it from that yourself; or Monopane drafts one in a
  job (`createCourseDraft`: `POST /projects/{projectId}/courses/drafts`
  with the file base64 as `document` or `text`, and `audience`), which
  answers 202 with the job; once `getJob` says `completed`, its
  `result.courseId` is a new draft course to read through and change. It
  needs the organization's included AI or the environment's AI budget above
  zero (409 `AI_BUDGET_REACHED`
  otherwise), and is what the site's admin area offers under Courses,
  "Draft from a document".
- An old Flash course, or a SCORM course whose source is lost, is rebuilt
  from its files: the `monopane-old-course` skill.

## In several languages

A course for people who read different languages is one course with
translations, never a copy per language: a copy splits enrollments,
progress, assignments and reports. To translate one:

1. Set the course's own `language` (`updateCourse`, `en`) if it has none.
2. Write each item's words in the language, top down:
   `PUT .../translations/{language}` on the course, its modules, lessons and
   activities (the connector's `set_translation`, with `kind` and the IDs).
   Translate words and addresses only: titles, descriptions, objectives, a
   reading's `content`, a video's `transcript` and `url`, an
   acknowledgement's `statement`, a lab step's `instructions`, a quiz's
   `questions`. A quiz keeps its questions (by `id`), their number of
   options and its right answers at the same places, as option text in the
   language. Anything else is 422.
   Or have Monopane draft every item not translated yet with AI, in a job:
   `translateCourse` (`POST .../courses/{courseId}/languages/{language}/translate`,
   the connector's `translate_course`). It keeps what is translated already
   and leaves the language a draft (409 `TRANSLATION_RUNNING` while a job for it runs; `skipped` also counts items left when included AI and the budget ran out, and running it again translates them); it needs the organization's
   included AI or the environment's AI budget above zero (409 `AI_BUDGET_REACHED`) and a language not published yet
   (409 `LANGUAGE_PUBLISHED`).
3. Read it as a user would before publishing: any content read with
   `?language=fr&drafts=true`. `listCourseTranslations`
   (`list_translations`) says how many published items still lack the
   language; `check_course` names each item not translated, or changed
   since it was.
4. Publish the language: `publish_translation`, or `published: true` on the
   course's own translation sent with its words (a `PUT` replaces them). Items not translated yet show in the course's
   own words, and `contentLanguage` on each says which.

A site reads content with `language`, and sends it with a quiz's
submission and an acknowledgement; see "A course in several languages" in
https://monopane.io/docs/content-model.md.

## Reference

- The content model guide: https://monopane.io/docs/content-model.md
- Every guide: https://monopane.io/llms.txt
- API reference: https://api.monopane.io/docs (method names are the
  operation IDs)
- Search the guides: `GET https://api.monopane.io/docs/search?q=<words>`
