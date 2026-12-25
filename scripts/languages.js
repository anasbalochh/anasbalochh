// Draws assets/languages.svg from the public repositories of this account.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const QUERY = `query($login: String!) { user(login: $login) { repositories(first: 100, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
  nodes { languages(first: 10, orderBy: {field: SIZE, direction: DESC}) { edges { size node { name color } } } } } } }`;
const escape = (text) => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

async function main() {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'profile-languages' },
    body: JSON.stringify({ query: QUERY, variables: { login: 'anasbalochh' } }),
  });
  const body = await response.json();
  if (!body.data?.user) throw new Error(`GitHub answered ${response.status}: ${JSON.stringify(body.errors || body)}`);

  const totals = new Map();
  for (const repo of body.data.user.repositories.nodes) {
    for (const { size, node } of repo.languages.edges) {
      const entry = totals.get(node.name) || { name: node.name, color: node.color || '#b3a5bf', size: 0 };
      entry.size += size;
      totals.set(node.name, entry);
    }
  }
  const all = [...totals.values()].sort((a, b) => b.size - a.size);
  const sum = all.reduce((n, l) => n + l.size, 0);
  const top = all.filter((l) => l.size / sum >= 0.01).slice(0, 6);
  if (!top.length) throw new Error('No languages found');

  const shown = top.reduce((n, l) => n + l.size, 0);
  const share = (l) => `${((l.size / sum) * 100).toFixed(1)}%`;
  let x = 40;
  const bars = top.map((l) => {
    const width = (1120 * l.size) / shown;
    const bar = `<rect x="${x.toFixed(1)}" y="72" width="${Math.max(2, width - 4).toFixed(1)}" height="18" rx="4" fill="${escape(l.color)}"/>`;
    x += width;
    return bar;
  });
  const labels = top.map((l, i) => `<circle cx="${48 + i * 192}" cy="128" r="7" fill="${escape(l.color)}"/>`
    + `<text x="${62 + i * 192}" y="133" font-size="16" fill="#f2ecf6">${escape(l.name)} <tspan fill="#b3a5bf">${share(l)}</tspan></text>`);
  const summary = top.map((l) => `${l.name} ${share(l)}`).join(', ');
  fs.writeFileSync(path.join(__dirname, '..', 'assets', 'languages.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 165" role="img" aria-label="${escape(summary)}">
<style>text{font-family:ui-monospace,SFMono-Regular,Consolas,"Liberation Mono",Menlo,monospace}</style>
<rect x="1" y="1" width="1198" height="163" rx="14" fill="#15101a" stroke="#40334c" stroke-width="2"/>
<text x="40" y="46" font-size="18" fill="#c3f53c">Code in my public repositories</text>
${bars.join('\n')}
${labels.join('\n')}
</svg>
`);
  console.log(summary);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
