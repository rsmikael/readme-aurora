// Community observations, not official badge status. See the README for provenance.
const goals = [
  ['Pull Shark', 'merged PRs', [2, 16, 128, 1024]],
  ['Starstruck', 'stars on one repo', [16, 128, 512, 4096]],
  ['Pair Extraordinaire', 'co-authored PRs', [1, 10, 24, 48]],
  ['Galaxy Brain', 'accepted answers', [2, 8, 16, 32]],
];
const tiers = ['Base', 'Bronze', 'Silver', 'Gold'];

function count(value) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error('Expected a non-negative integer.');
  return value;
}

function validateLogin(login) {
  if (typeof login !== 'string' || !/^[a-z0-9](?:[a-z0-9-]{0,37}[a-z0-9])?$/i.test(login)) {
    throw new Error('Provide a GitHub username with --github-user.');
  }
}

export async function publicCounts(login, request = fetch) {
  validateLogin(login);
  async function get(path) {
    const response = await request('https://api.github.com' + path, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'readme-aurora' },
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new Error('Public GitHub request failed (HTTP ' + response.status + ').');
    return response;
  }

  const query = new URLSearchParams({ q: 'is:pr is:merged author:' + login, per_page: '1' });
  const search = await (await get('/search/issues?' + query)).json();
  if (search.incomplete_results !== false) throw new Error('Incomplete PR search. Try again later.');

  let stars = 0;
  let repository = null;
  for (let page = 1; ; page++) {
    const res = await get('/users/' + login + '/repos?type=owner&per_page=100&page=' + page);
    const repos = await res.json();
    if (!Array.isArray(repos)) throw new Error('Unexpected repository response.');
    for (const repo of repos) {
      if (repo.fork || repo.private) continue;
      if (count(repo.stargazers_count) > stars) {
        stars = repo.stargazers_count;
        repository = repo.name;
      }
    }
    if (!/rel="next"/.test(res.headers.get('link') ?? '')) break;
  }
  return { merged: count(search.total_count), stars, repository };
}

export function progress(login, { merged, stars, repository = null, pairs, answers }) {
  validateLogin(login);
  const values = [count(merged), count(stars), pairs == null ? null : count(pairs), answers == null ? null : count(answers)];
  const rows = goals.map(([name, unit, levels], index) => {
    const value = values[index];
    const nextIndex = value === null ? 0 : levels.findIndex(n => n > value);
    const goal = levels.at(-1);
    return {
      name, unit, value, source: index < 2 ? 'Public' : 'Manual',
      tier: value === null ? null : nextIndex === -1 ? 'Gold' : tiers[nextIndex - 1] ?? 'Unranked',
      next: nextIndex === -1 ? null : { name: tiers[nextIndex], target: levels[nextIndex] },
      goal, remaining: value === null ? null : Math.max(0, goal - value),
    };
  });
  return { login, repository, rows };
}

function nextLabel(row) {
  if (row.value === null) return 'Unverified';
  return row.next ? row.next.name + ' at ' + row.next.target : 'Gold target met';
}

export function markdownReport({ login, repository, rows }) {
  validateLogin(login);
  const discussions = new URLSearchParams({ q: 'is:discussion commenter:' + login, type: 'discussions' });
  const pulls = new URLSearchParams({ q: 'is:pr is:merged author:' + login, type: 'pullrequests' });
  return [
    '### @' + login + ' · Achievement estimates',
    '',
    '| Milestone | Count | Next | To Gold |',
    '| --- | --- | --- | --- |',
    ...rows.map(row => '| ' + row.name + ' | ' + (row.value ?? '—') + ' ' + row.unit +
      ' | ' + nextLabel(row) + ' | ' + (row.remaining ?? '—') + ' |'),
    '',
    ...(repository ? ['Highest public star count on `' + repository + '`.', ''] : []),
    '[Merged PRs](https://github.com/search?' + pulls + ') and stars use public data.',
    'Co-authorship and accepted answers are manual. [Review discussion comments](https://github.com/search?' +
      discussions + ') and count only replies marked as the answer. GitHub awards badges separately.',
  ].join('\n').trimEnd() + '\n';
}

export function svgReport({ login, rows }) {
  validateLogin(login);
  const lines = rows.map((r, i) => {
    const y = 101 + i * 61;
    const w = r.value === null ? 0 : Math.round(214 * Math.min(1, r.value / (r.next?.target ?? r.goal)));
    return `<g transform="translate(32 ${y})">
      <text class="name">${r.name}</text>
      <text class="note" y="21">${r.unit} · ${r.source}</text>
      <rect x="253" y="1" width="214" height="8" rx="4" fill="#2a3447"/>
      <rect x="253" y="1" width="${w}" height="8" rx="4" fill="${i % 2 ? '#b8a2ff' : '#70e5cf'}"/>
      <text x="496" y="10">${r.value ?? '—'}</text>
      <text x="572" y="10">${nextLabel(r)}</text>
      <text x="795" y="10" text-anchor="end">${r.remaining ?? '—'}</text>
    </g>`;
  }).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="860" height="365" viewBox="0 0 860 365" role="img" aria-labelledby="title desc">
    <title id="title">Achievement estimates for @${login}</title>
    <desc id="desc">${rows.map(r => r.name + ' ' + (r.value ?? 'unverified') + ' of ' + r.goal).join(', ')}</desc>
    <style>text{font:15px system-ui,sans-serif;fill:#e9edf5}.note{font-size:13px;fill:#abb9ce}.name{font-size:17px;font-weight:650}</style>
    <rect width="860" height="365" rx="18" fill="#101622"/>
    <text x="32" y="38" class="name">@${login}</text>
    <text x="827" y="38" class="note" text-anchor="end">README AURORA / ESTIMATES</text>
    <path d="M32 55H827 M32 316H827" stroke="#2d3748"/>
    <g class="note"><text x="32" y="76" class="note">MILESTONE</text><text x="285" y="76" class="note">TOWARD NEXT TARGET</text>
    <text x="528" y="76" class="note">COUNT</text><text x="604" y="76" class="note">NEXT</text><text x="827" y="76" text-anchor="end" class="note">TO GOLD</text></g>
    ${lines}
    <text x="32" y="344" class="note">Based on public activity and optional manual counts. Only GitHub confirms a badge.</text>
  </svg>\n`;
}

export async function runProgress(argv) {
  const opts = { '--format': 'markdown' };
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i] === '-g' ? '--github-user' : argv[i];
    const value = argv[i + 1];
    if (!['--github-user', '--format', '--pairs', '--answers'].includes(key) || !value || value.startsWith('--')) {
      throw new Error('Expected --github-user, --format, --pairs or --answers followed by a value.');
    }
    opts[key] = value;
  }
  const format = opts['--format'];
  if (!['markdown', 'svg', 'json'].includes(format)) throw new Error('Choose markdown, svg or json.');
  const manual = (key) => {
    if (opts[key] === undefined) return null;
    if (!/^\d+$/.test(opts[key])) throw new Error('Expected a whole number for ' + key);
    return count(Number(opts[key]));
  };
  const login = opts['--github-user'] ?? '';
  const pairs = manual('--pairs');
  const answers = manual('--answers');
  const report = progress(login, { ...await publicCounts(login), pairs, answers });
  return format === 'svg' ? svgReport(report) :
    format === 'json' ? JSON.stringify(report, null, 2) + '\n' : markdownReport(report);
}
