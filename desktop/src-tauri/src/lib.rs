// «ولور» on Windows, OFFLINE (2026-12-21, owner: the finished Vellor runs on one shop PC with no internet).
// The whole web app is packed inside the program (desktop/dist, copied by tools/bundle.mjs), so nothing is downloaded and
// there is no GitHub sync, no keys and no auto-update. The shop's data lives in this app's own WebView storage (IndexedDB) on
// the PC; backups are written by backup.rs, and a fresh install starts from a backup file. `window.vellorDesktop` tells the
// web app it is this offline program. Printing is the page's own window.print(). Links that leave the app open in the browser.
//
// One window only: the page keeps all data in memory and saves it whole, so two running copies would overwrite each other.
// A second double-click just brings the open window forward.
//
// Closing: the page is asked first (window.vellorClose), because it may want to offer a backup. It answers with close_seen,
// and quit when it is done. A page that does not answer never traps the person: the second press on × closes.
mod backup;

use std::sync::atomic::{AtomicBool, Ordering};

use tauri::menu::{Menu, MenuItem, PredefinedMenuItem, Submenu};
use tauri::{AppHandle, Manager, State, WebviewUrl, WebviewWindowBuilder, WindowEvent};

#[derive(Default)]
struct Asked(AtomicBool);

fn inside(u: &url::Url) -> bool {
    match u.scheme() {
        "tauri" | "about" | "blob" | "data" => true,
        "http" | "https" => matches!(u.host_str().unwrap_or(""), "tauri.localhost" | "localhost"),
        _ => false,
    }
}

fn front(app: &AppHandle) {
    if let Some(w) = app.get_webview_window("main") {
        let _ = w.unminimize();
        let _ = w.show();
        let _ = w.set_focus();
    }
}

#[tauri::command]
fn close_seen(asked: State<'_, Asked>) {
    asked.0.store(false, Ordering::SeqCst);
}

#[tauri::command]
fn quit(app: AppHandle) {
    app.exit(0);
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_single_instance::init(|app, _, _| front(app)))
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .manage(Asked::default())
        .invoke_handler(tauri::generate_handler![
            close_seen,
            quit,
            backup::bk_info,
            backup::bk_pick,
            backup::bk_write,
            backup::bk_save_as,
            backup::bk_own
        ])
        .setup(|app| {
            let reload_i = MenuItem::with_id(app, "reload", "بارگذاری دوباره", true, Some("CmdOrCtrl+R"))?;
            let ver_i = MenuItem::with_id(app, "ver", format!("نسخه‌ی {}", app.package_info().version), false, None::<&str>)?;
            let sep = PredefinedMenuItem::separator(app)?;
            let close_i = MenuItem::with_id(app, "close", "خروج", true, None::<&str>)?;
            app.set_menu(Menu::with_items(app, &[&Submenu::with_items(app, "ولور", true, &[&reload_i, &sep, &ver_i, &close_i])?])?)?;
            app.on_menu_event(|app, e| {
                if let Some(w) = app.get_webview_window("main") {
                    match e.id().as_ref() {
                        "reload" => drop(w.eval("location.reload()")),
                        "close" => drop(w.close()),
                        _ => {}
                    }
                }
            });
            let opener = app.handle().clone();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("ولور")
                .inner_size(1280.0, 820.0)
                .min_inner_size(900.0, 600.0)
                .maximized(true) // a 1366×768 screen is smaller than the size above; never start with the title bar out of reach
                .initialization_script("window.vellorDesktop = true;")
                .on_navigation(move |u| {
                    if inside(u) {
                        return true;
                    }
                    // only a web page, a phone number or a mail address; never a file or another program's address
                    if matches!(u.scheme(), "http" | "https" | "tel" | "mailto") {
                        use tauri_plugin_opener::OpenerExt;
                        let _ = opener.opener().open_url(u.as_str(), None::<&str>);
                    }
                    false
                })
                .build()?;
            Ok(())
        })
        .on_window_event(|w, e| {
            if let WindowEvent::CloseRequested { api, .. } = e {
                if w.state::<Asked>().0.swap(true, Ordering::SeqCst) {
                    return; // asked before and the page never answered: close
                }
                let page = w.app_handle().get_webview_window("main");
                if page.is_some_and(|p| p.eval("window.vellorClose ? window.vellorClose() : window.__TAURI__.core.invoke('quit')").is_ok()) {
                    api.prevent_close();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("ولور باز نشد");
}
