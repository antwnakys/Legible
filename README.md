<p align="center">
  <img src="docs/images/hero.png" alt="Legible. Can AI tools read your website? Find out, and get the files that help. Your site looks exactly the same.">
</p>

<p align="center">
  <strong>A free app that makes your website easy for ChatGPT, Claude, Perplexity, Gemini and Copilot to read.</strong><br>
  Made for small businesses and freelancers. No account, no tracking, no technical skills.
</p>

<p align="center">
  <a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-windows-setup.exe"><img src="docs/images/download-windows.svg" alt="Download for Windows"></a>
  <a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-mac-apple-silicon.dmg"><img src="docs/images/download-mac-arm.svg" alt="Download for Mac with Apple Silicon"></a>
  <a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-mac-intel.dmg"><img src="docs/images/download-mac-intel.svg" alt="Download for Mac with Intel"></a>
  <a href="https://github.com/antwnakys/Legible/releases/latest/download/Legible-linux.AppImage"><img src="docs/images/download-linux.svg" alt="Download for Linux"></a>
</p>

<p align="center">
  Your computer will show a warning the first time. <a href="#opening-it-the-first-time">Here's what to do</a>.
</p>

## People ask AI about businesses like yours

To answer from your website, an AI tool has to be able to read it. Sometimes it can't, and nobody tells the owner.

![Before: the café's robots.txt blocks AI crawlers, so the tool gets nothing. After: a plain page says the café opens Saturday and Sunday from 08:30 to 17:00, and dogs are welcome.](docs/images/before-after.png)

Three things can get in the way:

- **A locked door.** A small file called `robots.txt` can shut AI tools out, sometimes without the owner knowing.
- **A blank page.** Some sites only show their text after code runs, and many AI crawlers don't run it.
- **Scattered facts.** Hours in the footer, prices on one page, the address on another.

Legible checks for the first two, and fixes the third with one plain page of facts.

## See it work

![Legible reads a made-up café's website, shows a health check, fills in its facts, compares robots.txt before and after, and checks the site again](docs/images/demo.gif)

1. **Type your website.** Legible reads it. It never changes it.
2. **See your health check.** Green, amber and red, in plain English.
3. **Check your facts.** They're filled in from your own site, and each one shows the page it came from.
4. **Download your files.** Look at every one first, including a before and after of your `robots.txt`.
5. **Add them to your site.** Follow the steps for your platform, then press **Check again**.

## What you get

```text
your-website.com
├── ai/
│   ├── index.html    one plain page with all your facts
│   └── index.md      the same page, as simple text
├── llms.txt          a short guide to your site for AI tools
└── robots.txt        your own file, every rule kept, AI tools welcome
```

If you block an AI crawler today, it stays blocked unless you tick its name. Private areas stay private either way. You can also add a full text copy of every page.

**[See everything it made for the café →](examples/cafe/upload-to-your-site)**

## Will it work with my website?

| Your site | Facts page | `llms.txt` | `robots.txt` |
|---|:---:|:---:|:---:|
| Your own hosting, Netlify, Vercel | ✅ | ✅ | ✅ |
| WordPress, with hosting access | ✅ | ✅ | ✅ |
| GitHub Pages | ✅ | ✅ | ✅ ¹ |
| Wix, Webflow | ✅ ² | ✅ | ✅ |
| Shopify | ✅ ² | ✅ | Not needed ³ |
| Squarespace 7.1 | ✅ ² | ✅ | On/off setting ⁴ |
| WordPress.com | ✅ ² | Depends on your plan | Depends on your plan |

<sub>¹ Not on addresses like name.github.io/project. ² As a normal page in your site's own design. ³ Shopify looks after this file itself. ⁴ Squarespace only lets you switch AI crawlers on or off.</sub>

The app works out which one you have and shows the right steps. Yours isn't here? [Tell us](https://github.com/antwnakys/Legible/issues/new?template=platform.yml).

## What Legible will never do

- **Change your website.** It reads your site and gives you files. You decide what to add.
- **Make things up.** If your site doesn't say it, the field stays empty.
- **Use tricks.** No hidden text, no stuffed keywords, nothing shown to AI tools that people can't see. Search engines can penalise sites for that.
- **Promise you a recommendation.** Nobody can make an AI tool mention you. Legible makes sure it can read you correctly.
- **Watch you.** No account and no analytics. It contacts your own website and, only if you choose, your own AI provider.

## Opening it the first time

The certificates that remove these warnings cost money, and Legible is free. You only do this once.

**Windows:** open the file. If you see "Windows protected your PC", click **More info**, then **Run anyway**.

**Mac:** drag Legible into Applications and open it. Click **Done** on the warning, then go to **System Settings → Privacy & Security** and click **Open Anyway**.

**Linux:** right-click the file, open **Properties**, allow it to run as a program, then double-click it.

<details>
<summary><strong>Which Mac do I have?</strong></summary>
<br>

Click the Apple menu, then **About This Mac**. "Apple M1", or any other M number, means Apple Silicon. Otherwise, choose Intel.
</details>

<details>
<summary><strong>My Mac says Legible "is damaged"</strong></summary>
<br>

The file isn't broken. Some Macs say this about free apps and don't offer **Open Anyway**. If you're comfortable with it, open the Terminal app, paste this line, press Return, and open Legible again:

```bash
xattr -d -r com.apple.quarantine /Applications/Legible.app
```

It removes the "downloaded from the internet" mark from Legible only. If you'd rather not, [tell us](https://github.com/antwnakys/Legible/issues/new/choose) which Mac you have.
</details>

<details>
<summary><strong>How do I know my download is the real one?</strong></summary>
<br>

Compare it with `SHA256SUMS.txt` on the [release page](https://github.com/antwnakys/Legible/releases/latest). Every download is built by GitHub from the code you see here.
</details>

## Questions

<details>
<summary><strong>Will this get me into ChatGPT's answers?</strong></summary>
<br>

Nobody can promise that. It removes things that stop AI tools reading your site, and gives them clear facts to read.
</details>

<details>
<summary><strong>Do AI tools really read llms.txt?</strong></summary>
<br>

Some may, and many don't yet. It's a young idea that costs nothing to try. The facts page and an open `robots.txt` don't depend on it.
</details>

<details>
<summary><strong>Do I need an API key?</strong></summary>
<br>

No. It's an optional extra that helps fill empty fields, using your own OpenAI, Anthropic or Gemini account. The key is stored in your computer's keychain and only sent to the provider it belongs to, who may charge you. Any answer that can't be backed up with a quote from your site is dropped.
</details>

<details>
<summary><strong>Should I let AI training crawlers in?</strong></summary>
<br>

That's your choice. Legible shows which crawlers are used to answer questions and which collect pages for training, and it never lifts a block without asking.
</details>

<details>
<summary><strong>Does it work in my language?</strong></summary>
<br>

Reading facts from ordinary text works best in English and Greek. Structured data (schema.org) works in any language, and you can edit every field.
</details>

<details>
<summary><strong>My prices or hours changed. What now?</strong></summary>
<br>

Run Legible again and replace the files.
</details>

<details>
<summary><strong>How do I undo it?</strong></summary>
<br>

Delete the files you added and put your old `robots.txt` back.
</details>

## For developers

There's a command-line version with the same engine. It isn't on npm yet, so run it from the code. You need Node.js 20 or newer.

```bash
git clone https://github.com/antwnakys/Legible.git && cd Legible && npm install && npm run build:cli
```

```bash
node packages/cli/dist/legible.js mycafe.com
```

It prints the health check and writes the files to `./legible-files`. Add `--check` to write nothing, or `--help` for every option.

One TypeScript core does all the thinking, and [Tauri](https://tauri.app) wraps it as a desktop app. The [contributing guide](CONTRIBUTING.md) shows where everything is. To keep Legible off your own site, block `User-agent: Legible` in `robots.txt`.

## Help make it better

You don't need to write code. Telling us that [a platform is missing](https://github.com/antwnakys/Legible/issues/new?template=platform.yml) or [something went wrong](https://github.com/antwnakys/Legible/issues/new?template=bug.yml) helps everyone who comes after you. If Legible was useful, a star helps other people find it.

---

<p align="center">
  Made by <a href="https://github.com/antwnakys">Antonis Sigalas</a> · <a href="LICENSE">MIT license</a> · <a href="CHANGELOG.md">Changelog</a>
</p>
