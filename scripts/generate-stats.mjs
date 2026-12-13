import { writeFile } from 'node:fs/promises';

const headers = { Accept: 'application/vnd.github+json' };
if (process.env.GITHUB_TOKEN) headers.Authorization = 'Bearer ' + process.env.GITHUB_TOKEN;

const repos = new Map();
for (let page = 1; ; page++) {
  const url = 'https://api.github.com/users/imronet/repos?type=owner&sort=full_name&per_page=100&page=' + page;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(30000) });
  if (!response.ok) throw new Error('GitHub returned ' + response.status);
  const batch = await response.json();
  for (const repo of batch) {
    if (!repo.private && !repo.fork && repo.owner.login.toLowerCase() === 'imronet') {
      repos.set(repo.id, repo);
    }
  }
  if (batch.length < 100) break;
}

let stars = 0;
const counts = new Map();
for (const { language, stargazers_count } of repos.values()) {
  stars += stargazers_count;
  if (language) counts.set(language, (counts.get(language) ?? 0) + 1);
}
const top = [...counts].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1)).slice(0, 4);
const updated = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC';

function row([name, count], index) {
  const y = 129 + index * 31;
  const label = name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const fit = name.length > 16 ? ' textLength="198" lengthAdjust="spacingAndGlyphs"' : '';
  return `  <text x="24" y="${y}"${fit}>${label}</text>
  <path stroke="#FF5A3A" stroke-width="9" d="M240 ${y - 7}h${Math.round(272 * count / top[0][1])}"/>
  <text x="576" y="${y}" text-anchor="end">${count}</text>`;
}

for (const [theme, bg, line, ink, meta] of [
  ['dark', '#0D0D0D', '#262626', '#EDE9DD', '#8E8C84'],
  ['light', '#F6F4EE', '#D8D4CA', '#191917', '#615F58'],
]) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 286" width="600" height="286" font-family="monospace" font-size="20" fill="${ink}">
  <title>Public repositories excluding forks, stars and primary languages</title>
  <rect x="1" y="1" width="598" height="284" rx="12" fill="${bg}" stroke="${line}" stroke-width="2"/>
  <path stroke="${line}" d="M0 64H600M300 0V64M0 238H600"/>
  <text x="24" y="40">PUBLIC REPOS</text>
  <text x="274" y="43" text-anchor="end" font-size="32" font-weight="bold">${repos.size}</text>
  <text x="324" y="40">TOTAL STARS</text>
  <text x="576" y="43" text-anchor="end" font-size="32" font-weight="bold">${stars}</text>
  <text x="24" y="94" fill="${meta}">PRIMARY LANGUAGE // REPO COUNT</text>
${top.map(row).join('\n')}
  <text x="24" y="269" fill="${meta}">UPDATED // ${updated}</text>
</svg>\n`;
  await writeFile(new URL('../assets/stats-' + theme + '.svg', import.meta.url), svg);
}
