// The look of 2.0.0 («نور روی مخمل»): node tests/look-ui.test.mjs   (Chrome; ports 8931 / 9531)
// Every page at 390, 1024 and 1366 pixels, light and dark, without sideways scrolling; the home page's parts; the menu's
// groups; and that nothing of the screen's look reaches a printed sheet. Everything here is invented.
import { open, check, T, set, sleep, version } from "./harness.mjs";
const X = await open({ port: 8931 }), { win, errors, blocked, outside, end } = X, LOGGED = "!!document.querySelector('.side')";
const PAGES = ["#/", "#/invoices", "#/inv/new", "#/parties", "#/party/p1", "#/products", "#/melt", "#/prices", "#/market", "#/till", "#/expenses", "#/paysvc", "#/report", "#/fi", "#/fi/home", "#/fi/profit", "#/fi/audit", "#/metal", "#/log", "#/users", "#/settings", "#/sync", "#/cats", "#/help", "#/more"];
try {
  const A = await win(); check("the first page stands before the bust, with the shop's own mark and word", /stage\.webp/.test(await A("return getComputedStyle(document.body,'::before').backgroundImage")) && (await A("return document.querySelectorAll('.brand svg.emb path, .brand svg.wordm path').length")) === 2);
  await A("document.querySelector('[data-act=localonly]').click();"); await A.ready("!!document.getElementById('ow')");
  await A(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "1379") + "document.getElementById('ow').requestSubmit();"); await A.ready(LOGGED);
  await A(`const D=__vellor.DB,t=(await import('./js/jalali.js')).today();for(let k=9;k>=0;k--)D.save('prices',{day:t-k,gram:93000000+k*250000});
    D.save('products',{id:'g1',code:'101',name:'انگشتر نمونه با یک نام خیلی خیلی بلند برای آزمون',cat:'ring',karat:18,wage:12,minQty:2,variants:[{id:'v1',size:'',weight:3.42,qty:9}]});
    D.save('parties',{id:'p1',name:'مریم احمدی',kind:'retail',phone:'09120000000'});D.save('parties',{id:'p2',name:'کارگاه نمونه',kind:'supplier'});
    for(let k=0;k<9;k++)D.save('invoices',{id:'i'+k,no:String(101+k),partyId:k%4?'p1':'p2',day:t-k,price:93000000,seller:'مدیر',items:[{dir:'out',mode:k%4?'r':'g',qty:1,weight:3.42,karat:18,wage:12,productId:'g1',variantId:'v1',desc:'نمونه'}],buys:k===0?[{mode:'r',desc:'کهنه',weight:3.6,karat:18}]:[],pays:[{dir:'in',method:'cash',amount:120000000}]});` + T(300));
  for (const [w, mob, th] of [[1366, false, "light"], [1024, false, "dark"], [390, true, "light"]]) {
    await A.size(w, w === 390 ? 844 : 768, mob); await A(`localStorage.setItem('vellor.theme','${th}');document.documentElement.dataset.theme='${th}';`); const wide = [];
    for (const h of PAGES) { await A.go(h, 130); const [a, b] = await A("const d=document.documentElement;return [d.scrollWidth,d.clientWidth]"); if (a > b) wide.push(`${h} ${a}>${b}`); }
    check(`${PAGES.length} pages at ${w} pixels, ${th}: nothing runs off the side`, !wide.length, wide.join(", ")); }
  // the groups of the menu are the bar's tabs on a phone: a folded group must not take its tab away, and nothing reads through the bar
  await A.size(390, 844, true); const tabs = []; for (const h of ["#/", "#/parties", "#/report"]) { await A.go(h, 200); tabs.push(await A("const s=document.querySelector('.side');return [...s.querySelectorAll('a')].filter(e=>e.offsetWidth&&getComputedStyle(e).visibility==='visible').length+' '+(+(getComputedStyle(s).backgroundColor.match(/[\\d.]+/g)[3]??1)>=.9)")); }
  check("a phone: all five tabs stand in the bar on every page, on a ground nothing reads through", tabs.every(x => x === "5 true"), tabs.join(", "));
  await A.size(1366, 768); await A.go("#/", 300);
  const h = await A(`const q=s=>document.querySelectorAll(s).length,t=s=>(document.querySelector(s)||{}).innerText||'';return {price:t('.tray .tp'),line:q('.tray .gspark .ln'),q:[...document.querySelectorAll('.stg .home-q a')].map(a=>a.getAttribute('href')).join(),
    fig:q('.today .gt'),bars:q('.gb'),hi:q('.gb.hi'),tip:document.querySelector('.gb.hi').dataset.t,ir:q('.last .row.ir'),low:t('.warnc.slim:not(.bkwarn)'),h1:t('.top h1'),gauge:q('.gring,.ghalf'),call:t('.stg'),lens:t('.lens'),arcs:[...document.querySelectorAll('.arcs li')].map(e=>e.innerText.replace(/\\s+/g,' ')).join('|'),wide:[...document.querySelectorAll('.today .gt > i')].map(e=>e.style.getPropertyValue('--v')).join()}`);
  check("home: the price of the day, its line and what is done most often", /۹۳٬۰۰۰٬۰۰۰/.test(h.price) && /هر مثقال/.test(h.call) && /عدد در مغازه/.test(h.call) && /۲۵۰٬۰۰۰ ریال کمتر/.test(h.price) && h.line === 1 && h.q === "#/inv/new,#/prices,#/party/new/edit,#/expense/new", JSON.stringify(h));
  check("home: four figures of today, twelve days with today strong and its exact amount", h.fig === 4 && h.bars === 12 && h.hi === 1 && /ریال/.test(h.tip) && h.ir === 9, JSON.stringify(h));
  // a weak PC (owner, 2026-12-26): nothing on the home page is blurred live, and every pane shows the piece of the soft picture it stands on
  const cutp = await A("const o=[];for(const e of document.querySelectorAll('.deck .card,.deck .stg-c,.warnc,.side')){const c=getComputedStyle(e),r=e.getBoundingClientRect(),gx=parseFloat(c.getPropertyValue('--gx')),gy=parseFloat(c.getPropertyValue('--gy'));if(c.backdropFilter!=='none'||!/stage-soft/.test(c.backgroundImage)||Math.abs(gx-(innerWidth-document.documentElement.clientWidth)/2-r.left)>1.5||Math.abs(gy-r.top-scrollY)>1.5)o.push(e.className+' '+[c.backdropFilter,gx,r.left,gy,r.top])}return o.join(' | ')");
  check("home: no live blur, and every pane lies on its own piece of the soft picture", cutp === "", cutp);
  check("home: a greeting by name, the low stock, no gauges", /بخیر، مدیر/.test(h.h1) && /انگشتر نمونه/.test(h.low) && h.gauge === 0, JSON.stringify(h));
  check("home: today's lines are measured against the busiest of twelve days, the number of invoices stands in the ring", h.wide.split(",").length === 4 && h.wide.split(",").every(x => /^\d+%$/.test(x) && parseInt(x) <= 100) && /فاکتور/.test(h.lens), JSON.stringify(h));

  // every place of the menu stands on its own scene, with the shop's real figures; the pendant of the home page moves; a page arrives in motion
  const SC = ["#/invoices", "#/parties", "#/products", "#/cats", "#/prices", "#/melt", "#/metal", "#/till", "#/paysvc", "#/expenses", "#/report", "#/fi/home", "#/fi/audit", "#/fi", "#/fi/profit", "#/log", "#/users", "#/settings", "#/sync", "#/help"], bad = [];
  for (const h of SC) { await A.go(h, 60); const r = await A(`const s=document.querySelector('.page > .scene'),n=document.querySelector('.scn'),u=s&&getComputedStyle(s,'::before').backgroundImage.match(/url\\("(.+?)"\\)/);return [!!n&&/[۰-۹A]/.test(n.innerText),u?(await fetch(u[1])).ok:false,document.querySelectorAll('.rise').length]`); if (!r[0] || !r[1] || !r[2]) bad.push(h + " " + r); }
  check(`${SC.length} pages: a scene in gold, a figure on it, and panes that arrive one after another`, !bad.length, bad.join(", "));
  await A.go("#/", 1500); const fm = () => A("const v=document.querySelector('.page > .sway');return v?[v.paused,v.classList.contains('on'),v.currentTime]:null"), f1 = await fm(), t1 = f1 && f1[2]; await A(T(400)); const f2 = await fm();
  check("home: the pendant turns on its chain, and a repaint does not start it again", f1 && !f1[0] && f1[1] && f2[2] !== t1 && await A("const v=document.querySelector('.sway');__vellor.render();return document.querySelector('.sway')===v"), JSON.stringify([f1, f2]));
  await A("document.querySelector('[data-act=theme]').click();" + T(900)); check("the theme button changes the look", await A("return document.documentElement.dataset.theme") !== await A("document.querySelector('[data-act=theme]').click();" + T(900) + "return document.documentElement.dataset.theme"));
  // a seller's scenes carry counts, never the shop's money
  await A("const D=__vellor.DB,u=D.all('users')[0];window.__own=u.id;D.save('users',{...u,id:undefined,name:'فروشنده نمونه',role:'seller'});sessionStorage.setItem('vellor.user',D.all('users').find(x=>x.role==='seller').id);__vellor.render();" + T(300));
  let sl = ""; for (const h of ["#/invoices", "#/parties", "#/products"]) { await A.go(h, 300); sl += await A("return document.querySelector('.scn').innerText") + "\n"; } check("a seller sees no total of the shop's money on the scenes", /من/.test(sl) && !/ریال/.test(sl), sl);
  await A("sessionStorage.setItem('vellor.user',window.__own);const D=__vellor.DB;D.all('users').filter(x=>x.role==='seller').forEach(x=>D.remove?D.remove('users',x.id):D.save('users',{...x,off:true}));__vellor.render();" + T(200)); await A.go("#/", 500);

  const shut = () => A("return [...document.querySelectorAll('.side .sg')].map(e=>+e.classList.contains('shut')).join('')"); check("menu: the daily work and the goods are open, the rest folded", (await shut()) === "00111", await shut());
  check("…everything fits a 768-pixel screen", await A("const n=document.querySelector('.snav');return n.scrollHeight<=n.clientHeight+1"));
  await A("document.querySelector('[data-act=navg][data-k=\"2\"]').click();" + T(80)); await A.go("#/invoices"); check("…a group opened by hand stays open on the next page", (await shut()) === "00011", await shut());
  await A.go("#/users"); check("…and the page's own group is always open", (await shut())[3] === "0", await shut());

  // the sheet of paper keeps its own look: no velvet font, colour or size inside it, on the screen or in print
  await A.go("#/print/inv/i0", 600); const P = `return [...document.querySelectorAll('.paper,.paper *')].map(e=>{const c=getComputedStyle(e);return [c.fontFamily,c.fontSize,c.fontWeight,c.color,c.backgroundColor,c.padding,c.lineHeight].join('|')}).join('\\n')`;
  const on = await A(P); await A("document.querySelector('link[href*=\"velvet.css\"]').disabled=true;" + T(120)); const off = await A(P); check("a printed invoice is the same with and without the new look", on.length > 500 && on === off, on.split("\n").map((x, i) => x === off.split("\n")[i] ? "" : x + " ≠ " + off.split("\n")[i]).filter(Boolean).slice(0, 2).join(" / "));
  await A.size(1366, 677); await A.go("#/help"); check("the help page says the version", (await A("return document.querySelector('.ver').textContent")).includes("نسخه‌ی " + version.replace(/\./g, "٫").replace(/\d/g, d => "۰۱۲۳۴۵۶۷۸۹"[d])));
  check("the look is for the screen only", await A("return document.querySelector('link[href*=\"velvet.css\"]').media") === "screen");
  await A("document.querySelector('link[href*=\"velvet.css\"]').disabled=false;");
  // changing pages (owner 2026-12-25: «وقتی تب رو عوض می‌کنی تیک می‌زنه»): the menu is the same element all the way, no group folds under the hand, the new page is whole from its first frame
  await A.go("#/", 700); await A("document.querySelector('.side .sg.shut [data-act=navg][data-k=\"2\"]')?.click();" + T(500)); const TK = await A(`const side=document.querySelector('.side'),a=side.querySelector('a[href="#/till"]'),y=a.getBoundingClientRect().top,g=[...side.querySelectorAll('.sg')].map(e=>+e.classList.contains('shut')).join('');let vt=0;const o=document.startViewTransition;document.startViewTransition=f=>{const t=o.call(document,f);t.ready.then(()=>vt=1,()=>vt=-1);return t};
    a.click();await new Promise(r=>setTimeout(r,130));const dim=[...document.querySelectorAll('.body > *, .scn > *, .rise')].filter(e=>+getComputedStyle(e).opacity<1).length;await new Promise(r=>setTimeout(r,900));document.startViewTransition=o;
    return {vt,dim,same:document.querySelector('.side')===side,on:a.classList.contains('on'),moved:Math.abs(a.getBoundingClientRect().top-y),folds:g===[...side.querySelectorAll('.sg')].map(e=>+e.classList.contains('shut')).join('')}`);
  check("a page change: one dissolve, nothing starts from the dark, and the menu stands still", TK.vt === 1 && !TK.dim && TK.same && TK.on && TK.moved < 1 && TK.folds, JSON.stringify(TK));
  await A("document.querySelector('[data-act=logout]').click();"); await A.ready("!!document.getElementById('lg')"); await A(T(1300)); const [c, m] = await A("const g=document.querySelector('.gate'),t=g.querySelector('#lg').getBoundingClientRect().top,b=g.lastElementChild.getBoundingClientRect().bottom;return [(t+b)/2,innerHeight/2]"); check("sign-in stands in the middle of the page", Math.abs(c - m) < 4, `${c} ${m}`);
  check("the content rules blocked nothing", blocked.length === 0, blocked.join(" | ").slice(0, 300)); check("nothing went to the internet", outside.length === 0, outside.join()); check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, e.stack); }
end();
