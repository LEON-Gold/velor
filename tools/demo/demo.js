// The public show copy (tools/demo/build.mjs): the shop program in a browser, with an invented shop inside. Loaded before everything
// else. Every site of this account shares one address (leon-gold.github.io), so its store has names of its own: a device that
// holds the real shop's data never meets it here. Nothing is sent anywhere; what a visitor enters stays in their own browser.
(() => {
  const own = k => typeof k === "string" && k.startsWith("vellor.") ? "velor2demo:" + k : k, S = Storage.prototype;
  for (const f of ["getItem", "setItem", "removeItem"]) { const o = S[f]; S[f] = function (k, ...a) { return o.call(this, own(k), ...a); }; }
  const F = IDBFactory.prototype; for (const f of ["open", "deleteDatabase"]) { const o = F[f]; F[f] = function (n, ...a) { return o.call(this, "velor2demo-" + n, ...a); }; }

  // «بازار»: the market prices that the shop's site publishes for everyone, on the same address
  const f0 = window.fetch; if (/github\.io$/.test(location.hostname)) window.fetch = (u, ...a) => f0(typeof u === "string" && /^p\/mh?\.json/.test(u) ? "../velor/" + u : u, ...a);

  // the program's own commands, played in memory: the folder is a pretended one, «ذخیره» really downloads a file
  window.vellorDesktop = "%VERSION%"; let own0 = null, ownAt = null, dir = null; const list = [];
  const info = () => ({ list: list.slice(), dir, there: !!dir, last: null, own: own0 ? ownAt : null });
  window.__TAURI__ = { core: { invoke: async (c, body, o) => { const h = (o && o.headers) || {};
    if (c === "bk_info") return info();
    if (c === "bk_pick") { dir = "E:\\پشتیبان ولور"; return info(); }
    if (c === "bk_write") { own0 = body; ownAt = Date.now(); const out = h.to === "own" || !dir ? null : true; if (out && !list.includes(h.name)) list.unshift(h.name); return { own: true, out }; }
    if (c === "bk_own") return own0 ? own0.slice().buffer : new ArrayBuffer(0);
    if (c === "bk_save_as") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([body], { type: "application/json" })); a.download = h.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); return true; }
    return null; } } };

  const q = s => document.querySelector(s), wait = ms => new Promise(r => setTimeout(r, ms)), until = async f => { for (let i = 0; i < 200 && !f(); i++) await wait(50); return f(); };
  const put = (s, v) => { const e = q(s); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); };
  addEventListener("DOMContentLoaded", async () => {
    // on the sign-in page: what this is, and the name and password already written
    const hint = () => { const f = q("#lg"); if (!f || f.dataset.demo) return; f.dataset.demo = 1; f.elements.u.value = "مدیر"; f.elements.p.value = "1379";
      f.insertAdjacentHTML("beforeend", `<p class="note">نسخه‌ی نمایشی با اطلاعات ساختگی است. نام «مدیر» و رمز ۱۳۷۹ از قبل نوشته شده؛ فقط «ورود» را بزنید.</p>`); };
    new MutationObserver(hint).observe(q("#main"), { childList: true }); hint();
    // the first visit: the invented shop is laid out while the opening screen plays; the screen waits for it
    const sp = q("#splash"), hold = sp && sp.animate([{ opacity: 1 }, { opacity: 1 }], { duration: 5500 });
    try { if (await until(() => q("[data-act=localonly], #lg, .side")) && q("[data-act=localonly]")) {
      q("[data-act=localonly]").click(); await until(() => q("#ow")); put("#ow [name=n]", "مدیر"); put("#ow [name=p]", "1379"); q("#ow").requestSubmit(); await until(() => q(".side"));
      await (async () => { %SEED% })(); sessionStorage.removeItem("vellor.user"); location.hash = "#/"; window.__vellor.render(); } }
    finally { if (hold) hold.finish(); }
  });
})();
