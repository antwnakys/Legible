//! API keys live in the system keychain (Keychain on Mac, Credential Manager on Windows,
//! Secret Service on Linux). The window can save, delete and ask "is there one?", but can
//! never read a key back.
use std::{collections::HashMap, sync::Mutex};
use tauri::State;

const SERVICE: &str = "io.github.antwnakys.legible";

/// Used only when the computer has no working keychain: forgotten when the app closes.
#[derive(Default)]
pub struct SessionKeys(Mutex<HashMap<String, String>>);

fn entry(provider: &str) -> Result<keyring::Entry, String> {
    if !["openai", "anthropic", "gemini"].contains(&provider) {
        return Err("Unknown AI provider.".into());
    }
    keyring::Entry::new(SERVICE, provider).map_err(|_| "The keychain could not be opened.".into())
}

/// Returns true if the key was stored for good, false if it is only kept until the app closes.
#[tauri::command(async)]
pub fn key_save(session: State<'_, SessionKeys>, provider: String, key: String) -> Result<bool, String> {
    let key = key.trim();
    if key.is_empty() || key.len() > 500 || !key.chars().all(|c| c.is_ascii_graphic()) {
        return Err("That doesn’t look like an API key. Copy it again, without spaces.".into());
    }
    let saved = entry(&provider)?.set_password(key).is_ok();
    let mut memory = session.0.lock().unwrap();
    if saved {
        memory.remove(&provider);
    } else {
        memory.insert(provider, key.to_string());
    }
    Ok(saved)
}

pub fn read(session: &SessionKeys, provider: &str) -> Option<String> {
    if let Some(key) = session.0.lock().unwrap().get(provider) {
        return Some(key.clone());
    }
    entry(provider).ok()?.get_password().ok()
}

#[tauri::command(async)]
pub fn key_exists(session: State<'_, SessionKeys>, provider: String) -> bool {
    read(&session, &provider).is_some()
}

#[tauri::command(async)]
pub fn key_delete(session: State<'_, SessionKeys>, provider: String) -> Result<(), String> {
    session.0.lock().unwrap().remove(&provider);
    match entry(&provider)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(_) => Err("The key could not be deleted. You can remove it in your computer’s keychain app: look for “legible”.".into()),
    }
}
