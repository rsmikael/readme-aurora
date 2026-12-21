import test from 'node:test';
import assert from 'node:assert/strict';
import { progress, publicCounts, markdownReport, svgReport, runProgress } from '../src/progress.mjs';

test('looks through all pages for a single high-star original repository', async () => {
  const requests = [];
  const responses = [
    Response.json({ total_count: 1400, incomplete_results: false }),
    Response.json([{ fork: true, stargazers_count: 12000 }, { name: 'a', stargazers_count: 15 }],
      { headers: { link: '<https://api.github.com/users/octocat/repos?page=2>; rel="next"' } }),
    Response.json([{ name: 'b', stargazers_count: 19 }, { name: 'private', private: true, stargazers_count: 400 }]),
  ];
  const result = await publicCounts('octocat', async (url, init) => {
    requests.push(new URL(url));
    assert.equal(init.headers.Authorization, undefined);
    return responses.shift();
  });
  assert.equal(requests[0].searchParams.get('q'), 'is:pr is:merged author:octocat');
  assert.equal(requests[2].searchParams.get('page'), '2');
  assert.deepEqual(result, { merged: 1400, stars: 19, repository: 'b' });
});

test('quota errors and incomplete search results do not become a false zero', async () => {
  await assert.rejects(publicCounts('octocat', () => new Response('', {status: 403})), /403/);
  await assert.rejects(publicCounts('octocat', () => Response.json({incomplete_results: true})), /Incomplete/);
});

test('distinguishes missing manual counts from zero and avoids claiming badges', () => {
  const data = progress('octocat', { merged: 2, stars: 0, answers: 0 });
  const [pull, stars, pair, brain] = data.rows;
  assert.equal(pull.tier, 'Base');
  assert.deepEqual(pull.next, { name: 'Bronze', target: 16 });
  assert.equal(stars.remaining, 4096);
  assert.equal(pair.remaining, null);
  assert.equal(brain.remaining, 32);
  assert.match(markdownReport(data), /Unverified/);
  assert.match(svgReport(data), /aria-labelledby/);
  assert.doesNotMatch(svgReport(data), /NaN|undefined/);
});

test('caps the remaining count at zero once all four targets are met', () => {
  const report = progress('octocat', { merged: 1100, stars: 4096, answers: 32, pairs: 48 });
  for (const row of report.rows) {
    assert.equal(row.tier, 'Gold');
    assert.equal(row.remaining, 0);
    assert.equal(row.next, null);
  }
});

test('rejects invalid usernames, negative or fractional counts and invalid formats before fetching', async () => {
  await assert.rejects(publicCounts('user/name'), /username/);
  assert.throws(() => progress('octocat', {merged: 0, stars: 10, pairs: -1}), /integer/);
  await assert.rejects(runProgress(['--answers', '1.1']), /whole number/);
  await assert.rejects(runProgress(['--format', 'xls']), /markdown/);
});

test('formats JSON, SVG and Markdown from the command using a public sample', async (t) => {
  t.mock.method(globalThis, 'fetch', async url => url.includes('search/issues') ?
    Response.json({ total_count: 7, incomplete_results: false }) : Response.json([]));
  const args = ['-g', 'octocat', '--answers', '8', '--pairs', '3'];
  assert.equal(JSON.parse(await runProgress([...args, '--format', 'json'])).rows[3].tier, 'Bronze');
  assert.match(await runProgress([...args, '--format', 'svg']), /^<svg/);
  assert.match(await runProgress(args), /7 merged PRs/);
});

test('report links to candidate discussions without treating comments as accepted answers', () => {
  const report = progress('test-user', { merged: 3, stars: 12, repository: 'test-repo' });
  const md = markdownReport(report);
  const [pulls, comments] = [...md.matchAll(/\]\((https:\/\/github\.com\/search\?[^)]+)\)/g)]
    .map(match => new URL(match[1]).searchParams);
  assert.equal(pulls.get('q'), 'is:pr is:merged author:test-user');
  assert.equal(comments.get('type'), 'discussions');
  assert.equal(comments.get('q'), 'is:discussion commenter:test-user');
  assert.doesNotMatch(md, /answered-by:/);
  assert.match(md, /Galaxy Brain \| — accepted answers \| Unverified/);
  assert.match(md, /only replies marked as the answer/);
});
