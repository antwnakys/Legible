//! Reading web pages. Only GET, no cookies, one honest name.
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;
use std::{collections::HashMap, time::Duration};
use tauri::State;
use url::Url;

const MAX_BYTES: usize = 5 * 1024 * 1024;
const USER_AGENT: &str = concat!("Legible/", env!("CARGO_PKG_VERSION"), " (+https://github.com/antwnakys/Legible)");

pub struct Client(pub reqwest::Client);

/// For AI providers: never follows a redirect, so a key can't be passed on to another address.
pub struct AiClient(pub reqwest::Client);

impl AiClient {
    pub fn new() -> Self {
        AiClient(
            reqwest::Client::builder()
                .user_agent(USER_AGENT)
                .https_only(true)
                .timeout(Duration::from_secs(20))
                .redirect(reqwest::redirect::Policy::none())
                .build()
                .expect("web client"),
        )
    }
}

impl Client {
    pub fn new() -> Self {
        let client = reqwest::Client::builder()
            .user_agent(USER_AGENT)
            .timeout(Duration::from_secs(20))
            .redirect(reqwest::redirect::Policy::limited(8))
            .build()
            .expect("web client");
        Client(client)
    }
}

pub fn web_url(url: &str) -> Result<Url, String> {
    let parsed = Url::parse(url).map_err(|_| "That is not a web address.")?;
    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        _ => Err("Only http and https addresses can be opened.".into()),
    }
}

#[derive(Serialize)]
pub struct Page {
    url: String,
    status: u16,
    headers: HashMap<String, String>,
    /// Base64, so the text encoding is decided in one place (the shared core).
    body: String,
}

#[tauri::command]
pub async fn fetch_page(client: State<'_, Client>, url: String) -> Result<Page, String> {
    let mut response = client
        .0
        .get(web_url(&url)?)
        .header("accept", "text/html,application/xhtml+xml,application/xml;q=0.9,text/plain;q=0.8,*/*;q=0.5")
        .send()
        .await
        .map_err(|e| e.to_string())?;
    let headers = response
        .headers()
        .iter()
        .filter_map(|(k, v)| Some((k.as_str().to_lowercase(), v.to_str().ok()?.to_string())))
        .collect();
    let (url, status) = (response.url().to_string(), response.status().as_u16());
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|e| e.to_string())? {
        body.extend_from_slice(&chunk);
        if body.len() >= MAX_BYTES {
            body.truncate(MAX_BYTES);
            break;
        }
    }
    Ok(Page { url, status, headers, body: STANDARD.encode(body) })
}

#[cfg(test)]
mod tests {
    use super::web_url;

    #[test]
    fn only_web_addresses() {
        assert!(web_url("https://example.com").is_ok());
        for bad in ["file:///etc/passwd", "javascript:alert(1)", "smb://x/y", "nope"] {
            assert!(web_url(bad).is_err(), "{bad}");
        }
    }
}
