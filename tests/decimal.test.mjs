// The decimal point (1.1.1; owner, 1405-10-04: «. , / اینا همه یعنی ممیز»): the readers `dec` and `num` alone, then the same
// typing in the real forms. Rial amounts keep their thousands. node tests/decimal.test.mjs  (Chrome; ports 8941 / 9541). Invented data.
import { open, check, T, set } from "./harness.mjs";
import { dec, num, fa } from "../js/calc.js?v=28";
const eq = (n, f, L) => { const bad = L.filter(([v, w]) => f(v) !== w).map(([v, w]) => `«${v}» → ${f(v)}, not ${w}`); check(n, !bad.length, bad.join(" | ")); };
eq("dec: . , / ٫ ، are all the decimal point", dec, [["2.4", 2.4], ["2,4", 2.4], ["2/4", 2.4], ["۲٫۴", 2.4], ["۲،۴", 2.4], ["۲,۴", 2.4], ["۲/۴", 2.4], ["۲.۴", 2.4], ["٢,٤", 2.4], [" ۳/۴۲ ", 3.42], ["۰,۵", 0.5], ["/۵", 0.5], ["۲,", 2], ["-۲,۴", -2.4], ["۲,۴۰۰", 2.4], ["۱۲,۳۴۵", 12.345], ["۲,,۴", 2.4]]);
eq("dec: whole numbers and the thousands", dec, [["۷۵۰", 750], ["18", 18], ["", 0], [null, 0], [2.4, 2.4], [",", 0], ["نه", 0], ["۱٬۲۳۴٫۵", 1234.5], ["1,250.5", 1250.5], ["1,250.500", 1250.5], ["1.250,75", 1250.75], ["1,000,000", 1000000], ["1/2/3", 0]]);
eq("num: a rial amount keeps its thousands", num, [["۲۴۹,۳۳۰,۰۰۰", 249330000], ["۲۴۹٬۳۳۰٬۰۰۰", 249330000], ["۲۴۹،۳۳۰،۰۰۰", 249330000], ["93,000", 93000], ["", 0]]);
{ const bad = []; for (let i = 0; i < 20000; i++) { const x = Math.round(Math.random() * 10 ** (1 + i % 8)) / 1000; if (dec(fa(x, 6)) !== x) bad.push(x); } check("what the field shows is read back as the same number (20,000 tries)", !bad.length, bad.slice(0, 5)); }

const X = await open({ port: 8941 }), { win, errors, blocked, outside, end } = X;
const F = (s, n, i = 0) => `#inv [data-s="${s}"][data-i="${i}"][name="${n}"]`, V = sel => `document.querySelector(${JSON.stringify(sel)}).value`;
try {
  const A = await win(); await A("document.querySelector('[data-act=localonly]').click();"); await A.ready("!!document.getElementById('ow')");
  await A(set("#ow [name=n]", "مدیر") + set("#ow [name=p]", "1379") + "document.getElementById('ow').requestSubmit();"); await A.ready("!!document.querySelector('.side')");
  // price of the day and the defaults
  await A.go("#/prices"); await A(set("#prc [name=gram]", "93,000,000") + "document.getElementById('prc').requestSubmit();" + T(300));
  await A(set("#dfl [name=wage]", "12,5") + set("#dfl [name=profit]", "7/5") + set("#dfl [name=tax]", "۰،۵") + "document.getElementById('dfl').requestSubmit();" + T(300));
  const d = await A("const D=__vellor.DB,s=D.get('settings','shop');return [D.all('prices')[0].gram,s.wage,s.profit,s.tax]");
  check("prices: 93,000,000 rials stay; wage 12,5 profit 7/5 tax ۰،۵ are decimals", String(d) === "93000000,12.5,7.5,0.5", d);
  // a product
  await A.go("#/product/new/edit", 400); if (!await A("return !!document.querySelector('[data-v=\"0\"][name=weight]')")) await A.go("#/product/new", 400);
  const pf = await A("return document.querySelector('[data-v=\"0\"][name=weight]').closest('form').id");
  await A(set(`#${pf} [name=name]`, "انگشتر نمونه") + set(`#${pf} [name=karat]`, "18") + set(`#${pf} [name=wage]`, "۱۱,۲۵") + set(`#${pf} [data-v="0"][name=weight]`, "3,42") + set(`#${pf} [data-v="0"][name=open]`, "9"));
  check("product: leaving the weight shows «۳٫۴۲»", await A(`return ${V(`#${pf} [data-v="0"][name=weight]`)}`) === "۳٫۴۲");
  await A(`document.getElementById('${pf}').requestSubmit();` + T(400));
  const p = await A("const p=__vellor.DB.all('products')[0];return p&&[p.karat,p.wage,p.variants[0].weight,p.variants[0].open]"); check("product: 3,42 grams, wage ۱۱,۲۵, nine pieces", String(p) === "18,11.25,3.42,9", p);
  // a party with an opening balance
  await A.go("#/party/new/edit", 400); const q = await A("return document.querySelector('[name=openG]').closest('form').id");
  await A(set(`#${q} [name=name]`, "کارگاه نمونه") + set(`#${q} [name=openR]`, "1,250,000") + set(`#${q} [name=openG]`, "12/345") + set(`#${q} [name=openFxN]`, "100,5") + `{const s=document.querySelector('#${q} [name=openFxK]');s.value='usd';}document.getElementById('${q}').requestSubmit();` + T(400));
  const b = await A("const p=__vellor.DB.all('parties')[0];return p&&[Math.abs(p.openR),Math.abs(p.openG),Math.abs(p.openFx.usd)]"); check("party: 1,250,000 rials, 12/345 grams, 100,5 dollars", String(b) === "1250000,12.345,100.5", b);
  // the invoice: the same row with each mark gives the same total
  await A.go("#/inv/new", 500); if (!await A(`return !!document.querySelector(${JSON.stringify(F("sale", "weight"))})`)) await A("document.querySelector('[data-act=addrow][data-s=sale],[data-act=add][data-s=sale]').click();" + T(300));
  const seen = [];
  for (const w of ["2.4", "2,4", "2/4", "۲٫۴", "۲،۴", "۲,۴"]) { await A(set(F("sale", "weight"), w) + T(60)); seen.push(await A(`return [__vellor.S.inv.sale[0].weight,${V(F("sale", "weight"))},(document.querySelector('.tot,.gtot,#tot,.sum')||document.getElementById('main')).innerText.match(/[۰-۹٬]{9,}/g)?.pop()].join(' ')`)); }
  check("invoice: six ways of writing 2.4 give one weight, one picture, one total", new Set(seen).size === 1 && /^2\.4 ۲٫۴ ۲/.test(seen[0]), seen.join(" | "));
  await A(set(F("sale", "karat"), "18") + set(F("sale", "wage"), "12,5") + set(F("sale", "profit"), "7/25") + set("#inv [name=price]", "249,330,000") + T(60));
  const r = await A(`const I=__vellor.S.inv,l=I.sale[0];return [l.weight,l.karat,l.wage,l.profit,I.price,${V("#inv [name=price]")}]`);
  check("invoice: percents are decimals, the price in rials is whole", String(r) === "2.4,18,12.5,7.25,249330000,۲۴۹٬۳۳۰٬۰۰۰", r);
  check("invoice: the date keeps its slashes", /^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/.test(await A(`${"const e=document.querySelector('#inv [name=date]');e.dispatchEvent(new Event('change',{bubbles:true}));return e.value"}`)));
  // pieces and currency: a thousand written with a comma is pointed out while typing; a weight is not
  const said = async (sel, v) => A("document.getElementById('toast')?.remove();" + `{const e=document.querySelector(${JSON.stringify(sel)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event('input',{bubbles:true}))}` + "return document.getElementById('toast')?.textContent||''");
  const w1 = await said(F("sale", "qty"), "1,250"), quiet = [await said(F("sale", "qty"), "1250"), await said(F("sale", "qty"), "1,5"), await said(F("sale", "weight"), "1,250"), await said("#inv [name=price]", "93,000")];
  check("«1,250» pieces: told that it is ۱٫۲۵ and how to write ۱۲۵۰", /۱٫۲۵ خوانده/.test(w1) && /۱۲۵۰$/.test(w1), w1); check("no such word for 1250, 1,5, a weight or a rial amount", quiet.every(x => !x), quiet.join(" | "));
  // the stock count
  await A.go("#/metal/count/new", 400); if (!await A("return !!document.getElementById('cnt')")) await A.go("#/metal/count", 400);
  await A(set('#cnt [name="n:melt"]', "10,75") + "document.querySelector('#cnt [name=date]').dispatchEvent(new Event('change',{bubbles:true}));document.getElementById('cnt').requestSubmit();" + T(400));
  const c = await A("const c=__vellor.DB.all('counts')[0];return c&&c.lines[0].n"); check("stock count: 10,75 grams", c === 10.75, c);
  check("no error, nothing sent outside", !errors.length && !blocked.length && !outside.length, [...errors, ...blocked, ...outside].join(" | "));
} catch (e) { check("the run", false, e.stack); }
end();
