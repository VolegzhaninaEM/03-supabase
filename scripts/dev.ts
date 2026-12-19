// One-command local launch. Idempotent: every step is skipped when it is already done.
//   tunnel:  reused while its process is alive, otherwise started in the background
//   env:     PUBLIC_URL in the env file follows the tunnel address
//   stack:   started if down, restarted only when the env file changed (or with --restart)
//   webhook: registered only when the tunnel address changed
// Only orchestrates the tasks from deno.json (dev:tunnel, dev:stack:down, dev:up, dev:webhook): commands and flags live there.
// Usage: deno task dev:start [--restart] [--no-webhook]

const ENV_FILE = "supabase/functions/.env";
const STATE_DIR = "supabase/.temp";
const TUNNEL_LOG = `${STATE_DIR}/tunnel.log`;
const WEBHOOK_STATE = `${STATE_DIR}/webhook-url`;
const API_URL = "http://127.0.0.1:54321";
// "api.trycloudflare.com" shows up in cloudflared error messages, it is not the tunnel address
const TUNNEL_URL = /https:\/\/(?!api\.)[a-z0-9-]+\.trycloudflare\.com/g;
const TUNNEL_PROCESS = "cloudflared tunnel --url";
const TUNNEL_TIMEOUT_MS = 30_000;
const WEBHOOK_ATTEMPTS = 15;
const WEBHOOK_RETRY_DELAY_MS = 3_000;

const forceRestart = Deno.args.includes("--restart");
const skipWebhook = Deno.args.includes("--no-webhook");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function runTask(task: string): Promise<void> {
	const {code} = await new Deno.Command("deno", {args: ["task", task], stdout: "inherit", stderr: "inherit"}).output();
	if (code !== 0) {
		throw new Error(`Task "${task}" exited with code ${code}`);
	}
}

async function readIfExists(file: string): Promise<string | null> {
	try {
		return await Deno.readTextFile(file);
	} catch (error) {
		if (error instanceof Deno.errors.NotFound) return null;
		throw error;
	}
}

async function isTunnelRunning(): Promise<boolean> {
	const {code} = await new Deno.Command("pgrep", {args: ["-f", TUNNEL_PROCESS], stdout: "null", stderr: "null"}).output();
	return code === 0;
}

async function readTunnelUrl(): Promise<string | null> {
	const log = await readIfExists(TUNNEL_LOG);
	return log?.match(TUNNEL_URL)?.at(-1) ?? null;
}

// The tunnel runs detached (nohup, output in a log file) so it survives this script and a closed terminal
async function startTunnel(): Promise<string> {
	await new Deno.Command("sh", {
		args: ["-c", `nohup deno task dev:tunnel > "${TUNNEL_LOG}" 2>&1 &`],
	}).output();

	const deadline = Date.now() + TUNNEL_TIMEOUT_MS;
	while (Date.now() < deadline) {
		await sleep(500);
		const url = await readTunnelUrl();
		if (url) return url;
		if (!await isTunnelRunning()) {
			const tail = (await readIfExists(TUNNEL_LOG) ?? "").trim().split("\n").slice(-3).join("\n");
			throw new Error(`The tunnel exited before printing its address:\n${tail}`);
		}
	}
	throw new Error("Tunnel address not found in cloudflared output");
}

// Returns true when the file content actually changed
async function setEnvValue(file: string, key: string, value: string): Promise<boolean> {
	const text = await Deno.readTextFile(file);
	const line = `${key}=${value}`;
	const pattern = new RegExp(`^${key}=.*$`, "m");
	const updated = pattern.test(text) ? text.replace(pattern, line) : `${text.trimEnd()}\n${line}\n`;
	if (updated === text) return false;
	await Deno.writeTextFile(file, updated);
	return true;
}

async function isStackUp(): Promise<boolean> {
	try {
		await fetch(API_URL, {signal: AbortSignal.timeout(2_000)});
		return true;
	} catch {
		return false;
	}
}

// The function cold-starts and a fresh tunnel hostname needs a moment to resolve, so retry
async function registerWebhook(): Promise<void> {
	let lastError = "no response";
	for (let attempt = 1; attempt <= WEBHOOK_ATTEMPTS; attempt++) {
		let delayMs = WEBHOOK_RETRY_DELAY_MS;
		try {
			const {code, stdout} = await new Deno.Command("deno", {args: ["task", "dev:webhook"], stdout: "piped", stderr: "null"}).output();
			if (code !== 0) throw new Error(`dev:webhook exited with code ${code}`);
			const text = new TextDecoder().decode(stdout).trim();
			let body;
			try {
				body = JSON.parse(text);
			} catch {
				throw new Error(`set-webhook: ${text.slice(0, 200) || "empty response"} (expected JSON)`);
			}
			if (body?.result?.ok) {
				console.log(`    registered: ${body.webhook}`);
				return;
			}
			lastError = body?.result?.description ?? body?.message ?? "unexpected response";
			if (Number.isSafeInteger(body?.retry_after) && body.retry_after > 0) {
				delayMs = body.retry_after * 1000;
			}
		} catch (error) {
			lastError = String(error);
		}
		if (attempt === WEBHOOK_ATTEMPTS || delayMs > 60_000) break;
		console.log(`    attempt ${attempt}/${WEBHOOK_ATTEMPTS} failed (${lastError}), retrying in ${delayMs / 1000}s...`);
		await sleep(delayMs);
	}
	throw new Error(`Webhook was not registered: ${lastError}`);
}

try {
	await Deno.mkdir(STATE_DIR, {recursive: true});

	console.log("1/4 Tunnel...");
	let tunnelUrl = await isTunnelRunning() ? await readTunnelUrl() : null;
	if (tunnelUrl) {
		console.log(`    reusing ${tunnelUrl}`);
	} else {
		console.log("    starting a new one...");
		tunnelUrl = await startTunnel();
		console.log(`    ${tunnelUrl}`);
	}

	console.log(`2/4 PUBLIC_URL in ${ENV_FILE}...`);
	const envChanged = await setEnvValue(ENV_FILE, "PUBLIC_URL", tunnelUrl);
	console.log(envChanged ? "    updated" : "    already up to date");

	console.log("3/4 Supabase stack...");
	const stackUp = await isStackUp();
	if (stackUp && !envChanged && !forceRestart) {
		console.log("    already running, nothing to restart");
	} else {
		// The env file is read only when the Edge Runtime container is created
		if (stackUp) await runTask("dev:stack:down");
		await runTask("dev:up");
	}

	console.log("4/4 Telegram webhook...");
	const registeredUrl = (await readIfExists(WEBHOOK_STATE))?.trim();
	if (skipWebhook) {
		console.log("    skipped (--no-webhook)");
	} else if (registeredUrl === tunnelUrl) {
		console.log("    already registered for this tunnel");
	} else {
		await registerWebhook();
		await Deno.writeTextFile(WEBHOOK_STATE, tunnelUrl);
	}
} catch (error) {
	console.error(error instanceof Error ? error.message : error);
	Deno.exit(1);
}

console.log("\nReady. The tunnel keeps running in the background.");
console.log("Stop the stack and the tunnel with: deno task dev:down");
