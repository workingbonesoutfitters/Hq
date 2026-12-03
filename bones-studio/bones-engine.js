// Working Bones animation engine · rig v3
// Reusable for every episode: jointed Bones rig (planted-foot walking, two-joint arms), pose tracks,
// props that attach to hands, camera with easing and shake, contact shadows, and a sound-event mixer.
// Everything is a pure function of time, so preview and export always match.
(function () {
'use strict';
const E = {};
const clamp01 = x => Math.max(0, Math.min(1, x));
const ease = x => { x = clamp01(x); return x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; };
const easeOut = x => 1 - Math.pow(1 - clamp01(x), 3);
const easeIn = x => Math.pow(clamp01(x), 3);
const easeBack = x => { x = clamp01(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const lerp = (a, b, k) => a + (b - a) * k;
const V = (x, y) => ({x, y});
const DEG = Math.PI / 180;
E.util = {clamp01, ease, easeOut, easeIn, easeBack, lerp, V, DEG};

// ---------- tracks: keyframed values with per-key easing ----------
// keys: [{t, v, e}] where v is a number or {x, y}; e = 'ease' | 'out' | 'in' | 'back' | 'step' | 'lin'
const EASES = {ease, out: easeOut, in: easeIn, back: easeBack, lin: clamp01, step: x => x >= 1 ? 1 : 0};
E.track = keys => t => {
  if (t <= keys[0].t) return keys[0].v;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1], b = keys[i];
    if (t <= b.t) {
      const k = (EASES[b.e || 'ease'])((t - a.t) / Math.max(1e-6, b.t - a.t));
      if (typeof a.v === 'number') return lerp(a.v, b.v, k);
      if (a.v && typeof a.v === 'object') { const o = {}; for (const key in b.v) o[key] = lerp(a.v[key] ?? b.v[key], b.v[key], k); return o; }
      return k < .5 ? a.v : b.v;
    }
  }
  return keys[keys.length - 1].v;
};

// ---------- rig ----------
let R = null; const IM = {};
// body-space constants (pixels of the approved body art, 730 x 1488)
const PELVIS = V(365, 942);
const KNEE = {L: V(224, 942), R: V(503, 942)};
const SOLE = {L: V(145, 1484), R: V(590, 1484)};      // where each flip-flop touches the ground
E.rig = {PELVIS, KNEE, SOLE};
E.load = async url => {
  R = await (await fetch(url)).json();
  const im = s => { const i = new Image(); i.src = s; return i; };
  IM.torso = im(R.torso); IM.legL = im(R.legs.L.src); IM.legR = im(R.legs.R.src);
  for (const s of ['L', 'R']) { IM['up' + s] = im(R.arms[s].up); IM['fo' + s] = im(R.arms[s].fo); }
  IM.heads = {}; for (const k in R.heads) IM.heads[k] = im(R.heads[k]);
  await Promise.all([IM.torso, IM.legL, IM.legR, IM.upL, IM.upR, IM.foL, IM.foR, ...Object.values(IM.heads)].map(i => i.decode()));
  splitHat();
  return R;
};
// the hard hat as its own piece: cut it off the head art along the brim, and give the bare skull a cranium
const BRIM = x => 292 + 100 * Math.pow((x - 300) / 300, 2);   // brim's lower edge in head-art pixels (600 x 731)
function splitHat() {
  IM.hatless = {}; const mk = (h = 731) => { const c = document.createElement('canvas'); c.width = 600; c.height = h; return c; };
  const below = g => { g.beginPath(); g.moveTo(0, 731); for (let x = 0; x <= 600; x += 10) g.lineTo(x, BRIM(x)); g.lineTo(600, 731); g.closePath(); };
  const face = g => {   // the face below the brim, kept inside the skull's sides so no brim tips poke out
    g.beginPath(); g.moveTo(0, 900); g.lineTo(0, 418); g.lineTo(76, 418);
    for (let x = 76; x <= 524; x += 8) g.lineTo(x, BRIM(x) + 6);
    g.lineTo(524, 418); g.lineTo(600, 418); g.lineTo(600, 900); g.closePath(); };
  // bone colour sampled from the forehead, so the new cranium matches the art
  const smp = document.createElement('canvas'); smp.width = 600; smp.height = 731; const sg = smp.getContext('2d'); sg.drawImage(IM.heads.closed, 0, 0);
  const px = sg.getImageData(290, 318, 20, 8).data; let r = 0, gg = 0, b = 0, n = 0; for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 200) { r += px[i]; gg += px[i + 1]; b += px[i + 2]; n++; }
  const bone = n ? `rgb(${r / n | 0},${gg / n | 0},${b / n | 0})` : '#f3e8d2';
  for (const k in IM.heads) {
    const c = mk(IM.heads[k].naturalHeight || 731), g = c.getContext('2d');
    const gr = g.createRadialGradient(240, 210, 20, 300, 320, 260); gr.addColorStop(0, '#fffaf0'); gr.addColorStop(.55, bone); gr.addColorStop(1, '#d9c7a6');
    g.fillStyle = gr; g.strokeStyle = '#141414'; g.lineWidth = 15;
    g.beginPath(); g.ellipse(300, 338, 222, 208, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = 'rgba(90,70,40,.35)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(300, 135); g.bezierCurveTo(285, 175, 315, 205, 298, 250); g.stroke();   // sagittal suture
    g.beginPath(); g.moveTo(120, 300); g.quadraticCurveTo(140, 230, 200, 190); g.stroke(); g.beginPath(); g.moveTo(480, 300); g.quadraticCurveTo(460, 230, 400, 190); g.stroke();   // temples
    g.save(); face(g); g.clip(); g.drawImage(IM.heads[k], 0, 0); g.restore();
    IM.hatless[k] = c;
  }
  const h = mk(), hg = h.getContext('2d'); hg.save(); hg.beginPath(); hg.moveTo(0, 0); hg.lineTo(600, 0); for (let x = 600; x >= 0; x -= 10) hg.lineTo(x, BRIM(x) + 4); hg.closePath(); hg.clip(); hg.drawImage(IM.heads.closed, 0, 0); hg.restore();
  IM.hat = h;
}
E.hasHat = () => !!IM.hat;
E.hatArt = () => ({hat: IM.hat, hatless: IM.hatless});   // for previews and tests
const sub = (a, b) => V(a.x - b.x, a.y - b.y), hyp = v => Math.hypot(v.x, v.y);
const rot = (v, a) => V(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a));
const shinVec = side => sub(SOLE[side], KNEE[side]);
E.shinLen = side => hyp(shinVec(side));
function armGeom(side) {
  const a = R.arms[side], sh = V(...a.sh), el = V(...a.el), pa = V(...a.palm);
  return {sh, el, pa, restU: Math.atan2(el.y - sh.y, el.x - sh.x), restF: Math.atan2(pa.y - el.y, pa.x - el.x), L1: hyp(sub(el, sh)), L2: hyp(sub(pa, el))};
}
// world <-> body space for the upper body (pelvis-anchored, leaned)
const toWorld = (P, b) => { const r = rot(V((b.x - PELVIS.x) * P.s, (b.y - PELVIS.y) * P.s), P.lean || 0); return V(P.x + r.x, P.y + r.y); };
const toBody = (P, w) => { const r = rot(sub(w, V(P.x, P.y)), -(P.lean || 0)); return V(r.x / P.s + PELVIS.x, r.y / P.s + PELVIS.y); };
E.toWorld = toWorld; E.toBody = toBody;
// two-joint arm solver: palm reaches target (body space); bend = +1 / -1 picks the elbow direction
function solveArm(side, T, bend) {
  const G = armGeom(side), S = V(...R[side === 'L' ? 'shL' : 'shR']), d0 = sub(T, S);
  const d = Math.max(Math.abs(G.L1 - G.L2) + 1, Math.min(G.L1 + G.L2 - .5, hyp(d0)));
  const base = Math.atan2(d0.y, d0.x), A = Math.acos(Math.max(-1, Math.min(1, (G.L1 * G.L1 + d * d - G.L2 * G.L2) / (2 * G.L1 * d))));
  const t1 = base + bend * A, Ex = V(S.x + G.L1 * Math.cos(t1), S.y + G.L1 * Math.sin(t1));
  const tgt = V(S.x + d0.x * d / Math.max(1, hyp(d0)), S.y + d0.y * d / Math.max(1, hyp(d0)));
  return {u: t1 - G.restU, f: Math.atan2(tgt.y - Ex.y, tgt.x - Ex.x) - G.restF};
}
E.armIK = (P, side, world, bend) => solveArm(side, toBody(P, world), bend ?? (side === 'L' ? -1 : 1));
function armPose(P, side) {   // resolve FK/IK into {u, f}
  const a = P.arms && P.arms[side] || {};
  if (a.ik) { const k = a.w ?? 1, s = solveArm(side, toBody(P, a.ik), a.bend ?? (side === 'L' ? -1 : 1)); const u0 = a.u ?? 0, f0 = a.f ?? u0; return {u: lerp(u0, s.u, k), f: lerp(f0, s.f, k)}; }
  return {u: a.u ?? 0, f: a.f ?? (a.u ?? 0)};
}
function drawArmPiece(g, side, u, f, which) {
  const G = armGeom(side), S = V(...R[side === 'L' ? 'shL' : 'shR']);
  const E1 = V(S.x + rot(sub(G.el, G.sh), u).x, S.y + rot(sub(G.el, G.sh), u).y);
  if (which !== 'fore') { g.save(); g.translate(S.x, S.y); g.rotate(u); g.drawImage(IM['up' + side], -G.sh.x, -G.sh.y); g.restore(); }
  if (which !== 'upper') { g.save(); g.translate(E1.x, E1.y); g.rotate(f); g.drawImage(IM['fo' + side], -G.el.x, -G.el.y); g.restore(); }
  const w = rot(sub(G.pa, G.el), f); return {palm: V(E1.x + w.x, E1.y + w.y), ang: f + G.restF};
}
// legs: given world sole targets, find the pelvis height and shin angles.
// The pelvis sits as low as the planted feet allow (so no planted foot ever floats); any leg that is
// "too long" for its spot lifts its knee a little inside the shorts (hip flexion), which is also how
// the swinging foot clears the ground. drop lowers the pelvis further (crouch, anticipation).
const KNEE_RAISE_MAX = 48;   // body px of thigh travel hidden under the shorts hem
E.solveLegs = (P, feet, drop = 0) => {
  const out = {raise: {}}; let py = -Infinity;
  const kn = {};
  for (const s of ['L', 'R']) {
    const dxs = (KNEE[s].x - PELVIS.x) * P.s, lean = P.lean || 0;
    kn[s] = {ox: dxs * Math.cos(lean), oy: dxs * Math.sin(lean), L: E.shinLen(s) * P.s};
    const dx = feet[s].x - (P.x + kn[s].ox);
    if (feet[s].planted !== false) py = Math.max(py, feet[s].y - Math.sqrt(Math.max(1, kn[s].L ** 2 - dx * dx)) - kn[s].oy);
  }
  out.y = (py === -Infinity ? P.y : py) + drop;
  for (const s of ['L', 'R']) {
    const kx = P.x + kn[s].ox, ky = out.y + kn[s].oy, dx = feet[s].x - kx;
    const need = feet[s].y - Math.sqrt(Math.max(1, kn[s].L ** 2 - dx * dx));
    const r = Math.max(0, Math.min(KNEE_RAISE_MAX * P.s, ky - need)); out.raise[s] = r;
    const v0 = shinVec(s), D = V(feet[s].x - kx, feet[s].y - (ky - r));
    out[s] = Math.atan2(D.y, D.x) - Math.atan2(v0.y, v0.x);
  }
  return out;
};
E.restFeet = (x, s, ground, spread = 0) => ({L: {x: x + (SOLE.L.x - PELVIS.x) * s - spread, y: ground}, R: {x: x + (SOLE.R.x - PELVIS.x) * s + spread, y: ground}});
// Walking with planted feet. The body travels x0 -> x1 between t0 and t1 (eased start and stop).
// Footsteps are planned on distance, alternating feet; a foot only moves while it is in the air,
// so it can never slide. A closing half-step squares the stance after the body stops.
E.walk = ({x0, x1, t0, t1, s, ground, stride = 150, lift = 16, acc = .4, lead = 'R', closeDur = .3}) => {
  const dir = Math.sign(x1 - x0) || 1, D = Math.abs(x1 - x0), T = t1 - t0, vmax = D / Math.max(.01, T - acc);
  const n = Math.max(1, Math.round(D / (stride / 2))), h = D / n, other = lead === 'R' ? 'L' : 'R';
  const dist = t => { const u = Math.max(0, Math.min(T, t - t0));
    if (u < acc) return vmax * u * u / (2 * acc);
    if (u > T - acc) { const r = T - u; return D - vmax * r * r / (2 * acc); }
    return vmax * acc / 2 + vmax * (u - acc); };
  const land = k => Math.min((k + 1.5) * h, D);
  const footOf = k => k % 2 === 0 ? lead : other;
  const rest = (pos, side) => x0 + dir * pos + (SOLE[side].x - PELVIS.x) * s;
  const lastOf = {}; for (let k = 0; k < n; k++) lastOf[footOf(k)] = k;
  const fn = t => {
    const d = dist(t), feet = {}; let bob = 0;
    for (const side of ['L', 'R']) {
      let pos = 0, y = ground, planted = true;
      for (let k = side === lead ? 0 : 1; k < n; k += 2) {
        const from = k < 2 ? 0 : land(k - 2), to = land(k);
        if (d >= (k + 1) * h - 1e-6) { pos = to; continue; }
        if (d > k * h) { const w = (d - k * h) / h; pos = lerp(from, to, ease(w)); y = ground - Math.sin(Math.PI * w) * lift; planted = false; bob = Math.max(bob, Math.sin(Math.PI * w)); }
        else pos = from;
        break;
      }
      // closing half-step for whichever foot is not yet under the body
      if (t > t1 && pos < D - 1e-3) { const w = clamp01((t - t1) / closeDur); const p0 = pos; pos = lerp(p0, D, ease(w)); if (w < 1) { y = ground - Math.sin(Math.PI * w) * lift * .7; planted = false; bob = Math.max(bob, .5 * Math.sin(Math.PI * w)); } }
      feet[side] = {x: rest(pos, side), y, planted};
    }
    const moving = t > t0 && t < t1, sp = moving ? Math.min(1, (D ? (dist(t + .02) - dist(t)) / .02 / vmax : 0)) : 0;
    return {x: x0 + dir * d, feet, bob: bob * 7 * sp, arm: Math.sin(Math.PI * d / h) * sp, speed: sp, dir, moving};
  };
  const steps = []; for (let k = 0; k < n; k++) { const dd = (k + 1) * h; let lo = t0, hi = t1; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (dist(m) < dd - 1e-6) lo = m; else hi = m; } steps.push(hi); }
  { const f = fn(t1); if (Math.abs(f.feet.L.x - rest(D, 'L')) > 1 || Math.abs(f.feet.R.x - rest(D, 'R')) > 1) steps.push(t1 + closeDur); }
  fn.steps = steps; fn.end = t1 + closeDur; return fn;
};
// draw Bones. P: {x, y(pelvis world), s, lean, legs:{L,R}, arms:{L:{u,f}|{ik,bend,w}}, head, headLift, face, hold:{L,R}, grip:{L,R}}
E.drawBones = (g, P, props) => {
  const res = {};
  // contact shadows under each foot (smaller when lifted)
  for (const s of ['L', 'R']) {
    const f = P.feetW && P.feetW[s]; if (!f) continue; const h = Math.max(0, (P.ground ?? f.y) - f.y);
    g.save(); g.fillStyle = `rgba(0,0,0,${.28 * (1 - Math.min(1, h / 60))})`; g.beginPath(); g.ellipse(f.x, P.ground ?? f.y, 120 * P.s * (1 - Math.min(.5, h / 120)), 14 * P.s * 2, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // legs (world-rotated shins hanging from the knees under the shorts)
  for (const s of ['L', 'R']) {
    const kw = toWorld(P, KNEE[s]), rz = P.legs && P.legs.raise ? P.legs.raise[s] : 0;
    g.save(); g.translate(kw.x, kw.y - rz); g.rotate(P.legs ? P.legs[s] : 0); g.scale(P.s, P.s); g.drawImage(IM['leg' + s], -KNEE[s].x, -KNEE[s].y); g.restore();
  }
  g.save(); g.translate(P.x, P.y); g.rotate(P.lean || 0); g.scale(P.s, P.s); g.translate(-PELVIS.x, -PELVIS.y);
  const A = {L: armPose(P, 'L'), R: armPose(P, 'R')};
  const arm = {};
  const front = P.armFront || {};
  for (const s of ['L', 'R']) if (!front[s]) arm[s] = drawArmPiece(g, s, A[s].u, A[s].f);
  g.drawImage(IM.torso, 0, 0);
  // head: skull tilt, lift (nods / bobs), expression
  const hk = IM.heads[P.face || 'closed'] ? P.face || 'closed' : 'closed', hd = IM.heads[hk];
  g.save(); g.translate(R.neck[0], R.neck[1] - (P.headLift || 0)); g.rotate(P.head || 0);
  if (P.hat && IM.hat) {   // hat as its own piece: P.hat = {dx, dy, rot, gone}, in head-art pixels
    g.drawImage(IM.hatless[hk] || hd, -300, -R.headH.closed + 50);
    if (!P.hat.gone) { const hx = -300 + 300, hy = -R.headH.closed + 50 + 260; g.save(); g.translate(hx + (P.hat.dx || 0), hy + (P.hat.dy || 0)); g.rotate(P.hat.rot || 0); g.drawImage(IM.hat, -300, -260); g.restore(); }
  } else g.drawImage(hd, -300, -R.headH.closed + 50);
  g.restore();
  for (const s of ['L', 'R']) if (front[s]) arm[s] = drawArmPiece(g, s, A[s].u, A[s].f);   // e.g. hand on the hat
  g.restore();
  // held props: drawn at the palm, then the forearm is redrawn on top so the hand reads as a grip
  for (const s of ['L', 'R']) {
    const pw = toWorld(P, arm[s].palm), ang = arm[s].ang + (P.lean || 0);
    res['palm' + s] = pw; res['ang' + s] = ang;
    const item = P.hold && P.hold[s];
    if (item && props && props[item]) {
      props[item](g, pw.x, pw.y, ang, P.s, P.propState && P.propState[item]);
      g.save(); g.translate(P.x, P.y); g.rotate(P.lean || 0); g.scale(P.s, P.s); g.translate(-PELVIS.x, -PELVIS.y); drawArmPiece(g, s, A[s].u, A[s].f, 'fore'); g.restore();
    }
  }
  res.head = toWorld(P, V(R.neck[0], R.neck[1] - 330));
  return res;
};
// mouth flaps for a speaking window (syllable-ish rhythm, settles closed)
E.talk = (t, t0, t1, seed = 1) => {
  if (t < t0 || t > t1) return null;
  const k = Math.floor((t - t0) * 9 + seed * 7), r = Math.sin(k * 12.9898 + seed) * 43758.5453 % 1;
  return ['slight', 'wide', 'slight', 'closed', 'wide', 'slight'][Math.floor(Math.abs(r) * 6)];
};

// ---------- camera ----------
E.camera = keys => { const tr = E.track(keys); return t => tr(t); };
E.applyCamera = (g, c, W, H, t) => {
  const sh = c.shake ? c.shake * Math.max(0, 1 - (t - (c.shakeT || 0)) / .35) : 0;
  const ox = sh ? Math.sin(t * 90) * sh : 0, oy = sh ? Math.cos(t * 77) * sh : 0;
  g.translate(W / 2 + ox, H / 2 + oy); g.scale(c.z, c.z); g.translate(-c.x, -c.y);
};

// ---------- props (drawn in code: crisp at any zoom, nothing to license) ----------
E.props = {
  level(g, x, y, ang, s, st = {}) {   // held at its middle; long axis along ang (+90°)
    g.save(); g.translate(x, y); g.rotate(st.abs ?? (ang + (st.turn ?? Math.PI / 2))); const k = s / .43 * .9; g.scale(k, k);
    g.translate(st.ox ?? 0, st.oy ?? 0);
    g.fillStyle = '#ffcf1f'; g.strokeStyle = '#1a1a1a'; g.lineWidth = 5; g.fillRect(-170, -22, 340, 44); g.strokeRect(-170, -22, 340, 44);
    g.fillStyle = '#1a1a1a'; g.fillRect(-170, -22, 22, 44); g.fillRect(148, -22, 22, 44);
    g.fillStyle = '#c8f2b8'; g.fillRect(-48, -14, 96, 28); g.strokeRect(-48, -14, 96, 28);
    g.lineWidth = 3; g.beginPath(); g.moveTo(-14, -14); g.lineTo(-14, 14); g.moveTo(14, -14); g.lineTo(14, 14); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse((st.bubble || 0) * 36, 0, 11, 8, 0, 0, Math.PI * 2); g.fill(); g.lineWidth = 2; g.stroke();
    g.restore();
  },
  clipboard(g, x, y, ang, s, st = {}) {
    g.save(); g.translate(x, y); g.rotate(st.tilt ?? -.1); const k = s / .43 * .9; g.scale(k, k * (1 - .72 * (st.flat || 0))); g.translate(st.dx ?? 20, st.dy ?? -60);
    g.fillStyle = '#8a5a2b'; g.strokeStyle = '#111'; g.lineWidth = 5; g.fillRect(-100, -135, 200, 270); g.strokeRect(-100, -135, 200, 270);
    g.fillStyle = '#f5f1e6'; g.fillRect(-80, -105, 160, 220); g.fillStyle = '#9aa3ad'; g.fillRect(-36, -150, 72, 32);
    g.font = '800 20px Inter, sans-serif'; g.fillStyle = '#333'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText('INSPECTION', 0, -78);
    g.strokeStyle = '#9aa3ad'; g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-62, -50 + i * 26); g.lineTo(62, -50 + i * 26); g.stroke(); }
    if (st.ticks) { g.strokeStyle = '#1a1a1a'; g.lineWidth = 4; for (let i = 0; i < Math.min(5, st.ticks); i++) { g.beginPath(); g.moveTo(-60, -56 + i * 26); g.lineTo(-48, -46 + i * 26); g.lineTo(-30, -70 + i * 26); g.stroke(); } }
    if (st.fail > 0) { const f = clamp01(st.fail * 4); g.globalAlpha = clamp01(st.fail * 3); g.save(); g.rotate(-14 * DEG); g.scale(1 + (1 - f) * .8, 1 + (1 - f) * .8); g.strokeStyle = '#d9381e'; g.lineWidth = 7; g.strokeRect(-78, -30, 156, 60); g.fillStyle = '#d9381e'; g.font = '400 50px Anton, Impact, sans-serif'; g.textBaseline = 'middle'; g.fillText('FAIL', 0, 2); g.restore(); }
    g.restore();
  },
  pencil(g, x, y, ang, s) {
    g.save(); g.translate(x, y); g.rotate(ang - .6); const k = s / .43; g.scale(k, k);
    g.fillStyle = '#ffb000'; g.strokeStyle = '#111'; g.lineWidth = 4; g.fillRect(-10, -70, 20, 110); g.strokeRect(-10, -70, 20, 110);
    g.fillStyle = '#f0c9a0'; g.beginPath(); g.moveTo(-10, 40); g.lineTo(10, 40); g.lineTo(0, 66); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#e88'; g.fillRect(-10, -86, 20, 16); g.strokeRect(-10, -86, 20, 16); g.restore();
  },
  mug(g, x, y, ang, s) {
    g.save(); g.translate(x, y); const k = s / .43; g.scale(k, k); g.translate(14, -10);
    g.fillStyle = '#f5f1e6'; g.strokeStyle = '#111'; g.lineWidth = 5; g.fillRect(-34, -60, 68, 76); g.strokeRect(-34, -60, 68, 76);
    g.beginPath(); g.arc(40, -24, 18, -Math.PI / 2, Math.PI / 2); g.stroke(); g.fillStyle = '#FF6A00'; g.fillRect(-34, -38, 68, 18);
    g.restore();
  },
};
E.duck = (g, x, y, s) => {
  g.save(); g.translate(x, y); g.scale(s, s); g.lineWidth = 4; g.strokeStyle = '#3a2a00';
  g.fillStyle = '#ffd23f'; g.beginPath(); g.ellipse(0, 0, 34, 22, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.arc(22, -24, 16, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(36, -26); g.lineTo(52, -21); g.lineTo(36, -16); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#111'; g.beginPath(); g.arc(27, -28, 3, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(21, -36, 14, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillRect(3, -38, 36, 5);
  g.restore();
};

// ---------- sound: event list -> mixed buffer (all generated, nothing to license) ----------
E.renderAudio = async (events, dur, opt = {}) => {
  const SR = 48000, off = new OfflineAudioContext(1, Math.ceil(dur * SR), SR), out = off.destination;
  const nb = off.createBuffer(1, SR, SR), nd = nb.getChannelData(0); let sd = 7; for (let i = 0; i < nd.length; i++) { sd = (sd * 16807) % 2147483647; nd[i] = sd / 1073741823.5 - 1; }
  const noise = () => { const n = off.createBufferSource(); n.buffer = nb; return n; };
  const env = (t, pk, a, d) => { const gn = off.createGain(); gn.gain.setValueAtTime(.0001, t); gn.gain.exponentialRampToValueAtTime(pk, t + a); gn.gain.exponentialRampToValueAtTime(.0001, t + a + d); gn.connect(out); return gn; };
  const band = (t, f, q, pk, a, d) => { const n = noise(), bp = off.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; n.connect(bp); bp.connect(env(t, pk, a, d)); n.start(t); n.stop(t + a + d + .05); };
  const tone = (t, f0, f1, type, pk, d) => { const o = off.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); o.connect(env(t, pk, .005, d)); o.start(t); o.stop(t + d + .05); };
  const SFX = {
    step: t => { band(t, 1900, 2, .4, .002, .05); band(t + .045, 850, 3, .22, .002, .04); },           // flip-flop slap
    whoosh: t => { const n = noise(), bp = off.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4; bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(2800, t + .5); n.connect(bp); bp.connect(env(t, .22, .3, .35)); n.start(t); n.stop(t + .75); },
    clack: t => { band(t, 2500, 6, .5, .001, .06); tone(t, 220, 180, 'square', .07, .08); },
    creak: t => { const o = off.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(140, t); o.frequency.linearRampToValueAtTime(90, t + .9); const bp = off.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 7; o.connect(bp); bp.connect(env(t, .3, .15, .9)); o.start(t); o.stop(t + 1.1); },
    boing: t => tone(t, 620, 170, 'sine', .35, .45),
    tap: t => { band(t, 1200, 3, .35, .001, .05); tone(t, 160, 120, 'sine', .25, .08); },
    scribble: t => { for (let k = 0; k < 6; k++) band(t + k * .085, 3800, 4, .16, .005, .05); },
    stamp: t => { tone(t, 120, 40, 'sine', .9, .35); band(t, 2500, 1, .5, .002, .07); },
    thud: t => tone(t, 110, 42, 'sine', .8, .4),
    rumble: t => { const n = noise(), lp = off.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 180; n.connect(lp); lp.connect(env(t, .5, .2, 1.4)); n.start(t); n.stop(t + 1.7); },
    pop: t => tone(t, 300, 900, 'sine', .2, .08),
    ding: t => { tone(t, 880, 870, 'sine', .16, .9); tone(t, 1320, 1310, 'sine', .07, .9); },
    scrape: t => band(t, 600, 1.5, .18, .05, .35),
  };
  for (const e of events) if (SFX[e.k]) SFX[e.k](e.t);
  if (opt.music !== false) {   // light, original groove under everything
    const bus = off.createGain(); bus.gain.value = opt.musicLevel ?? .08; bus.connect(out); const beat = 60 / (opt.bpm || 104);
    for (let k = 0; k * beat < dur - .3; k++) { const t = k * beat;
      if (k % 2 === 0) { const o = off.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(45, t + .12); const gk = off.createGain(); gk.gain.setValueAtTime(.0001, t); gk.gain.exponentialRampToValueAtTime(.8, t + .003); gk.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(gk); gk.connect(bus); o.start(t); o.stop(t + .3); }
      if (k % 4 === 0) { const b = off.createOscillator(); b.type = 'triangle'; b.frequency.value = [110, 87.3, 130.8, 98][Math.floor(k / 4) % 4]; const gb = off.createGain(); gb.gain.setValueAtTime(.0001, t); gb.gain.exponentialRampToValueAtTime(.5, t + .02); gb.gain.exponentialRampToValueAtTime(.05, t + beat * 3.8); b.connect(gb); gb.connect(bus); b.start(t); b.stop(t + beat * 4); } }
  }
  const buf = await off.startRendering(), d = buf.getChannelData(0); let pk = 0; for (const v of d) pk = Math.max(pk, Math.abs(v));
  const gn = .89 / (pk || 1); for (let i = 0; i < d.length; i++) d[i] *= gn; return d;
};
window.BonesEngine = E;
})();
