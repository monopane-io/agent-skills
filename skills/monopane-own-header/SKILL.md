---
name: monopane-own-header
description: Put a company's own website header (its real Vue, React, Svelte or Astro component, or a rebuild of it) on a copy of Monopane's astro-academy starter, fed the academy's links by academyNav, and push a branch whose preview shows it. Use when someone wants the academy to wear their website's header or navigation bar, or pastes the "Bring your own header" prompt from the academy's admin area.
license: MIT
---

# Bring your own header

Monopane's academy starter (https://github.com/monopane-io/astro-academy)
chooses its header in one place, `src/components/blocks/SiteHeader.astro`,
and gives any header what the academy needs as data:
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

Work in the academy's own repository (a copy of the starter), with the
company's rights to its own website code. Monopane never copies it.

## 1. Find out how the website is built

The admin area's Settings, Import brand, says it for an academy run as its
own code, in the prompt it offers. Through the API, `POST
/projects/{projectId}/branding/import` with `{ "address": "acme.com" }`
answers `site.framework`: `nuxt`, `next`, `astro`, `sveltekit`, `gatsby`,
`webflow`, `wordpress` or `other`, with the header's links
(`navigation`) and logo (`proposal.logoUrl`).

## 2. Add Astro's integration for it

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
- Otherwise: rebuild it as an Astro component from the live site's markup
  and computed styles.

Tell the person which of the three you did.

## 4. Render it with academyNav

Replace the body of `src/components/blocks/SiteHeader.astro`:

```text
---
import { academyNav } from "../../lib/academy-nav";
import CompanyHeader from "../company/CompanyHeader.vue";
---

<CompanyHeader client:load nav={academyNav(Astro)} />
```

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
address (`list_deployments`, or `GET /projects/{projectId}/deployments`).
Open it signed out and signed in, on a wide window and on a phone, and send
the person its address and what you could not bring over.
