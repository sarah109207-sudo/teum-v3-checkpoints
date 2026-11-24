import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const output = new URL('../dist/', import.meta.url);
const asset = async name => (await readFile(new URL(`assets/${name}`, root))).toString('base64');
const fonts = `@font-face{font-family:Pretendard;src:url(data:font/woff2;base64,${await asset('PretendardVariable.woff2')}) format('woff2');font-weight:45 920;font-display:swap}
@font-face{font-family:'Nanum Pen Script';src:url(data:font/ttf;base64,${await asset('NanumPenScript.ttf')}) format('truetype');font-display:swap}`;
const licenses = await Promise.all(['OFL-Pretendard.txt', 'OFL-NanumPenScript.txt'].map(name => read(`assets/${name}`)));
const styles = await Promise.all(['tokens.css', 'phone.css', 'room-life.css', 'overlays.css'].map(name => read(`src/${name}`)));
const scripts = await Promise.all(['sample.js', 'art.js', 'room-life.js', 'views.js', 'overlays.js', 'phone.js'].map(name => read(`src/${name}`)));
const source = (await read('index.html'))
  .replace('<!-- styles -->', () => `<!-- Fonts and licenses\n${licenses.join('\n\n')}\n-->\n<style>${[fonts, ...styles].join('\n')}</style>`)
  .replace('<!-- code -->', () => `<script>\n'use strict';\n${scripts.join('\n')}\n</script>`);

await mkdir(output, { recursive: true });
await writeFile(new URL('index.html', output), source);
console.log(`Built ${Math.round(Buffer.byteLength(source) / 1024)} KB`);
