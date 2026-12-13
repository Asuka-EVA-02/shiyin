// The public build uses a fixed allowlist. No library, clipboard or personal backups are read.
import { readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';

function read(name) {
  return readFileSync(new URL(name, import.meta.url), 'utf8')
    .replace(/\r\n?/gu, '\n')
    .trim();
}
const order = ['core', 'library', 'dialogs', 'imports', 'backups', 'events'];
const js = order.map((module) => read('src/' + module + '.js')).join('\n\n');
if (/<\/script/i.test(js)) throw new Error('Unescaped script delimiter');
new Script("(function() {\n'use strict';\n" + js + '\n})();');
const parts = {
  STYLES: read('src/style.css'),
  COVER: read('src/sleeve.svg'),
  ICONS: read('src/icons.svg'),
  CODE: js,
};
const html =
  read('src/app.html').replace(/@@([A-Z]+)@@/g, (_, name) => {
    if (!Object.hasOwn(parts, name)) throw new Error('Unexpected substitution: ' + name);
    return parts[name];
  }) + '\n';
if (!html.includes('id="snapshot">{}</script>'))
  throw new Error('The public build must start empty');
if (process.argv.includes('--check')) {
  if (read('index.html') !== html.trim())
    throw new Error('Run node build.mjs to rebuild index.html');
  console.log('index.html matches the allowlisted source files.');
} else {
  writeFileSync(new URL('index.html', import.meta.url), html);
  console.log('Built index.html · ' + Buffer.byteLength(html) + ' bytes');
}
