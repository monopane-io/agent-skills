/**
 * Your product's half of a Monopane lab: copy this file into your backend and
 * give it your own functions. It has no dependencies and uses only what Node 20
 * or later, Cloudflare Workers, Deno and Bun all have.
 *
 * `labBackend` makes one function from a Request to a Response, for the lab's
 * `environmentUrl` and every step's `checkUrl` (they may be one address). It
 * refuses what Monopane did not sign, calls the function for the action, and
 * sends what it returns:
 *
 *   start   { status: "ready", url, values, endsAt } or { status: "preparing" }
 *   status  the same, asked while a place is "preparing"
 *   reset   the same
 *   end     { status: "done" }
 *   check   { passed: true } or { passed: false, message, authorMessage, state }
 *   solve   { status: "done" } or { status: "not_done", message }. Only a test asks
 *
 * Each gets what Monopane sent: `runId`, `userId`, `externalId`, `activityId`,
 * `stepId`, and `test: true` in a test, where `userId` and `externalId` are null.
 * A lab with no place to make needs only the checks. Any request can arrive twice.
 *
 * A function that throws, or returns no `passed` or `status` from this list, is
 * answered as an error, so the person sees "could not check" and never a wrong
 * verdict. Why is in your log. Monopane checks the other fields: one it cannot read
 * makes the answer an error there, `invalid_answer`.
 *
 * https://monopane.io/docs/labs
 */
const ANSWERS = {
	start: ["ready", "preparing"],
	status: ["ready", "preparing"],
	reset: ["ready", "preparing"],
	solve: ["done", "not_done"],
	end: ["done"],
};

/** How old a signed request may be, in seconds, so that a copy cannot be sent again later. */
const TOLERANCE_SECONDS = 300;

/**
 * Whether the `Monopane-Signature` header (`t=<unix seconds>,v1=<hex>`) signs
 * this body. For a day after the secret is rotated it holds one `v1` for each of
 * the two secrets, so yours may be either.
 */
export async function signedByMonopane(header, body, secret) {
	const parts = (header ?? "").split(",");
	const t = parts.find((part) => part.startsWith("t="))?.slice(2) ?? "";
	if (!/^\d+$/.test(t) || Math.abs(Date.now() / 1000 - Number(t)) > TOLERANCE_SECONDS) return false;
	const text = new TextEncoder();
	const algorithm = { name: "HMAC", hash: "SHA-256" };
	const key = await crypto.subtle.importKey("raw", text.encode(secret), algorithm, false, [
		"verify",
	]);
	for (const part of parts) {
		if (!/^v1=[0-9a-f]{64}$/.test(part)) continue;
		const signature = Uint8Array.from(part.slice(3).match(/../g), (hex) =>
			Number.parseInt(hex, 16),
		);
		if (await crypto.subtle.verify("HMAC", key, signature, text.encode(`${t}.${body}`)))
			return true;
	}
	return false;
}

/**
 * `secret` is the check secret, read from your environment, never written here.
 * `steps` holds `{ check, solve }` by the ID of the step.
 */
export function labBackend({ secret, steps, ...place }) {
	if (!secret) throw new Error("labBackend needs the check secret, from your environment");
	return async (request) => {
		if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
		const body = await request.text();
		if (!(await signedByMonopane(request.headers.get("Monopane-Signature"), body, secret))) {
			return new Response("Not signed by Monopane", { status: 401 });
		}
		const asked = JSON.parse(body);
		// A check is the one request with no `action`.
		const { action = "check", stepId, runId } = asked;
		try {
			const functions = action === "check" || action === "solve" ? steps[stepId] : place;
			if (!functions?.[action]) throw new Error("there is no function for it");
			const answer = await functions[action](asked);
			const fits =
				action === "check"
					? typeof answer?.passed === "boolean"
					: ANSWERS[action]?.includes(answer?.status);
			if (!fits) throw new Error("its function returned no answer Monopane can read");
			return Response.json(answer);
		} catch (error) {
			console.error(`Lab: ${action} ${stepId ?? ""} in run ${runId} failed:`, error);
			return new Response("Failed", { status: 500 });
		}
	};
}
