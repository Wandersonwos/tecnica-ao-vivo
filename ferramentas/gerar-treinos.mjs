// Cifra os treinos para irem dentro do app (dados/treinos.json, público). A entrada e o código são pessoais e ficam em privado/, que o Git ignora.
// uso: node ferramentas/gerar-treinos.mjs [privado/treinos.json]
// Entrada: { "perfil": { "treinos": { "Nome": ["Barbell Squat | 1x8r60 3x8r120", "Chest Stretch | L 1x30s10"] }, "datas": { "2030-01-02": "Nome" } } }
// Séries: 3x8r120 = 3 séries de 8 repetições com 120 s de descanso; 1x30s10 = 30 segundos, descanso de 10 s; L = cada lado.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { keyFrom, lock, unlock } from '../js/core/treino.js';

const OUT = 'dados/treinos.json', CODE = 'privado/codigo.txt', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const input = process.argv[2] ?? 'privado/treinos.json';
const optional = (f) => readFile(f, 'utf8').catch((e) => { if (e.code === 'ENOENT') return null; throw e; });
const old = JSON.parse(await optional(OUT));
let code = await optional(CODE);
if (!code) {
  // Quem baixar o arquivo pode tentar adivinhar sem limite: 12 sorteados entre 31 resistem, uma palavra não.
  const { randomInt } = await import('node:crypto');
  code = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('').match(/.{4}/g).join('-');
  await writeFile(CODE, `${code}\n`, { flag: 'wx' });
}
const t = [];
for (const [p, { treinos, datas }] of Object.entries(JSON.parse(await readFile(input, 'utf8')))) {
  const x = [], names = Object.keys(treinos);
  const index = (n) => { if (!x.includes(n)) x.push(n); return x.indexOf(n); };
  const w = names.map((name) => [name, treinos[name].map((line) => {
    const [machine, spec] = line.split('|').map((s) => s.trim());
    const parts = spec.split(/\s+/), each = parts[0] === 'L';
    return [index(machine), each ? 1 : 0, parts.slice(each ? 1 : 0).map((g) => {
      const m = /^(\d+)x(\d+)([rs])(\d+)$/.exec(g);
      if (!m) throw new Error(`Não entendi "${g}" em "${line}"`);
      return [Number(m[1]), m[3], Number(m[2]), Number(m[4])];
    })];
  })]);
  const d = Object.entries(datas).map(([date, name]) => {
    if (!names.includes(name)) throw new Error(`Treino desconhecido em ${date}: ${name}`);
    return [date, names.indexOf(name)];
  });
  t.push({ v: 1, p, x, w, d });
  console.log(`${p}: ${names.length} treinos, ${d.length} datas`);
}
const salt = old?.s ?? Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64');
const key = await keyFrom(code, { s: salt });
if (old) await unlock(old, key).catch(() => { throw new Error('O código não abre o arquivo atual. Apague dados/treinos.json só se quiser mesmo trocar o código.'); });
const file = await lock({ at: new Date().toISOString(), t }, key, salt);
await unlock(file, key); // confere que abre
await mkdir('dados', { recursive: true });
await writeFile(OUT, `${JSON.stringify(file)}\n`);
console.log(`Gravado em ${OUT}. O código está em ${CODE}.`);

