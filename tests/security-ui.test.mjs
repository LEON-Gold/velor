// Security of the offline program (2026-12-25): node tests/security-ui.test.mjs   (Chrome; ports 8901 / 9501)
// Signing in and staying out, guessing, a backup file made by someone else, what a seller can reach, code hidden in any text,
// and the content rules of tauri.conf.json. Everything here is invented.
import { open, check, T, set, text, login, sleep } from "./harness.mjs";
const X = await open({ port: 8901 }), { PC, win, dlg, errors, outside, blocked, tmp, end } = X;
const LOGGED = "!!document.querySelector('.side')", LOGIN = "!!document.getElementById('lg')";
try {
  let A = await win(); await A("document.querySelector('[data-act=localonly]').click();"); await A.ready("!!document.getElementById('ow')");
  await A(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "1379") + "document.getElementById('ow').requestSubmit();"); await A.ready(LOGGED);
  await A("__vellor.DB.save('parties',{id:'pm',name:'مریم احمدی',kind:'retail'});" + T(200));

  // ---------- who is signed in ----------
  await A("location.reload();"); await sleep(700); await A.ready(LOGGED);
  check("a reload keeps the person signed in", await A("return " + LOGGED));
  await A.close(); A = await win();
  check("the program opened again asks for a password", await A("return " + LOGIN + " && !" + LOGGED));
  for (const h of ["#/connect", "#join=abc", "#/users", "#/sync"]) { const t = await A.go(h); check(`signed out, ${h} shows only the sign-in page`, await A("return " + LOGIN) && !/انتخاب فایل پشتیبان|شروع بدون پشتیبان/.test(t), t.slice(0, 120)); }
  await A.go("#/");

  // ---------- guessing ----------
  for (let i = 0; i < 5; i++) await A(login("مدیر", "000" + i).replace("900", "260"));
  const w1 = await A("return document.querySelector('#lg .err').textContent"); check("after five wrong passwords it makes you wait", /ثانیه|دقیقه/.test(w1), w1);
  await A(login("مدیر", "1379").replace("900", "400")); check("…even the right password waits", await A("return " + LOGIN));
  await A("document.getElementById('forgot').click();" + T(80)); await A.go("#/");
  await A.close(); A = await win(); await A(login("مدیر", "1379").replace("900", "400")); check("…and closing the program does not reset it", await A("return " + LOGIN));
  await A("const t=JSON.parse(localStorage.getItem('vellor.tries'));t.until=Date.now()-1;localStorage.setItem('vellor.tries',JSON.stringify(t));" + login("مدیر", "1379"));
  check("after the wait the right password opens it", await A("return " + LOGGED)); await sleep(300);
  check("…and tells how many wrong tries there were", /۵ بار/.test(await A("return (document.getElementById('toast')||{}).textContent||''")));

  // ---------- the lock ----------
  await A.go("#/party/new/edit"); await A(set("#pfm [name=name]", "نیمه‌تمام") + "document.querySelector('[data-act=lock]')?.click();" + T(150));
  check("the lock covers the page and nobody is signed in", await A("return document.body.classList.contains('locked') && getComputedStyle(document.getElementById('main')).visibility==='hidden' && !sessionStorage.getItem('vellor.user')"));
  await A.key("Escape", "Escape"); await A.key("Escape", "Escape"); await sleep(120);
  check("Esc does not open it", await A("return document.querySelector('.lockdlg').open && document.body.classList.contains('locked')"));
  await A(set(".lockdlg [name=p]", "1") + "document.querySelector('.lockdlg form').requestSubmit();" + T(300)); check("a wrong password does not open it", await A("return /درست نیست/.test(document.querySelector('.lockdlg .err').textContent)"));
  await A(set(".lockdlg [name=p]", "۱۳۷۹") + "document.querySelector('.lockdlg form').requestSubmit();" + T(400));
  check("the right one does, and the half-typed page is still there", await A("return !document.querySelector('.lockdlg') && document.querySelector('#pfm [name=name]').value==='نیمه‌تمام'"));
  await A("__vellor.DB.save('settings',{id:'security',lock:5});const n=Date.now;Date.now=()=>n()+6*60e3;" + T(5300) + "Date.now=n;"); check("five minutes without a touch: locked by itself", await A("return !!document.querySelector('.lockdlg')"));
  await A("location.reload();"); await sleep(700); await A.ready(LOGIN); check("a reload does not get around the lock", await A("return " + LOGIN)); await A(login("مدیر", "1379"));

  // ---------- backup files made elsewhere ----------
  const good = await A("return await (await __vellor.DB.exportAll()).text()"), bad = f => { const j = JSON.parse(good); f(j); return JSON.stringify(j); };
  const put = async (n, txt) => { await A.go("#/"); await A.go("#/sync", 100); await A.ready("!!document.getElementById('imp')"); await A.file("#imp", tmp(n, txt)); await sleep(600); return A("return (document.getElementById('toast')||{}).textContent||''"); };
  const evil = `x"><img src=x data-xss onerror=window.__x=1>`;
  for (const [n, f] of [["an id with code in it", j => { j.data.parties[evil] = { id: evil, name: "بد", kind: "retail", u: 1 }; }], ["a link to a record with code in it", j => { j.data.invoices = { i1: { id: "i1", no: "1", day: 1, partyId: evil, u: 1 } }; }],
    ["a record that is not a record", j => { j.data.parties.q = "x"; }], ["a photo that is not a photo", j => { j.photos = { ph1: "<svg>" }; }], ["an id different from its key", j => { j.data.parties.q = { id: "z", name: "x", u: 1 }; }]]) {
    const t = await put("bad.json", bad(f)); check("refused: " + n, /خراب/.test(t) && !(await A("return document.querySelectorAll('[data-xss]').length || window.__x || __vellor.DB.all('parties').length!==1")), t); }
  check("refused: another program's file", /نیست/.test(await put("other.json", '{"a":1}')) && /نیست/.test(await put("text.json", "hello")));
  PC.own = null; const okT = await put("good.json", bad(j => { j.data.parties.pm.name = "مریم از فایل"; }));
  check("a real backup is brought back from inside the program", /بالا آمد/.test(okT) && (await A("return __vellor.DB.get('parties','pm').name")) === "مریم از فایل", okT);
  check("…and what was there before was kept first", !!PC.own && JSON.parse(PC.own).data.parties.pm.name === "مریم احمدی" && PC.log.some(([n, to]) => /before-restore/.test(n) && to === "own"), JSON.stringify(PC.log));

  // ---------- a seller ----------
  await A(`const u={name:'رضا',role:'seller'};const enc=new TextEncoder(),k=await crypto.subtle.importKey('raw',enc.encode('2222'),'PBKDF2',false,['deriveBits']),b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('s1'),iterations:120000},k,256);
    __vellor.DB.save('users',{...u,id:'us',salt:'s1',pin:[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')});__vellor.DB.save('expenses',{id:'ex',day:1,amount:5,cat:'rent'});__vellor.DB.save('parties',{id:'pm2',name:'دوم',kind:'retail'});` + T(100) + "document.querySelector('[data-act=logout]').click();" + T(150) + login("رضا", "2222"));
  check("the seller is in", await A("return /فروشنده/.test(document.querySelector('.sfoot').innerText)"));
  for (const h of ["#/users", "#/report", "#/expenses", "#/till", "#/settings", "#/log", "#/fi", "#/fi/home", "#/metal", "#/prices", "#/cats", "#/paysvc", "#/inv/x/edit", "#/product/new/edit"]) { await A.go(h, 60); if ((await A("return location.hash")) !== "#/") check(`a seller cannot open ${h}`, false); }
  check("a seller asking for managers' pages lands on the first page", await A("return location.hash==='#/'"));
  const sy = await A.go("#/sync"); check("a seller sees no backup buttons", !(await A("return document.querySelectorAll('[data-act^=bk],#imp').length")), sy.slice(0, 200));
  const n0 = PC.saved.length; await A("for(const [a,id] of [['bksave'],['bknow'],['bkpick'],['bkown'],['delparty','pm2'],['delexp','ex'],['uoff','us'],['udel','us'],['uadd'],['bkmode'],['lockmin']]){const b=document.createElement('button');b.dataset.act=a;b.dataset.id=id||'';b.dataset.k='0';b.dataset.r='owner';document.body.append(b);b.click();b.remove();}" + T(500));
  check("…and a made-up button does nothing either", PC.saved.length === n0 && await A("return !!__vellor.DB.get('parties','pm2') && !!__vellor.DB.get('expenses','ex') && !__vellor.DB.get('users','us').off && !__vellor.DB.get('settings','backup')"));
  await A("__vellor.DB.save('parties',{id:'pm3',name:'سوم',kind:'retail'});vellorClose();" + T(900));
  check("a seller closing the program is not offered a file of the whole shop", PC.quit === 1 && PC.saved.length === n0 && !(await A("return !!document.querySelector('.exitdlg')")));
  check("…but the usual copy was made", JSON.parse(PC.own).data.parties.pm3.name === "سوم");
  await A.close(); A = await win(); await A(login("مدیر", "1379"));

  // ---------- code hidden in any text, on every page ----------
  const ev = `"><img src=x data-xss onerror="window.__x=(window.__x||0)+1">'`;
  await A(`const D=__vellor.DB,v=${JSON.stringify(ev)};const J=await import('./js/jalali.js');const t=J.today();
    D.save('prices',{id:'p'+t,day:t,gram:9000000});
    D.save('settings',{id:'shop',name:v,terms:v,close:v,tax:0,wage:5,profit:7});
    D.save('settings',{id:'cats',list:[{k:'ring',name:v},{k:'zz',name:v}]}); D.save('settings',{id:'xcats',list:[{k:'rent',name:v},{k:'zz',name:v}]});
    D.save('settings',{id:'accounts',list:[{id:'cash',k:'cash',name:v,open:5},{id:'pos',k:'pos',name:v,open:0},{id:'b1',k:'bank',name:v,open:10},{id:'b2',k:'bank',name:v,open:0}]});
    D.save('settings',{id:'xfers',list:[{id:'x1',from:'cash',to:'b1',amount:5,day:t,note:v}]});
    D.save('settings',{id:'paysvc',list:[{id:'ps:a',name:v}],settles:[{id:'s1',svc:'ps:a',amount:5,acct:'b1',day:t}]});
    for(const k of ['retail','colleague','supplier']) D.save('parties',{id:'P'+k,name:v,kind:k,vip:true,phone:v,nid:v,address:v,note:v,openR:100,openG:1,openFx:{usd:5}});
    D.save('products',{id:'G1',code:v,name:v,cat:'zz',karat:18,wage:5,costWage:3,note:v,desc:v,supplierId:'Psupplier',minQty:9,variants:[{id:'V1',size:v,weight:2,open:3},{id:'V2',size:v,weight:3,open:0}]});
    for(const [n,k,kind] of [[1,'retail','r'],[2,'colleague','g'],[3,'supplier','g']]) D.save('invoices',{id:'I'+n,no:v,c:Date.now(),partyId:'P'+k,day:t-n*30,price:9000000,tax:9,seller:v,note:v,kind,doc:'pd',time:v,due:v,deliv:'now',discG:.1,
      items:[{dir:'out',mode:kind,qty:1,weight:2,karat:18,wage:5,profit:7,desc:v,size:v,cat:'zz',productId:'G1',variantId:'V1'},{dir:'in',mode:kind,qty:1,weight:2,karat:18,wage:5,desc:v,size:v,productId:'G1',variantId:'V2'},{dir:'in',ret:1,mode:kind,qty:1,weight:1,karat:18,desc:v,size:v}],
      buys:[{weight:1,karat:18,desc:v,mode:'r'}],melt:[{weight:1,purity:750,labName:v,ang:v,note:v,dir:'in',type:'ab'},{weight:1,purity:750,labName:v,ang:v,note:v,dir:'in',mode:'r',type:'ab'}],trade:[{dir:'in',weight:1,price:5,note:v},{u:'emami',n:1,price:5,dir:'out',note:v}],misc:[{weight:1,karat:18,dir:'in',desc:v}],fx:[{cur:'usd',n:3,dir:'in',note:v}],
      pays:[{dir:'in',method:'card',amount:500,acct:'b1',rcpt:{no:v,card:v,name:v,nid:v}},{dir:'in',method:'check',amount:5,note:v,rcpt:{no:v}},{dir:'in',method:'ps:a',amount:5,rcpt:{no:v}},{dir:'in',method:'fx',cur:'usd',n:2,rate:5}]});
    D.save('expenses',{id:'E1',day:t,amount:500,cat:'zz',title:v,note:v,name:v,to:v,acct:'cash'});
    D.save('users',{id:'U2',name:v,role:'seller',salt:'a',pin:'b',rq:[0,1,2]});
    D.save('counts',{id:'C1',day:t,note:v,by:'U2',name:v,list:[{pid:'G1',vid:'V1',n:1,note:v}],rows:{},lines:[{pid:'G1',vid:'V1',was:3,now:2,note:v}]});
    D.save('parties',{...D.get('parties','Pretail'),note:'changed'});` + T(200));
  const R = ["#/","#/invoices","#/inv/I1","#/inv/I2","#/inv/I3","#/inv/I1/edit","#/inv/I2/edit","#/inv/I3/edit","#/inv/new","#/inv/new?product=G1","#/parties","#/party/Pretail","#/party/Pcolleague","#/party/Pretail/edit","#/print/inv/I1","#/print/inv/I2","#/print/party/Pretail","#/products","#/product/G1","#/product/G1/edit","#/cats","#/xcats","#/till","#/paysvc","#/expenses","#/expense/E1","#/expense/new","#/report","#/prices","#/settings","#/users","#/sync","#/fi","#/fi/p/Pretail","#/fi/profit","#/fi/home","#/fi/audit","#/fi/who","#/fi/sales","#/metal","#/metal/count","#/metal/count/new","#/metal/flow","#/metal/stock","#/log","#/hist/parties/Pretail","#/hist/invoices/I1","#/hist/products/G1","#/market","#/melt","#/more","#/help"];
  const look = "const L=[...document.querySelectorAll('[data-xss]')];return L.length?L.slice(0,3).map(e=>(e.parentElement?.closest('[class]')||document.body).className+': '+(e.parentElement?.innerText||'').slice(0,60)).join(' ; '):''";
  let found = []; const seen = async h => { const w = await A(look); if (w) found.push(h + " " + w); };
  for (const h of R) { await A.go(h, 130); await seen(h); }
  for (const t of ["sum", "pl", "money", "gold", "debt", "people"]) { await A.go("#/report", 60); await A(`document.querySelector('[data-act=rt][data-k="${t}"]')?.click();` + T(60)); await seen("report " + t); }
  for (const id of ["I1", "I2", "I3"]) { await A.go(`#/inv/${id}/edit`, 120); for (const k of ["meta", "sale", "recv", "buys", "melt", "trade", "fx", "misc", "pays", "note"]) { await A(`{const b=document.querySelector('[data-act=sectog][data-s=${k}]');if(b&&b.getAttribute('aria-expanded')!=='true')b.click();}` + T(25)); await seen(`${id} ${k}`); } }
  await A("document.querySelector('.lockdlg')||document.querySelector('[data-act=upin]')?.click();" + T(60)); await A.go("#/users", 80); await A("document.querySelectorAll('[data-act=upin]')[1].click();" + T(80)); await seen("user box"); await A("document.querySelector('.udlg').close();");
  check(`text with code in it stays text on ${R.length} pages and every part of the invoice`, !found.length, found.join("\n     "));

  check("nothing on the page broke the content rules", !blocked.length, [...new Set(blocked)].slice(0, 4).join("\n     "));
  check("nothing went to the internet", !outside.length, outside.slice(0, 3).join(" "));
  check("no page errors", !errors.length, errors.slice(0, 3).join(" | "));
} catch (e) { check("the run finished", false, e.stack); }
end();
