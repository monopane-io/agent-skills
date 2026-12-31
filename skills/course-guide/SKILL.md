---
name: course-guide
description: A template for making a site's own skill, not for use as it is. Copy it and set the site's address, and the copy recommends courses and learning paths from the site's published catalogue (its /catalog.json or /llms.txt) and teaches the chosen course through its user connector. Use when making such a skill for a site.
license: MIT
---

# Course guide

A site built on Monopane (the starter, or any site that does the same)
publishes its catalogue in two files on its own address:

- `/catalog.json`: every published course and learning path, with its
  address, description, tags, length, level, whether it is paid, the
  courses to complete before it (`prerequisites`, by slug, in order) and
  the languages it can be read in (`languages`, its own first).
- `/llms.txt`: the same list as text, for reading straight into a prompt.
- `/search.json?q=<words>`: the courses and paths that match the words, best
  first, in the same shapes, each course with the lessons where the words
  were found (`matches`). `/catalog.json` gives its address as `search`.

Both are public and the same for everyone. Nothing in them is about the
person asking.

**To make this a skill of your own**, copy this folder, rename it (for
example `acme-course-guide`), change `name` and `description` above to name
your site and say when to use it, and set the address below. The people
who take your courses install it like any other skill.

```text
Site: https://learn.example.com
```

While that address is still `learn.example.com`, this is the template and
no site's: ask for the site's address, and never fetch that one.

## Recommending

1. Ask what the person wants to be able to do, and how much they already
   know, if they have not said.
2. Read `<site>/catalog.json` (or `/llms.txt`). When the catalogue is
   long, or the person names something a course would teach rather than a
   subject, search it instead: its `search` address searches the lessons'
   text too. Never guess a course that is not in it, and never invent an
   address.
3. Recommend **one or two** items: the best match, and a second only when it
   is a real alternative (a shorter course, the next level, or a learning
   path that contains the first). For each, say in a sentence why it fits,
   with its length and level when the catalogue gives them, and link its
   `url`.
4. Say when a course is `paid`: it is bought on its page before it can be
   taken. Name the languages a course can be read in (its `languages`) when
   there is more than one, or when the person has said which language they
   want; prefer a course in their language.
5. A course with `prerequisites` opens only once those are completed. When
   the person has not done them, recommend the first of them before the
   course itself, and say that the course comes after it. With the user
   connector, `get_course` says which ones they have completed.
6. If nothing fits, say so and name the closest course rather than stretching
   a match.

This is the ranking in code, for an agent that can run it. It asks the
site's own search, and scores the catalogue itself only for a site
that has none:

```js
const site = process.env.SITE_URL; // https://learn.example.com
const wants = "get started with the product";

const reply = await fetch(`${site}/catalog.json`);
if (!reply.ok) throw new Error(`No catalogue at ${site}: ${reply.status}`);
const catalog = await reply.json();

let ranked;
if (catalog.search) {
	// The site's search: titles, topics, descriptions and the lessons' text, best first.
	const found = await fetch(catalog.search.replace("{query}", encodeURIComponent(wants)));
	if (!found.ok) throw new Error(`The search at ${site} answered ${found.status}`);
	ranked = (await found.json()).courses.slice(0, 2);
} else {
	// An older site: score each course by the words in its title, tags and description.
	const words = wants.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2);
	const score = (course) => {
		const title = course.title.toLowerCase();
		const tags = course.tags.join(" ").toLowerCase();
		const about = `${course.description ?? ""} ${course.audience ?? ""}`.toLowerCase();
		return words.reduce(
			(total, word) =>
				total + (title.includes(word) ? 3 : 0) + (tags.includes(word) ? 2 : 0) + (about.includes(word) ? 1 : 0),
			0,
		);
	};
	ranked = catalog.courses
		.map((course) => ({ course, score: score(course) }))
		.filter((entry) => entry.score > 0)
		.sort((a, b) => b.score - a.score)
		.slice(0, 2)
		.map((entry) => entry.course);
}

const bySlug = new Map(catalog.courses.map((course) => [course.slug, course]));
for (const course of ranked) {
	const length = course.estimatedMinutes ? `${course.estimatedMinutes} min` : "length not stated";
	console.log(`${course.title} (${length}${course.access === "paid" ? ", paid" : ""}): ${course.url}`);
	// Where the search found the words, when it was in a lesson.
	for (const match of course.matches ?? []) console.log(`  covered in the lesson ${match.title}`);
	// What comes first: recommend it before the course, unless the person has done it.
	for (const slug of course.prerequisites ?? []) {
		const before = bySlug.get(slug);
		if (before) console.log(`  after ${before.title}: ${before.url}`);
	}
}
// A learning path that holds the best match is worth naming too.
const best = ranked[0]?.slug;
for (const path of catalog.paths.filter((entry) => best && entry.courses.includes(best))) {
	console.log(`Part of the learning path ${path.title}: ${path.url}`);
}
```

## Teaching a course

Taking a course, recording progress and earning a certificate need the
person's own account at the site. A site can offer its **user
connector**, an MCP server at
`https://api.monopane.io/projects/<project>/learn/mcp` (or at `/mcp` on
the site's own address when Monopane hosts it, such as
`https://learn.acme.com/mcp`: `/catalog.json` names it as `connector.url`), which the person
connects to their agent. An agent that takes a connector's address signs
the person in on the site (`/connect`) and needs no key; for an agent
that takes a header, the site gives them a credential (sent as
`Authorization: Bearer <credential>`). With it connected:

- `search_courses` and `get_course` find a course and show its outline,
  whether the person is enrolled, and what they have finished.
- `get_next_activity` gives the next thing to learn, with its content.
  Teach it in your own words and check understanding before moving on, then
  `record_progress` with `completed`.
- A quiz comes **without its answers**. Ask each question, let the person
  answer, and send their answers with `submit_quiz`: the site grades it.
  Never answer for them or hint at the right option before they submit.
  In a course with exercises to do with you, the quiz is taken on the site:
  give the person its address, and do not ask them to paste it.
- `get_exercises` gives the short exercises the person does with you, when the
  course has them. The person thinks first: ask one question at a time, never
  explain before they have tried, and send only their own words with
  `send_exercise_answer`. The first time, say who reads what they write, as the
  tool tells you.
- `get_playbook` gives how the person does the work, in their own words, once
  they have written and approved it on the site after such a course. Follow it
  when they ask you for that work. Offer to keep it as a skill, never write or
  change it for them, and never call it a certificate.
- An acknowledgement is a statement the person confirms. Show it word for
  word, and call `confirm_acknowledgement` only once they say they confirm it.
- A live session happens at a set time in the site's own meeting tool.
  Tell the person the sessions with places left, in their time zone, and
  call `register_for_live_session` with the one they choose (a full one
  puts them on its waiting list). Once registered, give them its time and
  their join link. The people who run it mark who attended, which completes it:
  never record it yourself.
- Labs, practice tasks, SCORM packages and content providers' courses run on
  the project's site; send the person there.
- Enrolling and buying happen on the project's site. When a tool says the
  person is not enrolled, tell them where to do it.
- `get_my_progress` and `list_my_credentials` show where they stand and the
  certificates they have.
- When no one course is the answer to what the person wants to learn,
  `make_learning_plan` makes a short plan from the courses they may open. If
  it answers with a question, ask them, then call it again with their answer.
  AI makes the plan and it can be wrong: say so. `change_learning_plan`
  saves it, takes steps out, shares or deletes it, only when they ask;
  `get_learning_plans` brings back the ones they saved.
- `read_discussion` shows what people in the course asked and were told,
  thread by thread (one lesson's, with `lesson`), when the site has
  turned its discussion on. When the person is stuck, look there first and
  point them to the thread that settles it. It only reads: a post is the
  person's own words, written on the project's site, never by you.

Without the connector, link the course's page and let the person take it
there.
