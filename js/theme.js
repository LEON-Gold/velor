// before the first paint: the look chosen on this device, dark when none is chosen (js/app.js setTheme writes it)
try { var t = localStorage.getItem("vellor.theme") === "light" ? "light" : "dark"; document.documentElement.dataset.theme = t; document.querySelector('meta[name="theme-color"]').content = t === "light" ? "#E3E9E2" : "#070D0A"; } catch (e) {}
