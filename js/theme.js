// before the first paint: the light or dark look chosen on this device (js/app.js setTheme writes it)
try { var t = localStorage.getItem("vellor.theme"); if (t) { document.documentElement.dataset.theme = t; document.querySelectorAll('meta[name="theme-color"]').forEach(function (m) { m.dataset.c = m.content; m.content = t === "dark" ? "#141D17" : "#E8ECE7"; }); } } catch (e) {}
