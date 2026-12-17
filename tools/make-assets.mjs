// Составляет список всех файлов игры (docs/assets.json) — его скачивает телефон для офлайна.
// Запуск: node tools/make-assets.mjs
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../docs/', import.meta.url));
const version = readFileSync(join(root, 'js/main.js'), 'utf8').match(/const VERSION = '([^']+)'/)[1];
const skip = new Set(['assets.json', 'sw.js', '.nojekyll']);
const files = ['./'];
let bytes = 0;
(function walk(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p);
    else if (!skip.has(f) && !f.startsWith('.')) { files.push('./' + relative(root, p)); bytes += statSync(p).size; }
  }
})(root);
writeFileSync(join(root, 'assets.json'), JSON.stringify({ version, files }, null, 1));
console.log(`версия ${version}: ${files.length} файлов, ${(bytes / 1024).toFixed(0)} КБ`);
