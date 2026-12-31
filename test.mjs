import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import worker from './worker.mjs';
const db=new DatabaseSync(':memory:');
db.exec(readFileSync('schema.sql','utf8'));
const pair=await crypto.subtle.generateKey('Ed25519',true,['sign','verify']);
const env={GHOST_URL:'https://example.com',GHOST_ADMIN_KEY:'a:'+ 'ff'.repeat(32),WEBHOOK_TOKEN:'test',
SIGNING_KEY_JWK:JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey)),
PUBLIC_KEY_JWK:JSON.stringify(await crypto.subtle.exportKey('jwk',pair.publicKey)),
DB:{prepare(sql){const q=db.prepare(sql);return {bind(...a){return {first:()=>q.get(...a),all:()=>({results:q.all(...a)}),run:()=>({meta:q.run(...a)})}}}}}};
const lexical=text=>JSON.stringify({root:{children:[{text}]}});
const id='a'.repeat(24),post={id,slug:'demo',status:'draft',visibility:'public',lexical:lexical('private note')};
globalThis.fetch=async()=>Response.json({posts:[post]});
const call=(p,opts)=>worker.fetch(new Request('https://example.com/'+p,opts),env);
const save=(token='test')=>call('hook/'+token,{method:'POST',body:JSON.stringify({post:{current:{id}}})});
const checkHidden=async()=>{for(const m of ['log','summary','verify'])assert.equal((await call(m+'/'+id)).status,404)};
assert.equal((await save('wrong')).status,404);
post.status='published';
assert.equal((await (await save()).json()).recorded,false);
post.status='draft';
assert.equal((await (await save()).json()).recorded,true);
assert.equal((await (await save()).json()).recorded,false);
await checkHidden();
post.lexical=lexical('new public content');
post.status='published';
await save();
assert.deepEqual(await (await call('summary/'+id)).json(),{count:2,words:3});
assert.equal((await call('verify/'+id)).status,200);
assert.doesNotMatch(await (await call('log/'+id)).text(),/private note|new public content|lexical/);
post.visibility='members';await checkHidden();
post.visibility='public';post.status='draft';await checkHidden();
post.status='published';post.lexical=lexical('changed');await checkHidden();
post.lexical=lexical('new public content');
db.exec('UPDATE history SET words=42 WHERE n=1');
assert.equal((await call('verify/'+id)).status,404);
console.log('Passed: authorization, old posts, deduplication, privacy, publication, stale content, tamper detection');
