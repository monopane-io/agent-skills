---
name: monopane-starter
description: For a coding agent working in a repository, not a chat. Deploy Monopane's starter (an Astro site with a course catalogue, lesson player, quizzes, progress and certificates) to monopane.dev from the person's own GitHub repository, follow its deployments, and change a copy of it. Use when someone wants a site (or an academy) for the people taking their Monopane courses, asks to deploy or host one, or is working in a copy of the astro-academy starter.
license: MIT
---

# The starter

Monopane keeps the courses; the starter is a ready-made site that shows
them: https://github.com/monopane-io/astro-academy. Monopane hosts it at
`<name>.monopane.dev` the way Vercel hosts a site: the person's GitHub
repository is connected to their Monopane project, every push to the default
branch builds production, and every other branch builds a preview with its
own address. The repository needs no workflow, deploy script or secret.

## Deploying it

1. **List the starters** (no key needed). There is one today,
   `astro-academy`:

   ```sh
   curl -sf https://api.monopane.io/starters | node -e '
   	const { data } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
   	console.log(data.map((starter) => starter.id)); // [ "astro-academy" ]
   '
   ```

2. **Ask for the repository.** With the connector: `deploy_starter` with
   `project_id`, `starter` and `repository_name` (`address_name` sets
   `<name>.monopane.dev`, the project's slug by default). Without it, with a
   key that has `deployments:write` (`authorizeTemplateRepository` in the
   SDK):

   ```text
   POST https://api.monopane.io/projects/{projectId}/github/template-authorization
   {"template": {"starter": "astro-academy", "repositoryName": "training"}}

   → 200 {"url": "<GitHub's approval page>", "address": "https://training.monopane.dev", "repository": "<account>/training"}
   ```

   Either takes an owner or admin of the project's organization.
3. **Send the person to `url`.** It is GitHub's page where they approve
   creating the repository in their own account; you cannot approve it for
   them, and it works for 15 minutes. Monopane then creates the repository,
   connects it and builds it.
   - `409 GITHUB_NOT_CONNECTED`: no GitHub account is connected yet. Its
     `details.connectUrl` is the console page where the person presses
     "Connect GitHub". Send them there, then call again.
   - `422 INSTALLATION_REQUIRED`: several are connected. Ask which one and
     pass `template.installationId` (`installation_id` on the tool).
4. **Follow the first deployment** (`list_deployments`, `get_deployment`, or
   the SDK below) until it is `ready`. It moves through `queued`,
   `building`, `uploading` and `ready`, or ends `failed` with
   `statusReason`; the build log is
   `GET /projects/{projectId}/deployments/{deploymentId}/log`. The site is
   then at the project's `address.url`. If your client offers MCP events,
   subscribe to `deployment.ready` with `project_id` now and wait
   for the event whose `deploymentId` is the deployment's, instead of polling;
   a failed deployment sends no event, so after 15 minutes without one, read
   the deployment's status. Without events (claude.ai connectors, older
   clients), poll as above.

```js
import { client, getProject, listDeployments } from "@monopane/sdk";

client.setConfig({
	baseUrl: "https://api.monopane.io",
	auth: () => process.env.MONOPANE_API_KEY,
});
const projectId = process.env.MONOPANE_PROJECT_ID;

const { data: project } = await getProject({ throwOnError: true, path: { projectId } });
// Both null until a repository is connected; then { name, url } and "<owner>/<name>".
console.log(project.address?.url, project.link?.repository);

const { data: deployments } = await listDeployments({ throwOnError: true, path: { projectId } });
for (const deployment of deployments.data) {
	console.log(deployment.target, deployment.status, deployment.statusReason ?? "");
}
```

## Before real people use it

- A new site has no courses and says so. Offer to write a first one (the
  `monopane-content` skill), or the person writes it at `/admin` on the
  site, signed in with their Monopane account ("Sign in with a Monopane
  account instead" on the page that opens).
- On monopane.dev, production signs people in with a link Monopane emails
  them (`AUTH_MODE` `magic-link`) from the first deployment; previews keep
  demo sign-in, where anyone signs in as anyone. If the people taking the
  courses already have accounts with the person's own product, offer single
  sign-on with it instead: set `AUTH_MODE` to `jwt` or `oidc` in the
  project's environment variables (the starter's README, "Signing users in
  with your own product"). `SSO_JWT_SECRET` and `OIDC_CLIENT_SECRET` are for
  the person to set as secrets; never write them into the repository or the
  conversation. A copy run on the person's own Cloudflare account starts in
  demo mode.
- The site can have an AI tutor beside each lesson, and a box on its home
  page, "What would you like to learn?", that answers a signed-in person with a
  short plan of the site's own courses. The tutor answers people's questions from the site's own courses,
  with links to the lessons it used, explains words selected in a lesson, asks
  practice questions about it, and never answers a quiz they have open. It is off until an owner or admin turns it on (the admin area's
  Settings, Tutor; or `PUT /projects/{projectId}/tutor-settings` with
  `{ "enabled": true }`) and has a monthly AI budget of its own, which an
  owner or admin sets themselves, since every answer costs (the admin area's
  Settings, AI budget, or the console):
  https://monopane.io/docs/tutor.md

## Changing a copy of the starter

- Clone the `repository` and push: each push deploys. The README covers
  running it locally against the person's project.
- **Read `DESIGN.md` in the repository before changing a page.** The look
  comes from five values at the top of `src/styles/global.css` (`--brand`,
  `--brand-dark`, `--brand-font`, `--brand-radius`, `--brand-tint`); every other colour,
  light and dark, is worked out from them, so do not write fixed colours.
  To restyle a site without a commit, set the project's branding
  instead (the site's admin area, `/admin/settings`; or `PUT
  /projects/{projectId}/branding` with `color`, `darkColor` (dark mode's
  own main colour; null: worked out from `color`), `headerColor` (a colour
  to fill the header with, for a logo made for a coloured bar; its words
  are white or black, whichever reads), `colorScheme` (`auto`,
  `light` or `dark`), `font`, `radius`, `tint`, `logoUrl` and `name`): the
  site reads it on each request and it wins over the stylesheet. Import
  brand (`POST /projects/{projectId}/branding/import` with `{ "address":
  "acme.com" }`) opens the company's website in a browser and proposes the
  branding that copies it, with the links of its header (`navigation`)
  and its style (`header.style`: `bar`, or `floating` when the site's
  header is inset and rounded), and changes nothing. In `academy.json`,
  `header.style` and `navigation` set the site's own header.
  Pages compose components (`src/components/ui`), blocks
  (`src/components/blocks`) and layouts (`src/layouts`); "The pieces" in
  `DESIGN.md` names them all, and `/design` shows most of them under `npm run dev`.
- Page files are markup. What a page does lives in `src/lib/pages.ts`, and
  the admin area's in `src/lib/admin/`. The site's API key is read on the
  server only; `npm run test:build` fails if it reaches what is sent to
  browsers. It reads courses and signs people in, and reaches nobody's
  records: a page about the signed-in person runs with their own session
  token (`asPerson` in `src/lib/bookmark.ts`, set by the middleware), so
  never read another user's data on a page, nor widen the key to do it.
- **Words are messages.** Every word of a user page is in
  `src/messages/<tag>.ts`, one file per language (`en`, `fr`, `de`, `es`,
  `pt-BR`; `en.ts` is the reference), and a page asks for it with
  `Astro.locals.t("key")` (`context.locals.t` in `src/lib/pages.ts`). A new
  or changed word goes into every language's file in the same commit; `npm
  test` fails on a key missing or extra, a `{placeholder}` that differs from
  English's, or a word left in a user page's markup. Place things by start
  and end (`ms-`, `pe-`, `text-start`), never left and right: a language
  written right to left mirrors the pages. `DESIGN.md`, "Words in every
  language", has the rest. The admin area is in English.
- **To add a language** to a site run as its own code: copy
  `src/messages/en.ts` to `src/messages/<tag>.ts` (a BCP 47 tag such as
  `it` or `ja`), translate every message keeping each `{placeholder}` and
  giving counted ones the plural forms the language has, and add the tag to
  `words.languages` in `academy.json` (`words.language` is the site's
  own, offered always). Visitors then choose it from the list at the foot of
  every page, or get it from their browser. A site run from a
  template offers only the languages Monopane ships
  (`PUT /projects/{projectId}/template-settings` with `words.language` and
  `words.languages`).
- To put the company's own website header on the site (the real
  component, not a lookalike), follow `DESIGN.md`, "Bring your own header",
  and the `monopane-own-header` skill: the header renders
  `academyNav(Astro)` from `src/lib/academy-nav.ts`. Import brand's
  `site.framework` says what the website is built with.
- Run `npm test`, `npm run check` and `npm run build` before pushing.

## Reference

- Deployments, previews, domains and variables: https://monopane.io/docs/deployments.md
- The AI tutor: https://monopane.io/docs/tutor.md
- The agent's setup guide: https://monopane.io/get-started.md
- The starter: https://github.com/monopane-io/astro-academy
