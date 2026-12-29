import { build } from 'esbuild'; import fs from 'fs';
const r = await build({ entryPoints: ['main.mjs'], bundle: true, minify: true, format: 'esm', write: false, loader: { '.json': 'json' }, charset: 'utf8' });
const b = (f) => fs.readFileSync(f).toString('base64'); const parts = { F1: b('big-shoulders-display-latin.woff2'), F2: b('public-sans-latin.woff2'), JS: r.outputFiles[0].text.replace(/<\/script/g, '<\\/script') };
fs.writeFileSync('../your-2040-prototype.html', fs.readFileSync('page.html', 'utf8').replace(/@@(\w+)@@/g, (_, k) => parts[k])); console.log((fs.statSync('../your-2040-prototype.html').size / 1e6).toFixed(2), 'MB');
