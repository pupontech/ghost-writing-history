const GENESIS_HASH = "0".repeat(64);
const HEX_RE = /^[0-9a-f]{64}$/;

const encoder = new TextEncoder();

function toHex(buf) {
	return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(str) {
	return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(str)));
}

/** Constant-time string comparison (padded to equal length to avoid length leaks). */
function constantTimeEqual(a, b) {
	const maxLength = Math.max(a.length, b.length);
	let diff = a.length ^ b.length;
	for (let i = 0; i < maxLength; i++) {
		diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
	}
	return diff === 0;
}

async function importSigningKey(jwkJson) {
	const jwk = JSON.parse(jwkJson);
	return crypto.subtle.importKey("jwk", jwk, "Ed25519", false, ["sign"]);
}

function hexToBytes(hex) {
	return Uint8Array.from(hex.match(/.{2}/g).map((h) => parseInt(h, 16)));
}

const b64url = (bytes) =>
	btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** Short-lived HS256 JWT for the Ghost Admin API, from an `id:secret` integration key. */
export async function ghostJwt(env) {
	const [id, secret] = String(env.GHOST_ADMIN_KEY).split(":");
	const now = Math.floor(Date.now() / 1000);
	const header = b64url(encoder.encode(JSON.stringify({ alg: "HS256", typ: "JWT", kid: id })));
	const payload = b64url(encoder.encode(JSON.stringify({ iat: now, exp: now + 300, aud: "/admin/" })));
	const key = await crypto.subtle.importKey("raw", hexToBytes(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
	const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(`${header}.${payload}`));
	return `${header}.${payload}.${b64url(new Uint8Array(sig))}`;
}

/**
 * Fetch the canonical post from the Ghost Admin API at event time. The webhook
 * payload's shape depends on the webhook's api_version (older versions serialize
 * posts without `lexical`), so the payload is used only as a trigger and the
 * content always comes from one consistent source.
 */
async function fetchCanonicalPost(env, postId) {
	const jwt = await ghostJwt(env);
	const res = await fetch(`${env.GHOST_URL}/ghost/api/admin/posts/${postId}/?formats=lexical,html`, {
		headers: { authorization: `Ghost ${jwt}`, "accept-version": "v6.0" },
	});
	if (!res.ok) throw new Error(`Ghost Admin API returned ${res.status} for post ${postId}`);
	const data = await res.json();
	return data?.posts?.[0] ?? null;
}
export { fetchCanonicalPost, constantTimeEqual, importSigningKey, encoder, toHex, GENESIS_HASH };
