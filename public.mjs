import { getPublicRegister } from './admin.mjs';

const HTML_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Content-Security-Policy':
    "default-src 'none'; style-src 'unsafe-inline' https://fonts.bunny.net; font-src https://fonts.bunny.net; img-src 'self' data: https:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

const DEFAULT_SITE = {
  name: 'Your Site',
  tagline: 'Writing provenance you can verify',
  siteUrl: 'https://example.com',
  logoUrl: '',
};

function siteConfig(env) {
  return {
    name: env.SITE_NAME || DEFAULT_SITE.name,
    tagline: env.SITE_TAGLINE || DEFAULT_SITE.tagline,
    siteUrl: env.SITE_URL || DEFAULT_SITE.siteUrl,
    logoUrl: env.LOGO_URL || DEFAULT_SITE.logoUrl,
  };
}

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (character) => {
    switch (character) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });

function formatUtc(iso) {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
  const timePart = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(date);
  return { date: datePart, time: `${timePart} UTC`, full: `${datePart} · ${timePart} UTC` };
}

const checkIcon = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;

const arrowIcon = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>`;

const docIcon = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>`;

const emptyIcon = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="m9 15 2 2 4-4"/></svg>`;

const bookIcon = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>`;

const heartIcon = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>`;

export const MAT_DUGGAN_POST_URL = 'https://matduggan.com/how-can-i-prove-this-wasnt-written-by-an-llm/';
export const MAT_DUGGAN_REPO_URL = 'https://gitlab.com/matdevdug/minimal-ghost-theme/-/tree/main/provenance-worker';

const styles = `
:root{
  color-scheme:light dark;
  --bg:#e9e4d8;
  --panel:#f2f1e7;
  --soft:rgba(0,0,0,.04);
  --text:rgba(3,9,17,.92);
  --muted:rgba(5,5,5,.7);
  --faint:#565750;
  --line:rgba(0,0,0,.12);
  --line-strong:rgba(0,0,0,.24);
  --accent:#ac6a35;
  --accent-btn:#9a5725;
  --accent-btn-hover:#82491f;
  --accent-text:#82491f;
  --accent-soft:rgba(172,106,53,.14);
  --verified:#1c6848;
  --verified-bg:rgba(28,107,73,.13);
  --heading:"Nunito",-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;
  --body:"Roboto",-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;
  --radius-sm:8px;
  --radius-md:12px;
  --radius-lg:20px;
}
@media (prefers-color-scheme:dark){
  :root{
    --bg:#22221e;
    --panel:#2b2b28;
    --soft:rgba(255,255,255,.05);
    --text:rgba(255,255,255,.9);
    --muted:rgba(255,255,255,.66);
    --faint:rgba(255,255,255,.58);
    --line:rgba(255,255,255,.14);
    --line-strong:rgba(255,255,255,.26);
    --accent:#d18a50;
    --accent-btn:#9a5725;
    --accent-btn-hover:#82491f;
    --accent-text:#e2a368;
    --accent-soft:rgba(172,106,53,.24);
    --verified:#8adcb4;
    --verified-bg:rgba(138,220,180,.14);
  }
}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--body);font-size:18px;line-height:1.7;-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
::selection{background:rgba(172,106,53,.28);color:var(--text)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
a{color:inherit}
.site-head{width:100%}
.head-inner{max-width:1188px;margin:0 auto;padding:24px;display:flex;align-items:center;justify-content:space-between;gap:20px}
.brand{display:flex;align-items:center;gap:12px;min-width:0;text-decoration:none}
.brand-logo{width:44px;height:44px;border-radius:100%;object-fit:cover;flex:none;display:block}
.brand-mark{display:grid;place-items:center;width:44px;height:44px;border-radius:100%;background:var(--accent);color:#fafafa;flex:none}
.brand-text{display:flex;flex-direction:column;min-width:0}
.brand-name{font-family:var(--heading);font-size:18px;font-weight:600;line-height:1.3;color:var(--text)}
.brand-tagline{font-family:var(--body);font-size:14px;line-height:1.4;color:var(--muted);white-space:nowrap}
.head-link{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:48px;padding:0 22px;border-radius:var(--radius-md);background:var(--accent-btn);color:#fafafa;font-family:var(--body);font-size:16px;font-weight:600;line-height:1;text-decoration:none;white-space:nowrap;transition:background .15s ease}
.head-link:hover{background:var(--accent-btn-hover)}
main{max-width:1188px;margin:0 auto;padding:12px 24px 56px}
.intro{padding:20px 0 0}
.intro h1{font-family:var(--heading);font-size:40px;font-weight:600;line-height:1.125;letter-spacing:-.02em;color:var(--text);margin:0}
.intro p{margin:12px 0 0;max-width:66ch;font-size:18px;line-height:1.75;color:var(--muted)}
.thanks{margin-top:28px;border:1px solid rgba(172,106,53,.4);border-radius:var(--radius-lg);background:var(--accent-soft);padding:28px 32px}
.thanks-top{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.thanks-mark{display:grid;place-items:center;width:40px;height:40px;border-radius:9999px;background:var(--panel);color:var(--accent);border:1px solid rgba(172,106,53,.3);flex:none}
.thanks h2{margin:0;font-family:var(--heading);font-size:32px;font-weight:600;line-height:1.2;letter-spacing:-.02em;color:var(--text)}
.thanks p{margin:12px 0 0;max-width:72ch;font-size:16px;line-height:1.7;color:var(--text)}
.thanks code{font-family:ui-monospace,Consolas,monospace;font-size:.9em;background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:1px 6px}
.thanks-links{margin-top:20px;display:flex;flex-wrap:wrap;align-items:center;gap:12px 22px}
.thanks-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:0 18px;border-radius:var(--radius-md);background:var(--accent-btn);color:#fafafa;font-family:var(--body);font-size:15px;font-weight:600;line-height:1;text-decoration:none;transition:background .15s ease}
.thanks-btn:hover{background:var(--accent-btn-hover)}
.thanks-link{display:inline-flex;align-items:center;gap:6px;font-family:var(--body);font-size:15px;font-weight:500;color:var(--accent-text);text-underline-offset:4px;text-decoration-color:rgba(172,106,53,.35)}
.thanks-link:hover{text-decoration-color:var(--accent-text)}
.ledger{margin:28px 0 0;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:var(--radius-lg);overflow:hidden}
.ledger>div{background:var(--panel);padding:20px 24px}
.ledger dt{font-family:var(--body);font-size:14px;font-weight:500;color:var(--muted)}
.ledger dd{margin:8px 0 0;font-family:var(--heading);font-size:30px;font-weight:600;line-height:1.1;letter-spacing:-.02em;font-variant-numeric:tabular-nums;color:var(--text)}
.ledger dd.ok{color:var(--verified)}
.ledger p{margin:8px 0 0;font-size:14px;line-height:1.45;color:var(--muted)}
.register{margin-top:28px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--panel);overflow:hidden}
.entry{padding:22px 26px;border-bottom:1px solid var(--line)}
.entry:last-child{border-bottom:0}
.entry-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px}
.entry-main{min-width:0}
.entry h2{margin:0;font-family:var(--heading);font-size:20px;font-weight:600;line-height:1.4;letter-spacing:-.01em;color:var(--text)}
.entry h2 a{text-decoration:none;display:inline-flex;align-items:flex-start;gap:6px}
.entry h2 a:hover{color:var(--accent-text);text-decoration:underline;text-decoration-color:rgba(172,106,53,.4);text-underline-offset:4px}
.entry h2 svg{margin-top:4px;flex:none;color:var(--faint)}
.meta{margin:8px 0 0;display:flex;flex-wrap:wrap;align-items:center;gap:4px 9px;font-family:var(--body);font-size:14px;line-height:1.5;color:var(--muted);font-variant-numeric:tabular-nums}
.dot{color:var(--faint)}
.chip{display:inline-flex;align-items:center;gap:6px;flex:none;border:1px solid rgba(28,107,73,.25);background:var(--verified-bg);color:var(--verified);border-radius:9999px;padding:6px 12px;font-family:var(--body);font-size:13px;font-weight:500;line-height:1;white-space:nowrap}
.actions{margin-top:16px;display:flex;flex-wrap:wrap;align-items:center;gap:10px 22px}
.actions a{display:inline-flex;align-items:center;gap:6px;font-family:var(--body);font-size:14px;font-weight:500;text-decoration:underline;text-underline-offset:4px}
.actions .proof{color:var(--accent-text);text-decoration-color:rgba(172,106,53,.35)}
.actions .proof:hover{text-decoration-color:var(--accent-text)}
.actions .log{color:var(--muted);text-decoration-color:var(--line-strong)}
.actions .log:hover{color:var(--text);text-decoration-color:var(--faint)}
.empty{margin-top:28px;border:1px solid var(--line);border-radius:var(--radius-lg);background:var(--panel);padding:56px 24px;text-align:center}
.empty-icon{display:grid;place-items:center;width:48px;height:48px;margin:0 auto;border:1px solid var(--line);border-radius:9999px;background:var(--soft);color:var(--muted)}
.empty h2{margin:16px 0 0;font-family:var(--heading);font-size:24px;font-weight:600;line-height:1.3;color:var(--text)}
.empty p{margin:8px auto 0;max-width:52ch;font-size:16px;line-height:1.7;color:var(--muted)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;margin-top:22px;min-height:44px;padding:0 18px;border:0;border-radius:var(--radius-md);background:var(--accent-btn);color:#fafafa;font-family:var(--body);font-size:15px;font-weight:600;line-height:1;text-decoration:none;transition:background .15s ease}
.btn:hover{background:var(--accent-btn-hover)}
.foot{margin:28px auto 0;max-width:66ch;text-align:center;font-family:var(--body);font-size:14px;line-height:1.6;color:var(--muted)}
.foot a{color:var(--accent-text);text-underline-offset:4px;text-decoration-color:rgba(172,106,53,.35)}
.foot a:hover{text-decoration-color:var(--accent-text)}
@media (max-width:700px){
  .head-inner{padding:20px 16px 0}
  .brand-logo{width:40px;height:40px}
  .brand-tagline{display:none}
  .head-link{min-height:40px;padding:0 14px;font-size:14px}
  main{padding:12px 16px 40px}
  .intro h1{font-size:32px}
  .thanks{padding:22px 18px}
  .thanks h2{font-size:26px}
  .entry{padding:18px 16px}
  .entry-head{flex-direction:column;gap:10px}
  .ledger>div{padding:16px}
}
@media (prefers-reduced-motion:reduce){*{transition-duration:.01ms !important}}
`;

function layout({ title, body }, site = DEFAULT_SITE) {
  const brandMark = site.logoUrl
    ? `<img class="brand-logo" src="${esc(site.logoUrl)}" alt="" width="44" height="44">`
    : `<span class="brand-mark">${bookIcon}</span>`;
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ac6a35">
<title>${esc(title)}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23ac6a35'/%3E%3Cpath d='M16 6.5l7 2.8v5.4c0 4.3-2.8 8.1-7 9.8-4.2-1.7-7-5.5-7-9.8v-5.4l7-2.8z' fill='none' stroke='%23fffdf8' stroke-width='2'/%3E%3Cpath d='M12.6 15.4l2.4 2.4 4.4-4.6' fill='none' stroke='%23fffdf8' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.bunny.net">
<link rel="stylesheet" href="https://fonts.bunny.net/css?family=nunito:400,600,700|roboto:400,500,700">
<style>${styles}</style>
</head>
<body>
<header class="site-head">
  <div class="head-inner">
    <a class="brand" href="${esc(site.siteUrl)}/" aria-label="${esc(site.name)} home">
      ${brandMark}
      <span class="brand-text">
        <span class="brand-name">${esc(site.name)}</span>
        <span class="brand-tagline">${esc(site.tagline)}</span>
      </span>
    </a>
    <a class="head-link" href="${esc(site.siteUrl)}/">Back to ${esc(site.name)}</a>
  </div>
</header>
<main>${body}</main>
</body>
</html>`;
}

function renderEntry(post) {
  const published = formatUtc(post.publishedAt);
  const recorded = formatUtc(post.lastSaved);
  const wordText = post.words != null ? `${Number(post.words).toLocaleString('en-US')} words` : null;
  const meta = [
    `${post.revisions} ${post.revisions === 1 ? 'version' : 'versions'}`,
    wordText,
    published ? `Published ${published.date}` : null,
    recorded ? `Recorded ${recorded.full}` : null,
  ].filter(Boolean);

  return `<article class="entry">
  <div class="entry-head">
    <div class="entry-main">
      <h2><a href="${esc(post.url)}" target="_blank" rel="noreferrer">${esc(post.title)} ${arrowIcon}</a></h2>
      <p class="meta">${meta.map((item) => esc(item)).join('<span class="dot">·</span>')}</p>
    </div>
    <span class="chip">${checkIcon} Verified</span>
  </div>
  <div class="actions">
    <a class="proof" href="${esc(post.verifyUrl)}">View proof ${arrowIcon}</a>
    <a class="log" href="${esc(post.logUrl)}">${docIcon} Signed log (JSON)</a>
  </div>
</article>`;
}

export function renderPublicPage(register, site = DEFAULT_SITE) {
  const { summary, posts } = register;
  const ledger =
    posts.length > 0
      ? `<dl class="ledger">
  <div>
    <dt>Verified articles</dt>
    <dd class="ok">${summary.verifiedPosts}</dd>
    <p>Published, public, and matching the latest fingerprint</p>
  </div>
  <div>
    <dt>Signed revisions</dt>
    <dd>${summary.totalRevisions.toLocaleString('en-US')}</dd>
    <p>Hash-linked and Ed25519 signed in D1</p>
  </div>
</dl>`
      : '';

  const content =
    posts.length > 0
      ? `<section class="register" aria-label="Verified articles">${posts.map(renderEntry).join('')}</section>`
      : `<section class="empty" aria-label="Verified articles">
  <div class="empty-icon">${emptyIcon}</div>
  <h2>No verified writing histories yet</h2>
  <p>When a public article has recorded and signed revision history that matches the live Ghost post, it will appear here. Check back after the next article is saved and published.</p>
  <a class="btn" href="${esc(site.siteUrl)}/">Read ${esc(site.name)} ${arrowIcon}</a>
</section>`;

  const thanks = `<section class="thanks" aria-label="Acknowledgement">
  <div class="thanks-top">
    <span class="thanks-mark">${heartIcon}</span>
    <h2>A huge thank you to Mat Duggan</h2>
  </div>
  <p>This writing-history system is based on Mat Duggan’s original provenance-log idea and implementation: hash-chained, Ed25519-signed snapshots of Ghost saves, published for anyone to verify. His essay on proving a post wasn’t written by an LLM inspired this project, and his <code>provenance-worker</code> code is the reference we adapted.</p>
  <div class="thanks-links">
    <a class="thanks-btn" href="${MAT_DUGGAN_POST_URL}" target="_blank" rel="noreferrer">Read Mat Duggan’s post ${arrowIcon}</a>
    <a class="thanks-link" href="${MAT_DUGGAN_REPO_URL}" target="_blank" rel="noreferrer">View his provenance-worker repo on GitLab ${arrowIcon}</a>
  </div>
</section>`;

  const body = `<section class="intro">
  <h1>Verified writing histories</h1>
  <p>Published articles whose signed revision history checks out against the live Ghost post. Each entry links to its public proof page and signed JSON log.</p>
</section>
${thanks}
${ledger}
${content}
<p class="foot">Writing history is process evidence, not proof of authorship. A verified entry means the stored Ed25519 signatures and hash links check out and the live public post matches the latest fingerprint. <a href="${esc(site.siteUrl)}/">${esc(site.name)}</a></p>`;

  return layout({ title: `Verified writing histories · ${site.name}`, body }, site);
}

function renderErrorPage(site = DEFAULT_SITE) {
  const body = `<section class="empty" aria-label="Register unavailable">
  <div class="empty-icon">${emptyIcon}</div>
  <h2>Register unavailable</h2>
  <p>The verified writing-history register could not be loaded right now. Please try again shortly.</p>
  <a class="btn" href="${esc(site.siteUrl)}/">Back to ${esc(site.name)} ${arrowIcon}</a>
</section>`;
  return layout({ title: 'Register unavailable', body }, site);
}

export async function servePublicPage(env) {
  const site = siteConfig(env);
  try {
    const register = await getPublicRegister(env);
    return new Response(renderPublicPage(register, site), { headers: HTML_HEADERS });
  } catch (error) {
    console.error('Public register failed', error);
    return new Response(renderErrorPage(site), { status: 503, headers: HTML_HEADERS });
  }
}

export async function servePublicJson(env) {
  const headers = { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': env.SITE_URL || '*' };
  try {
    const register = await getPublicRegister(env);
    return Response.json(register, { headers });
  } catch (error) {
    console.error('Public register JSON failed', error);
    return Response.json({ error: 'Register unavailable.' }, { status: 503, headers });
  }
}


