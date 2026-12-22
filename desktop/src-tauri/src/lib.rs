// «ولور» on Windows, OFFLINE (2026-12-21, owner: the finished Vellor runs on one shop PC with no internet).
// The whole web app is packed inside the program (desktop/dist, copied by tools/bundle.mjs), so nothing is downloaded and
// there is no GitHub sync, no keys and no auto-update. The shop's data lives in this app's own WebView storage (IndexedDB) on
// the PC; the app's «پشتیبان» page writes a daily backup file to a USB stick or hard disk, and a fresh install starts from
// that file. `window.vellorDesktop` tells the web app it is this offline program. Printing is the page's own window.print().
// Links that leave the app open in the normal browser.
use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{Manager, WebviewUrl, WebviewWindowBuilder};

fn inside(u: &url::Url) -> bool {
    match u.scheme() {
        "tauri" | "about" | "blob" | "data" => true,
        "http" | "https" => matches!(u.host_str().unwrap_or(""), "tauri.localhost" | "localhost"),
        _ => false,
    }
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let reload_i = MenuItem::with_id(app, "reload", "بارگذاری دوباره", true, Some("CmdOrCtrl+R"))?;
            let ver_i = MenuItem::with_id(app, "ver", format!("نسخه‌ی {}", app.package_info().version), false, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let quit_i = PredefinedMenuItem::quit(app, Some("خروج"))?;
            app.set_menu(Menu::with_items(app, &[&Submenu::with_items(app, "ولور", true, &[&reload_i, &sep, &ver_i, &quit_i])?])?)?;
            app.on_menu_event(|app, e| {
                if e.id().as_ref() == "reload" {
                    if let Some(w) = app.get_webview_window("main") {
                        let _ = w.eval("location.reload()");
                    }
                }
            });
            let opener = app.handle().clone();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("ولور")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                .center()
                .initialization_script("window.vellorDesktop = true;")
                .on_navigation(move |u| {
                    if inside(u) {
                        return true;
                    }
                    use tauri_plugin_opener::OpenerExt;
                    let _ = opener.opener().open_url(u.as_str(), None::<&str>);
                    false
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("ولور باز نشد");
}
