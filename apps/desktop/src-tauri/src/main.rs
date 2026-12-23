#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod ai;
mod keys;
mod web;

use base64::{engine::general_purpose::STANDARD, Engine};
use tauri_plugin_dialog::DialogExt;
use tauri_plugin_opener::OpenerExt;

/// Ask where to save the zip, then write it. Returns false if the person cancels.
#[tauri::command]
async fn save_zip(app: tauri::AppHandle, name: String, data: String) -> Result<bool, String> {
    let bytes = STANDARD.decode(data).map_err(|_| "The zip could not be prepared.")?;
    let picked = tauri::async_runtime::spawn_blocking(move || {
        app.dialog().file().set_file_name(name).add_filter("Zip", &["zip"]).blocking_save_file()
    })
    .await
    .map_err(|e| e.to_string())?;
    let Some(path) = picked else { return Ok(false) };
    let path = path.into_path().map_err(|e| e.to_string())?;
    std::fs::write(path, bytes).map_err(|e| format!("The file could not be saved: {e}"))?;
    Ok(true)
}

/// Open a link in the person's own browser. Web addresses only.
#[tauri::command]
fn open_link(app: tauri::AppHandle, url: String) -> Result<(), String> {
    let parsed = web::web_url(&url)?;
    app.opener().open_url(parsed.as_str(), None::<&str>).map_err(|e| e.to_string())
}

fn main() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(web::Client::new())
        .manage(web::AiClient::new())
        .manage(keys::SessionKeys::default())
        .invoke_handler(tauri::generate_handler![
            web::fetch_page,
            save_zip,
            open_link,
            keys::key_save,
            keys::key_exists,
            keys::key_delete,
            ai::ai_models,
            ai::ask_ai
        ])
        .run(tauri::generate_context!())
        .expect("Legible could not start");
}
