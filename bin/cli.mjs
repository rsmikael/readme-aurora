#!/usr/bin/env node
import { runProgress } from '../src/progress.mjs';

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if ((arg === '-s' || arg === '--source') && argv[i + 1]) {
      opts.source = argv[++i];
    } else if ((arg === '-o' || arg === '--output') && argv[i + 1]) {
      opts.output = argv[++i];
    } else if ((arg === '-a' || arg === '--assets') && argv[i + 1]) {
      opts.assets = argv[++i];
    } else if ((arg === '-g' || arg === '--github-user') && argv[i + 1]) {
      opts.githubUser = argv[++i];
    } else if ((arg === '-t' || arg === '--github-token') && argv[i + 1]) {
      opts.githubToken = argv[++i];
    } else if (arg === '-h' || arg === '--help') {
      opts.help = true;
    }
  }
  return opts;
}

const args = process.argv.slice(2);
const command = args[0] && !args[0].startsWith('-') ? args[0] : 'build';
const opts = parseArgs(command === args[0] ? args.slice(1) : args);

if (opts.help || !['build', 'progress'].includes(command)) {
  console.log(`
Usage: readme-aurora build [options]
       readme-aurora progress --github-user <login> [--format markdown|json|svg]
                              [--pairs <count>] [--answers <count>]

Options:
  -s, --source <path>        Source markdown file (default: README.source.md)
  -o, --output <path>        Output README file (default: README.md)
  -a, --assets <dir>         Generated SVG directory (default: .github/assets)
  -g, --github-user <user>   GitHub username for live stats
  -t, --github-token <tok>   GitHub API token (optional, falls back to public REST API)
  -h, --help                 Show this help message
`);
  process.exit(opts.help ? 0 : 1);
}

try {
  if (command === 'progress') {
    process.stdout.write(await runProgress(args.slice(1)));
  } else {
    const { buildReadme } = await import('../src/build.mjs');
    await buildReadme(opts);
  }
} catch (err) {
  console.error(`\n  Error: ${err.message}\n`);
  process.exit(1);
}
