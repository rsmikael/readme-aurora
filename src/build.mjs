import { appendFile, mkdir, readdir, unlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { parseMeta, parseSource } from './parser.mjs';
import { createElement, renderBlock } from './renderer.mjs';
import { loadFonts } from './fonts.mjs';
import { fetchGitHubData } from './github.mjs';
import { makeSocialMediaButton } from './components/SocialMediaButton.mjs';

export async function buildReadme(options = {}) {
  const sourcePath = resolve(options.source ?? 'README.source.md');
  const outputPath = resolve(options.output ?? 'README.md');
  const assetsDir = resolve(options.assets ?? '.github/assets');
  const basePath = dirname(sourcePath);

  console.log('\n  readme-aurora\n');
  console.log(`  Source:  ${sourcePath}`);
  console.log(`  Output:  ${outputPath}`);
  console.log(`  Assets:  ${assetsDir}`);

  const { blocks, relAssets, markdown: initialMarkdown } = await parseSource(
    sourcePath,
    assetsDir,
    outputPath,
  );
  let markdown = initialMarkdown;

  await mkdir(assetsDir, { recursive: true });

  let github = null;
  const githubUser = options.githubUser;
  const githubToken = options.githubToken ?? process.env.GITHUB_TOKEN;

  if (githubUser) {
    console.log(`\n  GitHub:  @${githubUser}`);
    github = await fetchGitHubData(githubUser, githubToken);
    console.log(
      `  Data:    ${github.user.name} (${github.stats.totalRepos} repos, ${github.stats.totalStars} stars, ${github.stats.totalCommits} commits)`,
    );

    // Export resolved owner identity for GitHub Actions commit step
    if (process.env.GITHUB_OUTPUT) {
      await appendFile(
        process.env.GITHUB_OUTPUT,
        `git_name=${github.user.name}\ngit_email=${github.user.noreplyEmail}\n`,
      );
    }
  }

  if (blocks.length === 0) {
    console.log('\n  No aurora blocks found.');
  } else {
    const fonts = await loadFonts();
    console.log(`  Fonts:   Loaded ${fonts.length} Inter weight(s)`);
    console.log(`\n  Rendering ${blocks.length} block(s)...\n`);

    const context = {
      github,
      SocialMediaButton: makeSocialMediaButton(createElement, basePath),
    };

    const writtenFiles = [];
    const inlineFilesMap = new Map();

    for (const block of blocks) {
      const svg = await renderBlock(block, fonts, context, basePath);
      const hash = createHash('sha256').update(svg).digest('hex').slice(0, 8);
      const filename = `aurora-card-${block.index}-${hash}.svg`;
      await writeFile(resolve(assetsDir, filename), svg, 'utf-8');
      writtenFiles.push(filename);

      const metaOpts = parseMeta(block.meta);
      if (metaOpts.inline) {
        inlineFilesMap.set(block.index, filename);
      } else {
        markdown = markdown.replaceAll(`aurora-card-${block.index}.svg`, filename);
      }

      console.log(`    [${block.index}] -> ${filename}`);
    }

    if (inlineFilesMap.size > 0) {
      markdown = markdown.replace(/((?:<!-- __AURORA_INLINE_\d+__ -->)+)/g, (groupStr) => {
        const indices = [];
        let m;
        const regex = /<!-- __AURORA_INLINE_(\d+)__ -->/g;
        while ((m = regex.exec(groupStr)) !== null) {
          indices.push(parseInt(m[1], 10));
        }

        const parts = [];
        let groupAlign;
        for (const idx of indices) {
          const block = blocks.find((b) => b.index === idx);
          if (!block) continue;
          const metaOpts = parseMeta(block.meta);
          if (metaOpts.align && !groupAlign) groupAlign = metaOpts.align;
          const filename = inlineFilesMap.get(idx);
          if (!filename) continue;
          const img = `<img src="${relAssets}/${filename}" width="${metaOpts.width}" height="${metaOpts.height}" />`;
          parts.push(metaOpts.link ? `<a href="${metaOpts.link}">${img}</a>` : img);
        }

        const joined = parts.join('&nbsp;');
        return groupAlign ? `<p align="${groupAlign}">\n${joined}\n</p>` : joined;
      });
    }

    // Remove stale generated SVGs from previous builds
    const existing = await readdir(assetsDir);
    const stalePattern = /^(?:aurora-card-\d+(-[\w]+)?\.svg|readme-aura-component-\d+(-[\w]+)?\.svg)$/;
    for (const name of existing) {
      if (stalePattern.test(name) && !writtenFiles.includes(name)) {
        await unlink(resolve(assetsDir, name));
      }
    }
  }

  await writeFile(outputPath, markdown, 'utf-8');
  console.log(`\n  Generated: ${outputPath}\n`);
}
