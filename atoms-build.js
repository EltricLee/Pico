// Build an allowlisted frontend overlay for the Atoms Vite workspace.
import { readFileSync, writeFileSync } from 'node:fs';
import { Script } from 'node:vm';
const read = (name) => readFileSync(new URL('./public/' + name, import.meta.url), 'utf8');
const logo = 'data:image/svg+xml;base64,' + Buffer.from(read('logo.svg')).toString('base64');
const files = {};
for (const name of ['art.js','ui.js','templates.js','storage.js','result.js','runtime.js','main.js','style.css']) {
  files['src/pico/' + name] = read(name).replaceAll('logo.svg', logo);
}
const replace = (name, before, after) => {
  if (!files[name].includes(before)) throw Error('Unexpected input in ' + name);
  files[name] = files[name].replace(before, () => after);
};
const main = 'src/pico/main.js';
const start = files[main].lastIndexOf('\ntry {');
if (start < 0 || !files[main].slice(start).includes('/api/config')) throw Error('Check startup code');
files[main] = files[main].slice(0, start) + "\nmodel = 'Atoms AI';\ncloud = true;\nnavigate();\n";
replace(main, 'maxlength="3000"', 'maxlength="2000"');
replace(main, '云端模型会接收你的需求和当前源码，请勿输入敏感内容。', 'Atoms AI 使用 deepseek-v4-flash。生成会消耗 AI 额度，并发送需求和当前源码，请勿输入敏感内容。点击画廊示例不调用模型。');
replace(main, '按需生成和改写 · 将向模型发送需求与当前源码', '按次使用 AI 额度 · 发送需求与当前源码');
replace('src/pico/runtime.js','request = fetch','request = invokeAtoms');
files['src/pico/runtime.js'] = "import { invokeAtoms } from './atoms.js';\n" + files['src/pico/runtime.js'];
files['src/pico/atoms.js'] = readFileSync(new URL('./atoms-adapter.js',import.meta.url),'utf8');
files['index.html'] = read('index.html').replaceAll('logo.svg',logo)
  .replace('href="style.css"', 'href="/src/pico/style.css"')
  .replace('src="main.js"', 'src="/src/pico/main.js"');
for (const [name, text] of Object.entries(files)) {
  if (/PICO_API_KEY\s*=|sk-[a-z0-9]{20}|BEGIN [A-Z ]*PRIVATE KEY|HANDOFF\.md|feishu\.cn|[\\]Users[\\]/i.test(text)) throw Error('Review ' + name);
  if (name.endsWith('.js')) new Script(text.replace(/^import .*$/gm, '').replace(/^export /gm,''),{filename:name});
}
writeFileSync(process.argv[2] || '../Pico-frontend.txt',JSON.stringify(files,null,2));
console.log('Checked ' + Object.keys(files).length + ' frontend files.');
