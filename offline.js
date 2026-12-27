// Inline the local ES module graph as data URLs. No bundler or external CDN is needed.
import { readFileSync, writeFileSync } from 'node:fs';
const read = (name) => readFileSync(new URL('./public/' + name, import.meta.url), 'utf8');
const inline = (mime, source) => 'data:' + mime + ';base64,' + Buffer.from(source).toString('base64');
const logo = inline('image/svg+xml', read('logo.svg'));
function bundle(name) {
  const code = read(name)
    .replaceAll('logo.svg', logo)
    .replace(/from '\.\/([a-z]+\.js)'/g, (_, dep) => "from '" + bundle(dep) + "'");
  return inline('text/javascript', code);
}
const html = read('index.html')
  .replace('logo.svg', logo)
  .replace(
    '<link rel="stylesheet" href="style.css" />',
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace('src="main.js"', 'src="' + bundle('main.js') + '"');
writeFileSync(process.argv[2] || 'Pico.html', html);
