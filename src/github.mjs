const USER_GRAPHQL_QUERY = `
query($login: String!) {
  user(login: $login) {
    databaseId
    login
    name
    avatarUrl
    bio
    location
    company
    followers { totalCount }
    following { totalCount }
    createdAt
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: STARGAZERS, direction: DESC }) {
      totalCount
      nodes {
        name
        description
        url
        stargazerCount
        forkCount
        primaryLanguage {
          name
          color
        }
        defaultBranchRef {
          target {
            ... on Commit {
              history {
                totalCount
              }
            }
          }
        }
      }
    }
  }
}
`;

const DEFAULT_LANG_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572A5',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Rust: '#dea584',
  Go: '#00ADD8',
  Java: '#b07219',
  'C++': '#f34b7d',
};

function computeLanguages(langCounts) {
  const total = [...langCounts.values()].reduce((sum, entry) => sum + entry.count, 0);
  if (total === 0) return [];
  return [...langCounts.entries()]
    .map(([name, { count, color }]) => ({
      name,
      percentage: Math.round((count / total) * 100),
      color,
    }))
    .sort((a, b) => b.percentage - a.percentage)
    .slice(0, 10);
}

async function fetchViaGraphQL(username, token) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'readme-aurora',
    },
    body: JSON.stringify({
      query: USER_GRAPHQL_QUERY,
      variables: { login: username },
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL HTTP ${res.status}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${json.errors.map((e) => e.message).join(', ')}`);
  }

  const raw = json.data?.user;
  if (!raw) {
    throw new Error(`GitHub user "${username}" not found.`);
  }

  const repos = raw.repositories.nodes ?? [];
  const langCounts = new Map();
  let totalStars = 0;
  let totalForks = 0;
  let totalCommits = 0;

  for (const repo of repos) {
    totalStars += repo.stargazerCount ?? 0;
    totalForks += repo.forkCount ?? 0;
    totalCommits += repo.defaultBranchRef?.target?.history?.totalCount ?? 0;
    if (repo.primaryLanguage) {
      const { name, color } = repo.primaryLanguage;
      const prev = langCounts.get(name);
      langCounts.set(name, {
        count: (prev?.count ?? 0) + 1,
        color: color || DEFAULT_LANG_COLORS[name] || '#a78bfa',
      });
    }
  }

  return {
    user: {
      id: raw.databaseId,
      login: raw.login,
      name: raw.name || raw.login,
      noreplyEmail: `${raw.databaseId}+${raw.login}@users.noreply.github.com`,
      avatarUrl: raw.avatarUrl,
      bio: raw.bio,
      location: raw.location,
      company: raw.company,
      followers: raw.followers.totalCount,
      following: raw.following.totalCount,
      createdAt: raw.createdAt,
    },
    stats: {
      totalRepos: raw.repositories.totalCount,
      totalStars,
      totalForks,
      totalCommits,
    },
    languages: computeLanguages(langCounts),
    repos: repos.slice(0, 10).map((r) => ({
      name: r.name,
      description: r.description,
      url: r.url,
      stars: r.stargazerCount,
      forks: r.forkCount,
      language: r.primaryLanguage?.name ?? null,
    })),
  };
}

async function fetchRepoCommitCount(owner, repoName, headers) {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repoName}/commits?per_page=100`,
    { headers },
  );
  if (!res.ok) return 0;

  const link = res.headers.get('link');
  if (link) {
    const lastMatch = link.match(/<[^>]*[?&]page=(\d+)[^>]*>;\s*rel="last"/);
    if (lastMatch) {
      const lastPage = parseInt(lastMatch[1], 10);
      if (lastPage > 1) {
        const lastRes = await fetch(
          `https://api.github.com/repos/${owner}/${repoName}/commits?per_page=100&page=${lastPage}`,
          { headers },
        );
        const lastItems = lastRes.ok ? await lastRes.json() : [];
        return (lastPage - 1) * 100 + (Array.isArray(lastItems) ? lastItems.length : 0);
      }
    }
  }

  const items = await res.json();
  return Array.isArray(items) ? items.length : 0;
}

async function fetchViaPublicREST(username) {
  const headers = { 'User-Agent': 'readme-aurora' };
  const userRes = await fetch(`https://api.github.com/users/${username}`, { headers });
  if (!userRes.ok) {
    throw new Error(`GitHub REST user HTTP ${userRes.status}`);
  }
  const user = await userRes.json();

  const reposRes = await fetch(
    `https://api.github.com/users/${username}/repos?per_page=100&type=owner`,
    { headers },
  );
  const allRepos = reposRes.ok ? await reposRes.json() : [];
  const ownedRepos = Array.isArray(allRepos) ? allRepos.filter((r) => !r.fork) : [];

  const langCounts = new Map();
  let totalStars = 0;
  let totalForks = 0;
  let totalCommits = 0;

  for (const repo of ownedRepos) {
    totalStars += repo.stargazers_count ?? 0;
    totalForks += repo.forks_count ?? 0;
    if (repo.language) {
      const prev = langCounts.get(repo.language);
      langCounts.set(repo.language, {
        count: (prev?.count ?? 0) + 1,
        color: DEFAULT_LANG_COLORS[repo.language] || '#a78bfa',
      });
    }
    totalCommits += await fetchRepoCommitCount(username, repo.name, headers);
  }

  return {
    user: {
      id: user.id,
      login: user.login,
      name: user.name || user.login,
      noreplyEmail: `${user.id}+${user.login}@users.noreply.github.com`,
      avatarUrl: user.avatar_url,
      bio: user.bio,
      location: user.location,
      company: user.company,
      followers: user.followers,
      following: user.following,
      createdAt: user.created_at,
    },
    stats: {
      totalRepos: ownedRepos.length,
      totalStars,
      totalForks,
      totalCommits,
    },
    languages: computeLanguages(langCounts),
    repos: ownedRepos.slice(0, 10).map((r) => ({
      name: r.name,
      description: r.description,
      url: r.html_url,
      stars: r.stargazers_count,
      forks: r.forks_count,
      language: r.language ?? null,
    })),
  };
}

export function createFallbackGitHubData(username) {
  return {
    user: {
      id: 0,
      login: username,
      name: username,
      noreplyEmail: `${username}@users.noreply.github.com`,
      avatarUrl: `https://github.com/${username}.png`,
      bio: 'Developer',
      location: null,
      company: null,
      followers: 0,
      following: 0,
      createdAt: new Date().toISOString(),
    },
    stats: {
      totalRepos: 0,
      totalStars: 0,
      totalForks: 0,
      totalCommits: 0,
    },
    languages: [],
    repos: [],
  };
}

export async function fetchGitHubData(username, token) {
  if (token) {
    try {
      return await fetchViaGraphQL(username, token);
    } catch (err) {
      console.warn(`  Warning: GraphQL failed (${err.message}), trying public REST API...`);
    }
  }

  try {
    return await fetchViaPublicREST(username);
  } catch (err) {
    console.warn(`  Warning: Public REST API failed (${err.message}), using fallback data.`);
    return createFallbackGitHubData(username);
  }
}
