// Desenha só o lado medido. Tracejado = o app não confia neste quadro.
const ARM = [['shoulder', 'elbow'], ['elbow', 'wrist']];
const CHAIN = [['shoulder', 'hip'], ['hip', 'knee'], ['knee', 'ankle'], ['heel', 'toe']];

export function draw(canvas, frame, { minVisibility, mirrored, angles, arm = false }) {
  const ctx = canvas.getContext('2d');
  const { width: w, height: h } = canvas;
  ctx.clearRect(0, 0, w, h);
  const p = frame?.points;
  if (!p) return;
  const at = (q) => [q.x * h, q.y * h]; // os pontos vêm em unidades de altura
  const unit = h / 130;
  ctx.lineCap = 'round';
  ctx.lineWidth = unit;
  ctx.strokeStyle = frame.ok ? '#6fdc97' : '#ffc457';
  ctx.setLineDash(frame.ok ? [] : [unit * 2, unit * 2.5]);
  for (const [a, b] of arm ? [...CHAIN, ...ARM] : CHAIN) {
    ctx.beginPath(); ctx.moveTo(...at(p[a])); ctx.lineTo(...at(p[b])); ctx.stroke();
  }
  ctx.setLineDash([]);
  for (const n of ['shoulder', 'hip', 'knee', 'ankle', 'heel', 'toe', ...(arm ? ['elbow', 'wrist'] : [])]) {
    ctx.beginPath(); ctx.arc(...at(p[n]), unit * 1.1, 0, 7);
    ctx.fillStyle = p[n].v >= minVisibility ? '#f4efe3' : '#ff8168'; ctx.fill();
  }
  if (!angles || !frame.m) return;
  const label = (q, text) => {
    const [x, y] = at(q);
    ctx.save(); ctx.translate(x, y); if (mirrored) ctx.scale(-1, 1);
    ctx.font = `700 ${unit * 5}px system-ui`; ctx.lineWidth = unit; ctx.strokeStyle = '#071416'; ctx.fillStyle = '#f4efe3';
    ctx.strokeText(text, unit * 3, 0); ctx.fillText(text, unit * 3, 0); ctx.restore();
  };
  const r = (v) => (Number.isFinite(v) ? `${Math.round(v)}°` : '–');
  label(p.shoulder, `tronco ${r(frame.m.trunk)}`);
  label(p.hip, `quadril ${r(frame.m.hipFlexion)}`);
  label(p.knee, `joelho ${r(frame.m.kneeFlexion)}`);
  if (arm) label(p.elbow, `cotovelo ${r(frame.m.elbowFlexion)}`);
  else label(p.ankle, `canela ${r(frame.m.tibia)}`);
}
