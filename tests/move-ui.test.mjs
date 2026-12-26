// The shop moves from the site to the Windows program (2026-12-26): two devices work online, the second makes the backup, and a
// fresh PC starts from that file. Everything must be there, also the pictures the second device never opened.
// SAVE=desktop/tests/from-site.json keeps the file the second device made: the test on real Windows starts a fresh PC from it.
// node tests/move-ui.test.mjs   (Chrome; ports 8951–8956 / 9551–9556). Invented data; a stand-in plays GitHub.
import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path";
import { open, check, T, set, login } from "./harness.mjs";
const files = new Map(); let n = 0, photosOff = false;
const gh = http.createServer(async (q, r) => {
  const H = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Authorization, Content-Type, If-None-Match, Accept", "Access-Control-Allow-Methods": "GET, PUT, OPTIONS", "Access-Control-Expose-Headers": "ETag" };
  if (q.method === "OPTIONS") { r.writeHead(204, H); return r.end(); } if (q.headers.authorization !== "Bearer good-key") { r.writeHead(401, H); return r.end("{}"); }
  const m = /^\/repo(?:\/contents\/(.+))?$/.exec(new URL(q.url, "http://x").pathname); if (!m) { r.writeHead(404, H); return r.end("{}"); }
  if (!m[1]) { r.writeHead(200, H); return r.end(JSON.stringify({ permissions: { push: true } })); }
  const f = files.get(m[1]);
  if (q.method === "GET") { if (photosOff && m[1].startsWith("photos/")) return q.socket.destroy(); if (!f) { r.writeHead(404, H); return r.end("{}"); }
    if (/raw/.test(q.headers.accept || "")) { r.writeHead(200, H); return r.end(Buffer.from(f.b64, "base64")); }
    r.writeHead(200, { ...H, ETag: '"' + f.sha + '"' }); return r.end(JSON.stringify({ sha: f.sha, content: f.b64, encoding: "base64" })); }
  let b = ""; for await (const c of q) b += c; const j = JSON.parse(b); if (f && j.sha !== f.sha) { r.writeHead(409, H); return r.end("{}"); }
  const s = "s" + (++n); files.set(m[1], { sha: s, b64: j.content }); r.writeHead(200, H); r.end(JSON.stringify({ content: { sha: s } })); }).listen(8954);
const ONLINE = { before: "delete window.vellorDesktop; delete window.__TAURI__; localStorage.setItem('vellor.testApi','http://127.0.0.1:8954/repo'); window.showSaveFilePicker=async()=>({createWritable:async()=>{let b;return{write:async x=>{b=x},close:async()=>{window.__f=await b.text()}}}});" };
const [X, Y, Z, Z2, W] = await Promise.all([open({ port: 8951, csp: false }), open({ port: 8952, csp: false }), open({ port: 8953 }), open({ port: 8955 }), open({ port: 8956, csp: false })]);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "vellor-move-")), inside = "!!document.querySelector('.side')", idle = "__vellor.DB.info().waiting===0&&__vellor.DB.info().status==='ok'";
// all records the way the file must carry them (the time stamps of a restore are new)
const all = "const D=__vellor.DB,o={};for(const c of D.COLS)o[c]=D.all(c).map(({u,...r})=>r).sort((a,b)=>a.id<b.id?-1:1);return JSON.stringify(o)";
try {
  // the first device: a shop, three pictures (a product's, a customer's card, one of a removed record), an invoice
  const A = await X.win("#join=good-key", ONLINE); await A.ready("!!document.getElementById('ow')");
  await A(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "Vellor1405") + "document.getElementById('ow').requestSubmit();"); await A.ready(inside);
  await A(`const D=__vellor.DB,pic=async c=>{const k=document.createElement('canvas');k.width=k.height=40;const g=k.getContext('2d');g.fillStyle=c;g.fillRect(0,0,40,40);return D.addPhoto(await new Promise(r=>k.toBlob(r,'image/png')))};
    D.save('prices',{id:'p1',day:2461400,gram:250000000});D.save('products',{id:'G1',code:'101',name:'انگشتر نمونه',cat:'ring',karat:18,wage:12,costWage:8,photo:await pic('#a00'),variants:[{id:'V1',size:'54',weight:3.42,open:2}]});
    D.save('parties',{id:'P1',name:'مشتری نمونه',kind:'retail',phone:'09000000001',idPhoto:await pic('#0a0'),openG:-1.25,openR:5000000});D.save('parties',{id:'P2',name:'حذف‌شده',kind:'retail',idPhoto:await pic('#00a')});D.remove('parties','P2');
    D.save('invoices',{id:'I1',no:'10001',c:Date.now(),partyId:'P1',day:2461400,price:250000000,tax:0,seller:'مدیر',discount:0,note:'',kind:'r',trade:[],items:[{dir:'out',mode:'r',qty:1,weight:2.4,karat:18,wage:12,profit:7,desc:'انگشتر نمونه',productId:'G1',variantId:'V1'}],buys:[],melt:[],misc:[],fx:[],pays:[{dir:'in',method:'card',amount:700000000}]});await D.sync();`);
  check("the first device sends its records and pictures", await A.ready(idle) && [...files.keys()].filter(k => k.startsWith("photos/")).length === 3, [...files.keys()].join());
  // the second device signs in, opens nothing, and makes the backup
  const B = await Y.win("#join=good-key", ONLINE); await B.ready("!!document.getElementById('lg')"); await B(login("مدیر", "Vellor1405")); await B.ready(inside); await B.ready(idle);
  const want = await A(all); check("the second device has the same records", await B(all) === want);
  const press = async () => { await B.go("#/sync", 500); await B.ready("!!document.querySelector('[data-act=bksave]')"); await B("window.__f=null;document.getElementById('toast')?.remove();document.querySelector('[data-act=bksave]').click();"); await B.ready("!!window.__f&&!!document.getElementById('toast')?.innerText");
    return { txt: await B("return window.__f"), said: await B("return document.getElementById('toast').innerText"), page: await B.go("#/", 200) + await B.go("#/sync", 600) }; };
  photosOff = true; const r0 = await press(); photosOff = false;
  check("the pictures cannot be fetched: the records are saved, and it says two pictures are not in the file", Object.keys(JSON.parse(r0.txt).data.invoices).length === 1 && /۲ عکس در آن نیست/.test(r0.said), r0.said); check("…and the backup page keeps saying so", /۲ عکس در آخرین پشتیبان نیست/.test(r0.page), r0.page.slice(0, 300));
  const r1 = await press(), txt = r1.txt; check("with the internet back: «پشتیبان ذخیره شد», no more warning", /پشتیبان ذخیره شد$/.test(r1.said.trim()) && !/عکس در آخرین/.test(r1.page), r1.said); const J = JSON.parse(txt), used = Object.values(J.data.products).map(p => p.photo).concat(Object.values(J.data.parties).filter(p => !p.del).map(p => p.idPhoto));
  check("the backup has every picture in use, though this device never opened one", used.length === 2 && used.every(id => (J.photos[id] || "").length > 100), used.map(id => (J.photos[id] || "").length).join());
  const F = path.join(dir, "vellor-1405-10-05.json"); fs.writeFileSync(F, txt); if (process.env.SAVE) fs.writeFileSync(process.env.SAVE, txt);
  // a device that cannot keep a picture (a private Safari window, a full phone): it is shown all the same, and goes into the backup
  const N = await W.win("#join=good-key", { before: ONLINE.before + "{const o=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,...a){if(v instanceof Blob)throw new DOMException('no room','QuotaExceededError');return o.call(this,v,...a)}}" });
  await N.ready("!!document.getElementById('lg')"); await N(login("مدیر", "Vellor1405")); await N.ready(inside); await N.ready("!!__vellor.DB.get('products','G1')"); await N.go("#/product/G1", 500);
  check("a device that cannot keep pictures still shows them", await N.ready("[...document.images].some(i=>i.src.startsWith('blob:')&&i.naturalWidth===40)"));
  const nb = await N("const b=await __vellor.DB.exportAll();return [b.missing,Object.keys(JSON.parse(await b.text()).photos).sort().join()]"); check("…and its backup has them", nb[0] === 0 && used.every(id => nb[1].includes(id)), nb.join(" / "));
  // a fresh PC with the Windows program
  const P = await Z.win(); check("the program on a new PC offers to start from a backup", await P("return !!document.getElementById('imp0')")); await P.file("#imp0", F); await P.ready("!!document.getElementById('lg')");
  await P(login("مدیر", "Vellor1405")); check("the same name and password open it", await P.ready(inside));
  { const got = JSON.parse(await P(all)), w = JSON.parse(want), off = Object.keys(w).filter(c => c !== "log" && JSON.stringify(got[c]) !== JSON.stringify(w[c])), has = new Set(got.log.map(x => JSON.stringify(x))), old = new Set(w.log.map(x => x.id));
    check("every record is there, number for number", !off.length, off.map(c => c + " " + JSON.stringify([w[c], got[c]])).join(" | "));
    check("the whole history is there; added are only the program's own «restore» lines", w.log.every(x => has.has(JSON.stringify(x))) && got.log.every(x => old.has(x.id) || x.k === "restore")); }
  await P.go("#/product/G1", 500); check("the product's picture shows", await P.ready("[...document.images].some(i=>i.src.startsWith('blob:')&&i.naturalWidth===40)"));
  const again = JSON.parse(await P("return await (await __vellor.DB.exportAll()).text()")); check("the program's own backup has the pictures too", used.every(id => again.photos[id] === J.photos[id]));
  // a file of 1.1.1 or older, without the pictures, says so when it is brought in
  const Q = await Z2.win(); await Q.ready("!!document.getElementById('imp0')"); fs.writeFileSync(F, JSON.stringify({ ...J, photos: {} })); await Q.file("#imp0", F); check("an incomplete file: the program says two pictures were not in it", await Q.ready("/۲ عکس در این فایل نبود/.test(document.getElementById('toast')?.innerText||'')"));
  check("the program sent nothing outside", !Z.outside.length, Z.outside.join()); check("no page errors", ![...X.errors, ...Y.errors, ...Z.errors, ...W.errors].length, [...X.errors, ...Y.errors, ...Z.errors, ...W.errors].join(" | "));
} catch (e) { check("the run", false, e.stack); }
gh.close(); fs.rmSync(dir, { recursive: true, force: true }); for (const o of [X, Y, Z2, W]) o.stop(); Z.end();
