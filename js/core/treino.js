// Treinos das próximas semanas, publicados cifrados em dados/treinos.json porque o repositório é público.
// O código digitado no celular gera a chave; o que fica guardado no aparelho é a chave, não o código.
// Conteúdo: { at, t: [{ v:1, p:perfil, x:[nomes na máquina], w:[[treino, [[x, cadaLado, [[séries, 'r'|'s', quantidade, descanso]]]]]], d:[[AAAA-MM-DD, w]] }] }

const b64 = (bytes) => btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const text = (s) => typeof s === 'string' && s.trim().length > 0 && s.length <= 80;
const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;

/** Só passa o que tem exatamente este formato. */
export function validate(o) {
  const ok = o?.v === 1 && text(o.p)
    && Array.isArray(o.x) && o.x.length <= 200 && o.x.every(text)
    && Array.isArray(o.w) && int(o.w.length, 1, 60) && o.w.every((w) => Array.isArray(w) && text(w[0])
      && Array.isArray(w[1]) && int(w[1].length, 1, 60) && w[1].every((i) => Array.isArray(i)
        && int(i[0], 0, o.x.length - 1) && int(i[1], 0, 1)
        && Array.isArray(i[2]) && int(i[2].length, 1, 20) && i[2].every((g) => Array.isArray(g)
          && int(g[0], 1, 20) && (g[1] === 'r' || g[1] === 's') && int(g[2], 1, 3600) && int(g[3], 0, 900))))
    && Array.isArray(o.d) && o.d.length <= 400
    && o.d.every((d) => Array.isArray(d) && /^\d{4}-\d\d-\d\d$/.test(d[0]) && int(d[1], 0, o.w.length - 1));
  if (!ok) throw new Error('formato inválido');
  return o;
}

export const ROUNDS = 600000;
/** Sem distinguir maiúsculas nem traços, para ser fácil de digitar. */
const normal = (code) => code.toUpperCase().replace(/[^A-Z0-9]/g, '');

/** Chave em base64, a partir do código e do sal do arquivo. O sal não muda entre atualizações, senão o código teria de ser digitado de novo. */
export async function keyFrom(code, file) {
  const raw = await crypto.subtle.importKey('raw', new TextEncoder().encode(normal(code)), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(file.s), iterations: ROUNDS }, raw, 256);
  return b64(new Uint8Array(bits));
}
const aes = (key, use) => crypto.subtle.importKey('raw', unb64(key), 'AES-GCM', false, [use]);

export async function lock(content, key, salt) {
  content.t.forEach(validate);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await aes(key, 'encrypt'), new TextEncoder().encode(JSON.stringify(content)));
  return { v: 1, s: salt, i: b64(iv), c: b64(new Uint8Array(c)) };
}
/** Falha se a chave estiver errada ou o arquivo tiver sido alterado. */
export async function unlock(file, key) {
  const bytes = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(file.i) }, await aes(key, 'decrypt'), unb64(file.c));
  const content = JSON.parse(new TextDecoder().decode(bytes));
  content.t.forEach(validate);
  return content;
}

export const clean = (name) => name.replace(/\s+/g, ' ').trim();

/** Itens de um treino, com nomes no lugar dos índices. */
export const itemsOf = (data, w) => data.w[w][1].map(([x, each, groups]) => ({ machine: clean(data.x[x]), each: !!each, groups }));

/** Treinos marcados de hoje em diante, por data. */
export const upcoming = (data, today) => data.d.filter(([d]) => d >= today).sort(([a], [b]) => a.localeCompare(b)).map(([date, w]) => ({ date, w }));

/** Uma entrada por série (e por lado), na ordem da máquina. `item` aponta para a posição original na lista. */
export function stepsOf(items, order = items.map((_, i) => i)) {
  return order.flatMap((item) => {
    const { machine, each, groups } = items[item];
    const total = groups.reduce((n, [sets]) => n + sets, 0);
    let set = 0;
    return groups.flatMap(([sets, kind, amount, rest]) => Array.from({ length: sets }, () => {
      set++;
      return (each ? [1, 2] : [0]).map((side) => ({
        item, machine, set, total, side, rest, reps: kind === 'r' ? amount : null, secs: kind === 's' ? amount : null,
      }));
    }).flat());
  });
}
