// The automatic backup in the program (2026-12-25): node tests/backup-ui.test.mjs   (Chrome; ports 8921 / 9521)
// The shop's own hours, the stick missing and back, nothing changed, the program closed at the hour, fixed hours, off.
// The page's clock is moved by the test (localStorage "t.off") and its one-minute timer runs every 150 ms.
import { open, check, T, set, login, sleep } from "./harness.mjs";
const X = await open({ port: 8921 }), { PC, win, errors, outside, end } = X, H = 3600e3, M = 60e3;
const before = `const RD=Date,SI=setInterval,off=()=>+localStorage.getItem('t.off')||0;
  window.Date=class extends RD{constructor(...a){a.length?super(...a):super(RD.now()+off())}static now(){return RD.now()+off()}};window.setInterval=(f,ms,...a)=>SI(f,ms===60e3?150:ms,...a);`;
const stick = () => Object.keys(PC.files).length, LOGGED = "!!document.querySelector('.side')";
const go = (A, ms) => A(`localStorage.setItem('t.off',String((+localStorage.getItem('t.off')||0)+${ms}));` + T(450)); // the clock forward, and time for a round
const change = A => A("__vellor.DB.save('parties',{id:'p'+Math.random().toString(36).slice(2),name:'نمونه',kind:'retail'});" + T(150));
const warn = async A => { await A.go("#/more", 60); await A.go("#/", 160); return A("return (document.querySelector('.bkwarn')||{}).innerText||''"); };
try {
  let A = await win("", { before }); await A("document.querySelector('[data-act=localonly]').click();"); await A.ready("!!document.getElementById('ow')");
  await A(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "1379") + "document.getElementById('ow').requestSubmit();"); await A.ready(LOGGED);
  await A("__vellor.DB.save('settings',{id:'security',lock:0});" + T(100)); // the clock jumps by hours here; the lock has its own test
  await change(A); await go(A, 2 * M);
  check("no folder chosen yet: the first page says so", /فقط روی همین کامپیوتر/.test(await warn(A)));
  check("…and a copy is on this PC meanwhile", !!PC.own && stick() === 0);
  await A.go("#/sync"); const t0 = await A("return document.querySelector('.bkplan').innerText"); check("the plan starts at every 5 hours", /هر ۵ ساعت/.test(t0) && await A("return document.querySelector('.bkplan .chip.on').textContent.includes('۵')"), t0);
  await A("document.querySelector('[data-act=bkpick]').click();" + T(500)); check("a folder chosen: the first file is on the stick", stick() === 1, stick());
  check("…and the warning is gone", (await warn(A)) === "", await warn(A)); check("the top of the page tells the last backup", /پشتیبان امروز/.test(await A("return document.querySelector('.top .sync').innerText")));

  await change(A); await go(A, 4 * H + 50 * M); check("before the hour: nothing new on the stick", stick() === 1, stick());
  await go(A, 12 * M); check("5 hours passed: a second file by itself", stick() === 2, stick());
  check("…with the hour in its name", Object.keys(PC.files).every(n => /^vellor-\d{4}-\d\d-\d\d-\d{4}\.json$/.test(n)), Object.keys(PC.files).join());
  check("…and the change is in it", Object.values(PC.files).at(-1).includes("نمونه"));
  await go(A, 5 * H + 5 * M); check("nothing changed: no needless file, no warning", stick() === 2 && (await warn(A)) === "", stick());

  PC.there = false; await change(A); await go(A, 5 * H + 5 * M); const own1 = PC.own.length;
  check("the stick is not there at the hour: it says so", /فلش یا هارد وصل نیست/.test(await A("return (document.getElementById('toast')||{}).textContent||''"))); check("…the first page keeps the warning", /ذخیره نشد/.test(await warn(A)));
  check("…and a copy is kept on this PC", own1 > 0 && stick() === 2);
  await go(A, 30 * M); check("…it waits for the stick", stick() === 2); PC.there = true; await go(A, 2 * M);
  check("the stick is back: the file goes on it by itself", stick() === 3, stick()); check("…and the warning goes away", (await warn(A)) === "");

  await change(A); await A.close(); A = await win("", { before }); await go(A, 6 * H); await A.close(); const n = stick(); A = await win("", { before }); await A(T(500));
  check("the hour passed while the program was closed: made as soon as it opens, before anyone signs in", stick() >= n && stick() === 4, stick()); await A(login("مدیر", "1379")); await A.ready(LOGGED);

  await A.go("#/sync"); await A("document.querySelector('[data-act=bkmode][data-k=at]').click();" + T(200)); check("fixed hours: 14:00 and 21:00 to begin with", await A("return document.querySelectorAll('[data-act=bkatdel]').length") === 2);
  await A(set("#bkh", "18") + set("#bkm", "30") + "document.querySelector('[data-act=bkatadd]').click();" + T(200)); check("an hour of the shop's own is added", (await A("return __vellor.DB.get('settings','backup').at.join()")) === "14:00,18:30,21:00");
  await A("document.querySelector('[data-act=bkatdel][data-k=\"21:00\"]').click();" + T(200)); check("…and one is taken away", (await A("return __vellor.DB.get('settings','backup').at.join()")) === "14:00,18:30");
  const to = async (h, m) => A(`return (()=>{const d=new Date(),t=new Date(d.getFullYear(),d.getMonth(),d.getDate()+1,${h},${m}).getTime();return t-Date.now()})()`); // to that hour tomorrow
  await go(A, await to(18, 40)); await change(A); let k = stick(); await go(A, await to(13, 50)); check("fixed hours: nothing at 13:50", stick() === k, stick() - k);
  await go(A, 15 * M); check("…a file just after 14:00", stick() === k + 1, stick() - k); await change(A); await go(A, 3 * H); check("…nothing at 17:05", stick() === k + 1, stick() - k); await go(A, 90 * M); check("…a file after 18:30", stick() === k + 2, stick() - k);

  await A.go("#/sync"); await A("document.querySelector('[data-act=bkmode][data-k=off]').click();" + T(200)); await change(A); k = stick(); const o = PC.own; await go(A, 30 * H); check("off: nothing on the stick", stick() === k, `${stick() - k} ${await A("return JSON.stringify(__vellor.DB.get('settings','backup'))")}`); check("…the copy on this PC still follows", PC.own !== o);
  await A("const D=__vellor.DB,u=D.all('users')[0];D.save('users',{...u,id:'us',name:'فروشنده',role:'seller'});sessionStorage.setItem('vellor.user','us');" + T(200)); await A.go("#/more", 80); const s = await A.go("#/sync");
  await A("const b=document.createElement('button');b.dataset.act='bkmode';b.dataset.k='every';document.body.append(b);b.click();" + T(200)); check("a seller cannot change the hours", (await A("return __vellor.DB.get('settings','backup').mode")) === "off" && !/ساعت‌های مشخص/.test(s), (await A("return __vellor.DB.get('settings','backup').mode")) + " " + s.slice(0, 300));
  check("nothing went to the internet", outside.length === 0, outside.join()); check("no page errors", errors.length === 0, errors.join(" | "));
} catch (e) { check("the run finished", false, e.stack); }
end();
