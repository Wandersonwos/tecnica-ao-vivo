// Gera o link que leva os treinos para o celular. O arquivo de entrada é pessoal: guarde-o em privado/, que o Git ignora.
// uso: node ferramentas/gerar-link.mjs privado/treinos.json [endereço do app]
// Entrada: { "perfil": { "treinos": { "Nome": ["Barbell Squat | 1x8r60 3x8r120", "Chest Stretch | L 1x30s10"] }, "datas": { "2030-01-02": "Nome" } } }
// Séries: 3x8r120 = 3 séries de 8 repetições com 120 s de descanso; 1x30s10 = 30 segundos, descanso de 10 s; L = cada lado.
import { readFile } from 'node:fs/promises';
import { encode, decode } from '../js/core/treino.js';

const [, , file, base = 'https://wandersonwos.github.io/tecnica-ao-vivo/'] = process.argv;
for (const [p, { treinos, datas }] of Object.entries(JSON.parse(await readFile(file, 'utf8')))) {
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
  const code = await encode({ v: 1, p, x, w, d });
  await decode(code); // confere que o link abre
  console.log(`${p}: ${names.length} treinos, ${d.length} datas\n${base}#t=${code}\n`);
}
