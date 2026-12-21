# Contributing to README Aurora

A good first change solves a specific problem for someone using a README. A short reproduction, input block, or expected preview makes it easier to review.

## Local checks

Use Node.js 20 or later. Run these commands from the project root.

```sh
npm ci
npm test
node bin/cli.mjs build
git diff --check
```

Edit `README.source.md` and regenerate `README.md` with the build command. Only build JSX from a source you trust because the CLI executes the expressions in the file.

For a parser change, include a failing input and expected Markdown in `test/markdown.test.mjs`. For profile metrics, mock HTTP responses in `test/progress.test.mjs` so the tests run offline.

## Card Studio

Open `studio.html` directly in a browser. Keep artwork self-contained. Use the palette colors and leave space on the left for longer names. Check keyboard controls, mobile layout and the downloaded SVG with animation turned on and off.

To run the optional browser checks, install Playwright locally. If Chromium is already installed, set `CHROMIUM_PATH` to its executable and skip the browser download.

```sh
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node scripts/check-studio.cjs
```

## Working together

Agree on one change and its acceptance test. One person can reproduce the problem and write a test while the other implements the fix. Review the result together. For commits written together, follow [GitHub’s co-author instructions](https://docs.github.com/en/pull-requests/committing-changes-to-your-project/creating-and-editing-commits/creating-a-commit-with-multiple-authors) with each contributor’s consent.

Open a focused PR with the problem, the change and the checks you ran. Include before and after examples for visual changes.
