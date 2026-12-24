// Backups of the shop's data, written by the program itself (2026-12-25). The page could do it with the browser's folder
// access, but the WebView asks for that permission again after every start, so the daily backup would stop without a word.
//
// Every backup goes to two places: a folder the owner picks (a USB stick or a hard disk; every day's file stays), and the
// program's own folder on this PC (the last 14 days), for when nothing was picked or the stick is not plugged in.
// A file is written beside its final name, flushed to the disk and only then renamed, so a pulled stick or a power cut
// never leaves half a file under a good name. A much smaller backup never replaces a bigger one of the same day.
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde_json::{json, Value};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

const KEEP: usize = 14;

fn own_dir(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_data_dir().map_err(|e| e.to_string())?.join("backups"))
}
fn config(app: &AppHandle) -> Result<PathBuf, String> {
    Ok(app.path().app_config_dir().map_err(|e| e.to_string())?.join("backup.json"))
}
fn picked(app: &AppHandle) -> Option<PathBuf> {
    let v: Value = serde_json::from_slice(&fs::read(config(app).ok()?).ok()?).ok()?;
    Some(PathBuf::from(v.get("dir")?.as_str()?))
}

// only names the app makes itself (vellor-1405-10-04.json): a name is never a path
fn good_name(n: &str) -> bool {
    n.starts_with("vellor-") && n.ends_with(".json") && n.len() < 64 && n.chars().all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '.')
}

fn write_file(dir: &Path, name: &str, data: &[u8]) -> std::io::Result<()> {
    let to = dir.join(name);
    if let Ok(m) = fs::metadata(&to) {
        if m.len() / 2 > data.len() as u64 {
            // half the size or less: something is wrong (an emptied app?), so the bigger one is kept under its own name
            let stem = name.trim_end_matches(".json");
            let free = (2..100).map(|i| dir.join(format!("{stem}-{i}.json"))).find(|p| !p.exists());
            if let Some(p) = free {
                fs::rename(&to, p)?;
            }
        }
    }
    let part = dir.join(format!("{name}.part"));
    let mut f = fs::File::create(&part)?;
    f.write_all(data)?;
    f.sync_all()?;
    drop(f);
    fs::rename(&part, &to)
}

// this program's own backups in a folder, oldest first
fn list(dir: &Path) -> Vec<(u64, PathBuf)> {
    let mut v: Vec<(u64, PathBuf)> = fs::read_dir(dir)
        .into_iter()
        .flatten()
        .flatten()
        .filter(|e| good_name(&e.file_name().to_string_lossy()))
        .filter_map(|e| {
            let t = e.metadata().ok()?.modified().ok()?.duration_since(UNIX_EPOCH).ok()?.as_millis() as u64;
            Some((t, e.path()))
        })
        .collect();
    v.sort();
    v
}

fn info(app: &AppHandle) -> Value {
    let dir = picked(app);
    let last = |d: Option<PathBuf>| d.and_then(|d| list(&d).pop()).map(|(t, _)| t);
    json!({
        "dir": dir.as_ref().map(|d| d.to_string_lossy().to_string()),
        "there": dir.as_ref().is_some_and(|d| d.is_dir()),
        "last": last(dir.clone()),
        "own": last(own_dir(app).ok()),
    })
}

fn body(r: &Request<'_>) -> Result<(String, Vec<u8>), String> {
    let name = r.headers().get("name").and_then(|v| v.to_str().ok()).unwrap_or("").to_string();
    if !good_name(&name) {
        return Err("bad name".into());
    }
    match r.body() {
        InvokeBody::Raw(b) if !b.is_empty() => Ok((name, b.clone())),
        _ => Err("empty".into()),
    }
}

#[tauri::command]
pub async fn bk_info(app: AppHandle) -> Value {
    info(&app)
}

/// the folder window; null when it was closed without a choice
#[tauri::command]
pub async fn bk_pick(app: AppHandle, window: WebviewWindow) -> Result<Value, String> {
    let Some(d) = app.dialog().file().set_parent(&window).set_title("پوشه‌ی پشتیبان ولور").blocking_pick_folder() else { return Ok(Value::Null) };
    let d = d.into_path().map_err(|e| e.to_string())?;
    let c = config(&app)?;
    fs::create_dir_all(c.parent().unwrap()).map_err(|e| e.to_string())?;
    fs::write(&c, json!({ "dir": d }).to_string()).map_err(|e| e.to_string())?;
    Ok(info(&app))
}

/// body = the backup, header `name` = its file name. Says where it could be written: { own, out } (out: null = no folder picked)
#[tauri::command]
pub async fn bk_write(app: AppHandle, request: Request<'_>) -> Result<Value, String> {
    let (name, data) = body(&request)?;
    let own = own_dir(&app)?;
    let own_ok = fs::create_dir_all(&own).and_then(|_| write_file(&own, &name, &data)).is_ok();
    if own_ok {
        let mut l = list(&own);
        let extra = l.len().saturating_sub(KEEP);
        for (_, p) in l.drain(..extra) {
            let _ = fs::remove_file(p);
        }
    }
    let out = picked(&app).map(|d| d.is_dir() && write_file(&d, &name, &data).is_ok());
    Ok(json!({ "own": own_ok, "out": out }))
}

/// one file, wherever the person chooses; false when the window was closed
#[tauri::command]
pub async fn bk_save_as(app: AppHandle, window: WebviewWindow, request: Request<'_>) -> Result<bool, String> {
    let (name, data) = body(&request)?;
    let ask = app.dialog().file().set_parent(&window).set_title("ذخیره‌ی پشتیبان ولور").set_file_name(&name).add_filter("پشتیبان ولور", &["json"]);
    let Some(p) = ask.blocking_save_file() else { return Ok(false) };
    let p = p.into_path().map_err(|e| e.to_string())?;
    let mut f = fs::File::create(&p).map_err(|e| e.to_string())?;
    f.write_all(&data).and_then(|_| f.sync_all()).map_err(|e| e.to_string())?;
    Ok(true)
}

/// the newest backup kept on this PC (for a program that lost its data); empty when there is none
#[tauri::command]
pub async fn bk_own(app: AppHandle) -> Result<Response, String> {
    let data = list(&own_dir(&app)?).pop().and_then(|(_, p)| fs::read(p).ok()).unwrap_or_default();
    Ok(Response::new(data))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn tmp(n: &str) -> PathBuf {
        let d = std::env::temp_dir().join(format!("vellor-bk-{n}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&d);
        fs::create_dir_all(&d).unwrap();
        d
    }

    #[test]
    fn names_are_never_paths() {
        assert!(good_name("vellor-1405-10-04.json"));
        for n in ["", "a.json", "vellor-/../x.json", "vellor-..\\x.json", "vellor-1405.exe", "vellor-۱۴۰۵.json", "vellor-a:b.json"] {
            assert!(!good_name(n), "{n}");
        }
    }

    #[test]
    fn same_day_is_replaced_and_nothing_is_left_half_done() {
        let d = tmp("same");
        write_file(&d, "vellor-1405-10-04.json", b"0123456789").unwrap();
        write_file(&d, "vellor-1405-10-04.json", b"0123456789ab").unwrap();
        assert_eq!(fs::read(d.join("vellor-1405-10-04.json")).unwrap(), b"0123456789ab");
        assert_eq!(fs::read_dir(&d).unwrap().count(), 1);
    }

    #[test]
    fn a_much_smaller_backup_keeps_the_bigger_one() {
        let d = tmp("small");
        write_file(&d, "vellor-1405-10-04.json", &[b'x'; 1000]).unwrap();
        write_file(&d, "vellor-1405-10-04.json", b"tiny").unwrap();
        write_file(&d, "vellor-1405-10-04.json", b"tiny2").unwrap();
        assert_eq!(fs::read(d.join("vellor-1405-10-04-2.json")).unwrap().len(), 1000);
        assert_eq!(fs::read(d.join("vellor-1405-10-04.json")).unwrap(), b"tiny2");
        assert_eq!(list(&d).len(), 2);
    }
}
