// Backups of the shop's data, written by the program itself (2026-12-25). The page could do it with the browser's folder
// access, but the WebView asks for that permission again after every start, so the daily backup would stop without a word.
//
// Every backup goes to two places: a folder the owner picks (a USB stick or a hard disk; every day stays), and the program's
// own folder on this PC (the last 14 days), for when nothing was picked or the stick is not plugged in. When to make one is
// the page's job (the hours the shop chose, js/bkplan.js). Backups made at an hour carry it in their name; the last two days
// keep all of them, older days only their last one, so the stick does not fill up.
// A file is written beside its final name, flushed to the disk and only then renamed, so a pulled stick or a power cut
// never leaves half a file under a good name. A much smaller backup never replaces a bigger one of the same day.
use std::collections::BTreeMap;
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde_json::{json, Value};
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, Manager, WebviewWindow};
use tauri_plugin_dialog::DialogExt;

const KEEP: usize = 14; // days, in the program's own folder
const FULL: usize = 2; // the newest days that keep every file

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
    // a worn-out stick can take the bytes and give back others: read it once more before it gets the good name
    if fs::read(&part)? != data {
        let _ = fs::remove_file(&part);
        return Err(std::io::Error::other("not written correctly"));
    }
    fs::rename(&part, &to)
}

// the day a scheduled or daily backup belongs to: vellor-1405-10-04.json, vellor-1405-10-04-1400.json; None for every other name
fn day_of(name: &str) -> Option<&str> {
    let mid = name.strip_prefix("vellor-")?.strip_suffix(".json")?;
    let (day, rest) = (mid.get(..10)?, mid.get(10..)?);
    let digits = |s: &str| s.chars().all(|c| c.is_ascii_digit());
    let day_ok = day.char_indices().all(|(i, c)| if i == 4 || i == 7 { c == '-' } else { c.is_ascii_digit() });
    (day_ok && (rest.is_empty() || (rest.len() == 5 && rest.starts_with('-') && digits(&rest[1..])))).then_some(day)
}

// thins out old backups (see the top). `days`: how many days stay at all (None = every day). Copies kept for another reason
// (before a restore, a bigger file set aside) are not part of a day; the program's own folder keeps the newest five.
fn thin(dir: &Path, days: Option<usize>) {
    let (mut by, mut other): (BTreeMap<String, Vec<(u64, PathBuf)>>, Vec<PathBuf>) = Default::default();
    for (t, p) in list(dir) {
        let n = p.file_name().unwrap_or_default().to_string_lossy().to_string();
        match day_of(&n) {
            Some(d) => by.entry(d.into()).or_default().push((t, p)),
            None => other.push(p),
        }
    }
    for (i, (_, files)) in by.iter().rev().enumerate() {
        if days.is_some_and(|k| i >= k) {
            files.iter().for_each(|(_, p)| drop(fs::remove_file(p)));
        } else if i >= FULL {
            // the last one stays; if it is half the biggest or less, something was wrong that day and the biggest stays too
            let size = |p: &PathBuf| fs::metadata(p).map(|m| m.len()).unwrap_or(0);
            let last = files.last().map(|f| f.1.clone());
            let big = files.iter().map(|f| &f.1).max_by_key(|p| size(p)).cloned();
            let both = matches!((&last, &big), (Some(l), Some(b)) if size(b) / 2 > size(l));
            for (_, p) in files {
                if Some(p) != last.as_ref() && !(both && Some(p) == big.as_ref()) {
                    let _ = fs::remove_file(p);
                }
            }
        }
    }
    if days.is_some() {
        let extra = other.len().saturating_sub(5);
        other.iter().take(extra).for_each(|p| drop(fs::remove_file(p)));
    }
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
    // the newest files of both places, for the page's list
    let mut all: Vec<Value> = Vec::new();
    for (d, at) in [(dir.clone(), "out"), (own_dir(app).ok(), "own")] {
        let Some(d) = d else { continue };
        for (t, p) in list(&d).into_iter().rev().take(8) {
            all.push(json!({ "t": t, "at": at, "size": fs::metadata(&p).map(|m| m.len()).unwrap_or(0), "name": p.file_name().unwrap_or_default().to_string_lossy() }));
        }
    }
    all.sort_by_key(|v| std::cmp::Reverse(v["t"].as_u64()));
    json!({
        "list": all,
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

/// body = the backup, header `name` = its file name. Says where it could be written: { own, out } (out: null = no folder
/// picked). Header `to: own` = only the copy on this PC.
#[tauri::command]
pub async fn bk_write(app: AppHandle, request: Request<'_>) -> Result<Value, String> {
    let (name, data) = body(&request)?;
    let own = own_dir(&app)?;
    let own_ok = fs::create_dir_all(&own).and_then(|_| write_file(&own, &name, &data)).is_ok();
    if own_ok {
        thin(&own, Some(KEEP));
    }
    let own_only = request.headers().get("to").is_some_and(|v| v == "own");
    let out = picked(&app).filter(|_| !own_only).map(|d| {
        let ok = d.is_dir() && write_file(&d, &name, &data).is_ok();
        if ok {
            thin(&d, None);
        }
        ok
    });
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
    fn only_dated_names_belong_to_a_day() {
        assert_eq!(day_of("vellor-1405-10-04.json"), Some("1405-10-04"));
        assert_eq!(day_of("vellor-1405-10-04-1400.json"), Some("1405-10-04"));
        for n in ["vellor-1405-10-04-2.json", "vellor-1405-10-04-before-restore.json", "vellor-log-archive-1405-10-04.json", "vellor-1405.json", "vellor-14051004xx.json"] {
            assert_eq!(day_of(n), None, "{n}");
        }
    }

    fn put(d: &Path, n: &str, size: usize) {
        fs::write(d.join(n), vec![b'x'; size]).unwrap();
        std::thread::sleep(std::time::Duration::from_millis(12)); // the files' own times decide which is the last
    }
    fn names(d: &Path) -> Vec<String> {
        let mut v: Vec<String> = fs::read_dir(d).unwrap().map(|e| e.unwrap().file_name().to_string_lossy().to_string()).collect();
        v.sort();
        v
    }

    #[test]
    fn old_days_keep_their_last_backup_and_new_days_all() {
        let d = tmp("thin");
        for n in ["01-0900", "01-1400", "02-0900", "02-1400", "03-0900", "03-1400", "04-0900", "04-1400"] {
            put(&d, &format!("vellor-1405-10-{n}.json"), 100);
        }
        put(&d, "vellor-1405-10-01-before-restore.json", 100);
        fs::write(d.join("a photo.jpg"), b"the person's own file").unwrap();
        thin(&d, None);
        assert_eq!(names(&d), ["a photo.jpg", "vellor-1405-10-01-1400.json", "vellor-1405-10-01-before-restore.json", "vellor-1405-10-02-1400.json",
            "vellor-1405-10-03-0900.json", "vellor-1405-10-03-1400.json", "vellor-1405-10-04-0900.json", "vellor-1405-10-04-1400.json"]);
    }

    #[test]
    fn an_emptied_day_keeps_its_big_backup_too_and_the_pc_keeps_so_many_days() {
        let d = tmp("days");
        for (n, size) in [("01-0900", 90), ("02-0900", 1000), ("02-1400", 100), ("03-0900", 90), ("04-0900", 90)] {
            put(&d, &format!("vellor-1405-10-{n}.json"), size);
        }
        thin(&d, Some(3));
        assert_eq!(names(&d), ["vellor-1405-10-02-0900.json", "vellor-1405-10-02-1400.json", "vellor-1405-10-03-0900.json", "vellor-1405-10-04-0900.json"]);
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
