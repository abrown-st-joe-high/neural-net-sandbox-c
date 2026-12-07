// Tiny fully connected net: 2 inputs -> [0-4 hidden, tanh] -> 1 output (sigmoid).
// Loss: binary cross-entropy, so the output error term is simply (prediction - target).
class Net {
  constructor(h) { this.init(h); }

  init(h) {
    const s = h ? [2, h, 1] : [2, 1];
    this.sizes = s;
    this.L = [];
    for (let l = 0; l < s.length - 1; l++) {
      this.L.push({
        W: Array.from({ length: s[l + 1] }, () => Array.from({ length: s[l] }, () => Math.random() * 2 - 1)),
        b: Array(s[l + 1]).fill(0)
      });
    }
  }

  // Returns activations for every layer (index 0 = inputs).
  forward(x) {
    const A = [x];
    this.L.forEach((ly, l) => {
      const last = l === this.L.length - 1, a = A[l];
      A.push(ly.W.map((row, o) => {
        const z = row.reduce((s, w, i) => s + w * a[i], ly.b[o]);
        return last ? 1 / (1 + Math.exp(-z)) : Math.tanh(z);
      }));
    });
    return A;
  }

  predict(x) { const A = this.forward(x); return A[A.length - 1][0]; }

  // Forward + backprop for one point. Returns the exact changes (-lr * gradient)
  // for every weight (dW) and bias (db) WITHOUT applying them.
  compute(x, y, lr) {
    const A = this.forward(x), n = this.L.length, p = A[n][0];
    let d = [p - y];
    const dW = [], db = [];
    for (let l = n - 1; l >= 0; l--) {
      const ly = this.L[l], a = A[l];
      dW[l] = d.map(dl => a.map(ai => -lr * dl * ai));
      db[l] = d.map(dl => -lr * dl);
      if (l > 0) d = a.map((ai, i) => ly.W.reduce((s, row, o) => s + row[i] * d[o], 0) * (1 - ai * ai));
    }
    return { p, err: p - y, dW, db };
  }

  apply(r) {
    this.L.forEach((ly, l) => {
      ly.W.forEach((row, o) => row.forEach((_, i) => { row[i] += r.dW[l][o][i]; }));
      ly.b.forEach((_, o) => { ly.b[o] += r.db[l][o]; });
    });
  }
}
