// Pure-JS forward pass for a small KataGo network (model format version 8, text ".txt" export),
// enough to rank moves by policy and read the side-to-move win probability. Runs at the actual
// board size (no padding to 19x19); ladder and pass-alive input features are left at zero.

/** @typedef {{ kind: 'conv', ky: number, kx: number, ic: number, oc: number, wt: Float32Array }} Conv */
/** @typedef {{ kind: 'bn', c: number, scale: Float32Array, shift: Float32Array }} Norm */
/** @typedef {{ kind: 'mat', ic: number, oc: number, w: Float32Array }} Mat */

/** Tokenizer over the text export: names and numbers separated by whitespace. @param {string} text */
function tokens(text) {
  let pos = 0;
  const next = () => {
    while (pos < text.length && text.charCodeAt(pos) <= 32) pos++;
    const start = pos;
    while (pos < text.length && text.charCodeAt(pos) > 32) pos++;
    if (start === pos) throw Error('Unexpected end of network file');
    return text.slice(start, pos);
  };
  return {
    word: next,
    int: () => {
      const s = next(),
        v = Number(s);
      if (!Number.isInteger(v)) throw Error(`Expected an integer, got ${s}`);
      return v;
    },
    floats: (/** @type {number} */ count) => {
      const out = new Float32Array(count);
      for (let i = 0; i < count; i++) out[i] = Number(next());
      return out;
    },
  };
}

/** Parses a version-8 KataGo text network. @param {string} text */
export function parseNet(text) {
  const t = tokens(text);
  const conv = () => {
    t.word();
    const ky = t.int(),
      kx = t.int(),
      ic = t.int(),
      oc = t.int();
    t.int();
    t.int();
    // File order is [y][x][ic][oc], which is what the channel-last convolution wants.
    const wt = t.floats(ky * kx * ic * oc);
    return /** @type {Conv} */ ({ kind: 'conv', ky, kx, ic, oc, wt });
  };
  const norm = () => {
    t.word();
    const c = t.int(),
      eps = Number(t.word()),
      hasScale = t.int(),
      hasBias = t.int();
    const mean = t.floats(c),
      variance = t.floats(c),
      scale = hasScale ? t.floats(c) : new Float32Array(c).fill(1),
      bias = hasBias ? t.floats(c) : new Float32Array(c);
    const s = new Float32Array(c),
      b = new Float32Array(c);
    for (let i = 0; i < c; i++) {
      s[i] = scale[i] / Math.sqrt(variance[i] + eps);
      b[i] = bias[i] - mean[i] * s[i];
    }
    return /** @type {Norm} */ ({ kind: 'bn', c, scale: s, shift: b });
  };
  const mat = () => {
    t.word();
    const ic = t.int(),
      oc = t.int();
    return /** @type {Mat} */ ({ kind: 'mat', ic, oc, w: t.floats(ic * oc) });
  };
  const bias = () => {
    t.word();
    return t.floats(t.int());
  };
  const act = () => t.word();

  const name = t.word(),
    version = t.int();
  if (version !== 8) throw Error(`Unsupported KataGo model version ${version}`);
  const inputs = t.int(),
    globals = t.int();
  if (t.word() !== 'trunk') throw Error('Bad network file: no trunk');
  const blocks = t.int(),
    trunkC = t.int();
  t.int(); // mid channels
  t.int(); // regular channels
  t.int(); // dilated channels (unused)
  t.int(); // gpool channels
  const conv1 = conv(),
    ginput = mat(),
    trunk = [];
  for (let k = 0; k < blocks; k++) {
    const kind = t.word();
    t.word();
    if (kind === 'ordinary_block') {
      const n1 = norm();
      act();
      const w1 = conv(),
        n2 = norm();
      act();
      trunk.push({ kind, n1, w1, n2, w2: conv() });
    } else if (kind === 'gpool_block') {
      const n1 = norm();
      act();
      const w1a = conv(),
        w1b = conv(),
        n1b = norm();
      act();
      const w1r = mat(),
        n2 = norm();
      act();
      trunk.push({ kind, n1, w1a, w1b, n1b, w1r, n2, w2: conv() });
    } else throw Error(`Unknown block ${kind}`);
  }
  const trunkNorm = norm();
  act();
  if (t.word() !== 'policyhead') throw Error('Bad network file: no policy head');
  const p1 = conv(),
    g1 = conv(),
    g1n = norm();
  act();
  const g2 = mat(),
    p1n = norm();
  act();
  const p2 = conv(),
    pass = mat();
  if (t.word() !== 'valuehead') throw Error('Bad network file: no value head');
  const v1 = conv(),
    v1n = norm();
  act();
  const v2 = mat(),
    v2b = bias();
  act();
  const v3 = mat(),
    v3b = bias();
  return {
    name,
    inputs,
    globals,
    trunkC,
    conv1,
    ginput,
    trunk,
    trunkNorm,
    policy: { p1, g1, g1n, g2, p1n, p2, pass },
    value: { v1, v1n, v2, v2b, v3, v3b },
  };
}

/**
 * Convolution with zero padding over an n×n plane stack (channel-major in and out). Internally
 * channel-last so the inner loop runs over output channels with the weights in file order, and
 * zero inputs (common after ReLU) are skipped.
 * @param {Conv} c @param {Float32Array} x @param {number} n
 */
function convolve(c, x, n) {
  const area = n * n,
    { ic, oc, ky, kx, wt } = c,
    pad = (ky - 1) >> 1,
    P = n + 2 * pad,
    inH = new Float32Array(P * P * ic),
    outH = new Float32Array(area * oc),
    value = new Float32Array(4),
    row = new Int32Array(4);
  for (let i = 0; i < ic; i++)
    for (let y = 0; y < n; y++)
      for (let xx = 0; xx < n; xx++)
        inH[((y + pad) * P + xx + pad) * ic + i] = x[i * area + y * n + xx];
  for (let y = 0; y < n; y++)
    for (let xx = 0; xx < n; xx++) {
      const ob = (y * n + xx) * oc;
      for (let dy = 0; dy < ky; dy++)
        for (let dx = 0; dx < kx; dx++) {
          const ib = ((y + dy) * P + xx + dx) * ic,
            wb = (dy * kx + dx) * ic * oc;
          // Four non-zero inputs share one pass over the outputs: a quarter of the loads and stores.
          let found = 0;
          for (let i = 0; i < ic; i++) {
            const a = inH[ib + i];
            if (a === 0) continue;
            value[found] = a;
            row[found++] = wb + i * oc;
            if (found < 4) continue;
            found = 0;
            const a0 = value[0],
              a1 = value[1],
              a2 = value[2],
              a3 = value[3],
              r0 = row[0],
              r1 = row[1],
              r2 = row[2],
              r3 = row[3];
            for (let o = 0; o < oc; o++)
              outH[ob + o] += a0 * wt[r0 + o] + a1 * wt[r1 + o] + a2 * wt[r2 + o] + a3 * wt[r3 + o];
          }
          for (let k = 0; k < found; k++) {
            const a = value[k],
              r = row[k];
            for (let o = 0; o < oc; o++) outH[ob + o] += a * wt[r + o];
          }
        }
    }
  const out = new Float32Array(oc * area);
  for (let p = 0; p < area; p++) for (let o = 0; o < oc; o++) out[o * area + p] = outH[p * oc + o];
  return out;
}

/** Batch norm then ReLU, in place. @param {Norm} b @param {Float32Array} x @param {number} area */
function normRelu(b, x, area) {
  for (let c = 0; c < b.c; c++) {
    const s = b.scale[c],
      h = b.shift[c];
    for (let i = c * area, e = i + area; i < e; i++) {
      const v = x[i] * s + h;
      x[i] = v > 0 ? v : 0;
    }
  }
  return x;
}

/** @param {Mat} m @param {Float32Array} v */
function matmul(m, v) {
  const out = new Float32Array(m.oc);
  for (let i = 0; i < m.ic; i++) {
    const a = v[i];
    if (a === 0) continue;
    for (let o = 0; o < m.oc; o++) out[o] += a * m.w[i * m.oc + o];
  }
  return out;
}

/**
 * KataGo global pooling: per channel mean, size-scaled mean and either max (trunk/policy) or a
 * second size-scaled mean (value head).
 * @param {Float32Array} x @param {number} c @param {number} n @param {boolean} valueHead
 */
function gpool(x, c, n, valueHead) {
  const area = n * n,
    b = (n - 14) / 10,
    out = new Float32Array(c * 3);
  for (let k = 0; k < c; k++) {
    let sum = 0,
      max = -Infinity;
    for (let i = k * area, e = i + area; i < e; i++) {
      sum += x[i];
      if (x[i] > max) max = x[i];
    }
    const mean = sum / area;
    out[k] = mean;
    out[c + k] = mean * b;
    out[2 * c + k] = valueHead ? mean * (b * b - 0.1) : max;
  }
  return out;
}

/**
 * Builds the 22 spatial + 19 global v8 inputs from the side to move's point of view.
 * @param {number[]} board 0 empty, 1 black, 2 white @param {number} n @param {number} toMove
 * @param {number[]} recent recent move points, oldest first, alternating colours, -1 for pass
 * @param {number} komi White's komi @param {number} koPoint simple-ko forbidden point or -1
 */
export function features(board, n, toMove, recent, komi, koPoint = -1) {
  const area = n * n,
    spatial = new Float32Array(22 * area),
    global = new Float32Array(19),
    opp = 3 - toMove;
  const libs = libertyCounts(board, n);
  for (let p = 0; p < area; p++) {
    spatial[p] = 1;
    if (board[p] === toMove) spatial[area + p] = 1;
    else if (board[p] === opp) spatial[2 * area + p] = 1;
    if (board[p]) {
      const l = libs[p];
      if (l >= 1 && l <= 3) spatial[(2 + l) * area + p] = 1;
    }
  }
  if (koPoint >= 0) spatial[6 * area + koPoint] = 1;
  // Last five moves: channel 9 is the opponent's last move, 10 ours before it, and so on.
  for (let k = 0; k < 5 && k < recent.length; k++) {
    const p = recent[recent.length - 1 - k];
    if (p >= 0) spatial[(9 + k) * area + p] = 1;
    else global[k] = 1;
  }
  const selfKomi = toMove === 2 ? komi : -komi;
  global[5] = selfKomi / 20;
  // Area scoring: the parity wave of komi tells the net whether a draw is possible.
  const even = area % 2 === 0,
    floor = even ? Math.floor(selfKomi / 2) * 2 : Math.floor((selfKomi - 1) / 2) * 2 + 1,
    d = selfKomi - floor;
  global[18] = d < 0.5 ? d : d < 1.5 ? 1 - d : d - 2;
  return { spatial, global };
}

/** Liberty count of the group at every occupied point. @param {number[]} board @param {number} n */
function libertyCounts(board, n) {
  const area = n * n,
    out = new Int32Array(area),
    seen = new Int32Array(area),
    libMark = new Int32Array(area);
  let stamp = 0;
  for (let p = 0; p < area; p++) {
    if (!board[p] || out[p]) continue;
    stamp++;
    const stack = [p],
      group = [];
    seen[p] = stamp;
    let libs = 0;
    while (stack.length) {
      const q = /** @type {number} */ (stack.pop());
      group.push(q);
      const x = q % n,
        near = [];
      if (x > 0) near.push(q - 1);
      if (x < n - 1) near.push(q + 1);
      if (q >= n) near.push(q - n);
      if (q < area - n) near.push(q + n);
      for (const r of near) {
        if (!board[r]) {
          if (libMark[r] !== stamp) {
            libMark[r] = stamp;
            libs++;
          }
        } else if (board[r] === board[p] && seen[r] !== stamp) {
          seen[r] = stamp;
          stack.push(r);
        }
      }
    }
    for (const q of group) out[q] = libs;
  }
  return out;
}

/**
 * Runs the network. Returns policy logits per point plus pass (illegal points are not masked) and
 * the side to move's win probability.
 * @param {ReturnType<typeof parseNet>} net @param {{ spatial: Float32Array, global: Float32Array }} input @param {number} n
 */
export function evaluate(net, input, n) {
  const area = n * n,
    C = net.trunkC;
  /** @type {Float32Array} */
  let x = convolve(net.conv1, input.spatial, n);
  const gb = matmul(net.ginput, input.global);
  for (let c = 0; c < C; c++) for (let i = c * area, e = i + area; i < e; i++) x[i] += gb[c];
  for (const b of net.trunk) {
    const h = normRelu(b.n1, x.slice(), area);
    let mid;
    if (b.kind === 'ordinary_block') mid = convolve(b.w1, h, n);
    else {
      mid = convolve(b.w1a, h, n);
      const g = normRelu(b.n1b, convolve(b.w1b, h, n), area),
        bias = matmul(b.w1r, gpool(g, b.w1b.oc, n, false));
      for (let c = 0; c < b.w1a.oc; c++)
        for (let i = c * area, e = i + area; i < e; i++) mid[i] += bias[c];
    }
    const out = convolve(b.w2, normRelu(b.n2, mid, area), n);
    for (let i = 0; i < x.length; i++) x[i] += out[i];
  }
  x = normRelu(net.trunkNorm, x, area);

  const P = net.policy,
    p1 = convolve(P.p1, x, n),
    g1 = normRelu(P.g1n, convolve(P.g1, x, n), area),
    pooled = gpool(g1, P.g1.oc, n, false),
    pb = matmul(P.g2, pooled);
  for (let c = 0; c < P.p1.oc; c++) for (let i = c * area, e = i + area; i < e; i++) p1[i] += pb[c];
  const spatialPolicy = convolve(P.p2, normRelu(P.p1n, p1, area), n),
    policy = new Float32Array(area + 1);
  policy.set(spatialPolicy.subarray(0, area));
  policy[area] = matmul(P.pass, pooled)[0];

  const V = net.value,
    v1 = normRelu(V.v1n, convolve(V.v1, x, n), area),
    h = matmul(V.v2, gpool(v1, V.v1.oc, n, true));
  for (let i = 0; i < h.length; i++) {
    const v = h[i] + V.v2b[i];
    h[i] = v > 0 ? v : 0;
  }
  const logits = matmul(V.v3, h).map((v, i) => v + V.v3b[i]),
    m = Math.max(...logits),
    e = logits.map((v) => Math.exp(v - m)),
    sum = e.reduce((a, b) => a + b, 0);
  return { policy, winrate: e[0] / sum, lossrate: e[1] / sum };
}
