// Builds the web version of Echo Life into docs/ for GitHub Pages.
//
//   npm run build:pages
//
// Then in GitHub: Settings → Pages → "Deploy from a branch" → pick the branch
// and the /docs folder. The site will be at https://<user>.github.io/<repo>/.

import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = 'docs';

rmSync(OUT, { recursive: true, force: true });
execSync(`npx expo export --platform web --output-dir ${OUT}`, { stdio: 'inherit', env: { ...process.env, CI: '1' } });

// Expo emits absolute URLs ("/_expo/...", "/favicon.ico"). A GitHub Pages
// project site lives under /<repo>/, so make every local URL relative.
const html = join(OUT, 'index.html');
let page = readFileSync(html, 'utf8');
page = page.replace(/(src|href)="\/(?!\/)/g, '$1="./');
// Center the phone-sized game on wide screens.
page = page.replace(
  '</style>',
  `  @media (min-width: 520px) {
        body { background: #E9E4F5; }
        #root { max-width: 480px; margin: 0 auto; box-shadow: 0 0 0 1px rgba(46, 30, 92, 0.16); }
      }
      @media (min-width: 520px) and (prefers-color-scheme: dark) {
        body { background: #0B0910; }
      }
    </style>`,
);
writeFileSync(html, page);

// GitHub Pages runs Jekyll by default, which drops folders starting with "_"
// (like _expo). This empty file turns Jekyll off.
writeFileSync(join(OUT, '.nojekyll'), '');

// Sanity check: every referenced local file exists.
const refs = [...page.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((m) => m[1]);
for (const r of refs) {
  if (!existsSync(join(OUT, r))) throw new Error(`Missing file referenced by index.html: ${r}`);
}
const size = (dir) => readdirSync(dir).reduce((s, f) => {
  const p = join(dir, f);
  return s + (statSync(p).isDirectory() ? size(p) : statSync(p).size);
}, 0);
console.log(`\nGitHub Pages build ready in ${OUT}/ (${Math.round(size(OUT) / 1024)} KB, ${refs.length} linked files).`);
