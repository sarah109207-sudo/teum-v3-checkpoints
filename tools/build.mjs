import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const output = new URL('../dist/', import.meta.url);
const asset = async name => (await readFile(new URL(`assets/${name}`, root))).toString('base64');
const fonts = `@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${await asset('PretendardVariable.woff2')}) format('woff2');font-weight:45 920;font-display:swap}
@font-face{font-family:'Nanum Pen Script';src:url(data:font/ttf;base64,${await asset('NanumPenScript.ttf')}) format('truetype');font-display:swap}`;
const licenses = await Promise.all(['OFL-Pretendard.txt', 'OFL-NanumPenScript.txt'].map(name => read(`assets/${name}`)));
const styles = await Promise.all(['tokens.css', 'phone.css', 'room-life.css', 'overlays.css', 'play.css', 'identity.css', 'polish.css'].map(name => read(`src/${name}`)));
const scripts = await Promise.all(['sample.js', 'identity.js', 'art.js', 'places.js', 'room-life.js', 'views.js', 'overlays.js', 'playtest.js', 'phone.js'].map(name => read(`src/${name}`)));
const bindings = { route: 'route', characters: 'characters', eventDeck: 'events', forecastDeck: 'future-events',
  reality: 'reality-cards', opening: 'opening', roomItems: 'room-items', freeActions: 'actions' };
const payloads = await Promise.all(Object.entries(bindings).map(async ([binding, file]) => {
  const json = JSON.stringify(JSON.parse(await read(`content/${file}.json`))).replaceAll('<', '\\u003c');
  return `const ${binding} = ${json};`;
}));
// These internal modules have single-line imports and declarations with named exports.
const modules = await Promise.all(['rules', 'content', 'eligibility', 'engine', 'forecast'].map(name => read(`simulation/${name}.mjs`)));
const engine = modules.join('\n').replace(/^import .*;\r?\n|^export \{.*\};\r?\n/gm, '').replace(/^export /gm, '');
const source = (await read('index.html'))
  .replace('<!-- styles -->', () => `<!-- Fonts and licenses\n${licenses.join('\n\n')}\n-->\n<style>${[fonts, ...styles].join('\n')}</style>`)
  .replace('<!-- code -->', () => `<script>\n'use strict';\n${payloads.join('\n')}\n${engine}\n${scripts.join('\n')}\n</script>`);

await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), source);
console.log(`Built ${Math.round(Buffer.byteLength(source) / 1024)} KB`);
