/**
 * A worked example of `lab-backend.mjs`: Signpost, a made-up product for feature
 * flags, and a lab of three steps in it. Monopane tests this lab as it tests
 * yours, before this file is published.
 *
 * Every run gets a workspace of its own, found by `runId`. A check asks what is
 * true in the workspace now, not how the person got there.
 */
import { labBackend } from "./lab-backend.mjs";

// --- The product. In yours, this is your database and your own code. ---

const workspaces = new Map();

const signpost = {
	createWorkspace: (name) =>
		workspaces.set(name, { password: crypto.randomUUID(), flags: new Map(), keys: [] }),
	workspace: (name) => workspaces.get(name),
	deleteWorkspace: (name) => workspaces.delete(name),
	setFlag: (name, flag, audience) => workspaces.get(name).flags.set(flag, audience),
	createKey: (name, access) => workspaces.get(name).keys.push({ access }),
};

// --- The lab's functions. This is the part you write. ---

const nameOf = (runId) => `lab-${runId}`;

function ready(runId) {
	const { password } = signpost.workspace(nameOf(runId));
	return {
		status: "ready",
		url: `https://signpost.example.com/${nameOf(runId)}`,
		values: [
			{ name: "User name", value: nameOf(runId) },
			{ name: "Password", value: password },
		],
	};
}

/** A check of the run's workspace. One that is gone is not the person's failure. */
const inWorkspace = (check) => (asked) => {
	const workspace = signpost.workspace(nameOf(asked.runId));
	if (workspace) return check(workspace);
	return { passed: false, state: "broken", message: "Your workspace is gone: reset the lab." };
};

export const functions = {
	start({ runId }) {
		// Asked twice for one run, it keeps the workspace it made the first time.
		if (!signpost.workspace(nameOf(runId))) signpost.createWorkspace(nameOf(runId));
		return { status: "preparing" };
	},
	status: ({ runId }) => ready(runId),
	reset({ runId }) {
		signpost.deleteWorkspace(nameOf(runId));
		signpost.createWorkspace(nameOf(runId));
		return ready(runId);
	},
	end({ runId }) {
		// Nothing there is as good as removed.
		signpost.deleteWorkspace(nameOf(runId));
		return { status: "done" };
	},
	steps: {
		"make-flag": {
			check: inWorkspace(({ flags }) =>
				flags.has("new-checkout")
					? { passed: true, message: "Found your flag." }
					: {
							passed: false,
							message: "There is no flag named new-checkout yet.",
							authorMessage: `Flags found: ${[...flags.keys()].join(", ") || "none"}`,
						},
			),
			solve({ runId }) {
				signpost.setFlag(nameOf(runId), "new-checkout", "nobody");
				return { status: "done" };
			},
		},
		"beta-only": {
			check: inWorkspace(({ flags }) => {
				const audience = flags.get("new-checkout");
				if (audience === "beta") return { passed: true };
				return {
					passed: false,
					message:
						audience === "everybody"
							? "The flag is on for everybody: only beta testers should see it."
							: "The flag is not on for your beta testers yet.",
				};
			}),
			solve({ runId }) {
				signpost.setFlag(nameOf(runId), "new-checkout", "beta");
				return { status: "done" };
			},
		},
		"read-key": {
			check: inWorkspace(({ keys }) =>
				keys.some(({ access }) => access === "read")
					? { passed: true }
					: {
							passed: false,
							message: keys.length
								? "Your key can change flags: an app needs one that only reads."
								: "There is no key yet.",
						},
			),
			solve({ runId }) {
				signpost.createKey(nameOf(runId), "read");
				return { status: "done" };
			},
		},
	},
};

// --- The lab itself, as `create_activity` or `POST .../activities` takes it. ---

const address = "https://backend.example.com/monopane-lab";

export const activity = {
	title: "Release a feature to your beta testers",
	type: "lab",
	config: {
		mode: "check",
		environmentUrl: address,
		steps: [
			{
				id: "make-flag",
				title: "Make a flag",
				instructions: "Make a flag named `new-checkout`. Nobody should see the feature yet.",
				checkUrl: address,
				hints: ["Flags are made on the **Flags** page."],
			},
			{
				id: "beta-only",
				title: "Turn it on for your beta testers",
				instructions: "Your beta testers should see the new checkout, and nobody else.",
				checkUrl: address,
			},
			{
				id: "read-key",
				title: "Connect your app",
				instructions: "Make the key your app will read its flags with. It should do no more.",
				checkUrl: address,
			},
		],
	},
};

// --- Serving it: this is a whole Worker, and what `deno serve` and `bun run` take. ---
// On a server of your own, call `labBackend(...)` from the route: see the guide.

export default {
	fetch: (request, env) =>
		labBackend({
			secret: env?.LAB_CHECK_SECRET ?? globalThis.process?.env.LAB_CHECK_SECRET,
			...functions,
		})(request),
};
