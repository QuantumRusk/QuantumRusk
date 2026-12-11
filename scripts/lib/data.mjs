// scripts/lib/data.mjs
export async function fetchGitHubProfile(username, token) {
  const query = `
    query ($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
        repositories(first: 20, ownerAffiliations: OWNER, orderBy: {field: STARGAZERS, direction: DESC}, isFork: false) {
          nodes {
            name
            description
            url
            stargazerCount
            primaryLanguage { name color }
            languages(first: 6, orderBy: {field: SIZE, direction: DESC}) {
              edges {
                size
                node { name color }
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query, variables: { login: username } }),
  });

  if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
  const { data, errors } = await res.json();
  if (errors) throw new Error(JSON.stringify(errors));

  const weeks = data.user.contributionsCollection.contributionCalendar.weeks;
  const days = weeks.flatMap((w) => w.contributionDays);

  // Compute streaks from daily array
  let longestStreak = 0, running = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      running++;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 0;
    }
  }
  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) currentStreak++;
    else break;
  }

  // Aggregate language percentages across owned repos
  const langTotals = {};
  for (const repo of data.user.repositories.nodes) {
    for (const edge of repo.languages.edges) {
      const { name, color } = edge.node;
      if (!langTotals[name]) langTotals[name] = { name, color, size: 0 };
      langTotals[name].size += edge.size;
    }
  }
  const totalBytes = Object.values(langTotals).reduce((s, l) => s + l.size, 0) || 1;
  const languages = Object.values(langTotals)
    .sort((a, b) => b.size - a.size)
    .slice(0, 5)
    .map((l) => ({
      name: l.name,
      color: l.color || "#3178c6",
      percentage: Math.round((l.size / totalBytes) * 100),
    }));

  return {
    totalCommits: data.user.contributionsCollection.contributionCalendar.totalContributions,
    weeks,               // 52 weeks -> City Lights Hero buildings
    last26Weeks: weeks.slice(-26), // -> Power Grid
    currentStreak,
    longestStreak,
    languages,           // -> Floors Built towers
    repos: data.user.repositories.nodes,
  };
}