---
name: monopane-own-header
description: For a coding agent working in a repository, not a chat. Put a company's own website header (its real Vue, React, Svelte or Astro component, or a rebuild of it) on a Monopane academy, fed the academy's links by academyNav, and show it on a preview, from a copy of the astro-academy starter (push a branch) or on an academy Monopane runs from its template (commit to its source through the API). Use when someone wants the academy to wear their website's header or navigation bar, or pastes the "Bring your own header" prompt from the academy's admin area.
license: MIT
---

# Bring your own header

Monopane's academy starter (https://github.com/monopane-io/astro-academy)
chooses its header in one place, the `SiteHeader` import of
`src/layouts/Base.astro`, and gives any header what the academy needs as data:
`academyNav(Astro)` from `src/lib/academy-nav.ts`.

```text
{
  name: "Acme Academy",                       // the academy's name, linked to "/"
  pages: [{ href: "/", label: "Courses", current: true }, ...],
                                              // My learning, My team, Admin by who is looking
  user: { name: "Ada", email: "..." } | null, // the signed-in user
  signIn: { href: "/sign-in", label: "Sign in" },  // shown while user is null
  signOut: "/sign-out",                       // a form that POSTs, shown while user is set
  company: { links: [...], action: {...} | null }  // the company's links, from the settings
}
```

Work with the company's rights to its own website code: Monopane never
copies it. Where the academy's code is decides how the work gets there:

- **A copy of the starter** (the academy deploys from a repository): work in
  that repository and push a branch (step 5).
- **An academy Monopane runs from its template** (the prompt says so, with
  the project's ID): Monopane keeps its source. Get it first, work in that
  folder, and commit the files you changed back through the API (step 6).
  Its dependencies and build (`package.json`, `package-lock.json`,
  `astro.config.mjs`, `wrangler.jsonc`) stay the template's, so new versions
  of it keep reaching the academy: add no integration and no package, and
  rebuild the header as an Astro component (step 3, the third way). A header
  that needs its own framework or package takes the academy home first (the
  console's Take it home), then follows the steps for a copy.

## 0. On a template: get the academy's source

You need an API key of the project with `deployments:read` and
`deployments:write` (the console's project settings, API Keys), or the
person's admin key. The newest commit is the first in the list; its archive
unpacks into one folder named after it.

```text
curl -s -H "Authorization: Bearer $MONOPANE_API_KEY" \
  "https://api.monopane.io/projects/$PROJECT_ID/source/commits?limit=1"
# -> { "data": [{ "id": "cmt_...", ... }] }: that is the parent
curl -s -H "Authorization: Bearer $MONOPANE_API_KEY" \
  "https://api.monopane.io/projects/$PROJECT_ID/source/commits/$PARENT/archive" | tar xz
cd $PARENT && git init -q && git add -A && git commit -qm source && npm ci
```

The local Git repository is only there to see what you change (`git
status`); it is never pushed anywhere.

## 1. Find out how the website is built

The admin area's Settings, Import brand, says it for an academy run as its
own code, in the prompt it offers. Through the API, `POST
/projects/{projectId}/branding/import` with `{ "address": "acme.com" }`
answers `site.framework`: `nuxt`, `next`, `astro`, `sveltekit`, `gatsby`,
`webflow`, `wordpress` or `other`, with the header's links
(`navigation`) and logo (`proposal.logoUrl`). On a template it answers a
job (202) and also commits the academy's theme to its source: the answer is
the job's `result` (`GET /projects/{projectId}/jobs/{jobId}`, which takes
`analytics:read`), and its commit is `result.source.commit`
(`result.source` is null when Monopane could not write one), so get the source (step 0) after the job
ends.

## 2. Add Astro's integration for it (a copy of the starter)

| Website | In the academy | Where its header usually is |
| --- | --- | --- |
| Nuxt | `npx astro add vue` | `components/` or `app/components/` (`AppHeader.vue`), used from `layouts/default.vue` or `app.vue` |
| Next.js | `npx astro add react` | `components/` or `app/` (`Header.tsx`), used from `app/layout.tsx` |
| Gatsby | `npx astro add react` | `src/components/header.js` |
| SvelteKit | `npx astro add svelte` | `src/lib/components/` (`Header.svelte`), used from `src/routes/+layout.svelte` |
| Astro | nothing | `src/components/Header.astro` |
| Webflow, WordPress, other | nothing | no component: rebuild it |

## 3. Bring the header in

- Best: a package the website already shares (its design system), added as
  a dependency, so the two never drift.
- Next: the component and what it imports (styles, icons, its logo), copied
  from the website's repository, if you can reach it. Leave out what only the
  website needs (its store, its router: use plain `<a href>` links).
- Otherwise, and always on a template: rebuild it as an Astro component
  (`src/components/company/CompanyHeader.astro`) from the live site's markup
  and computed styles, with a small `<script>` for its menu button if it has
  one.

Tell the person which of the three you did.

## 4. Render it with academyNav

Make `src/components/company/Header.astro`:

```text
---
import { academyNav } from "../../lib/academy-nav";
import CompanyHeader from "./CompanyHeader.vue";
---

<CompanyHeader client:load nav={academyNav(Astro)} />
```

On a template, the component is `./CompanyHeader.astro` and takes no
`client:load`. Then point the `SiteHeader` import of `src/layouts/Base.astro`
at it, and change nothing else there:

```text
import SiteHeader from "../components/company/Header.astro";
```

Leave `src/components/blocks/SiteHeader.astro` as it is: it is the file of
the template's that changes most, and on a template an edit to it conflicts
with every new version that changes it, which holds the academy on its
version.

In the component, render `nav.pages` (with `aria-current="page"` on the
`current` one) in its menu or in a second row, then the account: the user's
name and a `<form method="post" action={nav.signOut}>` with a Sign out
button, or a link to `nav.signIn.href` with `data-astro-prefetch="false"`.
Every page stays reachable in a wide window and on a phone (its menu
button). `client:load` only when it needs a script on the page.

Keep the rules of `DESIGN.md`, "Bring your own header": the header renders
the same whether the client router swaps the page or a lesson loads whole;
no cookie with `Domain`, and no signed-out page that depends on a cookie;
give the component `academyNav`'s answer and nothing more (a hydrated
component's props are written into the page). `tests/own-header` in the
starter is a worked example with a Vue header.

## 5. Check it and push a branch

```text
npm test
npm run check
npm run build
git switch -c own-header && git push -u origin own-header
```

On Monopane, a branch other than the default builds a preview with its own
address (`list_deployments`, or `GET /projects/{projectId}/deployments`). If
your client offers MCP events, subscribe to `deployment.ready` with
`project_id` now and wait for the event whose `commitSha` is the pushed
commit's; after 15 minutes without one, read its status. Otherwise poll.
Open it signed out and signed in, on a wide window and on a phone, and send
the person its address and what you could not bring over.

## 6. On a template: commit the files you changed

Run the checks of step 5 (not the push), then send every file `git status`
shows as changed, added or deleted, in one commit on top of the parent from
step 0. `content: null` deletes a file; a binary one (an image) goes as
`"encoding": "base64"`. Leave out what the build makes (`node_modules/`,
`dist/`). A commit that changes the template's own files (`package.json`,
`package-lock.json`, `astro.config.mjs`, `wrangler.jsonc`) is refused (422
`TEMPLATE_FILE`).

```text
POST https://api.monopane.io/projects/$PROJECT_ID/source/commits
Authorization: Bearer $MONOPANE_API_KEY

{
  "parentId": "cmt_...",
  "message": "The company's own header",
  "files": [
    { "path": "src/layouts/Base.astro", "content": "..." },
    { "path": "src/components/company/Header.astro", "content": "..." },
    { "path": "src/components/company/CompanyHeader.astro", "content": "..." },
    { "path": "public/company-logo.svg", "content": "..." }
  ]
}
```

The answer is `{ commit, deployment }`: Monopane builds the commit as a
preview (`deployment.status` goes from `queued` to `ready`; follow it with
`GET /projects/$PROJECT_ID/deployments/$DEPLOYMENT_ID`), at
`deployment.url`. A preview asks for a Monopane sign-in (unless the
project turned protection off): to fetch it from a
script, make a bypass secret (`POST
/projects/$PROJECT_ID/deployment-protection/bypass`, an owner's or admin's,
or a key with `deployments:write`), send it in the
`x-monopane-protection-bypass` header, and remove it after (`DELETE` on the
same address). A 409 `STALE_PARENT` means someone
committed first: get the newest source again, make your change on top of
it and commit again. A build that fails says why in its log
(`GET .../deployments/$DEPLOYMENT_ID/log`); fix it in a new commit. Open the
preview as in step 5 and send the person its address: nothing is live
until they promote it.
