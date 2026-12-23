//! The only code that touches an API key after it is saved. Requests can go to three
//! fixed addresses and nowhere else, and the key is never logged or returned.
use crate::{keys, web::AiClient};
use serde_json::Value;
use std::time::Duration;
use tauri::State;

fn endpoint(provider: &str, model: &str) -> Result<String, String> {
    let safe = !model.is_empty() && model.len() < 100 && model.chars().all(|c| c.is_ascii_alphanumeric() || "-._".contains(c));
    if !safe {
        return Err("That model name doesn’t look right.".into());
    }
    match provider {
        "openai" => Ok("https://api.openai.com/v1/responses".into()),
        "anthropic" => Ok("https://api.anthropic.com/v1/messages".into()),
        "gemini" => Ok(format!("https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent")),
        _ => Err("Unknown AI provider.".into()),
    }
}

#[tauri::command]
pub async fn ask_ai(
    client: State<'_, AiClient>,
    session: State<'_, keys::SessionKeys>,
    provider: String,
    model: String,
    body: Value,
) -> Result<Value, String> {
    let url = endpoint(&provider, &model)?;
    send(&session, &provider, client.0.post(url).timeout(Duration::from_secs(300)).json(&body), &model).await
}

/// Which models can this key use? Also a free way to find out that a key works.
#[tauri::command]
pub async fn ai_models(client: State<'_, AiClient>, session: State<'_, keys::SessionKeys>, provider: String) -> Result<Value, String> {
    let url = match provider.as_str() {
        "openai" => "https://api.openai.com/v1/models",
        "anthropic" => "https://api.anthropic.com/v1/models?limit=100",
        "gemini" => "https://generativelanguage.googleapis.com/v1beta/models?pageSize=200",
        _ => return Err("Unknown AI provider.".into()),
    };
    send(&session, &provider, client.0.get(url), "").await
}

async fn send(session: &keys::SessionKeys, provider: &str, request: reqwest::RequestBuilder, model: &str) -> Result<Value, String> {
    let key = keys::read(session, provider).ok_or("Add your API key first.")?;
    let request = match provider {
        "openai" => request.bearer_auth(&key),
        "anthropic" => request.header("x-api-key", &key).header("anthropic-version", "2026-10-21"),
        _ => request.header("x-goog-api-key", &key),
    };
    let response = request.send().await.map_err(|e| {
        if e.is_timeout() { "The AI took too long to answer. Please try again." } else { "We couldn’t reach the AI provider. Check your internet connection." }
    })?;
    let status = response.status();
    let answer: Value = response.json().await.unwrap_or(Value::Null);
    if status.is_success() {
        return Ok(answer);
    }
    let detail = answer["error"]["message"].as_str().unwrap_or("").replace(&key, "[key]");
    let detail: String = detail.chars().take(300).collect();
    Err(match status.as_u16() {
        401 | 403 => "The AI provider didn’t accept your key. Check it, or make a new one.".into(),
        404 => format!("The AI provider doesn’t know the model “{model}”. Change it under “Model”."),
        429 => "The AI provider says you’ve reached a limit, or your account has no credit left.".into(),
        code => format!("The AI provider answered with an error (code {code}). {detail}"),
    })
}

#[cfg(test)]
mod tests {
    use super::endpoint;

    #[test]
    fn keys_only_go_to_known_places() {
        assert!(endpoint("gemini", "gemini-9-flash").unwrap().starts_with("https://generativelanguage.googleapis.com/"));
        assert!(endpoint("other", "x").is_err());
        for bad in ["", "../../x", "a/b", "a?b=c", "a b"] {
            assert!(endpoint("gemini", bad).is_err(), "{bad}");
        }
    }
}
