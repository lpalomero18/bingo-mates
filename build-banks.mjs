// Empaqueta todos los banks/*.json en banks/banks.js (para que la app funcione también abriendo index.html con doble clic).
// Uso:  node build-banks.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const files = readdirSync('banks').filter(f => f.endsWith('.json')).sort();
const bancos = files.map(f => ({ archivo: f, ...JSON.parse(readFileSync('banks/' + f, 'utf8')) }));
writeFileSync('banks/banks.js', '// Generado por build-banks.mjs — no editar a mano\nwindow.BANCOS_INCLUIDOS = ' + JSON.stringify(bancos) + ';\n');
console.log(`banks/banks.js: ${bancos.length} banco(s): ${files.join(', ')}`);
