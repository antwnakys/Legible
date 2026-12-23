# Changelog

All notable changes to Legible. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [0.1.0] - Unreleased

The first version.

### Added
- A five-step app for Mac, Windows and Linux: read the site, health check, facts, files, install.
- Health check for nine AI crawlers, `llms.txt`, sitemap, structured data, and text that only appears with JavaScript.
- Facts filled in from the site's own text, each with the page it came from. Works in English and Greek, and with schema.org data in any language.
- Optional "Fill with AI" using your own OpenAI, Anthropic or Gemini key, kept in the system keychain. Answers that aren't backed by a quote from the site are dropped.
- Files: `/ai/index.md`, `/ai/index.html`, `/llms.txt`, a merged `robots.txt` with a before/after view, and optional full-text copies.
- Install steps for static hosting, GitHub Pages, Netlify, Vercel, WordPress, WordPress.com, Wix, Squarespace, Shopify and Webflow.
- A command-line version, `npx legible-ai`.
