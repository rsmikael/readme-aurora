```aurora width=860 height=200
<div style={{
  width: '100%', height: '100%', background: '#08080c',
  display: 'flex', flexDirection: 'column', justifyContent: 'center',
  fontFamily: 'Inter', position: 'relative', overflow: 'hidden',
  borderRadius: 16, border: '1px solid rgba(110,80,220,0.22)',
  padding: '0 48px', gap: 10
}}>
  <style>
    {`
      @keyframes drift-a {
        0%, 100% { transform: translateX(0px); opacity: 0.85; }
        50% { transform: translateX(280px); opacity: 1; }
      }
      @keyframes drift-b {
        0%, 100% { transform: translateX(0px); opacity: 0.7; }
        50% { transform: translateX(-220px); opacity: 1; }
      }
      @keyframes drift-c {
        0%, 100% { transform: translateX(0px); opacity: 0.8; }
        50% { transform: translateX(180px); opacity: 0.55; }
      }
      #aurora-1 { animation: drift-a 9s ease-in-out infinite; }
      #aurora-2 { animation: drift-b 12s ease-in-out infinite; }
      #aurora-3 { animation: drift-c 10s ease-in-out infinite; }
    `}
  </style>

  <svg width="860" height="200" style={{ position: 'absolute', top: 0, left: 0 }}>
    <defs>
      <radialGradient id="ag1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgba(120,30,225,0.75)" />
        <stop offset="45%" stopColor="rgba(90,20,190,0.32)" />
        <stop offset="70%" stopColor="rgba(90,20,190,0)" />
      </radialGradient>
      <radialGradient id="ag2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgba(45,80,255,0.62)" />
        <stop offset="45%" stopColor="rgba(30,55,210,0.25)" />
        <stop offset="70%" stopColor="rgba(30,55,210,0)" />
      </radialGradient>
      <radialGradient id="ag3" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="rgba(0,180,245,0.42)" />
        <stop offset="70%" stopColor="rgba(0,180,245,0)" />
      </radialGradient>
    </defs>
    <ellipse id="aurora-1" cx="180" cy="220" rx="280" ry="180" fill="url(#ag1)" />
    <ellipse id="aurora-2" cx="560" cy="230" rx="260" ry="170" fill="url(#ag2)" />
    <ellipse id="aurora-3" cx="420" cy="235" rx="200" ry="140" fill="url(#ag3)" />
  </svg>

  <div style={{ display: 'flex', fontSize: 40, fontWeight: 800, color: '#ffffff', letterSpacing: '-1.2px', lineHeight: 1 }}>
    readme-aurora
  </div>
  <div style={{ display: 'flex', fontSize: 15, color: 'rgba(185,170,255,0.85)', fontWeight: 400 }}>
    Animated JSX-to-SVG engine for dynamic GitHub profile &amp; project READMEs
  </div>
  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
    {['Node.js', 'Satori', 'JSX', 'GitHub Actions'].map(function(tag) {
      return (
        <div key={tag} style={{
          display: 'flex', padding: '4px 12px', borderRadius: 20,
          background: 'rgba(80,40,220,0.2)', border: '1px solid rgba(110,80,245,0.35)',
          color: 'rgba(210,200,255,0.9)', fontSize: 12, fontWeight: 600,
        }}>{tag}</div>
      );
    })}
  </div>
</div>
```

Write **React/JSX** components with CSS/SMIL animations inside `README.source.md` and compile them into static, GitHub-compatible SVG cards with live GitHub profile statistics.

## Design a card without installing anything

[Download Card Studio](https://github.com/rsmikael/readme-aurora/raw/refs/heads/main/studio.html) and open the HTML file in your browser. You can also open [studio.html](./studio.html) from a local checkout. No account, build step or network connection is needed.

1. Enter your name and GitHub username. Open **Templates** to try Mahasiswa, Frontend, Data science or Open source. Edit the headline and reorder the skills by dragging them or using the arrow buttons.
2. Pick a design and palette. The optional animation respects reduced motion.
3. Download `aurora.svg` next to your README and choose **Copy Markdown**. Paste the line into your README or `README.source.md` and commit both files.

| Default card | Mahasiswa template |
| --- | --- |
| ![Default profile card with violet and teal waves](./examples/aurora.svg) | ![Student profile in Indonesian with a green mountain design](./examples/mahasiswa.svg) |

### Share a template with a teammate

In **Templates**, choose **Save current template** to download editable JSON. Share that file with a teammate, who can load it through **Templates → Open JSON**. Opening a template replaces the headline, skills, design, palette and motion setting. Save your current template first if you want to keep it.

The JSON leaves out the display name and GitHub username. Check the headline and skills for personal information before sharing. The SVG includes the visible profile details.

**Coba dalam bahasa Indonesia.** Buka **Templates** dan pilih **Mahasiswa**. Sesuaikan nama, username, deskripsi, dan keahlianmu. Untuk berbagi desain dengan teman sekelas, pilih **Save current template**. Lihat [contoh file JSON](./examples/mahasiswa.json).

## Features

- **JSX to SVG at build time** — Powered by [Satori](https://github.com/vercel/satori) & [Sucrase](https://github.com/alangpierce/sucrase), no headless browser required.
- **CSS & SMIL SVG animations** — Supports `@keyframes` inside `<style>` tags and `<animateTransform>` on SVG gradients.
- **Built-in `SocialMediaButton`** — Animated neon pill buttons with automatic local SVG/PNG icon bundling.
- **Live GitHub stats** — Uses GitHub GraphQL API when `GITHUB_TOKEN` is set, and automatically falls back to the public GitHub REST API for local previews.
- **Clean owner commit attribution** — Auto-commits under the repository owner's GitHub noreply identity instead of `github-actions[bot]`.

## Usage with GitHub Actions

Create `.github/workflows/readme-aurora.yml` in your repository:

```yaml
name: Update README

on:
  push:
    branches: [main]
    paths:
      - 'README.source.md'
      - 'icons/**'
      - '.github/workflows/readme-aurora.yml'
  schedule:
    - cron: '0 6 * * *'
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - name: Generate README
        uses: rsmikael/readme-aurora@main
        with:
          source: README.source.md
          output: README.md
          assets_dir: .github/assets
```

## Local CLI

```bash
npm install
node bin/cli.mjs build \
  --source README.source.md \
  --output README.md \
  --assets .github/assets \
  --github-user rsmikael
```

The Action uses the repository owner by default. Set `github_user` only if you need another profile. Use `npm test` to run the local test suite.

## Track public milestones

Run this command from the project folder with Node.js 20 or later. Replace `octocat` with your own username.

```sh
node bin/cli.mjs progress -g octocat
node bin/cli.mjs progress -g octocat --format svg > milestones.svg
```

Add `![Public activity estimates](./milestones.svg)` to your profile to share a snapshot. Run the command again to refresh it. Use `--format json` for a structured report.

- Pull Shark uses the number of merged public PRs you authored.
- Starstruck uses the highest star count on one public, non-fork repository you own.
- For Pair Extraordinaire and Galaxy Brain, supply verified counts with `--pairs` and `--answers`. They stay unverified when omitted. In GitHub search, select **Discussions** and enter `is:discussion commenter:YOUR_LOGIN` to find candidate threads. Open each thread and check whether your reply is marked as the answer. Only enter the verified count. A comment alone does not count, and empty search results may miss private activity.

The command reads the public GitHub API without a token. Missing private activity, repository transfers and API indexing delays can affect counts. [Community estimates](https://github.com/Schweinepriester/github-profile-achievements#tiers) give you targets. [GitHub](https://docs.github.com/en/account-and-profile/reference/profile-reference#earning-achievements) determines badge eligibility.

## Block Parameters

| Parameter | Default | Description |
|-----------|---------|-------------|
| `width` | `860` | Rendered SVG width in pixels |
| `height` | `200` | Rendered SVG height in pixels |
| `alt` | `aurora-card-N` | Accessible image label, for example `alt="Weekly activity"` |
| `link` | — | Wraps the rendered SVG in a clickable `<a>` tag |
| `inline` | — | Emits an inline `<img>` and merges consecutive inline blocks onto one line |
| `align` | — | Wraps an inline group in `<p align="center|left|right">` |

## Contributing

See the [local checks and collaboration guide](./CONTRIBUTING.md) to test a change or build a new design with a teammate.

## License

MIT © [Raesya Satria Mikaelana](https://github.com/rsmikael)
