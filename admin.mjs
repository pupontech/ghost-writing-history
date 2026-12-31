import { adminHtml } from './admin-page.mjs';
import {
  constantTimeEqual,
  encoder,
  fetchCanonicalPost,
  GENESIS_HASH,
  ghostJwt,
  sha256Hex,
} from './ghost.mjs';

const publicBase = (env) => (env.PUBLIC_BASE_URL || 'https://writing-history.example').replace(/\/+$/, '');
const ADMIN_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const preimage = (r) =>
  JSON.stringify(['pup-v1', r.id, r.n, r.digest, r.words, r.saved, r.previous]);

function adminJson(data, status = 200) {
  return Response.json(data, { status, headers: ADMIN_HEADERS });
}

function adminError(status, error) {
  return adminJson({ error }, status);
}

export function serveAdminPage() {
  return new Response(adminHtml, {
    headers: {
      ...ADMIN_HEADERS,
      'Content-Type': 'text/html; charset=utf-8',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy':
        "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.bunny.net; img-src 'self' data: https:; connect-src 'self'; font-src 'self' https://fonts.bunny.net; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    },
  });
}

function authorized(req, env) {
  if (!env.ADMIN_TOKEN) return { ok: false, status: 503, message: 'Dashboard token is not configured yet.' };
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token || !constantTimeEqual(token, env.ADMIN_TOKEN)) {
    return { ok: false, status: 401, message: 'Invalid or missing admin token.' };
  }
  return { ok: true };
}

export async function fetchAllGhostPosts(env) {
  if (!env.GHOST_ADMIN_KEY) throw new Error('Missing Ghost integration key');
  const jwt = await ghostJwt(env);
  const all = [];
  let page = 1;
  let pages = 1;
  while (page <= pages && page <= 25) {
    const url =
      `${env.GHOST_URL}/ghost/api/admin/posts/` +
      `?limit=100&page=${page}&formats=lexical&fields=id,title,slug,status,visibility,updated_at,published_at,url,lexical`;
    const res = await fetch(url, {
      headers: { authorization: `Ghost ${jwt}`, 'accept-version': 'v6.0' },
    });
    if (!res.ok) throw new Error(`Ghost Admin API returned ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data.posts)) all.push(...data.posts);
    pages = Number(data?.meta?.pagination?.pages) || 1;
    page += 1;
  }
  return all;
}

export async function getAllHistory(env) {
  const { results } = await env.DB.prepare('SELECT * FROM history ORDER BY id, n').all();
  return results || [];
}

export async function getPostHistory(env, id) {
  const { results } = await env.DB.prepare('SELECT * FROM history WHERE id=? ORDER BY n')
    .bind(id)
    .all();
  return results || [];
}

export async function importVerifyKey(env) {
  const publicKey = JSON.parse(env.PUBLIC_KEY_JWK);
  return crypto.subtle.importKey('jwk', publicKey, 'Ed25519', false, ['verify']);
}

export async function verifyChain(rows, publicKey) {
  const flags = [];
  let ok = true;
  let previous = GENESIS_HASH;
  let expectedN = 1;
  for (const row of rows) {
    let valid = false;
    try {
      const sigHex = String(row.signature || '');
      const sig =
        /^(?:[0-9a-f]{2})+$/i.test(sigHex) && sigHex.length === 128
          ? Uint8Array.from(sigHex.match(/../g), (byte) => parseInt(byte, 16))
          : null;
      const hash = await sha256Hex(preimage(row));
      valid =
        Boolean(sig) &&
        row.n === expectedN &&
        row.previous === previous &&
        hash === row.hash &&
        (await crypto.subtle.verify('Ed25519', publicKey, sig, encoder.encode(row.hash)));
    } catch {
      valid = false;
    }
    flags.push(valid);
    if (!valid) ok = false;
    previous = row.hash;
    expectedN += 1;
  }
  return { ok: ok && rows.length > 0, flags };
}

export async function describePost(env, post, rows, chain) {
  const last = rows[rows.length - 1];
  const chainOk = rows.length ? Boolean(chain?.ok) : null;
  const digest = post.lexical ? await sha256Hex(post.lexical) : null;
  const base = {
    id: post.id,
    title: post.title || 'Untitled post',
    slug: post.slug || '',
    status: post.status || 'unknown',
    visibility: post.visibility || 'public',
    url: post.url || (post.slug ? `${env.SITE_URL || env.GHOST_URL}/${post.slug}/` : null),
    publishedAt: post.published_at || null,
    updatedAt: post.updated_at || null,
    revisions: rows.length,
    words: last ? Number(last.words) : null,
    lastSaved: last ? last.saved : null,
    state: 'none',
    detail: '',
    chainOk,
    contentMatch: null,
    verifyUrl: null,
  };

  if (!rows.length) {
    base.state = 'none';
    base.detail =
      post.status === 'published'
        ? 'Published before history recording started.'
        : 'No revisions recorded yet.';
    return base;
  }

  if (!chainOk) {
    base.state = 'tampered';
    base.detail = 'Stored hash chain or signature failed verification.';
    return base;
  }

  if (post.status === 'published' && post.visibility === 'public') {
    const matches = Boolean(digest) && digest === last.digest;
    base.contentMatch = matches;
    if (matches) {
      base.state = 'verified';
      base.detail = 'Signatures valid and published content matches the latest fingerprint.';
      base.verifyUrl = `${publicBase(env)}/verify/${post.id}`;
    } else {
      base.state = 'mismatch';
      base.detail = 'Published content no longer matches the latest recorded fingerprint.';
    }
    return base;
  }

  if (post.status === 'published') {
    base.state = 'private';
    base.detail = 'Published but not public, so it cannot be publicly verified.';
    return base;
  }

  if (digest && digest !== last.digest) {
    base.state = 'pending';
    base.detail = 'Latest draft edit is not recorded yet.';
  } else {
    base.state = 'draft';
    base.detail = 'History is private until the post is published publicly.';
  }
  return base;
}

async function handleOverview(env) {
  let ghostPosts;
  try {
    ghostPosts = await fetchAllGhostPosts(env);
  } catch (error) {
    console.error('Ghost fetch failed', error);
    return adminError(502, 'Could not load posts from Ghost. Check the Ghost integration key and try again.');
  }

  let rows;
  try {
    rows = await getAllHistory(env);
  } catch (error) {
    console.error('D1 history fetch failed', error);
    return adminError(500, 'Could not read writing history from D1.');
  }

  let publicKey;
  try {
    publicKey = await importVerifyKey(env);
  } catch (error) {
    console.error('Signing key import failed', error);
    return adminError(500, 'Signing key is not configured correctly.');
  }

  const byPost = new Map();
  for (const row of rows) {
    if (!byPost.has(row.id)) byPost.set(row.id, []);
    byPost.get(row.id).push(row);
  }

  const drafts = ghostPosts
    .filter((post) => post.status === 'draft')
    .sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  const latestDraft = drafts[0] || null;

  const posts = [];
  if (latestDraft) {
    const postRows = byPost.get(latestDraft.id) || [];
    const chain = postRows.length ? await verifyChain(postRows, publicKey) : null;
    posts.push(await describePost(env, latestDraft, postRows, chain));
  }

  const summary = {
    totalPosts: posts.length,
    trackedPosts: posts.filter((post) => post.revisions > 0).length,
    verifiedPosts: posts.filter((post) => post.state === 'verified').length,
    attentionPosts: posts.filter((post) => post.state === 'mismatch' || post.state === 'tampered').length,
    totalRevisions: posts.reduce((sum, post) => sum + post.revisions, 0),
    drafts: posts.filter((post) => post.status !== 'published').length,
    publicPosts: posts.filter((post) => post.status === 'published' && post.visibility === 'public').length,
    missingHistory: posts.filter((post) => post.state === 'none').length,
  };

  return adminJson({ generatedAt: new Date().toISOString(), summary, posts });
}

async function handleDetail(env, id) {
  let post;
  try {
    post = await fetchCanonicalPost(env, id);
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message.includes('404')) return adminError(404, 'Post not found in Ghost.');
    console.error('Ghost detail fetch failed', error);
    return adminError(502, 'Could not load this post from Ghost.');
  }
  if (!post) return adminError(404, 'Post not found in Ghost.');

  let rows;
  try {
    rows = await getPostHistory(env, id);
  } catch (error) {
    console.error('D1 detail fetch failed', error);
    return adminError(500, 'Could not read writing history from D1.');
  }

  let publicKey;
  try {
    publicKey = await importVerifyKey(env);
  } catch {
    return adminError(500, 'Signing key is not configured correctly.');
  }

  const chain = rows.length ? await verifyChain(rows, publicKey) : { ok: false, flags: [] };
  const summary = await describePost(env, post, rows, chain);
  const entries = rows.map((row, index) => ({
    n: Number(row.n),
    saved: row.saved,
    words: Number(row.words),
    digest: row.digest,
    hash: row.hash,
    verified: Boolean(chain.flags[index]),
  }));

  return adminJson({
    post: summary,
    chainOk: rows.length ? Boolean(chain.ok) : null,
    contentMatch: summary.contentMatch,
    entries,
    verifyUrl: summary.verifyUrl,
    logUrl: summary.state === 'verified' ? `${publicBase(env)}/log/${id}` : null,
  });
}

export async function getPublicRegister(env) {
  const ghostPosts = await fetchAllGhostPosts(env);
  const rows = await getAllHistory(env);
  const publicKey = await importVerifyKey(env);

  const byPost = new Map();
  for (const row of rows) {
    if (!byPost.has(row.id)) byPost.set(row.id, []);
    byPost.get(row.id).push(row);
  }

  const posts = [];
  for (const post of ghostPosts) {
    if (post.status !== 'published' || post.visibility !== 'public') continue;
    const postRows = byPost.get(post.id) || [];
    if (!postRows.length) continue;
    const chain = await verifyChain(postRows, publicKey);
    const summary = await describePost(env, post, postRows, chain);
    if (summary.state !== 'verified') continue;
    posts.push({
      id: post.id,
      title: summary.title,
      slug: summary.slug,
      url: summary.url,
      publishedAt: summary.publishedAt,
      lastSaved: summary.lastSaved,
      revisions: summary.revisions,
      words: summary.words,
      verifyUrl: summary.verifyUrl,
      logUrl: `${publicBase(env)}/log/${post.id}`,
    });
  }
  posts.sort((a, b) => {
    const byPublished = String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''));
    return byPublished !== 0 ? byPublished : String(b.lastSaved || '').localeCompare(String(a.lastSaved || ''));
  });

  return {
    generatedAt: new Date().toISOString(),
    summary: {
      verifiedPosts: posts.length,
      totalRevisions: posts.reduce((sum, post) => sum + post.revisions, 0),
    },
    posts,
  };
}

export async function handleAdminApi(req, env, path) {
  const auth = authorized(req, env);
  if (!auth.ok) {
    const response = adminError(auth.status, auth.message);
    if (auth.status === 401) response.headers.set('WWW-Authenticate', 'Bearer');
    return response;
  }
  if (req.method !== 'GET') {
    const response = adminError(405, 'Method not allowed.');
    response.headers.set('Allow', 'GET');
    return response;
  }
  try {
    if (path === '/admin/api/posts') return await handleOverview(env);
    const match = /^\/admin\/api\/posts\/([a-f0-9]{24})$/.exec(path);
    if (match) return await handleDetail(env, match[1]);
    return adminError(404, 'Not found.');
  } catch (error) {
    console.error('Admin API error', error);
    return adminError(500, 'Unexpected dashboard error.');
  }
}
