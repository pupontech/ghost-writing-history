import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import worker from './worker.mjs';

const db = new DatabaseSync(':memory:');
db.exec(readFileSync('schema.sql', 'utf8'));
const pair = await crypto.subtle.generateKey('Ed25519', true, ['sign', 'verify']);
const env = {
  GHOST_URL: 'https://example.com',
  PUBLIC_BASE_URL: 'https://writing-history.example',
  SITE_URL: 'https://example.com',
  SITE_NAME: 'Example Site',
  SITE_TAGLINE: 'Example tagline',
  GHOST_ADMIN_KEY: 'a:' + 'ff'.repeat(32),
  WEBHOOK_TOKEN: 'test',
  ADMIN_TOKEN: 'admin-secret-token',
  SIGNING_KEY_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)),
  PUBLIC_KEY_JWK: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.publicKey)),
  DB: {
    prepare(sql) {
      const q = db.prepare(sql);
      return {
        bind(...a) {
          return {
            first: () => q.get(...a),
            all: () => ({ results: q.all(...a) }),
            run: () => ({ meta: q.run(...a) }),
          };
        },
        all: () => ({ results: q.all() }),
      };
    },
  },
};

const lexical = (text) => JSON.stringify({
  root: { children: [{ children: [{ text }], type: 'paragraph' }] },
});

const posts = new Map([
  ['a'.repeat(24), { id: 'a'.repeat(24), slug: 'draft-pending', title: 'Draft pending test', status: 'draft', visibility: 'public', lexical: lexical('first draft') }],
  ['b'.repeat(24), { id: 'b'.repeat(24), slug: 'public-post', title: 'Published verified post', status: 'draft', visibility: 'public', lexical: lexical('first published words') }],
  ['c'.repeat(24), { id: 'c'.repeat(24), slug: 'old-post', title: 'Old post without history', status: 'published', visibility: 'public', lexical: lexical('old content') }],
  ['d'.repeat(24), { id: 'd'.repeat(24), slug: 'members-post', title: 'Members only post', status: 'draft', visibility: 'members', lexical: lexical('secret words') }],
]);
for (const post of posts.values()) {
  post.url = `https://example.com/${post.slug}/`;
  post.updated_at = '2026-12-31T08:00:00.000Z';
  post.published_at = post.status === 'published' ? '2026-12-31T08:00:00.000Z' : null;
}

globalThis.fetch = async (url) => {
  const parsed = new URL(String(url));
  const detail = /\/ghost\/api\/admin\/posts\/([a-f0-9]{24})\/$/.exec(parsed.pathname);
  if (detail) {
    const post = posts.get(detail[1]);
    return post ? Response.json({ posts: [post] }) : new Response('not found', { status: 404 });
  }
  if (parsed.pathname === '/ghost/api/admin/posts/') {
    return Response.json({ posts: [...posts.values()], meta: { pagination: { pages: 1 } } });
  }
  throw new Error('unexpected fetch ' + url);
};

const call = (path, opts) => worker.fetch(new Request('https://example.com' + path, opts), env);
const hook = (id) => call('/hook/test', { method: 'POST', body: JSON.stringify({ post: { current: { id } } }) });
const admin = (path, token = 'admin-secret-token') =>
  call(path, { headers: token ? { authorization: 'Bearer ' + token } : {} });

// Build history state through the real webhook path
posts.get('a'.repeat(24)).lexical = lexical('first draft');
await hook('a'.repeat(24));
posts.get('a'.repeat(24)).lexical = lexical('second draft with more words');
await hook('a'.repeat(24));
// Latest draft edit deliberately not recorded -> pending
posts.get('a'.repeat(24)).lexical = lexical('third draft not yet saved to history');

await hook('b'.repeat(24));
posts.get('b'.repeat(24)).status = 'published';
await hook('b'.repeat(24));

await hook('d'.repeat(24));
posts.get('d'.repeat(24)).status = 'published';

// Auth
assert.equal((await admin('/admin/api/posts', null)).status, 401);
assert.equal((await admin('/admin/api/posts', 'wrong')).status, 401);
const page = await call('/admin');
assert.equal(page.status, 200);
assert.match(page.headers.get('content-type'), /text\/html/);
assert.ok((await page.text()).includes('<div id="root">'));
assert.equal((await call('/admin', { method: 'POST' })).status, 404);

let res = await admin('/admin/api/posts');
assert.equal(res.status, 200);
let data = await res.json();
assert.equal(data.posts.length, 1);
assert.equal(data.posts[0].id, 'a'.repeat(24));
assert.equal(data.posts[0].state, 'pending');
assert.equal(data.posts[0].revisions, 2);
assert.equal(data.posts[0].verifyUrl, null);
assert.deepEqual(
  { total: data.summary.totalPosts, tracked: data.summary.trackedPosts, verified: data.summary.verifiedPosts, attention: data.summary.attentionPosts, revisions: data.summary.totalRevisions, drafts: data.summary.drafts },
  { total: 1, tracked: 1, verified: 0, attention: 0, revisions: 2, drafts: 1 },
);

// Only the most recently updated draft is returned
posts.get('a'.repeat(24)).updated_at = '2026-12-30T08:00:00.000Z';
posts.get('d'.repeat(24)).status = 'draft';
posts.get('d'.repeat(24)).updated_at = '2026-12-31T08:00:00.000Z';
res = await admin('/admin/api/posts');
data = await res.json();
assert.equal(data.posts.length, 1);
assert.equal(data.posts[0].id, 'd'.repeat(24));
posts.get('d'.repeat(24)).status = 'published';
posts.get('a'.repeat(24)).updated_at = '2026-12-31T08:00:00.000Z';

// Publishing the latest draft removes it from the current-draft view
posts.get('a'.repeat(24)).status = 'published';
res = await admin('/admin/api/posts');
data = await res.json();
assert.equal(data.posts.length, 0);
posts.get('a'.repeat(24)).status = 'draft';

// Detail entries
res = await admin('/admin/api/posts/' + 'b'.repeat(24));
assert.equal(res.status, 200);
data = await res.json();
assert.equal(data.entries.length, 1);
assert.ok(data.entries.every((e) => e.verified));
assert.equal(data.contentMatch, true);
assert.ok(data.logUrl);
assert.equal((await admin('/admin/api/posts/' + '0'.repeat(24))).status, 404);
assert.equal((await admin('/admin/api/posts/not-an-id')).status, 404);

// Public register shows only published, public, verified posts
const publicPage = await call('/public');
assert.equal(publicPage.status, 200);
assert.match(publicPage.headers.get('content-type'), /text\/html/);
assert.ok(publicPage.headers.get('content-security-policy'));
const publicHtml = await publicPage.text();
assert.ok(publicHtml.includes('Published verified post'));
assert.ok(publicHtml.includes('/verify/' + 'b'.repeat(24)));
assert.ok(publicHtml.includes('/log/' + 'b'.repeat(24)));
assert.ok(publicHtml.includes('Verified writing histories'));
assert.ok(publicHtml.includes('A huge thank you to Mat Duggan'));
assert.ok(publicHtml.includes('https://matduggan.com/how-can-i-prove-this-wasnt-written-by-an-llm/'));
assert.ok(publicHtml.includes('https://gitlab.com/matdevdug/minimal-ghost-theme/-/tree/main/provenance-worker'));
const verifyPage = await call('/verify/' + 'b'.repeat(24));
assert.equal(verifyPage.status, 200);
const verifyHtml = await verifyPage.text();
assert.ok(verifyHtml.includes('href="/public"'));
assert.ok(verifyHtml.includes('Mat Duggan'));
assert.ok(!publicHtml.includes('Draft pending test'));
assert.ok(!publicHtml.includes('Members only post'));
assert.ok(!publicHtml.includes('Old post without history'));
assert.equal((await call('/public', { method: 'POST' })).status, 404);

let publicRes = await call('/public.json');
assert.equal(publicRes.status, 200);
let publicData = await publicRes.json();
assert.equal(publicData.summary.verifiedPosts, 1);
assert.equal(publicData.summary.totalRevisions, 1);
assert.equal(publicData.posts.length, 1);
assert.equal(publicData.posts[0].id, 'b'.repeat(24));
assert.equal(publicData.posts[0].revisions, 1);
assert.ok(publicData.posts[0].verifyUrl.endsWith('/verify/' + 'b'.repeat(24)));
assert.equal(publicRes.headers.get('access-control-allow-origin'), 'https://example.com');

// Content mismatch on a published public post (detail endpoint still verifies any post)
posts.get('b'.repeat(24)).lexical = lexical('content changed outside ghost webhook');
res = await admin('/admin/api/posts/' + 'b'.repeat(24));
data = await res.json();
assert.equal(data.post.state, 'mismatch');
assert.equal(data.contentMatch, false);

// Mismatched content disappears from the public register
publicRes = await call('/public.json');
publicData = await publicRes.json();
assert.equal(publicData.posts.length, 0);
publicData = await (await call('/public.json')).json();
assert.equal(publicData.summary.verifiedPosts, 0);
const publicHtmlAfterMismatch = await (await call('/public')).text();
assert.ok(!publicHtmlAfterMismatch.includes('Published verified post'));
assert.ok(publicHtmlAfterMismatch.includes('No verified writing histories yet'));

// Restore content, then tamper with stored chain
posts.get('b'.repeat(24)).lexical = lexical('first published words');
db.exec("UPDATE history SET words=99 WHERE n=1 AND id='" + 'b'.repeat(24) + "'");
res = await admin('/admin/api/posts/' + 'b'.repeat(24));
data = await res.json();
assert.equal(data.post.state, 'tampered');
assert.equal(data.chainOk, false);
assert.equal(data.entries[0].verified, false);

// Tracked draft detail reports an intact chain
res = await admin('/admin/api/posts/' + 'a'.repeat(24));
data = await res.json();
assert.equal(data.entries.length, 2);
assert.equal(data.chainOk, true);

// No-history published detail must not report a broken chain
res = await admin('/admin/api/posts/' + 'c'.repeat(24));
data = await res.json();
assert.equal(data.entries.length, 0);
assert.equal(data.chainOk, null);

console.log('Admin API passed: auth, page serve, latest draft only, summary, statuses, detail, mismatch, tamper detection');
