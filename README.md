<img src="docs/images/icon.svg" width="72" alt="">

# Legible

**A free app that makes your website easy for AI tools like ChatGPT, Claude, Perplexity, Gemini and Copilot to read, without changing how it looks.**

Type your address. Legible reads your site, shows what AI tools can and can't see, and gives you the files that help, with steps to add them. It's made for small businesses and freelancers. You don't need to be technical, and you don't need an account.

<p>
<a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-mac-apple-silicon.dmg"><img src="docs/images/download-mac-arm.svg" alt="Download for Mac with Apple Silicon"></a>
<a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-mac-intel.dmg"><img src="docs/images/download-mac-intel.svg" alt="Download for Mac with Intel"></a>
<a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-windows-setup.exe"><img src="docs/images/download-windows.svg" alt="Download for Windows"></a>
<a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-linux.AppImage"><img src="docs/images/download-linux.svg" alt="Download for Linux"></a>
</p>

Not sure which Mac you have? Click the Apple menu, then **About This Mac**. "Apple M1" or any other M number is Apple Silicon. [All downloads](https://github.com/antwnakys/Legible/releases) · [First time you open it](#opening-it-the-first-time)

![The five steps of Legible, using a made-up café as the example](docs/images/demo.gif)

## Why this matters

People now ask AI tools things like "is there a café near the harbour that opens on Sunday?" To answer from your site, the tool has to be able to read it. Often it can't:

- **It's blocked.** Many sites have a file called `robots.txt` that shuts AI crawlers out, sometimes added by a plugin without the owner knowing.
- **The page looks empty.** Some sites only show their text after JavaScript runs, and many crawlers don't run it.
- **The facts are scattered.** Hours in an image, prices in a PDF, the address in the footer.

Legible checks for the first two, and fixes the third with one plain page of facts.

## The five steps

1. **Your website.** Type your address. Legible reads up to 50 pages, politely.
2. **Health check.** A green, amber and red report in plain English.
3. **Your facts.** A form filled in from your own site, showing which page each fact came from. You check it and fill the gaps. If you like, your own ChatGPT, Claude or Gemini API key can help.
4. **Your files.** See every file before you download it, with a before and after of your `robots.txt`.
5. **Install.** Steps for your platform, then **Check again** to see that it worked.

<table>
<tr>
<td width="50%"><img src="docs/images/2-health.png" alt="Health check: 2 good, 3 to improve, 1 problem"></td>
<td width="50%"><img src="docs/images/4-files.png" alt="Files: robots.txt before and after, side by side"></td>
</tr>
</table>

## What you get

| File | What it's for |
|---|---|
| `/ai/index.html` and `/ai/index.md` | One plain page with your facts, and the same page as plain text |
| `/llms.txt` | A short guide to your site, in the [llms.txt](https://llmstxt.org) format |
| `/robots.txt` | Your current file with every rule kept, plus AI crawlers allowed. Crawlers you block now stay blocked unless you say otherwise |
| `/llms-full.txt` and a text copy of each page | Optional |
| One line for your page's `<head>` | Optional. Everything works without it |

Here's part of the page it makes for a made-up café:

```markdown
# Olive & Fig

## About
A neighbourhood café by the harbour in Port Alba, serving breakfast, lunch and slow-roasted coffee.

## Services and products
- **Flat white**: $3.80
- **Figs on toast with ricotta**: $8.50

## Opening hours
Monday: Closed
Tuesday to Friday: 07:30–16:00
Saturday and Sunday: 08:30–17:00
```

[See the whole example](examples/cafe)

## Does it work with my website?

| Platform | What you can add |
|---|---|
| Your own hosting, Netlify, Vercel | Everything |
| GitHub Pages | Everything, except `robots.txt` on addresses like `name.github.io/project` |
| WordPress | Everything, through your web hosting. Without hosting access: a normal page, plus an SEO plugin |
| WordPress.com | A normal page. The other files depend on your plan |
| Wix, Webflow | `llms.txt`, `robots.txt`, and your facts as a normal page |
| Squarespace | `llms.txt` (version 7.1), and your facts as a normal page. You can't edit `robots.txt`, only switch AI crawlers on or off |
| Shopify | `llms.txt` through your theme, and your facts at `/pages/ai` |

Something else? [Tell us](https://github.com/antwnakys/Legible/issues/new?template=platform.yml).

## The rules

- **It never changes your website.** Legible only reads it and gives you files.
- **Same facts for AI tools and people.** No hidden text, no keyword stuffing, no showing AI tools something different. Search engines can penalise sites for that, and it's unfair to customers.
- **Nothing is invented.** If your site doesn't say it, the field stays empty.
- **No promises.** Nobody can make an AI tool recommend you. This makes your site easier to read correctly, and that's all.
- **Private.** No account, no tracking, no analytics. Legible contacts your own website and, only if you choose, your own AI provider.

## Opening it the first time

Legible is free, and the certificates that remove these warnings are not. So the first time, your computer will ask if you're sure. You only do this once.

**Mac**
1. Open the `.dmg` and drag Legible into Applications.
2. Open Legible. When the warning appears, click **Done**.
3. Go to **System Settings**, then **Privacy & Security**. Scroll down and click **Open Anyway** next to Legible.
4. Confirm with your password or Touch ID.

<details>
<summary>It says Legible "is damaged"?</summary>

Some Macs show this for free apps, without an "Open Anyway" button. The file isn't broken. If you're comfortable with it, open the Terminal app, paste this line and press Return, then open Legible again:

```bash
xattr -d -r com.apple.quarantine /Applications/Legible.app
```

It removes the "downloaded from the internet" mark from Legible only. If you'd rather not, please [tell us](https://github.com/antwnakys/Legible/issues) which Mac you have.
</details>

**Windows**
1. Open the `.exe`. If you see "Windows protected your PC", click **More info**.
2. Click **Run anyway**.

**Linux**
1. Right-click the `.AppImage`, open **Properties** and allow it to run as a program.
2. Double-click it.

To be sure your download is the real one, compare it with `SHA256SUMS.txt` on the [release page](https://github.com/antwnakys/Legible/releases/latest).

## Questions

**Will this get me into ChatGPT's answers?**
Nobody can promise that. It removes things that stop AI tools reading your site and gives them clear facts to read.

**Do AI tools really read `llms.txt`?**
Some may, and many don't yet. It's a young idea. The plain facts page and an open `robots.txt` don't depend on it.

**Should I let AI training crawlers in?**
That's your choice. Legible shows which crawlers are used to answer questions and which collect pages for training, and never lifts a block without asking.

**Do I need an API key?**
No. It's an optional extra. If you add one, it's stored in your computer's keychain and sent only to the provider it belongs to. The provider may charge you.

**My site is in another language.**
Structured data works in any language. Reading facts from ordinary text works best in English and Greek. You can edit every field.

**My prices changed. What now?**
Run Legible again and replace the files.

**How do I remove everything?**
Delete the files you added, and put your old `robots.txt` back.

## For developers

The same engine runs on the command line, with Node.js 20 or newer:

```bash
npx legible-ai mycafe.com
```

It prints the health check and writes the files to `./legible-files`. Add `--check` to write nothing, `--json` for scripts, and `--help` for the rest.

The core is TypeScript with one dependency for reading HTML and one for zips. The app is built with [Tauri](https://tauri.app). See [CONTRIBUTING.md](CONTRIBUTING.md).

To keep Legible off your site, add `User-agent: Legible` and `Disallow: /` to `robots.txt`.

## Contributing

Ideas, fixes and platform steps are all welcome. Start with [CONTRIBUTING.md](CONTRIBUTING.md). Changes are listed in the [changelog](CHANGELOG.md).

## License

[MIT](LICENSE). Made by Antonis Sigalas.
