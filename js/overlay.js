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
  const line = (a, b) => { ctx.beginPath(); ctx.moveTo(...at(a)); ctx.lineTo(...at(b)); ctx.stroke(); };
  const o = frame.other; // de frente: os dois braços e o tronco
  if (o && frame.view === 'deitado') { // de lado, de frente para a câmera: tronco e pernas
    line(p.shoulder, o.shoulder); line(p.hip, o.hip);
    for (const s of [p, o]) { line(s.shoulder, s.hip); line(s.hip, s.knee); if (s.ankle.v >= minVisibility) line(s.knee, s.ankle); }
  } else if (o) {
    for (const s of [p, o]) { line(s.shoulder, s.elbow); line(s.shoulder, s.hip); if (s.wrist.v >= minVisibility) line(s.elbow, s.wrist); }
    line(p.shoulder, o.shoulder); line(p.hip, o.hip);
  } else if (frame.far) { // deitado ou de quatro: as duas pernas
    line(p.shoulder, p.hip);
    for (const s of [p, frame.far]) { line(s.hip, s.knee); line(s.knee, s.ankle); }
  } else for (const [a, b] of arm ? [...CHAIN, ...ARM] : CHAIN) line(p[a], p[b]);
  ctx.setLineDash([]);
  const dots = o ? [p, o].flatMap((s) => [s.shoulder, frame.view === 'deitado' ? s.knee : s.elbow, s.hip])
    : ['shoulder', 'hip', 'knee', 'ankle', 'heel', 'toe', ...(arm ? ['elbow', 'wrist'] : [])].map((n) => p[n]);
  for (const q of dots) {
    ctx.beginPath(); ctx.arc(...at(q), unit * 1.1, 0, 7);
    ctx.fillStyle = q.v >= minVisibility ? '#f4efe3' : '#ff8168'; ctx.fill();
  }
  if (!angles || !frame.m) return;
  const label = (q, text) => {
    const [x, y] = at(q);
    ctx.save(); ctx.translate(x, y); if (mirrored) ctx.scale(-1, 1);
    ctx.font = `700 ${unit * 5}px system-ui`; ctx.lineWidth = unit; ctx.strokeStyle = '#071416'; ctx.fillStyle = '#f4efe3';
    ctx.strokeText(text, unit * 3, 0); ctx.fillText(text, unit * 3, 0); ctx.restore();
  };
  const r = (v) => (Number.isFinite(v) ? `${Math.round(v)}°` : '–');
  if (frame.far) { label(p.hip, `perna ${r(frame.m.legUp)}`); label(p.knee, `joelho ${r(frame.m.knee)}`); return; }
  if (o && frame.view === 'deitado') { label(p.hip, `quadril ${r(frame.m.sag)}`); label(p.knee, `perna ${r(frame.m.legUp)}`); return; }
  if (o) { label(p.elbow, r(frame.m.abdL)); label(o.elbow, r(frame.m.abdR)); return; }
  label(p.shoulder, `tronco ${r(frame.m.trunk)}`);
  label(p.hip, `quadril ${r(frame.m.hipFlexion)}`);
  label(p.knee, `joelho ${r(frame.m.kneeFlexion)}`);
  if (arm) label(p.elbow, `cotovelo ${r(frame.m.elbowFlexion)}`);
  else label(p.ankle, `canela ${r(frame.m.tibia)}`);
}
