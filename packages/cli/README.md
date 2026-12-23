# legible-ai

The command-line version of [Legible](https://github.com/antwnakys/Legible). It reads your website, tells you what AI tools can and can't read, and writes the files that help: a plain facts page, `llms.txt`, and your `robots.txt` with every existing rule kept.

```
npx legible-ai mycafe.com            # health check + files in ./legible-files
npx legible-ai mycafe.com --check    # health check only
```

Open `legible-files/facts.json`, correct anything that's wrong, then run it again with `--facts legible-files/facts.json`.

Run `npx legible-ai --help` for every option. It needs Node.js 20 or newer. There is no tracking, and it only contacts the website you name.

MIT license. Made by Antonis Sigalas.
