import { fetchCanonicalPost, constantTimeEqual, importSigningKey, encoder, toHex, GENESIS_HASH, sha256Hex } from './ghost.mjs';
import { handleAdminApi, serveAdminPage } from './admin.mjs';
import { servePublicJson, servePublicPage } from './public.mjs';

const headers = {'Cache-Control':'no-store','Access-Control-Allow-Origin':'*'};
const escHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const json = data => Response.json(data,{headers});
const missing = () => new Response('Not found',{status:404, headers});
const valid = id => /^[a-f0-9]{24}$/.test(id);
const preimage = r => JSON.stringify(['pup-v1',r.id,r.n,r.digest,r.words,r.saved,r.previous]);

function countWords(lexical) {
  const text = [];
  function walk(node) {
    if (typeof node.text === 'string') text.push(node.text);
    node.children?.forEach(walk);
  }
  walk(JSON.parse(lexical).root);
  return text.join(' ').match(/\S+/gu)?.length ?? 0;
}

async function record(env,id) {
  for (let retry=0; retry<3; retry++) {
    const last = await env.DB.prepare('SELECT * FROM history WHERE id=? ORDER BY n DESC LIMIT 1').bind(id).first();
    const post = await fetchCanonicalPost(env,id);
    if (!post?.lexical || post.id!==id || (!last && post.status!=='draft')) return json({recorded:false});
    const digest = await sha256Hex(post.lexical);
    if (digest===last?.digest) return json({recorded:false});
    const r = {id,n:(last?.n??0)+1,digest,words:countWords(post.lexical),
      saved:new Date().toISOString(),previous:last?.hash??GENESIS_HASH};
    const hash = await sha256Hex(preimage(r));
    const key = await importSigningKey(env.SIGNING_KEY_JWK);
    const sig = toHex(await crypto.subtle.sign('Ed25519',key,encoder.encode(hash)));
    const result = await env.DB.prepare('INSERT INTO history VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id,n) DO NOTHING')
      .bind(id,r.n,digest,r.words,r.saved,r.previous,hash,sig).run();
    if (result.meta.changes) return json({recorded:true});
  }
  return new Response('Retry',{status:503});
}

async function read(env,id,mode) {
  const last = await env.DB.prepare('SELECT * FROM history WHERE id=? ORDER BY n DESC LIMIT 1').bind(id).first();
  if (!last) return missing();
  const post = await fetchCanonicalPost(env,id);
  if (post?.id!==id || post.status!=='published' || post.visibility!=='public' ||
      !post.lexical || await sha256Hex(post.lexical)!==last.digest) return missing();
  if (mode==='summary') return json({count:last.n,words:last.words});
  const {results} = await env.DB.prepare('SELECT * FROM history WHERE id=? AND n<=? ORDER BY n').bind(id,last.n).all();
  const publicKey = JSON.parse(env.PUBLIC_KEY_JWK);
  if(mode==='log') return json({format:'pup-v1', publicKey, entries:results});
  const key = await crypto.subtle.importKey('jwk',publicKey,'Ed25519',false,['verify']);
  let previous=GENESIS_HASH, n=0;
  for(const r of results) {
    if(r.id!==id || r.n!==++n || r.previous!==previous || await sha256Hex(preimage(r))!==r.hash ||
       !await crypto.subtle.verify('Ed25519',key,Uint8Array.from(r.signature.match(/../g),x=>parseInt(x,16)),encoder.encode(r.hash))) return missing();
    previous=r.hash;
  }
  if(previous!==last.hash || n!==last.n) return missing();
  const verifyCss = `
:root{color-scheme:light dark;--bg:#e9e4d8;--panel:#f2f1e7;--text:rgba(3,9,17,.92);--muted:rgba(5,5,5,.68);--line:rgba(0,0,0,.12);--accent:#ac6a35;--accent-btn:#9a5725;--accent-btn-hover:#82491f;--accent-text:#82491f;--chip:#1c6848;--chipbg:rgba(28,107,73,.13);--heading:"Nunito",-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif;--body:"Roboto",-apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}
@media (prefers-color-scheme:dark){:root{--bg:#22221e;--panel:#2b2b28;--text:rgba(255,255,255,.9);--muted:rgba(255,255,255,.66);--line:rgba(255,255,255,.14);--accent:#d18a50;--accent-btn:#9a5725;--accent-btn-hover:#82491f;--accent-text:#e2a368;--chip:#8adcb4;--chipbg:rgba(138,220,180,.14)}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font-family:var(--body);font-size:17px;line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:var(--accent-text);text-underline-offset:4px;text-decoration-color:rgba(172,106,53,.35)}
a:hover{text-decoration-color:var(--accent-text)}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.head{max-width:840px;margin:0 auto;padding:24px 20px 0;display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:12px;text-decoration:none;color:var(--text)}
.brand img,.brand-mark{width:44px;height:44px;border-radius:100%;object-fit:cover;display:block}
.brand-mark{display:grid;place-items:center;background:var(--accent-btn);color:#fafafa;flex:none}
.brand strong{font-family:var(--heading);font-size:18px;font-weight:600;line-height:1.3;display:block}
.brand small{font-size:14px;color:var(--muted);display:block;line-height:1.4}
.head-link{display:inline-flex;align-items:center;min-height:44px;padding:0 18px;border-radius:12px;background:var(--accent-btn);color:#fafafa;font-size:15px;font-weight:600;text-decoration:none}
.head-link:hover{background:var(--accent-btn-hover)}
main{max-width:840px;margin:0 auto;padding:28px 20px 56px}
h1{font-family:var(--heading);font-size:38px;font-weight:600;line-height:1.15;letter-spacing:-.02em;margin:0 0 12px}
h2{font-family:var(--heading);font-size:24px;font-weight:600;line-height:1.3;letter-spacing:-.01em;margin:32px 0 12px}
p{margin:0 0 14px;max-width:68ch}
.lede{color:var(--muted);display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:16px}
.badge{display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(28,107,73,.25);background:var(--chipbg);color:var(--chip);border-radius:9999px;padding:6px 12px;font-size:13px;font-weight:500;line-height:1}
.panel{margin-top:4px;border:1px solid var(--line);border-radius:20px;background:var(--panel);padding:18px 22px}
table{border-collapse:collapse;width:100%;font-size:15px}
th{font-size:13px;font-weight:500;color:var(--muted);text-align:left}
td,th{border-bottom:1px solid var(--line);padding:10px 12px 10px 0}
td:last-child,th:last-child{padding-right:0}
tr:last-child td{border-bottom:0}
.num{font-variant-numeric:tabular-nums;white-space:nowrap}
.actions{display:flex;gap:18px;flex-wrap:wrap;margin:16px 0 0;font-size:15px;font-weight:500}
.credit{margin-top:28px;padding-top:20px;border-top:1px solid var(--line);font-size:14px;line-height:1.65;color:var(--muted)}
@media(max-width:600px){h1{font-size:30px}main{padding:20px 16px 40px}.head{padding:20px 16px 0}.brand small{display:none}.panel{padding:14px;overflow-x:auto}}
@media(prefers-reduced-motion:reduce){*{transition-duration:.01ms !important}}`;

  const siteName = env.SITE_NAME || 'Your Site';
  const siteTagline = env.SITE_TAGLINE || 'Writing provenance you can verify';
  const siteUrl = (env.SITE_URL || 'https://example.com').replace(/\/+$/, '');
  const logoUrl = env.LOGO_URL || '';
  const check = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>`;
  const mark = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/></svg>`;
  const brandMedia = logoUrl ? `<img src="${escHtml(logoUrl)}" alt="">` : `<span class="brand-mark">${mark}</span>`;
  const articleHref = post.url || `${siteUrl}/${encodeURIComponent(post.slug)}/`;
  const page = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Writing history · ${escHtml(siteName)}</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23ac6a35'/%3E%3Cpath d='M16 6.5l7 2.8v5.4c0 4.3-2.8 8.1-7 9.8-4.2-1.7-7-5.5-7-9.8v-5.4l7-2.8z' fill='none' stroke='%23fffdf8' stroke-width='2'/%3E%3Cpath d='M12.6 15.4l2.4 2.4 4.4-4.6' fill='none' stroke='%23fffdf8' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.bunny.net">
<link rel="stylesheet" href="https://fonts.bunny.net/css?family=nunito:400,600,700|roboto:400,500,700">
<style>${verifyCss}</style></head><body>
<header class="head">
 <a class="brand" href="${escHtml(siteUrl)}/">${brandMedia}<span><strong>${escHtml(siteName)}</strong><small>${escHtml(siteTagline)}</small></span></a>
 <a class="head-link" href="/public">All verified histories</a>
</header>
<main>
 <h1>Writing history</h1>
 <p class="lede"><span class="badge">${check} Verified</span> <span>${n} signed ${n===1?'version':'versions'} · ${Number(last.words).toLocaleString('en-US')} words (approx.)</span></p>
 <p>The signatures check out and the latest fingerprint matches the published post. This shows when Ghost saved distinct versions. It cannot establish who wrote them or whether AI was involved.</p>
 <div class="actions"><a href="/log/${id}">Download signed history (JSON)</a><a href="${escHtml(articleHref)}">← Back to article</a></div>
 <h2>Recorded versions</h2>
 <div class="panel"><table><thead><tr><th>Version</th><th>Recorded (UTC)</th><th>Words</th></tr></thead><tbody>
 ${results.reverse().map(r=>`<tr><td class="num">#${r.n}</td><td class="num">${new Date(r.saved).toISOString().slice(0,19).replace('T',' ')}</td><td class="num">${Number(r.words).toLocaleString('en-US')}</td></tr>`).join('')}
 </tbody></table></div>
 <p class="credit">With a huge thank you to <a href="https://matduggan.com/how-can-i-prove-this-wasnt-written-by-an-llm/">Mat Duggan</a> — this system follows his original writing-provenance idea; see his <a href="https://gitlab.com/matdevdug/minimal-ghost-theme/-/tree/main/provenance-worker">provenance-worker repo</a>.</p>
</main></body></html>`;
  return new Response(page,
  {headers:{...headers,'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline' https://fonts.bunny.net; font-src https://fonts.bunny.net; img-src 'self' data: https:; base-uri 'none'; frame-ancestors 'none'"}});
}

export default {async fetch(req,env) {
  try {
    const path=new URL(req.url).pathname;
    if(path==='/healthz') return json({ok:true});
    if((path==='/admin' || path==='/admin/') && req.method==='GET') return serveAdminPage();
    if(path.startsWith('/admin/api/')) return await handleAdminApi(req,env,path);
    if((path==='/public' || path==='/public/') && req.method==='GET') return await servePublicPage(env);
    if(path==='/public.json' && req.method==='GET') return await servePublicJson(env);
    if(req.method==='POST' && env.WEBHOOK_TOKEN && constantTimeEqual(path,'/hook/'+env.WEBHOOK_TOKEN)){
      const id=(await req.json()).post?.current?.id;
      return valid(id)?await record(env,id):missing();
    }
    const match=/^\/(verify|summary|log)\/([a-f0-9]{24})$/.exec(path);
    if(req.method==='GET' && match) return await read(env,match[2],match[1]);
    return missing();
  } catch {return req.method==='GET'?missing():new Response('Recording unavailable',{status:503});}
}};


