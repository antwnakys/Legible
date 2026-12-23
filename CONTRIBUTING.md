# Contributing

Thanks for helping. You don't need to write code: telling us that [your platform isn't supported](https://github.com/antwnakys/Legible/issues/new?template=platform.yml), or that an install step is out of date, is one of the most useful things you can do.

## The rules that don't change

1. Legible never changes a website. It only reads, and gives the person files.
2. AI tools and people get the same facts. No cloaking, hidden text or keyword stuffing.
3. Nothing is invented. If a fact isn't on the site, the field stays empty.
4. No promises that an AI tool will recommend anyone.
5. No accounts, tracking or analytics. The app contacts the person's own site and, only if they choose, their own AI provider.

## Set up

You need [Node.js](https://nodejs.org) 20 or newer. For the desktop app you also need [Rust and Tauri's system packages](https://v2.tauri.app/start/prerequisites/). On Linux, add `libdbus-1-dev`.

```bash
npm install
```

```bash
npm run check
```

| Command | What it does |
|---|---|
| `npm run check` | Type check and all tests |
| `npm run demo` | The app in your browser at `localhost:1420`, with a made-up café. No Rust needed |
| `npm run app` | The real desktop app |
| `npm run build:cli` | The command-line version, in `packages/cli/dist` |
| `npm run example` | Rebuilds `examples/cafe` |
| `node scripts/images/screenshots.mjs`, `render.mjs`, `record.mjs` | Remake the README pictures. Run `npm run demo` in another terminal first; needs Playwright and ffmpeg |

## Where things are

| Folder | What's in it |
|---|---|
| `packages/core/src` | Everything that thinks: crawler, health check, facts, files, robots.txt merge. No network or disk access of its own |
| `packages/core/src/platforms` | One file per platform: how to recognise it, and the install steps |
| `packages/core/test/fixtures` | Made-up websites used in the tests |
| `packages/cli` | The command line |
| `apps/desktop/src` | The five screens |
| `apps/desktop/src-tauri` | The Rust shell: web requests, saving, keychain, AI calls |

## Add a platform

1. Copy a file in `packages/core/src/platforms`, such as `webflow.ts`.
2. Fill in how to recognise it (a header, a generator tag, an address in the page) and the steps. Link the platform's own help page.
3. Be honest. If the platform doesn't allow something, say so and give the closest option.
4. Add it to the list in `platforms/index.ts` and to the "recognises" test in `packages/core/test/facts.test.ts`.

## Fix a wrong or missing fact

Add a small made-up page to the fixtures that shows the problem, add a test, then change `facts.ts`. Please don't use a real business's site or details.

## Make a release

1. Change the version in `apps/desktop/src-tauri/tauri.conf.json`, `apps/desktop/src-tauri/Cargo.toml`, `packages/cli/package.json`, and `VERSION` in `packages/cli/src/run.ts`.
2. Add the changes to `CHANGELOG.md` and merge to `main`.
3. On GitHub: **Actions**, **Release**, **Run workflow**. After about 15 minutes there's a draft under **Releases**.
4. Try the files, then press **Publish release**.
5. For the command line: `npm run build:cli`, then `npm publish -w legible-ai`.
