const $ = id => document.getElementById(id);
const cv = $('cv'), cx = cv.getContext('2d'), svg = $('net'), S = 400, G = 40;
const BLUE = [31, 111, 235], ORG = [232, 89, 12];
let pts = [], net = new Net(2), H = 2, lr = 0.1, brush = 1;
let pending = null, hi = null, epoch = 0, auto = false, drag = null;

const rnd = s => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5 * s;
const cl = v => Math.max(-.95, Math.min(.95, v));
const fw = v => v.toFixed(2);
const fd = v => (v >= 0 ? '+' : '') + v.toFixed(Math.abs(v) < .01 ? 4 : 2);
const px = x => (x + 1) / 2 * S, py = y => (1 - y) / 2 * S;

/* ---------- presets (c: 1 = Class A blue, 0 = Class B orange) ---------- */
const PRESETS = {
  blank: () => [],
  linear() {
    const a = [];
    for (let i = 0; i < 40; i++) {
      a.push({ x: cl(-.45 + rnd(.25)), y: cl(-.45 + rnd(.25)), c: 1 });
      a.push({ x: cl(.45 + rnd(.25)), y: cl(.45 + rnd(.25)), c: 0 });
    }
    return a;
  },
  xor() {
    const a = [];
    [[.5, .5, 1], [-.5, -.5, 1], [.5, -.5, 0], [-.5, .5, 0]].forEach(q => {
      for (let i = 0; i < 20; i++) a.push({ x: cl(q[0] + rnd(.18)), y: cl(q[1] + rnd(.18)), c: q[2] });
    });
    return a;
  },
  circles() {
    const a = [];
    for (let i = 0; i < 50; i++) {
      let t = Math.random() * 6.283, r = .25 + rnd(.07);
      a.push({ x: cl(r * Math.cos(t)), y: cl(r * Math.sin(t)), c: 1 });
      t = Math.random() * 6.283; r = .7 + rnd(.07);
      a.push({ x: cl(r * Math.cos(t)), y: cl(r * Math.sin(t)), c: 0 });
    }
    return a;
  },
  moons() {
    const a = [];
    for (let i = 0; i < 50; i++) {
      let t = Math.random() * Math.PI;
      a.push({ x: cl(.55 * Math.cos(t) - .2 + rnd(.06)), y: cl(.55 * Math.sin(t) - .15 + rnd(.06)), c: 1 });
      t = Math.random() * Math.PI;
      a.push({ x: cl(.55 * Math.cos(t) + .2 + rnd(.06)), y: cl(-.55 * Math.sin(t) + .15 + rnd(.06)), c: 0 });
    }
    return a;
  }
};

/* ---------- canvas ---------- */
function dot(p, r) {
  cx.beginPath(); cx.arc(px(p.x), py(p.y), r, 0, 7);
  cx.fillStyle = p.c ? '#1f6feb' : '#e8590c'; cx.fill();
  cx.lineWidth = 2; cx.strokeStyle = '#111'; cx.stroke();
}
function draw() {
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, S, S);
  for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
    const p = net.predict([(i + .5) / G * 2 - 1, 1 - (j + .5) / G * 2]);
    cx.fillStyle = `rgba(${ORG.map((o, k) => Math.round(o + (BLUE[k] - o) * p)).join()},.5)`;
    cx.fillRect(i * S / G, j * S / G, S / G + 1, S / G + 1);
  }
  cx.strokeStyle = 'rgba(0,0,0,.3)'; cx.lineWidth = 1; cx.beginPath();
  cx.moveTo(S / 2, 0); cx.lineTo(S / 2, S); cx.moveTo(0, S / 2); cx.lineTo(S, S / 2); cx.stroke();
  pts.forEach(p => dot(p, 6));
  if (hi) {
    cx.beginPath(); cx.arc(px(hi.x), py(hi.y), 14, 0, 7);
    cx.lineWidth = 6; cx.strokeStyle = '#111'; cx.stroke();
    cx.lineWidth = 3; cx.strokeStyle = '#ffd400'; cx.stroke();
    dot(hi, 7);
  }
}

/* ---------- network graph ---------- */
const pos = (l, i) => {
  const n = net.sizes[l], m = net.sizes.length;
  return { x: 60 + l * (320 / (m - 1)), y: 170 + (i - (n - 1) / 2) * 75 };
};
function renderNet() {
  let e = '', t = '', n = '';
  net.L.forEach((ly, l) => ly.W.forEach((row, o) => row.forEach((w, i) => {
    const a = pos(l, i), b = pos(l + 1, o), f = l === 0 ? .3 : .5;
    const mx = a.x + (b.x - a.x) * f, my = a.y + (b.y - a.y) * f;
    const col = w >= 0 ? '#1f6feb' : '#d1242f', sw = 1 + Math.min(Math.abs(w), 5) * 2;
    e += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
    e += `<line class="hit" data-k="${l},${o},${i}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/>`;
    t += `<text class="wl" x="${mx}" y="${my + 4}">${fw(w)}</text>`;
    if (pending) t += `<text class="dl" x="${mx}" y="${my - 10}">Δ${fd(pending.dW[l][o][i])}</text>`;
  })));
  net.sizes.forEach((sz, l) => {
    for (let i = 0; i < sz; i++) {
      const p = pos(l, i);
      n += `<circle cx="${p.x}" cy="${p.y}" r="18" class="node"/>`;
      if (l === 0) n += `<text class="nl" x="${p.x}" y="${p.y + 5}">x${i + 1}</text>`;
      else {
        const last = l === net.sizes.length - 1;
        if (last) n += `<text class="nl" x="${p.x}" y="${p.y + 5}">ŷ</text>`;
        n += `<text class="bl" x="${p.x}" y="${p.y + 34}">b=${fw(net.L[l - 1].b[i])}</text>`;
        if (pending) n += `<text class="dl" x="${p.x}" y="${p.y + 49}">Δb${fd(pending.db[l - 1][i])}</text>`;
      }
    }
  });
  svg.innerHTML = e + n + t;
}

function metrics() {
  $('ep').textContent = epoch;
  if (!pts.length) { $('loss').textContent = '-'; $('acc').textContent = '-'; return; }
  let L = 0, ok = 0;
  pts.forEach(p => {
    const q = net.predict([p.x, p.y]);
    L -= p.c ? Math.log(q + 1e-9) : Math.log(1 - q + 1e-9);
    ok += (q > .5) === !!p.c;
  });
  $('loss').textContent = (L / pts.length).toFixed(3);
  $('acc').textContent = Math.round(100 * ok / pts.length) + '%';
}

function refresh() {
  draw(); renderNet(); metrics();
  $('stepPt').textContent = pending ? 'Apply Δw' : 'Step 1 Point';
  $('stepPt').classList.toggle('go', !!pending);
}

/* ---------- training ---------- */
function stepPoint() {
  if (!pts.length) return;
  const log = $('log');
  if (!pending) {
    auto = false; $('auto').textContent = 'Auto-Train';
    const p = pts[Math.floor(Math.random() * pts.length)];
    pending = net.compute([p.x, p.y], p.c, lr); pending.pt = p; hi = p;
    log.innerHTML = `<b>Forward pass</b> on point (x₁, x₂) = (${fw(p.x)}, ${fw(p.y)}). Target: <b>${p.c ? 'Class A (1)' : 'Class B (0)'}</b>.<br>` +
      `Prediction ŷ = <b>${pending.p.toFixed(3)}</b>. Error = ŷ − target = <b>${fd(pending.err)}</b>.<br>` +
      `Green Δ values show each change, Δw = −rate × error × input. Press <b>Apply Δw</b> to update the network.`;
  } else {
    net.apply(pending);
    const p = pending.pt, q = net.predict([p.x, p.y]);
    log.innerHTML = `<b>Applied.</b> Prediction for that point moved from ${pending.p.toFixed(3)} to <b>${q.toFixed(3)}</b> (target ${p.c}).`;
    pending = null;
  }
  refresh();
}
function runEpoch() {
  if (!pts.length) return;
  pending = null; hi = null;
  [...pts].sort(() => Math.random() - .5).forEach(p => net.apply(net.compute([p.x, p.y], p.c, lr)));
  epoch++; refresh();
}
function tick() { if (!auto) return; runEpoch(); setTimeout(tick, 1000 / $('spd').value); }
function newNet() { net.init(H); epoch = 0; pending = null; hi = null; refresh(); }
function setW(d, v) {
  net.L[d.l].W[d.o][d.i] = Math.max(-9.99, Math.min(9.99, v));
  pending = null; refresh();
}

/* ---------- events ---------- */
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  e.preventDefault();
  const r = cv.getBoundingClientRect();
  pts.push({ x: (e.clientX - r.left) / r.width * 2 - 1, y: 1 - (e.clientY - r.top) / r.height * 2, c: e.button === 2 ? 1 - brush : brush });
  pending = null; refresh();
});
svg.addEventListener('pointerdown', e => {
  const k = e.target.dataset && e.target.dataset.k;
  if (!k) return;
  const [l, o, i] = k.split(',').map(Number);
  drag = { l, o, i, y: e.clientY, w: net.L[l].W[o][i], moved: false };
  e.preventDefault();
});
window.addEventListener('pointermove', e => {
  if (!drag) return;
  const dy = drag.y - e.clientY;
  if (Math.abs(dy) > 3) drag.moved = true;
  if (drag.moved) setW(drag, drag.w + dy * .03);
});
window.addEventListener('pointerup', () => {
  if (!drag) return;
  const d = drag; drag = null;
  if (!d.moved) {
    const v = parseFloat(prompt('Weight value:', fw(d.w)));
    if (!isNaN(v)) setW(d, v);
  }
});

$('preset').onchange = e => { pts = PRESETS[e.target.value](); epoch = 0; pending = null; hi = null; refresh(); };
$('clear').onclick = () => { pts = []; epoch = 0; pending = null; hi = null; $('preset').value = 'blank'; refresh(); };
$('brush').onclick = () => {
  brush = 1 - brush;
  $('brush').textContent = brush ? 'Brush: Class A' : 'Brush: Class B';
  $('brush').className = brush ? 'a' : 'b';
};
$('hid').oninput = e => { H = +e.target.value; $('hv').textContent = H; newNet(); };
$('lrs').oninput = e => { lr = Math.pow(10, +e.target.value); $('lv').textContent = lr.toFixed(lr < .01 ? 4 : lr < 1 ? 3 : 2); };
$('spd').oninput = e => { $('sv').textContent = e.target.value; };
$('stepPt').onclick = stepPoint;
$('stepEp').onclick = () => { auto = false; $('auto').textContent = 'Auto-Train'; runEpoch(); };
$('auto').onclick = () => { auto = !auto; $('auto').textContent = auto ? 'Pause' : 'Auto-Train'; if (auto) tick(); };
$('reset').onclick = newNet;

pts = PRESETS.xor();
refresh();
