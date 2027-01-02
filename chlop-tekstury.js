/* Tekstury sceny „Utrzymaj chłopa” – malowane w przeglądarce na canvasie, bez ani jednego pliku graficznego */
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rng = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let z = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    z = (z + Math.imul(z ^ (z >>> 7), 61 | z)) ^ z;
    return ((z ^ (z >>> 14)) >>> 0) / 4294967296;
  };
  const can = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.round(w);
    c.height = Math.round(h);
    return { c, g: c.getContext('2d'), w: c.width, h: c.height };
  };
  // Kolor z odchyłką jasności: [r, g, b] * k
  const rgb = (c, k, a) => 'rgba(' + c.map((v) => Math.round(clamp(v * (k == null ? 1 : k), 0, 255))).join(',') + ',' + (a == null ? 1 : a) + ')';
  const rr = (g, x, y, w, h, r) => {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  };

  /* ---------- szum (kafelkuje się bez szwu) ---------- */
  const fbm = function* (N, base, oct, seed) {
    const out = new Float32Array(N * N);
    let amp = 1;
    for (let o = 0, n = base; o < oct; o++, n *= 2, amp *= 0.5) {
      const r = rng(seed + o * 17);
      const L = new Float32Array(n * n);
      for (let i = 0; i < L.length; i++) L[i] = r();
      const k = n / N;
      for (let y = 0, i = 0; y < N; y++) {
        const y0 = (y * k) | 0;
        const ty = y * k - y0;
        const sy = ty * ty * (3 - 2 * ty);
        const r0 = y0 * n, r1 = ((y0 + 1) % n) * n;
        for (let x = 0; x < N; x++, i++) {
          const x0 = (x * k) | 0;
          const tx = x * k - x0;
          const sx = tx * tx * (3 - 2 * tx);
          const x1 = (x0 + 1) % n;
          const a = L[r0 + x0], b = L[r0 + x1], c = L[r1 + x0], d = L[r1 + x1];
          out[i] += amp * (a + (b - a) * sx + (c - a + (a - b - c + d) * sx) * sy);
        }
      }
      yield null;
    }
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < out.length; i++) { if (out[i] < lo) lo = out[i]; if (out[i] > hi) hi = out[i]; }
    for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
    return out;
  };
  const makeNoise = function* () {
    const S = 256;
    const a = yield* fbm(S, 4, 6, 11);
    const b = yield* fbm(S, 16, 4, 29);
    const r = rng(5);
    const w = new Float32Array(S * S), k = new Float32Array(S * S);
    for (let i = 0; i < w.length; i++) {
      w[i] = r();
      k[i] = 0.5 + (w[i] - 0.5) * 0.55 + (b[i] - 0.5) * 0.35 + (w[i] > 0.965 ? 0.3 : w[i] < 0.045 ? -0.3 : 0);
    }
    const mk = (R, G, B) => {
      const t = can(S, S);
      const d = t.g.createImageData(S, S);
      for (let i = 0, j = 0; i < w.length; i++, j += 4) {
        d.data[j] = R[i] * 255;
        d.data[j + 1] = G[i] * 255;
        d.data[j + 2] = B[i] * 255;
        d.data[j + 3] = 255;
      }
      t.g.putImageData(d, 0, 0);
      return t.c;
    };
    yield null;
    const tex = mk(a, b, w);
    yield null;
    return { tex, cloud: mk(a, a, a), blot: mk(b, b, b), grain: mk(k, k, k) };
  };
  // Nałożenie szumu na prostokąt (w pikselach) w wybranym trybie mieszania; kx, ky – powiększenie ziarna
  const veil = (t, src, op, al, kx, ky, x, y, w, h) => {
    const g = t.g;
    g.save();
    g.setTransform(kx, 0, 0, ky == null ? kx : ky, 0, 0);
    g.globalCompositeOperation = op;
    g.globalAlpha = al;
    g.fillStyle = g.createPattern(src, 'repeat');
    const k2 = ky == null ? kx : ky;
    g.fillRect((x || 0) / kx, (y || 0) / k2, (w == null ? t.w : w) / kx, (h == null ? t.h : h) / k2);
    g.restore();
  };
  // Łamana udająca pęknięcie
  const crack = (r, x, y, ang, len, step) => {
    const p = [[x, y]];
    for (let d = 0; d < len; d += step) {
      ang += (r() - 0.5) * 0.9;
      x += Math.cos(ang) * step;
      y += Math.sin(ang) * step;
      p.push([x, y]);
    }
    return p;
  };
  const line = (g, p, w, c) => {
    g.strokeStyle = c;
    g.lineWidth = w;
    g.beginPath();
    p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])));
    g.stroke();
  };
  // Kopułka: wysokość kamienia brukowego (R) i jego połysk (G)
  const dome = () => {
    const t = can(32, 32);
    const g = t.g;
    [[0, 70, 90], [1.5, 105, 120], [3, 140, 145], [5, 168, 165], [8, 188, 180], [11, 198, 186]].forEach(([i, h, s]) => {
      g.fillStyle = 'rgb(' + h + ',' + s + ',0)';
      rr(g, i, i, 32 - 2 * i, 32 - 2 * i, 7 - i * 0.35);
      g.fill();
    });
    return t.c;
  };

  /* ---------- chodnik: połowa szerokości (druga to lustro przesunięte wzdłuż ulicy), 3,55 × 6,4 m ---------- */
  const STONE = [[150, 146, 142], [138, 134, 132], [160, 154, 146], [132, 130, 134], [146, 138, 130]];
  const SETT = [[128, 124, 122], [112, 110, 112], [142, 132, 120], [120, 112, 108], [104, 104, 110], [136, 126, 122]];
  const setts = (a, m, D, r, x0, x1, y0, y1, sw, sl, pal) => {
    const cols = Math.round((x1 - x0) / sw);
    const rows = Math.round((y1 - y0) / sl);
    const w = (x1 - x0) / cols, l = (y1 - y0) / rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const jx = (r() - 0.5) * w * 0.12, jy = (r() - 0.5) * l * 0.12;
        const gw = w * (0.86 + r() * 0.1), gl = l * (0.84 + r() * 0.1);
        const x = x0 + (i + 0.5) * w + jx - gw / 2 + (j % 2 ? w * 0.18 : -w * 0.18) * (cols > 2 ? 1 : 0);
        const y = y0 + (j + 0.5) * l + jy - gl / 2;
        const xx = clamp(x, x0 + 0.004, x1 - gw - 0.004);
        a.fillStyle = rgb(pal[(r() * pal.length) | 0], 0.82 + r() * 0.3);
        rr(a, xx, y, gw, gl, Math.min(gw, gl) * 0.24);
        a.fill();
        m.globalAlpha = 0.82 + r() * 0.18;
        m.drawImage(D, xx, y, gw, gl);
        m.globalAlpha = 1;
      }
    }
  };
  const walk = function* (q, N) {
    const A = can(1024 * q, 2048 * q), M = can(1024 * q, 2048 * q);
    const a = A.g, m = M.g, r = rng(101);
    const D = dome();
    [a, m].forEach((g) => { g.setTransform(A.w / 3.55, 0, 0, A.h / 6.4, 0, 0); g.lineJoin = 'round'; g.lineCap = 'round'; });
    a.fillStyle = '#35322e';
    a.fillRect(0, 0, 3.55, 6.4);
    m.fillStyle = 'rgb(52,70,0)';
    m.fillRect(0, 0, 3.55, 6.4);
    // granitowe płyty 0,8 × 0,8 m układane na mijankę, każda lekko przechylona
    for (let c = 0; c < 3; c++) {
      for (let i = 0; i < 9; i++) {
        const s = rng(900 + c * 31 + (i % 8) * 7);
        const x = c * 0.8 + 0.006, y = i * 0.8 - (c % 2 ? 0.4 : 0) + 0.006, w = 0.788;
        const col = STONE[(s() * STONE.length) | 0];
        const k = 0.86 + s() * 0.24;
        a.fillStyle = rgb(col, k * 0.8);
        rr(a, x, y, w, w, 0.02);
        a.fill();
        a.fillStyle = rgb(col, k);
        rr(a, x + 0.006, y + 0.006, w - 0.012, w - 0.012, 0.018);
        a.fill();
        const gloss = 96 + s() * 70;
        const base = 150 + s() * 24;
        [[0, 0.52], [0.004, 0.72], [0.009, 0.88], [0.016, 1]].forEach(([d, f]) => {
          m.fillStyle = 'rgb(' + Math.round(base * f) + ',' + Math.round(gloss * (0.6 + 0.4 * f)) + ',0)';
          rr(m, x + d, y + d, w - 2 * d, w - 2 * d, 0.02);
          m.fill();
        });
        const an = s() * TAU;
        const tilt = m.createLinearGradient(x + 0.4 - Math.cos(an) * 0.4, y + 0.4 - Math.sin(an) * 0.4, x + 0.4 + Math.cos(an) * 0.4, y + 0.4 + Math.sin(an) * 0.4);
        tilt.addColorStop(0, 'rgba(255,' + Math.round(gloss) + ',0,.16)');
        tilt.addColorStop(1, 'rgba(0,' + Math.round(gloss) + ',0,.16)');
        m.fillStyle = tilt;
        rr(m, x + 0.016, y + 0.016, w - 0.032, w - 0.032, 0.02);
        m.fill();
      }
    }
    yield null;
    // rząd ciemnej kostki, pas drobnego bruku i krawężnik
    a.fillStyle = '#2a2825';
    a.fillRect(2.4, 0, 1.15, 6.4);
    setts(a, m, D, r, 2.405, 2.5, 0, 6.4, 0.095, 0.1, [[74, 72, 76], [66, 66, 72], [82, 78, 78]]);
    setts(a, m, D, r, 2.5, 3.2, 0, 6.4, 0.1, 0.1, SETT);
    for (let i = 0; i < 8; i++) {
      const y = i * 0.8 + 0.005;
      const k = 0.98 + r() * 0.16;
      a.fillStyle = rgb([160, 156, 152], k);
      rr(a, 3.205, y, 0.3, 0.79, 0.02);
      a.fill();
      [[0, 90], [0.008, 150], [0.02, 205], [0.035, 228]].forEach(([d, h]) => {
        m.fillStyle = 'rgb(' + h + ',150,0)';
        rr(m, 3.205 + d, y + d, 0.3 - 2 * d, 0.79 - 2 * d, 0.02);
        m.fill();
      });
    }
    a.fillStyle = 'rgba(40,38,40,.5)';
    a.fillRect(3.47, 0, 0.08, 6.4);
    yield null;
    // ziarno granitu, zacieki i przybrudzenia
    veil(A, N.grain, 'overlay', 0.5, q, q);
    veil(A, N.grain, 'soft-light', 0.5, 2 * q, 2 * q);
    veil(A, N.cloud, 'multiply', 0.34, 4 * q, 4 * q);
    veil(A, N.blot, 'soft-light', 0.5, 4 * q, 8 * q);
    veil(M, N.grain, 'overlay', 0.32, q, q);
    veil(M, N.cloud, 'soft-light', 0.5, 2 * q, 2 * q);
    yield null;
    // mech w fugach
    for (let i = 0; i < 90; i++) {
      const v = r() < 0.55;
      const x = v ? Math.round(r() * 3) * 0.8 : r() * 2.4;
      const c = Math.min(2, (x / 0.8) | 0);
      const y = v ? r() * 6.4 : Math.round(r() * 8) * 0.8 - (c % 2 ? 0.4 : 0);
      a.fillStyle = 'rgba(' + (52 + r() * 24 | 0) + ',' + (74 + r() * 26 | 0) + ',34,' + (0.1 + r() * 0.22) + ')';
      a.beginPath();
      a.ellipse(x, y, v ? 0.012 + r() * 0.02 : 0.03 + r() * 0.12, v ? 0.03 + r() * 0.12 : 0.012 + r() * 0.02, 0, 0, TAU);
      a.fill();
    }
    // pęknięcia i odpryski
    for (let i = 0; i < 6; i++) {
      const c = (r() * 3) | 0;
      const p = crack(r, c * 0.8 + 0.1 + r() * 0.5, 0.3 + r() * 5.4, r() * TAU, 0.5 + r() * 0.5, 0.05);
      line(a, p, 0.005, 'rgba(30,27,26,.72)');
      line(a, p.map(([x, y]) => [x + 0.005, y + 0.005]), 0.004, 'rgba(225,220,212,.16)');
      line(m, p, 0.009, 'rgba(60,50,0,.85)');
    }
    // stare gumy do żucia i plamy
    for (let i = 0; i < 34; i++) {
      const dark = r() < 0.6;
      a.fillStyle = dark ? 'rgba(48,45,46,' + (0.24 + r() * 0.3) + ')' : 'rgba(205,200,192,' + (0.1 + r() * 0.16) + ')';
      a.beginPath();
      a.ellipse(r() * 2.4, r() * 6.4, 0.01 + r() * 0.014, 0.01 + r() * 0.012, r() * 3, 0, TAU);
      a.fill();
    }
    yield { n: 'walkA', c: A.c };
    yield { n: 'walkM', c: M.c };
  };

  /* ---------- jezdnia od krawężnika po ścianę kamienic: 3,55–10,5 m × 12,8 m ---------- */
  const road = function* (q, N) {
    const A = can(1024 * q, 1024 * q), M = can(1024 * q, 1024 * q);
    const a = A.g, m = M.g, r = rng(202);
    const D = dome();
    const kx = A.w / 6.95, ky = A.h / 12.8;
    [a, m].forEach((g) => { g.setTransform(kx, 0, 0, ky, -3.55 * kx, 0); g.lineJoin = 'round'; g.lineCap = 'round'; });
    a.fillStyle = '#4b4c52';
    a.fillRect(3.55, 0, 6.95, 12.8);
    m.fillStyle = 'rgb(120,150,0)';
    m.fillRect(3.55, 0, 6.95, 12.8);
    // łaty nowszego asfaltu
    [[6.5, 1.2, 1.5, 2.6, 0.72], [3.85, 7.4, 0.5, 3.1, 0.78], [7.1, 8.2, 1.15, 2.1, 1.18]].forEach(([x, y, w, h, k]) => {
      a.fillStyle = rgb([70, 71, 77], k);
      a.fillRect(x, y, w, h);
      a.strokeStyle = 'rgba(18,18,22,.75)';
      a.lineWidth = 0.035;
      a.strokeRect(x, y, w, h);
      m.strokeStyle = 'rgb(140,215,0)';
      m.lineWidth = 0.035;
      m.strokeRect(x, y, w, h);
    });
    // ściek przy krawężniku
    a.fillStyle = '#6c6a69';
    a.fillRect(3.55, 0, 0.27, 12.8);
    m.fillStyle = 'rgb(96,170,0)';
    m.fillRect(3.55, 0, 0.27, 12.8);
    for (let i = 0; i < 26; i++) {
      a.fillStyle = 'rgba(25,24,26,.7)';
      a.fillRect(3.55, i * 0.4923, 0.27, 0.018);
    }
    // torowisko: bruk i dwie szyny
    a.fillStyle = '#26252a';
    a.fillRect(4.36, 0, 1.92, 12.8);
    m.fillStyle = 'rgb(50,80,0)';
    m.fillRect(4.36, 0, 1.92, 12.8);
    setts(a, m, D, r, 4.38, 4.55, 0, 12.8, 0.17, 0.2, SETT);
    setts(a, m, D, r, 4.67, 5.96, 0, 12.8, 0.1612, 0.1255, SETT);
    setts(a, m, D, r, 6.08, 6.26, 0, 12.8, 0.18, 0.2, SETT);
    yield null;
    veil(A, N.grain, 'overlay', 0.62, q * 0.5, q * 0.5);
    veil(A, N.grain, 'soft-light', 0.6, q, q);
    veil(A, N.cloud, 'multiply', 0.3, 4 * q, 4 * q);
    veil(M, N.grain, 'overlay', 0.4, q * 0.5, q * 0.5);
    veil(M, N.cloud, 'soft-light', 0.5, 4 * q, 4 * q);
    [4.6, 6.03].forEach((x) => {
      a.fillStyle = '#131217';
      a.fillRect(x - 0.045, 0, 0.115, 12.8);
      const st = a.createLinearGradient(x - 0.035, 0, x + 0.03, 0);
      st.addColorStop(0, '#7f858f');
      st.addColorStop(0.4, '#c9ced6');
      st.addColorStop(1, '#8a9099');
      a.fillStyle = st;
      a.fillRect(x - 0.035, 0, 0.06, 12.8);
      m.fillStyle = 'rgb(20,60,0)';
      m.fillRect(x - 0.045, 0, 0.115, 12.8);
      m.fillStyle = 'rgb(190,250,255)';
      m.fillRect(x - 0.035, 0, 0.06, 12.8);
    });
    // wytarta biała linia pasa postojowego
    a.fillStyle = 'rgba(214,212,205,.72)';
    for (let i = 0; i < 8; i++) a.fillRect(6.42, i * 1.6 + 0.2, 0.1, 1);
    a.fillRect(6.42, 0.1, 1.85, 0.1);
    a.fillRect(6.42, 6.5, 1.85, 0.1);
    a.save();
    a.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 260; i++) {
      a.fillStyle = 'rgba(70,71,77,' + (0.3 + r() * 0.5) + ')';
      const w = 0.012 + r() * 0.03;
      a.fillRect(6.4 + r() * (r() < 0.6 ? 0.13 : 1.9), r() < 0.5 ? r() * 12.8 : (r() < 0.5 ? 0.1 : 6.5) + r() * 0.1, w, w * 1.6);
    }
    a.restore();
    // pęknięcia zalane smołą
    for (let i = 0; i < 7; i++) {
      const p = crack(r, 6.5 + r() * 1.6, r() * 12, r() < 0.6 ? 1.57 : r() * 3, 1 + r() * 2.4, 0.11);
      line(a, p, 0.028, 'rgba(18,18,22,.85)');
      line(m, p, 0.028, 'rgb(135,225,0)');
    }
    // studzienki i kratka ściekowa
    [[7.3, 5.4], [3.98, 2.3]].forEach(([x, y], i) => {
      if (i) return;
      a.fillStyle = '#1c1b1f';
      a.beginPath();
      a.ellipse(x, y, 0.36, 0.36, 0, 0, TAU);
      a.fill();
      a.fillStyle = '#5c5957';
      a.beginPath();
      a.ellipse(x, y, 0.33, 0.33, 0, 0, TAU);
      a.fill();
      m.fillStyle = 'rgb(150,200,120)';
      m.beginPath();
      m.ellipse(x, y, 0.34, 0.34, 0, 0, TAU);
      m.fill();
      for (let k = -3; k <= 3; k++) {
        const w = Math.sqrt(0.1 - k * k * 0.0085);
        a.fillStyle = 'rgba(24,22,24,.8)';
        m.fillStyle = 'rgb(70,120,60)';
        [a, m].forEach((g) => g.fillRect(x - w, y + k * 0.09 - 0.014, w * 2, 0.028));
      }
    });
    for (let k = 0; k < 2; k++) {
      const y = 2.1 + k * 6.4;
      a.fillStyle = '#121115';
      a.fillRect(3.57, y, 0.24, 0.52);
      for (let i = 0; i < 9; i++) {
        a.fillStyle = '#6f6c69';
        a.fillRect(3.58, y + 0.02 + i * 0.056, 0.22, 0.026);
        m.fillStyle = 'rgb(' + 150 + ',200,120)';
        m.fillRect(3.58, y + 0.02 + i * 0.056, 0.22, 0.026);
      }
    }
    yield null;
    // drugi krawężnik i chodnik pod kamienicami
    for (let i = 0; i < 13; i++) {
      a.fillStyle = rgb([150, 146, 142], 0.9 + r() * 0.2);
      a.fillRect(8.3, i * 0.985, 0.2, 0.965);
      m.fillStyle = 'rgb(210,140,0)';
      m.fillRect(8.3, i * 0.985, 0.2, 0.965);
    }
    a.fillStyle = '#3a3734';
    a.fillRect(8.5, 0, 2, 12.8);
    m.fillStyle = 'rgb(60,70,0)';
    m.fillRect(8.5, 0, 2, 12.8);
    for (let j = 0; j < 32; j++) {
      for (let i = 0; i < 5; i++) {
        a.fillStyle = rgb(STONE[(r() * STONE.length) | 0], 0.72 + r() * 0.22);
        a.fillRect(8.505 + i * 0.4, j * 0.4 + 0.008, 0.388, 0.384);
        m.fillStyle = 'rgb(' + (140 + r() * 40 | 0) + ',' + (90 + r() * 60 | 0) + ',0)';
        m.fillRect(8.505 + i * 0.4, j * 0.4 + 0.008, 0.388, 0.384);
      }
    }
    const px = (8.3 - 3.55) * kx;
    veil(A, N.grain, 'overlay', 0.45, q * 0.5, q * 0.5, px, 0, A.w - px);
    veil(A, N.cloud, 'multiply', 0.34, 2 * q, 2 * q, px, 0, A.w - px);
    yield { n: 'roadA', c: A.c };
    yield { n: 'roadM', c: M.c };
  };

  /* ---------- rysowanie w metrach: y liczone w górę od ziemi ---------- */
  const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, -y - h, w, h); };
  const vgrad = (g, y0, y1, stops) => {
    const l = g.createLinearGradient(0, -y0, 0, -y1);
    stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s));
    return l;
  };
  const hgrad = (g, x0, x1, stops) => {
    const l = g.createLinearGradient(x0, 0, x1, 0);
    stops.forEach((s, i) => l.addColorStop(i / (stops.length - 1), s));
    return l;
  };
  const oval = (g, c, x, y, rx, ry, a) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, -y, rx, ry == null ? rx : ry, a || 0, 0, TAU); g.fill(); };
  const poly = (g, c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y], i) => (i ? g.lineTo(x, -y) : g.moveTo(x, -y))); g.closePath(); g.fill(); };
  const halo = (g, x, y, r, c, al) => {
    const l = g.createRadialGradient(x, -y, 0, x, -y, r);
    l.addColorStop(0, 'rgba(' + c + ',' + al + ')');
    l.addColorStop(0.35, 'rgba(' + c + ',' + al * 0.36 + ')');
    l.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = l;
    g.fillRect(x - r, -y - r, r * 2, r * 2);
  };
  // Napis o wysokości s metrów ze środkiem w (x, y), ściśnięty najwyżej do szerokości mw
  const text = (g, str, x, y, s, font, c, mw, ink, iw) => {
    g.save();
    g.translate(x, -y);
    g.scale(0.01, 0.01);
    g.font = font.replace('$', (s * 100).toFixed(0) + 'px');
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (ink) { g.lineJoin = 'round'; g.strokeStyle = ink; g.lineWidth = (iw || 0.1) * s * 100; g.strokeText(str, 0, 0, mw ? mw * 100 : undefined); }
    g.fillStyle = c;
    g.fillText(str, 0, 0, mw ? mw * 100 : undefined);
    g.restore();
  };
  const SANS = '800 $ "Arial Black", "Segoe UI", Roboto, system-ui, sans-serif';
  const SERIF = '700 $ Georgia, "Noto Serif", "Times New Roman", serif';
  const SCRIPT = 'italic 700 $ Georgia, "Noto Serif", "Times New Roman", serif';

  // Cegła w wiązaniu kowadełkowym: kafel 2 × 1,25 m
  const bricks = (K, col, seed) => {
    const t = can(2 * K, 1.25 * K);
    const g = t.g, r = rng(seed);
    g.fillStyle = rgb([128, 120, 110], 0.82);
    g.fillRect(0, 0, t.w, t.h);
    const bw = t.w / 8, bh = t.h / 16;
    for (let j = 0; j < 16; j++) {
      for (let i = 0; i <= 8; i++) {
        const s = rng(seed * 131 + j * 977 + (i % 8) * 31);
        g.fillStyle = rgb(col, 0.72 + s() * 0.5);
        g.fillRect((i - (j % 2 ? 0.5 : 0)) * bw + 0.5, j * bh + 0.4, bw - 1, bh - 0.9);
      }
    }
    return t.c;
  };

  /* ---------- pierzeja kamienic: 64 × 16 m, nad dachami przezroczysta; osobno mapa świecenia ---------- */
  const HOUSES = [
    { w: 10.4, h: 11.7, c: [134, 66, 48], t: [205, 192, 170], brick: 1, fl: 3, n: 5, roof: [66, 42, 38], shop: ['PIEKARNIA', SCRIPT, '#5a2b14', '#ffd58a', [255, 196, 110]] },
    { w: 9.6, h: 13.6, c: [186, 160, 108], t: [222, 212, 190], fl: 4, n: 4, roof: [52, 50, 56], shop: ['APTEKA', SANS, '#0f4a30', '#9dffc4', [190, 255, 226]] },
    { w: 12, h: 10.5, c: [116, 138, 128], t: [214, 210, 196], fl: 2, n: 6, roof: [74, 44, 36], gate: 1, shop: ['FRYZJER', SANS, '#3a1f52', '#ffb4ea', [255, 208, 232]] },
    { w: 8.8, h: 12.5, c: [150, 92, 58], t: [196, 84, 60], brick: 1, fl: 3, n: 4, roof: [48, 46, 52], shop: ['KEBAB', SANS, '#7a1410', '#ffe066', [255, 150, 70]] },
    { w: 11.6, h: 11.2, c: [164, 108, 98], t: [226, 210, 196], fl: 3, n: 5, roof: [70, 46, 40], gate: 1, shop: ['KWIACIARNIA', SCRIPT, '#1f3d22', '#ffe3f1', [226, 255, 190]] },
    { w: 11.6, h: 13.1, c: [120, 58, 46], t: [190, 178, 160], brick: 1, fl: 4, n: 5, roof: [50, 48, 54], shop: ['SKLEP 24H', SANS, '#12306b', '#cfe6ff', [206, 226, 255]] }
  ];
  const WARM = ['255,196,104', '255,172,78', '255,214,140', '255,186,92'];
  const facade = function* (q, N) {
    const K = 64 * q;
    const A = can(64 * K, 16 * K), E = can(32 * K, 8 * K);
    const g = A.g, e = E.g, r = rng(303);
    g.setTransform(K, 0, 0, K, 0, A.h);
    e.setTransform(K / 2, 0, 0, K / 2, 0, E.h);
    e.fillStyle = '#000';
    e.fillRect(0, -16, 64, 16);
    const fill = (src, op, al, k, kv) => {
      // wypełnia bieżące obcięcie wzorem w pikselach
      g.save();
      g.setTransform(k, 0, 0, kv || k, 0, 0);
      g.globalCompositeOperation = op;
      g.globalAlpha = al;
      g.fillStyle = g.createPattern(src, 'repeat');
      g.fillRect(0, 0, A.w / k, A.h / (kv || k));
      g.restore();
    };

    // wnętrze okna: światło, firanki, czasem lokator
    const glass = (x, y, w, h, kind, who) => {
      if (!kind) {
        box(g, vgrad(g, y, y + h, ['#0c111e', '#16203a', '#2a3a5c']), x, y, w, h);
        poly(g, 'rgba(150,180,230,.1)', [[x + w * 0.15, y], [x + w * 0.5, y], [x + w * 0.95, y + h], [x + w * 0.6, y + h]]);
        if (r() < 0.55) { box(g, 'rgba(190,196,214,.2)', x, y, w * 0.24, h); box(g, 'rgba(190,196,214,.2)', x + w * 0.76, y, w * 0.24, h); }
        return;
      }
      const tv = kind === 'tv';
      const c = tv ? '120,164,255' : WARM[(r() * 4) | 0];
      const dim = tv ? 0.62 : 0.72 + r() * 0.28;
      box(g, 'rgb(60,44,26)', x, y, w, h);
      box(e, vgrad(e, y, y + h, ['rgba(' + c + ',' + dim * 0.66 + ')', 'rgba(' + c + ',' + dim + ')', 'rgba(' + c + ',' + dim * 0.82 + ')']), x, y, w, h);
      e.globalCompositeOperation = 'multiply';
      const lace = tv ? 'rgb(120,140,190)' : 'rgb(214,178,130)';
      [0, 1].forEach((s) => {
        const a = s ? x + w : x, d = s ? -1 : 1;
        poly(e, lace, [[a, y], [a + d * w * 0.16, y], [a + d * w * 0.34, y + h], [a, y + h]]);
      });
      box(e, 'rgb(190,160,130)', x, y + h * 0.78, w, h * 0.22);
      e.globalCompositeOperation = 'source-over';
      const ink = 'rgba(18,8,4,.94)';
      if (who === 'babcia') {
        // babcia w chustce oparta na poduszce – widzi wszystko
        oval(e, ink, x + w * 0.5, y + h * 0.1, w * 0.4, h * 0.2);
        oval(e, ink, x + w * 0.5, y + h * 0.4, w * 0.19, h * 0.15);
        poly(e, ink, [[x + w * 0.3, y + h * 0.18], [x + w * 0.5, y + h * 0.56], [x + w * 0.7, y + h * 0.18]]);
        oval(e, 'rgba(230,160,130,.9)', x + w * 0.5, y + h * 0.38, w * 0.11, h * 0.085);
        box(e, 'rgba(150,40,40,.9)', x + w * 0.04, y, w * 0.92, h * 0.07);
      } else if (who === 'kot') {
        oval(e, ink, x + w * 0.66, y + h * 0.13, w * 0.13, h * 0.13);
        oval(e, ink, x + w * 0.66, y + h * 0.3, w * 0.09, h * 0.055);
        poly(e, ink, [[x + w * 0.57, y + h * 0.3], [x + w * 0.58, y + h * 0.4], [x + w * 0.65, y + h * 0.33]]);
        poly(e, ink, [[x + w * 0.75, y + h * 0.3], [x + w * 0.74, y + h * 0.4], [x + w * 0.67, y + h * 0.33]]);
      } else if (who === 'kwiat') {
        box(e, ink, x + w * 0.2, y, w * 0.16, h * 0.1);
        for (let i = 0; i < 7; i++) oval(e, 'rgba(22,34,10,.9)', x + w * (0.28 + (r() - 0.5) * 0.26), y + h * (0.13 + r() * 0.2), w * 0.07, h * 0.04, r() * 3);
      } else if (who === 'pan') {
        oval(e, ink, x + w * 0.56, y + h * 0.5, w * 0.12, h * 0.085);
        poly(e, ink, [[x + w * 0.3, y], [x + w * 0.38, y + h * 0.4], [x + w * 0.74, y + h * 0.4], [x + w * 0.82, y]]);
      }
    };
    const win = (x, y, w, h, o, kind, who) => {
      const t = o.t;
      box(g, rgb(t, 0.5), x - 0.13, y - 0.13, w + 0.3, h + 0.3);
      box(g, rgb(t, 0.94), x - 0.14, y - 0.06, w + 0.28, h + 0.2);
      if (!o.brick) {
        box(g, rgb(t, 1.06), x - 0.22, y + h + 0.14, w + 0.44, 0.1);
        box(g, rgb(t, 0.62), x - 0.2, y + h + 0.1, w + 0.4, 0.05);
      } else {
        for (let i = 0; i < 7; i++) box(g, rgb(o.t, 0.8 + (i % 2) * 0.25), x - 0.14 + (i * (w + 0.28)) / 7, y + h + 0.02, (w + 0.28) / 7 - 0.02, 0.22);
      }
      box(g, '#15120f', x, y, w, h);
      const f = 0.055;
      glass(x + f, y + f, w - 2 * f, h - 2 * f, kind, who);
      const fr = o.brick ? '#cfc8ba' : '#e4dfd2';
      [[x, y, f, h], [x + w - f, y, f, h], [x, y, w, f], [x, y + h - f, w, f], [x + w / 2 - f / 2, y, f, h], [x, y + h * 0.66, w, f]].forEach(([a, b, c, d]) => {
        box(g, fr, a, b, c, d);
        box(e, '#000', a, b, c, d);
      });
      box(g, 'rgba(0,0,0,.45)', x, y + h - 0.13, w, 0.13);
      box(g, rgb(t, 1.1), x - 0.2, y - 0.12, w + 0.4, 0.08);
      box(g, 'rgba(0,0,0,.34)', x - 0.16, y - 0.28, w + 0.32, 0.16);
    };
    const balcony = (x, y, w, c) => {
      box(g, 'rgba(0,0,0,.34)', x + 0.05, y - 0.62, w, 0.52);
      box(g, '#8e8880', x, y - 0.14, w, 0.15);
      box(g, '#55504b', x, y - 0.17, w, 0.05);
      [0.12, w - 0.24].forEach((d) => poly(g, '#6e675f', [[x + d, y - 0.14], [x + d + 0.12, y - 0.14], [x + d + 0.06, y - 0.5]]));
      for (let i = 0; i <= w / 0.11; i++) {
        box(g, '#17161b', x + i * 0.11, y, 0.028, 0.95);
        box(e, 'rgba(0,0,0,.9)', x + i * 0.11, y, 0.028, 0.95);
      }
      box(g, '#26252c', x - 0.03, y + 0.93, w + 0.06, 0.06);
      if (c === 0) {
        box(g, '#6e3a22', x + 0.1, y + 0.62, w - 0.2, 0.2);
        for (let i = 0; i < 46; i++) oval(g, ['#2e5a2a', '#47783a', '#d23b4e', '#f0708a'][(r() * 4) | 0], x + 0.12 + r() * (w - 0.24), y + 0.78 + r() * 0.3, 0.05 + r() * 0.05);
      } else if (c === 1) {
        [['#dfe3ea', 0.34, 0.6], ['#b8485a', 0.3, 0.44], ['#7f9fd0', 0.4, 0.54], ['#e8d9a8', 0.26, 0.4]].reduce((a, [col, bw, bh]) => {
          box(g, col, a, y + 1.34 - bh, bw, bh);
          box(g, 'rgba(0,0,0,.14)', a + bw * 0.6, y + 1.34 - bh, bw * 0.14, bh);
          return a + bw + 0.06;
        }, x + 0.12);
        box(g, '#c8c8c8', x, y + 1.34, w, 0.02);
      }
    };
    // witryna z szyldem, markizą i drzwiami
    const shop = (x, w, s, trim) => {
      const [name, font, back, neon, glow] = s;
      box(g, back, x, 0.42, w, 2.5);
      box(g, 'rgba(255,255,255,.08)', x, 0.42, w, 0.05);
      const dx = x + w - 1.25;
      const light = 'rgb(' + glow.join(',') + ')';
      const pane = (a, y, b, h) => {
        box(g, '#2a2620', a, y, b, h);
        box(e, vgrad(e, y, y + h, [rgb(glow, 0.62), rgb(glow, 0.9), light]), a, y, b, h);
      };
      pane(x + 0.2, 0.72, dx - x - 0.4, 1.85);
      pane(dx + 0.14, 0.34, 0.86, 2.2);
      // półki i towar jako sylwetki na tle światła
      e.globalCompositeOperation = 'multiply';
      for (let j = 0; j < 3; j++) {
        const sy = 0.78 + j * 0.52;
        box(e, 'rgb(96,66,44)', x + 0.2, sy, dx - x - 0.4, 0.05);
        for (let a = x + 0.28; a < dx - 0.38; a += 0.13 + r() * 0.07) {
          const c = [[214, 120, 70], [150, 180, 110], [230, 190, 90], [120, 120, 190], [220, 110, 110], [200, 160, 110]][(r() * 6) | 0];
          const hh = 0.12 + r() * 0.24;
          if (name === 'PIEKARNIA') oval(e, rgb([206, 142, 74], 0.8 + r() * 0.4), a + 0.05, sy + 0.1, 0.085, 0.055);
          else if (name === 'KWIACIARNIA') { box(e, 'rgb(80,96,50)', a + 0.03, sy + 0.05, 0.03, hh); oval(e, rgb([[240, 90, 130], [250, 200, 90], [200, 120, 230]][(r() * 3) | 0], 1), a + 0.045, sy + 0.08 + hh, 0.075); }
          else box(e, rgb(c, 0.9), a, sy + 0.05, 0.1, hh);
        }
      }
      e.globalCompositeOperation = 'source-over';
      [x + 0.2, x + 0.2 + (dx - x - 0.4) / 2, dx - 0.24].forEach((a) => { box(g, '#17130f', a, 0.72, 0.05, 1.85); box(e, '#000', a, 0.72, 0.05, 1.85); });
      box(g, '#17130f', dx + 0.14, 1.1, 0.86, 0.06);
      box(e, '#000', dx + 0.14, 1.1, 0.86, 0.06);
      box(g, '#c9b27a', dx + 0.84, 1.3, 0.05, 0.24);
      // markiza w pasy
      const sg = ['PIEKARNIA', 'KEBAB', 'KWIACIARNIA'].includes(name);
      if (sg) {
        const nn = Math.round((w + 0.2) / 0.3);
        for (let i = 0; i < nn; i++) {
          const a = x - 0.1 + (i * (w + 0.2)) / nn;
          box(g, i % 2 ? '#e9e2d0' : back, a, 2.42, (w + 0.2) / nn, 0.5);
          oval(g, i % 2 ? '#d2cab6' : back, a + (w + 0.2) / nn / 2, 2.42, (w + 0.2) / nn / 2, 0.08);
        }
        box(g, vgrad(g, 2.36, 2.92, ['rgba(0,0,0,.34)', 'rgba(0,0,0,0)', 'rgba(255,255,255,.1)']), x - 0.1, 2.34, w + 0.2, 0.58);
        box(e, 'rgba(0,0,0,.8)', x - 0.1, 2.36, w + 0.2, 0.56);
      }
      // szyld
      box(g, rgb(trim, 0.5), x - 0.1, 2.92, w + 0.2, 0.82);
      box(g, back, x - 0.05, 2.97, w + 0.1, 0.72);
      text(g, name, x + w / 2, 3.32, 0.56, font, neon, w - 0.5);
      e.globalAlpha = 0.34;
      text(e, name, x + w / 2, 3.32, 0.56, font, neon, w - 0.5, neon, 0.34);
      e.globalAlpha = 1;
      text(e, name, x + w / 2, 3.32, 0.56, font, neon, w - 0.5);
    };
    const gate = (x, c) => {
      const w = 2.3, h = 2.3;
      const arch = (k, col) => {
        g.fillStyle = col;
        g.beginPath();
        g.moveTo(x - k, 0);
        g.lineTo(x - k, -h);
        g.ellipse(x + w / 2, -h, w / 2 + k, 0.72 + k, 0, Math.PI, TAU);
        g.lineTo(x + w + k, 0);
        g.closePath();
        g.fill();
      };
      arch(0.22, rgb(c, 0.94));
      arch(0.14, rgb(c, 0.6));
      arch(0, '#1b1310');
      for (let i = 0; i < 12; i++) box(g, rgb([88, 54, 32], 0.72 + r() * 0.4), x + 0.03 + i * 0.188, 0.06, 0.17, 2.16);
      box(g, '#0e0907', x + w / 2 - 0.02, 0.06, 0.04, 2.2);
      [0.5, 1.5].forEach((y) => box(g, '#2c2622', x + 0.05, y, w - 0.1, 0.07));
      halo(e, x + w / 2, 2.72, 0.9, '255,190,100', 0.62);
      oval(e, '#ffe6b4', x + w / 2, 2.72, 0.1);
    };

    let x0 = 0, grandma = 0;
    for (const o of HOUSES) {
      g.save();
      g.beginPath();
      g.rect(x0, -o.h, o.w, o.h);
      g.clip();
      if (o.brick) fill(bricks(K, o.c, (x0 * 10) | 0), 'source-over', 1, 1);
      else {
        box(g, rgb(o.c), x0, 0, o.w, o.h);
        // odpadający tynk odsłania cegłę
        const B = bricks(K, [138, 74, 54], 77);
        for (let i = 0; i < 5; i++) {
          const cx = x0 + r() * o.w, cy = 0.4 + Math.pow(r(), 1.6) * o.h * 0.8, s = 0.3 + r() * 0.8;
          g.save();
          g.beginPath();
          for (let k = 0; k < 14; k++) {
            const an = (k / 14) * TAU, d = s * (0.6 + r() * 0.6);
            g.lineTo(cx + Math.cos(an) * d * 1.3, -cy + Math.sin(an) * d);
          }
          g.closePath();
          g.strokeStyle = rgb(o.c, 0.45);
          g.lineWidth = 0.05;
          g.stroke();
          g.clip();
          fill(B, 'source-over', 1, 1);
          box(g, 'rgba(0,0,0,.2)', x0, 0, o.w, o.h);
          g.restore();
        }
      }
      fill(N.grain, 'soft-light', o.brick ? 0.5 : 0.34, q);
      fill(N.cloud, 'multiply', 0.42, 2 * q, 4 * q);
      fill(N.blot, 'multiply', 0.3, q * 0.5, q * 6);
      box(g, vgrad(g, 0, 1.8, ['rgba(12,10,14,.62)', 'rgba(12,10,14,0)']), x0, 0, o.w, 1.8);
      g.restore();
      yield null;

      // gzymsy i cokół
      box(g, rgb([96, 92, 90], 0.9), x0, 0, o.w, 0.44);
      box(g, rgb([130, 126, 122], 1), x0, 0.42, o.w, 0.06);
      box(g, 'rgba(0,0,0,.4)', x0, 3.78, o.w, 0.12);
      box(g, rgb(o.t, 0.96), x0, 3.9, o.w, 0.16);
      box(g, rgb(o.t, 0.66), x0, 3.86, o.w, 0.05);
      const sh = (o.h - 0.75 - 4.1) / o.fl;
      const cw = o.w / o.n;
      for (let f = 0; f < o.fl; f++) {
        const wy = 4.1 + f * sh + 0.66;
        const wh = Math.min(1.85, sh - 1.05);
        for (let i = 0; i < o.n; i++) {
          const ww = 1.12;
          const wx = x0 + (i + 0.5) * cw - ww / 2;
          const v = r();
          const lit = v < 0.44 ? 'on' : v < 0.52 ? 'tv' : 0;
          let who = lit === 'on' ? ['', 'kwiat', '', 'kot', 'pan', ''][(r() * 6) | 0] : '';
          let k = lit;
          if (f === 0 && i === 1 && grandma % 2 === 0) { who = 'babcia'; k = 'on'; }
          win(wx, wy, ww, wh, o, k, who);
        }
        if (f < o.fl - 1 || o.fl === 2) {
          const bi = (f * 2 + (o.n >> 1)) % (o.n - 1);
          if (r() < 0.72) balcony(x0 + (bi + 0.5) * cw - 1.02, 4.1 + f * sh + 0.34, 2.04, (r() * 3) | 0);
        }
        if (f && !o.brick) box(g, rgb(o.t, 0.8), x0, 4.1 + f * sh + 0.06, o.w, 0.07);
      }
      grandma++;
      yield null;

      // parter
      const sw = Math.min(5.6, o.w - (o.gate ? 5 : 3.4));
      shop(x0 + 0.6, sw, o.shop, o.t);
      if (o.gate) gate(x0 + sw + 1.5, o.t);
      else {
        const dx = x0 + o.w - 2;
        box(g, rgb(o.t, 0.9), dx - 0.16, 0, 1.42, 2.86);
        box(g, '#2c1a10', dx, 0.1, 1.1, 2.1);
        [0.3, 1.2].forEach((y) => { box(g, '#46291a', dx + 0.1, y, 0.4, 0.76); box(g, '#46291a', dx + 0.6, y, 0.4, 0.76); });
        glass(dx, 2.28, 1.1, 0.44, 'on');
      }
      // gzyms wieńczący z kostkami
      const top = o.h - 0.7;
      box(g, 'rgba(0,0,0,.42)', x0, top - 0.34, o.w, 0.34);
      for (let a = x0 + 0.06; a < x0 + o.w - 0.1; a += 0.3) box(g, rgb(o.t, 0.9), a, top - 0.02, 0.15, 0.2);
      box(g, rgb(o.t, 0.74), x0, top + 0.16, o.w, 0.12);
      box(g, rgb(o.t, 1), x0 - 0.02, top + 0.26, o.w + 0.04, 0.2);
      box(g, rgb(o.t, 1.12), x0 - 0.04, top + 0.44, o.w + 0.08, 0.12);
      // dach, kominy i antena
      const rh = 1.5;
      box(g, vgrad(g, o.h - 0.16, o.h + rh, [rgb(o.roof, 1.1), rgb(o.roof, 0.7)]), x0, o.h - 0.16, o.w, rh);
      for (let j = 0; j < 8; j++) {
        box(g, 'rgba(0,0,0,.32)', x0, o.h - 0.1 + j * 0.18, o.w, 0.03);
        for (let a = x0 + (j % 2) * 0.12; a < x0 + o.w - 0.05; a += 0.24) box(g, rgb(o.roof, 0.8 + r() * 0.6, 0.5), a, o.h - 0.08 + j * 0.18, Math.min(0.21, x0 + o.w - a), 0.13);
      }
      for (let i = 0; i < 2; i++) {
        const cx = x0 + o.w * (0.16 + i * 0.5 + r() * 0.16), ct = o.h + rh - 0.2;
        box(g, rgb([112, 60, 46], 0.9), cx, ct, 0.95, 1.05);
        for (let j = 0; j < 10; j++) box(g, 'rgba(20,12,10,.4)', cx, ct + j * 0.1, 0.95, 0.016);
        box(g, '#8e8880', cx - 0.07, ct + 1.02, 1.09, 0.1);
        [0.2, 0.6].forEach((d) => box(g, '#6b3a2a', cx + d, ct + 1.1, 0.18, 0.26));
      }
      const ax = x0 + o.w * (0.42 + r() * 0.1);
      box(g, '#4b4a52', ax, o.h + rh - 0.3, 0.035, 1.5);
      [0.7, 0.9, 1.1].forEach((d) => box(g, '#4b4a52', ax - 0.34, o.h + rh + d - 0.1, 0.7, 0.025));
      // rynna na styku kamienic
      box(g, hgrad(g, x0 + 0.06, x0 + 0.2, ['#3c3f46', '#8d939c', '#4a4d55']), x0 + 0.06, 0, 0.14, o.h - 0.2);
      for (let y = 1; y < o.h - 1; y += 2.2) box(g, '#2e3036', x0 + 0.03, y, 0.2, 0.06);
      // talerz anteny satelitarnej
      const sy = 4.1 + sh * (1 + ((r() * (o.fl - 1)) | 0)) + 0.3, sx = x0 + cw * (1 + ((r() * (o.n - 2)) | 0));
      oval(g, 'rgba(0,0,0,.3)', sx + 0.08, sy - 0.1, 0.3, 0.34);
      oval(g, '#b9bcc2', sx, sy, 0.27, 0.32);
      oval(g, '#8f939b', sx + 0.03, sy, 0.2, 0.25);
      x0 += o.w;
      yield null;
    }
    yield { n: 'faceA', c: A.c };
    yield { n: 'faceE', c: E.c };
  };

  /* ---------- Bar Pod Strzechą: 12,8 × 12,8 m, środek w poziomie, ziemia na dole ---------- */
  const tavern = function* (q, N) {
    const K = 80 * q;
    const A = can(12.8 * K, 12.8 * K), E = can(6.4 * K, 6.4 * K);
    const g = A.g, e = E.g, r = rng(404);
    g.setTransform(K, 0, 0, K, A.w / 2, A.h);
    e.setTransform(K / 2, 0, 0, K / 2, E.w / 2, E.h);
    e.fillStyle = '#000';
    e.fillRect(-6.4, -12.8, 12.8, 12.8);
    [g, e].forEach((c) => { c.lineCap = 'round'; c.lineJoin = 'round'; });
    // komin
    for (let j = 0; j < 26; j++) for (let i = 0; i < 4; i++) box(g, rgb([134, 70, 50], 0.7 + r() * 0.5), 2.1 + i * 0.25 - (j % 2) * 0.05, 6 + j * 0.1, 0.235, 0.085);
    box(g, '#9a948a', 1.96, 8.56, 1.16, 0.14);
    box(g, '#6d675f', 2.02, 8.48, 1.04, 0.08);
    // podmurówka
    box(g, '#3d3934', -5, 0, 10, 0.42);
    for (let x = -5; x < 5; ) {
      const w = 0.3 + r() * 0.34;
      box(g, rgb([122, 116, 108], 0.7 + r() * 0.5), x, 0, Math.min(w, 5 - x) - 0.03, 0.4);
      x += w;
    }
    // ściana z bali przekładanych jasną gliną
    for (let j = 0; j < 10; j++) {
      const y = 0.4 + j * 0.28;
      box(g, '#cdbfa2', -5, y, 10, 0.28);
      const k = 0.9 + r() * 0.24;
      box(g, vgrad(g, y + 0.03, y + 0.28, [rgb([58, 34, 20], k), rgb([112, 70, 40], k), rgb([138, 90, 54], k), rgb([96, 58, 34], k)]), -5, y + 0.035, 10, 0.235);
      for (let i = 0; i < 26; i++) {
        const a = -5 + r() * 9.4;
        line(g, [[a, -y - 0.06 - r() * 0.18], [a + 0.3 + r() * 1.2, -y - 0.06 - r() * 0.18]], 0.008, 'rgba(30,16,8,' + (0.16 + r() * 0.26) + ')');
      }
      [-1, 1].forEach((s) => {
        oval(g, '#2a170c', s * 5.02, y + 0.15, 0.17, 0.15);
        oval(g, rgb([158, 110, 68], k), s * 5.02, y + 0.155, 0.14, 0.12);
        oval(g, rgb([116, 74, 44], k), s * 5.02, y + 0.155, 0.08, 0.07);
      });
    }
    box(g, vgrad(g, 1.9, 3.2, ['rgba(10,5,2,0)', 'rgba(10,5,2,.72)']), -5.2, 1.9, 10.4, 1.4);
    yield null;

    // okna z okiennicami i gośćmi w środku
    [-1, 1].forEach((s) => {
      const x = s * 2.9 - 0.98, y = 0.98, w = 1.96, h = 1.34;
      [-0.6, w + 0.06].forEach((d) => {
        box(g, '#16301c', x + d - 0.03, y - 0.05, 0.6, h + 0.1);
        for (let i = 0; i < 4; i++) box(g, rgb([52, 104, 58], 0.84 + r() * 0.34), x + d + i * 0.136, y - 0.02, 0.126, h + 0.04);
        const hx = x + d + 0.27, hy = y + h * 0.66;
        oval(g, '#12240f', hx - 0.06, hy, 0.075);
        oval(g, '#12240f', hx + 0.06, hy, 0.075);
        poly(g, '#12240f', [[hx - 0.13, hy - 0.02], [hx + 0.13, hy - 0.02], [hx, hy - 0.2]]);
      });
      box(g, '#e6ddc6', x - 0.09, y - 0.09, w + 0.18, h + 0.18);
      box(g, '#4b3216', x, y, w, h);
      box(e, vgrad(e, y, y + h, ['#c8701c', '#ffb64a', '#ffd88a']), x, y, w, h);
      // wnętrze: lampy nad stołem i dwóch kompanów z kuflami
      [0.5, 1.46].forEach((d) => halo(e, x + d, y + h * 0.82, 0.55, '255,244,206', 0.95));
      const ink = 'rgba(38,14,4,.94)';
      const man = (mx, sc, d) => {
        oval(e, ink, mx, y + 0.72 * sc, 0.13 * sc, 0.155 * sc);
        poly(e, ink, [[mx - 0.27 * sc, y], [mx - 0.22 * sc, y + 0.48 * sc], [mx, y + 0.58 * sc], [mx + 0.22 * sc, y + 0.48 * sc], [mx + 0.27 * sc, y]]);
        line(e, [[mx + d * 0.2 * sc, -y - 0.42 * sc], [mx + d * 0.38 * sc, -y - 0.34 * sc], [mx + d * 0.4 * sc, -y - 0.56 * sc]], 0.09 * sc, ink);
        box(e, 'rgba(120,58,6,.96)', mx + d * 0.4 * sc - 0.065, y + 0.52 * sc, 0.13, 0.19);
        oval(e, 'rgba(255,250,232,.98)', mx + d * 0.4 * sc, y + 0.52 * sc + 0.2, 0.085, 0.045);
      };
      man(x + 0.48, 1.06, 1);
      man(x + 1.5, 0.98, -1);
      if (s > 0) { oval(e, ink, x + 0.48, y + 0.88, 0.19, 0.05); oval(e, ink, x + 0.48, y + 0.93, 0.12, 0.07); }
      const f = 0.05;
      [[x, y, w, f], [x, y + h - f, w, f], [x, y, f, h], [x + w - f, y, f, h], [x + w / 2 - 0.04, y, 0.08, h], [x, y + h * 0.62, w, f], [x + w * 0.25 - 0.02, y, 0.035, h], [x + w * 0.75 - 0.015, y, 0.035, h]].forEach(([a, b, c, d]) => {
        box(g, '#efe6d0', a, b, c, d);
        box(e, '#000', a, b, c, d);
      });
      // skrzynka z pelargoniami
      box(g, '#5c3418', x - 0.05, y - 0.36, w + 0.1, 0.24);
      box(g, '#7c4a26', x - 0.05, y - 0.18, w + 0.1, 0.05);
      for (let i = 0; i < 120; i++) oval(g, ['#2c5426', '#3f7434', '#56904a', '#c9213a', '#ee3f58', '#ff7d92'][(r() * 6) | 0], x + r() * w, y - 0.2 + Math.pow(r(), 1.4) * 0.36, 0.035 + r() * 0.045);
    });
    // drzwi uchylone, ze środka bije światło
    const arch = (c, col, k) => {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(-0.78 - k, -0.1);
      c.lineTo(-0.78 - k, -1.72);
      c.ellipse(0, -1.72, 0.78 + k, 0.62 + k, 0, Math.PI, TAU);
      c.lineTo(0.78 + k, -0.1);
      c.closePath();
      c.fill();
    };
    arch(g, '#2a170b', 0.2);
    arch(g, '#8a5a30', 0.14);
    arch(g, '#241206', 0.02);
    arch(e, vgrad(e, 0.1, 2.3, ['#ffc15a', '#ffdc98', '#e89434']), -0.04);
    halo(e, 0.1, 1.5, 0.9, '255,246,214', 0.8);
    g.save();
    e.save();
    [g, e].forEach((c) => { c.beginPath(); c.rect(-0.8, -2.4, 0.92, 2.3); c.clip(); });
    arch(g, '#3a1f0e', -0.02);
    arch(e, '#000', -0.02);
    g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 5; i++) box(g, vgrad(g, 0.1, 2.3, [rgb([86, 48, 24], 0.9 + (i % 2) * 0.2), rgb([126, 76, 40], 0.9 + (i % 2) * 0.2)]), -0.74 + i * 0.172, 0.1, 0.158, 2.3);
    [0.5, 1.56].forEach((y) => { box(g, '#15110e', -0.74, y, 0.7, 0.075); oval(g, '#15110e', -0.04, y + 0.037, 0.07); });
    g.restore();
    e.restore();
    oval(g, '#e0b04a', 0.02, 1.06, 0.045);
    box(g, '#8f8a82', -1.1, 0, 2.2, 0.12);
    box(g, '#6f6a64', -1.3, 0, 2.6, 0.06);
    // latarenki przy wejściu
    [-1.32, 1.32].forEach((x) => {
      box(g, '#15120f', x - 0.02, 2.16, 0.04, 0.3);
      poly(g, '#15120f', [[x - 0.15, 2.14], [x + 0.15, 2.14], [x, 2.3]]);
      box(g, '#ffdf9a', x - 0.1, 1.82, 0.2, 0.32);
      box(g, '#15120f', x - 0.13, 1.76, 0.26, 0.06);
      [-0.1, 0, 0.08].forEach((d) => box(g, '#15120f', x + d, 1.8, 0.022, 0.34));
      halo(e, x, 1.98, 1.15, '255,186,92', 0.62);
      box(e, '#fff0c8', x - 0.1, 1.82, 0.2, 0.32);
    });
    yield null;

    // strzecha: warstwy słomy od okapu po kalenicę
    const half = (y) => 6.15 - Math.pow((y - 2.7) / 4.9, 0.92) * 3.05;
    const eave = (x) => 2.7 - 0.16 * Math.pow(Math.abs(x) / 6.1, 3) + 0.3 * Math.exp(-x * x / 3.2);
    g.save();
    g.beginPath();
    g.moveTo(-half(2.7), -eave(-6.15));
    for (let x = -6.1; x <= 6.1; x += 0.2) g.lineTo(x, -eave(x));
    for (let y = 2.7; y <= 7.6; y += 0.35) g.lineTo(half(y), -y);
    for (let y = 7.6; y >= 2.7; y -= 0.35) g.lineTo(-half(y), -y);
    g.closePath();
    g.save();
    g.shadowColor = 'rgba(0,0,0,.7)';
    g.shadowBlur = 0.3 * K;
    g.shadowOffsetY = 0.16 * K;
    g.fillStyle = '#7a5526';
    g.fill();
    g.restore();
    g.clip();
    box(g, vgrad(g, 2.5, 7.6, ['#6a481e', '#a87a36', '#c0924a']), -6.4, 2.4, 12.8, 5.4);
    const STRAW = [[206, 164, 88], [176, 130, 62], [226, 190, 116], [144, 102, 46], [122, 84, 36], [190, 148, 80]];
    for (let j = 0; j < 13; j++) {
      const y = 2.5 + j * 0.39;
      for (let i = 0; i < 300; i++) {
        const x = -6.3 + r() * 12.6;
        const b = (j ? y : eave(x) - 0.06) + (r() - 0.5) * 0.12;
        const l = 0.3 + r() * 0.34;
        const lean = x * 0.055 + (r() - 0.5) * 0.09;
        line(g, [[x, -b], [x - lean * l * 1.4, -b - l]], 0.014 + r() * 0.026, rgb(STRAW[(r() * 6) | 0], 0.74 + r() * 0.36 + j * 0.012, 0.9));
      }
      if (j) {
        for (let i = 0; i < 130; i++) {
          const x = -6.3 + r() * 12.6;
          line(g, [[x, -y + 0.02], [x + (r() - 0.5) * 0.1, -y + 0.1 + r() * 0.08]], 0.03, 'rgba(50,30,8,' + (0.16 + r() * 0.3) + ')');
        }
      }
      if (j % 4 === 3) yield null;
    }
    veil(A, N.cloud, 'multiply', 0.5, 2 * q, 2 * q);
    veil(A, N.blot, 'soft-light', 0.6, q, 2 * q);
    for (let i = 0; i < 70; i++) oval(g, 'rgba(' + (74 + r() * 30 | 0) + ',' + (94 + r() * 30 | 0) + ',40,' + (0.08 + r() * 0.16) + ')', -6 + r() * 12, 2.7 + Math.pow(r(), 2) * 3.4, 0.1 + r() * 0.3, 0.06 + r() * 0.12);
    box(g, hgrad(g, -6.2, 6.2, ['rgba(20,10,4,.5)', 'rgba(20,10,4,0)', 'rgba(20,10,4,0)', 'rgba(20,10,4,.5)']), -6.4, 2.4, 12.8, 5.4);
    g.restore();
    // cięta krawędź okapu
    for (let i = 0; i < 620; i++) {
      const x = -6.05 + r() * 12.1;
      const y = eave(x) - 0.03;
      line(g, [[x, -y], [x + (r() - 0.5) * 0.03, -y + 0.1 + r() * 0.13]], 0.022, rgb([150, 108, 52], 0.5 + r() * 0.7));
    }
    // kalenica: zszywana słoma i skrzyżowane koźliny
    box(g, '#8a6128', -3.24, 7.28, 6.48, 0.34);
    for (let i = 0; i < 260; i++) {
      const x = -3.2 + r() * 6.4;
      line(g, [[x, -7.28 - r() * 0.06], [x + (r() - 0.5) * 0.12, -7.64]], 0.028, rgb(STRAW[(r() * 6) | 0], 0.8 + r() * 0.36));
    }
    for (let x = -3; x <= 3.01; x += 0.5) {
      line(g, [[x - 0.17, -7.2], [x + 0.13, -8]], 0.075, '#2e1b0c');
      line(g, [[x + 0.17, -7.2], [x - 0.13, -8]], 0.075, '#2e1b0c');
      line(g, [[x - 0.17, -7.2], [x + 0.13, -8]], 0.045, '#7b5630');
      line(g, [[x + 0.17, -7.2], [x - 0.13, -8]], 0.045, '#8f673c');
    }
    yield null;

    // wole oko – okienko w strzesze
    g.save();
    g.beginPath();
    g.rect(-1.4, -6.4, 2.8, 1.34);
    g.clip();
    oval(g, '#4c3212', 0, 5.1, 1.24, 0.98);
    g.restore();
    for (let i = 0; i < 150; i++) {
      const an = Math.PI + r() * Math.PI;
      const x = Math.cos(an), y = -Math.sin(an);
      line(g, [[x * 0.94, -5.2 - y * 0.52], [x * (1.16 + r() * 0.16), -5.2 - y * (0.78 + r() * 0.14)]], 0.034, rgb(STRAW[(r() * 6) | 0], 0.8 + r() * 0.4));
    }
    [g, e].forEach((c, i) => {
      c.save();
      c.beginPath();
      c.rect(-1.2, -6.2, 2.4, 1.1);
      c.clip();
      if (!i) { oval(c, '#2a170b', 0, 5.1, 0.92, 0.56); oval(c, '#6a3d14', 0, 5.12, 0.8, 0.47); } else oval(c, vgrad(c, 5.1, 5.6, ['#ffb240', '#ffdf9c']), 0, 5.12, 0.8, 0.47);
      [-0.4, 0, 0.4].forEach((x) => box(c, i ? '#000' : '#e6ddc6', x - 0.025, 5.1, 0.05, 0.5));
      c.restore();
    });
    box(g, '#e6ddc6', -0.86, 5.06, 1.72, 0.06);

    // szyld
    [-3.3, 3.3].forEach((x) => { box(g, '#15120f', x - 0.03, 4.3, 0.06, 0.34); });
    box(g, 'rgba(0,0,0,.5)', -4.02, 3.12, 8.1, 1.22);
    box(g, '#241206', -4.06, 3.2, 8.12, 1.2);
    for (let j = 0; j < 3; j++) box(g, vgrad(g, 3.28 + j * 0.35, 3.62 + j * 0.35, [rgb([84, 46, 22], 0.9 + j * 0.06), rgb([124, 72, 36], 0.9 + j * 0.06)]), -3.98, 3.28 + j * 0.35, 7.96, 0.335);
    for (let i = 0; i < 60; i++) { const x = -3.9 + r() * 6.6; const y = 3.32 + r() * 0.96; line(g, [[x, -y], [x + 0.3 + r() * 0.9, -y + (r() - 0.5) * 0.03]], 0.01, 'rgba(40,18,6,.4)'); }
    g.strokeStyle = '#d9a63c';
    g.lineWidth = 0.05;
    g.strokeRect(-3.92, -4.3, 7.84, 1);
    const NAME = 'BAR POD STRZECHĄ';
    text(g, NAME, 0, 3.79, 0.8, SERIF, '#ffdd86', 7.3, '#2a1204', 0.2);
    e.globalAlpha = 0.5;
    text(e, NAME, 0, 3.79, 0.8, SERIF, '#ff9e2c', 7.3, '#a85a10', 0.3);
    e.globalAlpha = 1;
    text(e, NAME, 0, 3.79, 0.8, SERIF, '#ffe2a0', 7.3);
    // girlanda żarówek pod okapem
    for (let i = 0; i <= 22; i++) {
      const x = -5.5 + i * 0.5;
      if (Math.abs(x) < 1) continue;
      const y = eave(x) - 0.2 - (i % 2 ? 0.1 : 0);
      const c = ['255,214,130', '255,120,90', '255,214,130', '140,220,150'][i % 4];
      halo(e, x, y, 0.3, c, 0.7);
      oval(e, 'rgb(' + c + ')', x, y, 0.055);
      oval(g, 'rgb(' + c + ')', x, y, 0.05);
    }
    // beczki, stół z kuflem i tablica z menu
    const barrel = (x, s) => {
      const w = 0.42 * s, h = 1.02 * s;
      g.fillStyle = hgrad(g, x - w, x + w, ['#3a200e', '#9a6232', '#b07a44', '#5a3216']);
      g.beginPath();
      g.moveTo(x - w * 0.82, 0);
      g.quadraticCurveTo(x - w * 1.2, -h / 2, x - w * 0.82, -h);
      g.lineTo(x + w * 0.82, -h);
      g.quadraticCurveTo(x + w * 1.2, -h / 2, x + w * 0.82, 0);
      g.closePath();
      g.fill();
      for (let i = -3; i <= 3; i++) line(g, [[x + i * w * 0.25, -0.02], [x + i * w * 0.32, -h / 2], [x + i * w * 0.25, -h + 0.02]], 0.014, 'rgba(30,14,4,.5)');
      [0.1, 0.3, 0.68, 0.88].forEach((k) => box(g, '#3b3d44', x - w * (k > 0.25 && k < 0.7 ? 1 : 0.9), h * k, w * (k > 0.25 && k < 0.7 ? 2 : 1.8), 0.06 * s));
      oval(g, '#8a5a30', x, h, w * 0.82, 0.09 * s);
      oval(g, '#6a4020', x, h, w * 0.7, 0.07 * s);
    };
    barrel(-5.35, 1);
    barrel(-4.66, 0.82);
    barrel(4.95, 1);
    box(g, '#f0b020', 4.84, 1.06, 0.2, 0.24);
    oval(g, '#fff6de', 4.94, 1.32, 0.13, 0.07);
    poly(g, '#3a2210', [[1.5, 0], [1.58, 0], [1.72, 1.1], [1.62, 1.1]]);
    poly(g, '#3a2210', [[2.24, 0], [2.16, 0], [2.02, 1.1], [2.12, 1.1]]);
    box(g, '#6b4322', 1.44, 0.34, 0.86, 0.86);
    box(g, '#1d2a24', 1.5, 0.4, 0.74, 0.74);
    text(g, 'DZIŚ', 1.87, 0.96, 0.17, SANS, '#f0ead6', 0.6);
    text(g, 'zimne piwo', 1.87, 0.74, 0.14, SCRIPT, '#ffd76a', 0.66);
    text(g, 'żurek', 1.87, 0.56, 0.14, SCRIPT, '#f0ead6', 0.6);
    yield { n: 'barA', c: A.c };
    yield { n: 'barE', c: E.c };
  };

  /* ---------- atlas rekwizytów: każdy malowany w metrach, map[nazwa] = [u0, v0, u1, v1, szer., wys., oś] ---------- */
  const props = function* (q, N) {
    const P = can(2048 * q, 2048 * q);
    const g = P.g, r = rng(505), map = {}, pad = Math.ceil(14 * q);
    let sx = 0, sy = 0, sh = 0;
    const add = (n, w, h, k, ox, paint) => {
      const pw = Math.ceil(w * k * q), ph = Math.ceil(h * k * q);
      if (sx + pw + 2 * pad > P.w) { sx = 0; sy += sh; sh = 0; }
      const x = sx + pad, y = sy + pad;
      g.save();
      g.setTransform(k * q, 0, 0, k * q, x + ox * pw, y + ph);
      g.beginPath();
      g.rect(-ox * w, -h, w, h);
      g.clip();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      paint();
      g.restore();
      map[n] = [x / P.w, y / P.h, (x + pw) / P.w, (y + ph) / P.h, w, h, ox];
      sx += pw + 2 * pad;
      sh = Math.max(sh, ph + 2 * pad);
    };
    const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, -y) : g.moveTo(x, -y))); g.closePath(); };
    const iron = (x0, x1) => hgrad(g, x0, x1, ['#0d0f12', '#333a41', '#7c878f', '#252a30', '#0b0c0f']);

    // latarnia żeliwna z latarenką na wysięgniku
    add('lamp', 1.5, 5.02, 130, 0.2, () => {
      box(g, iron(-0.24, 0.24), -0.24, 0, 0.48, 0.13);
      box(g, iron(-0.19, 0.19), -0.19, 0.12, 0.38, 0.1);
      poly(g, iron(-0.16, 0.16), [[-0.16, 0.21], [0.16, 0.21], [0.085, 0.98], [-0.085, 0.98]]);
      [-0.07, 0, 0.07].forEach((d) => line(g, [[d, -0.26], [d * 0.6, -0.92]], 0.012, 'rgba(0,0,0,.5)'));
      box(g, iron(-0.13, 0.13), -0.13, 0.95, 0.26, 0.075);
      poly(g, iron(-0.075, 0.075), [[-0.07, 1], [0.07, 1], [0.045, 4.36], [-0.045, 4.36]]);
      line(g, [[-0.014, -1.1], [-0.01, -4.3]], 0.012, 'rgba(190,205,215,.34)');
      [1.34, 3.3, 4.02].forEach((y) => { box(g, iron(-0.095, 0.095), -0.095, y, 0.19, 0.06); box(g, 'rgba(0,0,0,.5)', -0.07, y - 0.03, 0.14, 0.03); });
      box(g, iron(-0.04, 0.3), -0.24, 3.72, 0.48, 0.035);
      [-0.24, 0.24].forEach((x) => oval(g, '#2a3036', x, 3.737, 0.035));
      oval(g, iron(-0.07, 0.07), 0, 4.44, 0.07, 0.09);
      poly(g, '#3a4249', [[-0.025, 4.5], [0.025, 4.5], [0, 4.68]]);
      const arm = (w, c) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(0, -4.06);
        g.bezierCurveTo(0.06, -4.66, 0.3, -4.94, 0.58, -4.9);
        g.quadraticCurveTo(0.84, -4.86, 0.85, -4.62);
        g.stroke();
        g.beginPath();
        g.arc(0.36, -4.5, 0.15, 0.4, 4.9);
        g.stroke();
        g.beginPath();
        g.arc(0.2, -4.28, 0.075, 2.6, 7.4);
        g.stroke();
      };
      arm(0.062, '#0d0f12');
      arm(0.03, '#56616a');
      poly(g, '#14181c', [[0.6, 4.43], [1.1, 4.43], [0.95, 4.63], [0.75, 4.63]]);
      poly(g, '#39424a', [[0.66, 4.45], [0.86, 4.45], [0.83, 4.61], [0.77, 4.61]]);
      box(g, '#14181c', 0.8, 4.6, 0.1, 0.07);
      poly(g, vgrad(g, 3.99, 4.43, ['#ffbe58', '#fff2c8', '#ffd98e']), [[0.73, 3.99], [0.97, 3.99], [1.04, 4.43], [0.66, 4.43]]);
      oval(g, 'rgba(255,255,244,.95)', 0.85, 4.2, 0.07, 0.1);
      [[0.73, 0.66], [0.85, 0.85], [0.97, 1.04]].forEach(([a, b]) => line(g, [[a, -3.99], [b, -4.43]], 0.02, '#14181c'));
      box(g, '#14181c', 0.7, 3.95, 0.3, 0.05);
      oval(g, '#14181c', 0.85, 3.93, 0.035, 0.05);
    });
    // słup ogłoszeniowy
    add('pole', 1.66, 3.66, 118, 0.5, () => {
      box(g, hgrad(g, -0.72, 0.72, ['#2e2c2e', '#8d8880', '#4b4744']), -0.72, 0, 1.44, 0.3);
      box(g, hgrad(g, -0.66, 0.66, ['#4c473f', '#cbbf9f', '#7a715e']), -0.66, 0.28, 1.32, 2.6);
      g.save();
      g.beginPath();
      g.rect(-0.66, -2.84, 1.32, 2.5);
      g.clip();
      const poster = (x, y, w, h, c, lines) => {
        box(g, 'rgba(0,0,0,.25)', x + 0.012, y - 0.012, w, h);
        box(g, c, x, y, w, h);
        lines.forEach(([t, dy, s, f, col, mw]) => text(g, t, x + w / 2, y + h * dy, s, f, col, mw || w * 0.9));
      };
      poster(-0.64, 1.72, 0.62, 1.02, '#d8402c', [['ZABAWA', 0.86, 0.13, SANS, '#fff3d6'], ['POD', 0.72, 0.07, SANS, '#ffd24a'], ['GWIAZDAMI', 0.58, 0.1, SANS, '#fff3d6'], ['sobota 20:00', 0.14, 0.07, SCRIPT, '#fff3d6']]);
      oval(g, '#ffd24a', -0.33, 2.03, 0.13);
      oval(g, '#d8402c', -0.28, 2.06, 0.11);
      poster(0.02, 1.9, 0.6, 0.86, '#f3ead2', [['ZAGINĄŁ', 0.89, 0.1, SANS, '#b3261e'], ['KOT', 0.76, 0.11, SANS, '#1b1b1b'], ['wróć, Mruczek!', 0.1, 0.065, SCRIPT, '#1b1b1b']]);
      oval(g, '#2a2420', 0.32, 2.15, 0.14, 0.1);
      oval(g, '#2a2420', 0.32, 2.29, 0.1, 0.085);
      poly(g, '#2a2420', [[0.23, 2.3], [0.24, 2.43], [0.32, 2.35]]);
      poly(g, '#2a2420', [[0.41, 2.3], [0.4, 2.43], [0.32, 2.35]]);
      [0.285, 0.355].forEach((x) => oval(g, '#b8e04a', x, 2.3, 0.018, 0.022));
      poster(-0.6, 0.5, 0.74, 1.14, '#1e3f72', [['WIELKI', 0.9, 0.1, SANS, '#9fd0ff'], ['MECZ', 0.77, 0.17, SANS, '#ffffff'], ['na żywo w barze', 0.1, 0.075, SCRIPT, '#ffe08a']]);
      oval(g, '#f2f2f2', -0.23, 0.95, 0.19);
      [[0, 0], [0.13, 0.06], [-0.13, 0.05], [0.08, -0.13], [-0.09, -0.12]].forEach(([dx, dy]) => oval(g, '#1c1c1c', -0.23 + dx, 0.95 + dy, 0.045));
      poster(0.18, 0.42, 0.46, 0.66, '#e6b93c', [['PIWO', 0.84, 0.12, SANS, '#4a2608'], ['zimne', 0.14, 0.08, SCRIPT, '#4a2608']]);
      box(g, '#fff6da', 0.3, 0.84, 0.2, 0.06);
      box(g, '#c9781c', 0.31, 0.6, 0.18, 0.25);
      poster(0.2, 1.2, 0.42, 0.6, '#3d7a4a', [['KURS', 0.8, 0.09, SANS, '#fff'], ['TAŃCA', 0.6, 0.09, SANS, '#ffe08a'], ['pion gwarantowany', 0.2, 0.05, SCRIPT, '#fff']]);
      g.globalCompositeOperation = 'multiply';
      box(g, hgrad(g, -0.66, 0.66, ['#3a3844', '#c8c6cc', '#ffffff', '#d4d0d0', '#4c4854']), -0.66, 0.28, 1.32, 2.6);
      g.restore();
      box(g, hgrad(g, -0.78, 0.78, ['#121e18', '#4c7a5e', '#1b2c23']), -0.78, 2.84, 1.56, 0.17);
      for (let a = -0.72; a < 0.7; a += 0.13) oval(g, '#0f1a14', a + 0.05, 2.84, 0.05, 0.045);
      g.fillStyle = hgrad(g, -0.66, 0.66, ['#15241c', '#5a8d6e', '#1b2c23']);
      g.beginPath();
      g.moveTo(-0.7, -3);
      g.bezierCurveTo(-0.6, -3.3, -0.24, -3.36, -0.1, -3.48);
      g.lineTo(0.1, -3.48);
      g.bezierCurveTo(0.24, -3.36, 0.6, -3.3, 0.7, -3);
      g.closePath();
      g.fill();
      oval(g, '#6fa584', 0, 3.54, 0.07, 0.09);
    });
    // drzewa uliczne: gałęzie i kępy liści doświetlone od dołu latarniami
    const tree = (seed, pal) => () => {
      const t = rng(seed);
      const bark = hgrad(g, -0.17, 0.17, ['#1d1712', '#6b5744', '#2a211a']);
      poly(g, bark, [[-0.2, 0], [0.2, 0], [0.11, 1], [0.1, 2.6], [-0.1, 2.6], [-0.11, 1]]);
      for (let i = 0; i < 16; i++) { const y = 0.1 + t() * 2.2; line(g, [[(t() - 0.5) * 0.18, -y], [(t() - 0.5) * 0.18, -y - 0.2 - t() * 0.3]], 0.014, 'rgba(12,8,6,.6)'); }
      const B = [];
      for (let i = 0; i < 8; i++) {
        const an = -0.2 + (i / 7) * (Math.PI + 0.4), d = 1 + t() * 0.7;
        const x = Math.cos(an) * d * 1.05, y = 3.9 + Math.sin(an) * d * 0.95;
        B.push([x, y]);
        g.strokeStyle = '#2c221a';
        g.lineWidth = 0.1;
        g.beginPath();
        g.moveTo(0, -2.2 - t() * 0.4);
        g.quadraticCurveTo(x * 0.3, -y + 0.5, x, -y);
        g.stroke();
      }
      const puff = [[0, 4.3, 1.25], [-0.9, 3.8, 0.9], [0.95, 3.9, 0.9], [-0.5, 5, 0.85], [0.55, 5, 0.8], [0, 3.5, 0.9]].concat(B.map(([x, y]) => [x, y, 0.55]));
      for (let k = 0; k < 4; k++) {
        puff.forEach(([x, y, R]) => {
          for (let i = 0; i < 26 * R + 6; i++) {
            const an = t() * TAU, d = Math.sqrt(t()) * R;
            const lx = x + Math.cos(an) * d, ly = y + Math.sin(an) * d;
            const up = clamp((ly - 2.8) / 3, 0, 1);
            oval(g, rgb(pal[(t() * pal.length) | 0], [0.34, 0.56, 0.8, 1.06][k] * (1.1 - up * 0.34), k < 3 ? 0.96 : 0.9), lx, ly + k * 0.03, 0.085 - k * 0.008 + t() * 0.05, 0.045 + t() * 0.03, t() * 3);
          }
        });
      }
    };
    add('tree1', 4.3, 6.1, 62, 0.5, tree(61, [[104, 128, 52], [128, 142, 58], [82, 112, 50], [150, 140, 60]]));
    add('tree2', 4.3, 6.1, 62, 0.5, tree(97, [[186, 110, 38], [206, 142, 48], [150, 84, 36], [172, 128, 50]]));
    yield null;

    // tramwaj „15”: czoło, tył i bok; osobno to, co świeci
    const tramBody = (rear) => () => {
      box(g, '#0c0b0e', -1.06, 0.1, 2.12, 0.5);
      [-0.8, 0.8].forEach((x) => box(g, '#26252b', x - 0.1, 0, 0.2, 0.4));
      rr(g, -1.17, -3.3, 2.34, 2.95, 0.24);
      g.fillStyle = vgrad(g, 0.35, 3.3, ['#8d1a16', '#c42a22', '#d23a2c', '#efe6cf', '#f6efdc', '#d8cfb8']);
      g.fill();
      box(g, '#efe6cf', -1.17, 1.44, 2.34, 0.09);
      box(g, 'rgba(0,0,0,.3)', -1.17, 1.4, 2.34, 0.04);
      rr(g, -1.02, -2.86, 2.04, 1.26, 0.14);
      g.fillStyle = '#14161c';
      g.fill();
      rr(g, -0.96, -2.8, 1.92, 1.14, 0.1);
      g.fillStyle = vgrad(g, 1.66, 2.8, ['#26344a', '#3c5474', '#1c2636']);
      g.fill();
      poly(g, 'rgba(220,236,255,.13)', [[-0.7, 1.68], [-0.3, 1.68], [0.14, 2.8], [-0.26, 2.8]]);
      box(g, '#14161c', -0.02, 1.66, 0.04, 1.14);
      if (!rear) { line(g, [[-0.5, -1.64], [-0.16, -2.34]], 0.026, '#0b0c10'); line(g, [[0.5, -1.64], [0.84, -2.34]], 0.026, '#0b0c10'); }
      rr(g, -0.82, -3.24, 1.64, 0.32, 0.06);
      g.fillStyle = '#101014';
      g.fill();
      [-0.78, 0.78].forEach((x) => { oval(g, '#d8d8d8', x, 1.02, 0.14); oval(g, rear ? '#b01810' : '#fff8e2', x, 1.02, 0.11); });
      text(g, '15', 0, 1.06, 0.3, SANS, '#f6efdc');
      box(g, '#2a282e', -1.14, 0.35, 2.28, 0.16);
      box(g, '#3b3940', -0.16, 0.3, 0.32, 0.18);
      box(g, 'rgba(255,255,255,.2)', -1.12, 3.1, 2.24, 0.03);
    };
    const tramGlow = (rear) => () => {
      box(g, vgrad(g, 1.66, 2.8, ['rgba(255,190,110,.2)', 'rgba(255,220,160,.62)']), -0.96, 1.66, 1.92, 1.14);
      if (!rear) { oval(g, 'rgba(0,0,0,.9)', -0.42, 2.12, 0.13, 0.16); poly(g, 'rgba(0,0,0,.9)', [[-0.72, 1.66], [-0.66, 1.9], [-0.18, 1.9], [-0.12, 1.66]]); box(g, 'rgba(0,0,0,.9)', -0.56, 2.22, 0.28, 0.07); }
      text(g, '15', -0.6, 3.08, 0.26, SANS, '#ffb52e');
      text(g, rear ? 'SOSNOWIEC' : 'ZAJEZDNIA', 0.16, 3.08, 0.2, SANS, '#ffb52e', 1.1);
      [-0.78, 0.78].forEach((x) => {
        halo(g, x, 1.02, 0.36, rear ? '255,40,24' : '255,246,222', 0.9);
        oval(g, rear ? '#ff4a34' : '#fffdf2', x, 1.02, 0.1);
      });
    };
    add('tramF', 2.44, 3.4, 92, 0.5, tramBody(false));
    add('tramR', 2.44, 3.4, 92, 0.5, tramBody(true));
    add('tramFE', 2.44, 3.4, 92, 0.5, tramGlow(false));
    add('tramRE', 2.44, 3.4, 92, 0.5, tramGlow(true));
    const PANES = [];
    for (let i = 0; i < 9; i++) PANES.push([-6.45 + i * 1.44, [1, 4, 7].includes(i)]);
    add('tramS', 13.6, 3.4, 58, 0.5, () => {
      box(g, '#0c0b0e', -6.3, 0.16, 12.6, 0.5);
      [-4.6, -2.9, 2.9, 4.6].forEach((x) => { oval(g, '#1d1c21', x, 0.34, 0.34); oval(g, '#5b5a61', x, 0.34, 0.2); });
      box(g, vgrad(g, 0.4, 3.3, ['#8d1a16', '#c42a22', '#d23a2c', '#efe6cf', '#f6efdc', '#cfc6ae']), -6.8, 0.42, 13.6, 2.88);
      box(g, '#efe6cf', -6.8, 1.44, 13.6, 0.09);
      box(g, 'rgba(0,0,0,.34)', -6.8, 0.42, 13.6, 0.12);
      PANES.forEach(([x, door]) => {
        const y = door ? 0.6 : 1.64, h = door ? 2.26 : 1.14;
        rr(g, x, -y - h, 1.28, h, 0.08);
        g.fillStyle = '#16181f';
        g.fill();
        box(g, vgrad(g, y, y + h, ['#223048', '#3a5070']), x + 0.05, y + 0.05, 1.18, h - 0.1);
        if (door) { box(g, '#c42a22', x + 0.05, y + 0.05, 1.18, 0.5); box(g, '#16181f', x + 0.61, y, 0.06, h); }
      });
      text(g, '15', -5.9, 1.06, 0.34, SANS, '#f6efdc');
    });
    add('tramSE', 13.6, 3.4, 58, 0.5, () => {
      PANES.forEach(([x, door], i) => {
        const y = door ? 1.2 : 1.69, h = door ? 1.6 : 1.04;
        box(g, vgrad(g, y, y + h, ['rgba(255,186,104,.62)', 'rgba(255,226,170,.95)']), x + 0.05, y, 1.18, h);
        g.fillStyle = '#1a0d06';
        if (door) g.fillRect(x + 0.61, -y - h, 0.06, h);
        else {
          [[0.34, 1], [0.88, 1]].forEach(([d, s], j) => {
            if ((i * 7 + j * 3) % 4 === 0) return;
            oval(g, '#1a0d06', x + d, y + 0.52 * s, 0.13, 0.155);
            poly(g, '#1a0d06', [[x + d - 0.25, y], [x + d - 0.2, y + 0.3], [x + d, y + 0.42], [x + d + 0.2, y + 0.3], [x + d + 0.25, y]]);
          });
        }
      });
    });
    yield null;

    // zaparkowane maluchy: trzy kolory, każdy rozłożony na bok, przód, tył, maskę, szybę i dach
    [[196, 44, 36], [226, 190, 92], [44, 108, 116]].forEach((c, n) => {
      add('carS' + n, 3.3, 1.42, 98, 0.5, () => {
        const body = [[-1.62, 0.3], [-1.63, 0.62], [-1.58, 0.8], [-0.84, 0.9], [-0.44, 1.36], [0.72, 1.37], [1.3, 0.94], [1.58, 0.84], [1.63, 0.6], [1.62, 0.3]];
        path(body);
        g.fillStyle = vgrad(g, 0.3, 1.38, [rgb(c, 0.5), rgb(c, 0.92), rgb(c, 1.14), rgb(c, 1.3)]);
        g.fill();
        const gl = (p) => { poly(g, '#101319', p); g.save(); path(p); g.clip(); box(g, vgrad(g, 0.9, 1.3, ['#2c3c54', '#587294']), -1, 0.94, 2.2, 0.36); poly(g, 'rgba(235,245,255,.2)', [[-0.4, 0.9], [-0.2, 0.9], [0.06, 1.32], [-0.14, 1.32]]); poly(g, 'rgba(235,245,255,.16)', [[0.4, 0.9], [0.52, 0.9], [0.78, 1.32], [0.66, 1.32]]); g.restore(); };
        gl([[-0.72, 0.92], [-0.39, 1.3], [0.12, 1.3], [0.12, 0.92]]);
        gl([[0.19, 0.92], [0.19, 1.3], [0.68, 1.3], [1.14, 0.94]]);
        line(g, [[-0.78, -0.88], [-0.78, -0.42], [0.16, -0.38], [0.155, -1.32]], 0.012, 'rgba(0,0,0,.5)');
        box(g, 'rgba(255,255,255,.28)', -1.58, 0.78, 3.14, 0.025);
        box(g, '#c9ced4', -1.6, 0.56, 3.2, 0.03);
        box(g, 'rgba(0,0,0,.5)', -1.5, 0.28, 3, 0.07);
        box(g, '#dfe3e7', -0.02, 0.7, 0.14, 0.03);
        box(g, '#ff9a2e', -1.5, 0.66, 0.1, 0.05);
        [[-1.66, 0.14], [1.52, 0.14]].forEach(([x, w]) => box(g, hgrad(g, x, x + w, ['#7b828a', '#eef1f4', '#8a9199']), x, 0.36, w, 0.1));
        [-1.05, 1].forEach((x) => {
          oval(g, '#08080a', x, 0.33, 0.35, 0.35);
          oval(g, '#17171a', x, 0.28, 0.28);
          oval(g, '#b9bec4', x, 0.28, 0.165);
          oval(g, '#5e636a', x, 0.28, 0.12);
          for (let k = 0; k < 8; k++) oval(g, '#17171a', x + Math.cos(k * 0.785) * 0.085, 0.28 + Math.sin(k * 0.785) * 0.085, 0.02);
          oval(g, '#dfe3e7', x, 0.28, 0.05);
        });
      });
      const end = (rear) => () => {
        [-0.56, 0.56].forEach((x) => box(g, '#121214', x - 0.1, 0, 0.2, 0.42));
        box(g, '#0a0a0c', -0.68, 0.16, 1.36, 0.2);
        path([[-0.7, 0.28], [-0.72, 0.62], [-0.67, 0.88], [0.67, 0.88], [0.72, 0.62], [0.7, 0.28]]);
        g.fillStyle = vgrad(g, 0.28, 0.9, [rgb(c, 0.52), rgb(c, 0.94), rgb(c, 1.2)]);
        g.fill();
        box(g, hgrad(g, -0.74, 0.74, ['#8a9199', '#eef1f4', '#aab0b7', '#f4f6f8', '#8a9199']), -0.74, 0.34, 1.48, 0.1);
        box(g, '#15161a', -0.66, 0.375, 1.32, 0.025);
        if (rear) {
          [-1, 1].forEach((s) => { box(g, '#7c1410', s * 0.56 - 0.1, 0.54, 0.2, 0.17); box(g, '#e0382a', s * 0.56 - 0.09, 0.56, 0.18, 0.08); box(g, '#f08a24', s * 0.56 - 0.09, 0.64, 0.18, 0.05); });
          for (let i = 0; i < 5; i++) box(g, 'rgba(0,0,0,.5)', -0.34, 0.68 + i * 0.033, 0.68, 0.014);
        } else {
          [-0.52, 0.52].forEach((x) => { oval(g, '#8a9199', x, 0.64, 0.135); oval(g, '#e9eef2', x, 0.64, 0.115); oval(g, 'rgba(160,180,200,.6)', x, 0.62, 0.08); oval(g, '#ffffff', x - 0.03, 0.68, 0.03); });
          [-0.52, 0.52].forEach((x) => box(g, '#f08a24', x - 0.07, 0.46, 0.14, 0.035));
          box(g, rgb(c, 0.6), -0.3, 0.6, 0.6, 0.03);
          oval(g, '#dfe3e7', 0, 0.68, 0.045);
        }
        box(g, '#f2f2ee', -0.25, 0.47, 0.5, 0.11);
        box(g, '#2450a8', -0.25, 0.47, 0.05, 0.11);
        text(g, ['SO 126', 'SO 1312', 'SO 7070'][n], 0.025, 0.522, 0.095, SANS, '#17171a', 0.42);
      };
      add('carF' + n, 1.5, 0.92, 98, 0.5, end(false));
      add('carR' + n, 1.5, 0.92, 98, 0.5, end(true));
      add('carH' + n, 1.4, 0.8, 70, 0.5, () => {
        box(g, hgrad(g, -0.7, 0.7, [rgb(c, 0.8), rgb(c, 1.16), rgb(c, 1.04), rgb(c, 1.16), rgb(c, 0.8)]), -0.7, 0, 1.4, 0.8);
        [-0.5, 0.5].forEach((x) => line(g, [[x, 0], [x * 0.9, -0.8]], 0.012, 'rgba(0,0,0,.34)'));
      });
      add('carT' + n, 1.3, 1.16, 60, 0.5, () => {
        box(g, hgrad(g, -0.65, 0.65, [rgb(c, 0.84), rgb(c, 1.24), rgb(c, 1.1), rgb(c, 0.84)]), -0.65, 0, 1.3, 1.16);
        [-0.56, 0.56].forEach((x) => line(g, [[x, 0], [x, -1.16]], 0.02, 'rgba(0,0,0,.4)'));
      });
    });
    add('carW', 1.34, 0.62, 98, 0.5, () => {
      box(g, '#0e1014', -0.67, 0, 1.34, 0.62);
      box(g, vgrad(g, 0.05, 0.57, ['#26344a', '#54708f', '#2e4058']), -0.62, 0.05, 1.24, 0.51);
      poly(g, 'rgba(235,245,255,.2)', [[-0.44, 0.05], [-0.16, 0.05], [0.12, 0.56], [-0.16, 0.56]]);
      [-0.3, 0.3].forEach((x) => { oval(g, 'rgba(10,10,14,.62)', x, 0.2, 0.13, 0.15); });
      box(g, '#0e1014', -0.1, 0.44, 0.2, 0.06);
      [-0.34, 0.2].forEach((x) => line(g, [[x, -0.05], [x + 0.3, -0.16]], 0.016, '#07080a'));
    });
    // panorama: wieża szybowa kopalni, kościół i bloki
    add('town', 118, 36, 5.6, 0.5, () => {
      const c = '#141a30';
      box(g, c, -60, 0, 120, 2.4);
      for (let i = 0; i < 17; i++) { const x = -60 + i * 7 + r() * 2, w = 5 + r() * 5, h = 6 + r() * 7; box(g, rgb([20, 26, 48], 0.9 + r() * 0.3), x, 0, w, h); for (let k = 0; k < w * h * 0.16; k++) if (r() < 0.6) box(g, 'rgba(255,206,130,' + (0.3 + r() * 0.5) + ')', x + 0.5 + r() * (w - 1.4), 2 + r() * (h - 3.4), 0.5, 0.6); }
      // wieża szybowa
      const hx = -15;
      [[-6, 0, -1.6, 26], [6, 0, 1.6, 26], [-2.4, 0, -1.2, 26], [2.4, 0, 1.2, 26]].forEach(([a, b, d, e]) => line(g, [[hx + a, -b], [hx + d, -e]], 0.7, c));
      for (let y = 3; y < 25; y += 3.6) { const s = 2.4 - (y / 26) * 1.2; line(g, [[hx - s, -y], [hx + s, -y - 3.6]], 0.3, c); line(g, [[hx + s, -y], [hx - s, -y - 3.6]], 0.3, c); }
      box(g, c, hx - 5.4, 25.4, 10.8, 1);
      [-2.9, 2.9].forEach((d) => {
        g.strokeStyle = c;
        g.lineWidth = 0.6;
        g.beginPath();
        g.arc(hx + d, -29, 2.6, 0, TAU);
        g.stroke();
        for (let k = 0; k < 3; k++) line(g, [[hx + d - Math.cos(k * 1.05) * 2.6, -29 - Math.sin(k * 1.05) * 2.6], [hx + d + Math.cos(k * 1.05) * 2.6, -29 + Math.sin(k * 1.05) * 2.6]], 0.24, c);
      });
      poly(g, c, [[hx - 6, 32.4], [hx + 6, 32.4], [hx + 5, 33.8], [hx - 5, 33.8]]);
      [-5, 5].forEach((d) => line(g, [[hx + d, -25.6], [hx + d, -32.6]], 0.4, c));
      oval(g, '#ff3b2a', hx, 34.6, 0.55);
      halo(g, hx, 34.6, 3.2, '255,60,40', 0.6);
      // kościół
      const kx = 21;
      box(g, c, kx - 2.6, 0, 5.2, 18);
      poly(g, c, [[kx - 3, 18], [kx + 3, 18], [kx, 32.5]]);
      box(g, c, kx - 0.12, 32, 0.24, 2.4);
      box(g, c, kx - 0.7, 33.2, 1.4, 0.24);
      poly(g, c, [[kx + 2, 0], [kx + 16, 0], [kx + 16, 9], [kx + 9, 14.5], [kx + 2, 11]]);
      oval(g, '#ffd98c', kx, 15, 1.1);
      halo(g, kx, 15, 2.6, '255,206,120', 0.4);
    });
    yield null;

    // drobnica uliczna
    add('crack', 2.1, 2.1, 140, 0.5, () => {
      g.translate(0, -1.05);
      const c = rng(12);
      const ends = [];
      for (let i = 0; i < 13; i++) {
        const p = crack(c, 0, 0, (i / 13) * TAU + c() * 0.3, 0.55 + c() * 0.42, 0.07);
        for (let k = 1; k < p.length; k++) {
          const w = 0.042 * (1 - k / p.length) + 0.005;
          line(g, [p[k - 1], p[k]], w, 'rgba(8,7,9,.94)');
          line(g, [[p[k - 1][0] + w * 0.6, p[k - 1][1] + w * 0.6], [p[k][0] + w * 0.6, p[k][1] + w * 0.6]], 0.006, 'rgba(235,228,214,.34)');
        }
        ends.push(p);
      }
      [3, 6].forEach((d) => ends.forEach((p, i) => { const b = ends[(i + 1) % ends.length]; if (p[d] && b[d] && c() < 0.74) line(g, [p[d], b[d]], 0.012, 'rgba(8,7,9,.8)'); }));
      const l = g.createRadialGradient(0, 0, 0, 0, 0, 0.5);
      l.addColorStop(0, 'rgba(8,7,9,.72)');
      l.addColorStop(1, 'rgba(8,7,9,0)');
      g.fillStyle = l;
      g.fillRect(-1, -1, 2, 2);
    });
    [0, 1].forEach((v) => add('pot' + v, 1.16, 1.3, 112, 0.5, () => {
      const t = rng(40 + v);
      poly(g, hgrad(g, -0.5, 0.5, v ? ['#3a2413', '#9a6a3c', '#4a2e18'] : ['#4a4745', '#b9b3aa', '#5c5854']), [[-0.38, 0], [0.38, 0], [0.5, 0.5], [-0.5, 0.5]]);
      if (v) for (let i = -3; i <= 3; i++) line(g, [[i * 0.1, 0], [i * 0.135, -0.5]], 0.012, 'rgba(20,10,4,.6)');
      box(g, v ? '#3b3d44' : '#cfc9bf', -0.53, 0.46, 1.06, 0.07);
      box(g, 'rgba(0,0,0,.3)', -0.49, 0.42, 0.98, 0.04);
      const pal = v ? [[46, 92, 44], [70, 118, 54], [38, 74, 40]] : [[52, 96, 44], [74, 120, 56], [214, 52, 74], [240, 104, 128], [248, 168, 180]];
      for (let k = 0; k < 3; k++) {
        for (let i = 0; i < (v ? 210 : 110); i++) {
          const an = t() * TAU, d = Math.sqrt(t());
          oval(g, rgb(pal[(t() * (k || v ? pal.length : 2)) | 0], 0.56 + k * 0.26), v ? Math.cos(an) * d * 0.42 : Math.cos(an) * d * 0.52, v ? 0.86 + Math.sin(an) * d * 0.4 : 0.66 + Math.sin(an) * d * 0.22 + (1 - Math.abs(Math.cos(an) * d)) * 0.1, 0.036 + t() * 0.02, 0.026 + t() * 0.014, t() * 3);
        }
      }
    }));
    add('bench', 0.72, 0.96, 130, 0.5, () => {
      [['#0c0e11', 0.075], ['#4b555d', 0.035]].forEach(([c, w]) => {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        g.moveTo(-0.27, -0.03);
        g.quadraticCurveTo(-0.18, -0.3, -0.26, -0.44);
        g.lineTo(0.12, -0.42);
        g.quadraticCurveTo(0.2, -0.6, 0.27, -0.9);
        g.moveTo(0.28, -0.03);
        g.quadraticCurveTo(0.12, -0.24, 0.12, -0.42);
        g.moveTo(-0.27, -0.44);
        g.quadraticCurveTo(-0.34, -0.68, -0.14, -0.66);
        g.lineTo(0.18, -0.62);
        g.stroke();
        g.beginPath();
        g.arc(-0.02, -0.25, 0.1, 0, TAU);
        g.stroke();
      });
    });
    add('slats', 1.7, 0.5, 96, 0.5, () => {
      for (let i = 0; i < 4; i++) {
        box(g, '#1c0f06', -0.85, i * 0.125 + 0.005, 1.7, 0.108);
        box(g, vgrad(g, i * 0.125, i * 0.125 + 0.11, [rgb([126, 76, 38], 0.8), rgb([176, 112, 60], 0.92 + r() * 0.16)]), -0.84, i * 0.125 + 0.012, 1.68, 0.094);
        for (let k = 0; k < 7; k++) { const x = -0.8 + r() * 1.2; line(g, [[x, -i * 0.125 - 0.03 - r() * 0.06], [x + 0.3, -i * 0.125 - 0.03 - r() * 0.06]], 0.006, 'rgba(50,24,8,.5)'); }
      }
    });
    add('bin', 0.62, 1.04, 124, 0.5, () => {
      box(g, '#0c0d10', -0.2, 0, 0.4, 0.06);
      box(g, hgrad(g, -0.24, 0.24, ['#0c1712', '#3f6b52', '#1a2c22', '#0a120e']), -0.24, 0.05, 0.48, 0.72);
      for (let i = -4; i <= 4; i++) box(g, 'rgba(0,0,0,.5)', i * 0.052 - 0.008, 0.1, 0.016, 0.6);
      [0.07, 0.7].forEach((y) => box(g, hgrad(g, -0.26, 0.26, ['#16241c', '#6e9a80', '#16241c']), -0.26, y, 0.52, 0.06));
      oval(g, '#050706', 0, 0.84, 0.19, 0.05);
      [-0.2, 0.18].forEach((x) => box(g, '#25352c', x, 0.74, 0.025, 0.14));
      g.fillStyle = hgrad(g, -0.26, 0.26, ['#14211a', '#5c886e', '#14211a']);
      g.beginPath();
      g.ellipse(0, -0.87, 0.27, 0.13, 0, Math.PI, TAU);
      g.closePath();
      g.fill();
    });
    add('boll', 0.24, 0.98, 120, 0.5, () => {
      box(g, iron(-0.07, 0.07), -0.07, 0, 0.14, 0.84);
      box(g, iron(-0.1, 0.1), -0.1, 0, 0.2, 0.08);
      box(g, hgrad(g, -0.075, 0.075, ['#6e6a66', '#f4f0ea', '#8a8580']), -0.075, 0.6, 0.15, 0.1);
      oval(g, iron(-0.09, 0.09), 0, 0.87, 0.088, 0.075);
    });
    add('cat', 0.62, 0.56, 170, 0.5, () => {
      const c = '#b8682c', d = '#7c4018';
      g.strokeStyle = d;
      g.lineWidth = 0.06;
      g.beginPath();
      g.moveTo(0.12, -0.05);
      g.bezierCurveTo(0.34, -0.02, 0.3, -0.2, 0.25, -0.24);
      g.stroke();
      oval(g, d, 0.01, 0.13, 0.155, 0.14);
      oval(g, c, -0.01, 0.15, 0.135, 0.15);
      oval(g, '#f0dcc4', -0.03, 0.17, 0.06, 0.1);
      [-0.075, 0.03].forEach((x) => { box(g, c, x - 0.025, 0, 0.05, 0.16); oval(g, '#f0dcc4', x, 0.02, 0.036, 0.022); });
      oval(g, c, -0.02, 0.365, 0.105, 0.09);
      [[-0.115, 0.4, -0.11, 0.51, -0.03, 0.44], [0.075, 0.4, 0.07, 0.51, -0.01, 0.44]].forEach((p) => poly(g, d, [[p[0], p[1]], [p[2], p[3]], [p[4], p[5]]]));
      [-0.07, -0.02, 0.03].forEach((x) => line(g, [[x, -0.45], [x, -0.41]], 0.014, d));
      [-0.06, 0.02].forEach((x) => { oval(g, '#d8f26a', x, 0.37, 0.023, 0.02); oval(g, '#121208', x, 0.37, 0.007, 0.018); });
      oval(g, '#f0dcc4', -0.02, 0.33, 0.04, 0.026);
      oval(g, '#c4566a', -0.02, 0.343, 0.01, 0.008);
    });
    // szyldy na wysięgnikach; oś po stronie ściany
    const blade = (n, back, paint) => add(n, 1.16, 1.06, 112, 0.5, () => {
      box(g, '#0f1114', -0.58, 0.96, 1.16, 0.04);
      line(g, [[0.56, -0.98], [0.3, -0.84]], 0.02, '#0f1114');
      [-0.34, 0.26].forEach((x) => box(g, '#0f1114', x, 0.86, 0.02, 0.12));
      oval(g, '#14110e', -0.04, 0.45, 0.45, 0.43);
      oval(g, '#d9a63c', -0.04, 0.45, 0.425, 0.405);
      oval(g, back, -0.04, 0.45, 0.385, 0.365);
      g.translate(-0.04, 0);
      paint();
    });
    blade('sgn0', '#5a2b14', () => {
      g.lineWidth = 0.085;
      g.strokeStyle = '#8a4a16';
      const pr = () => { g.beginPath(); g.arc(-0.1, -0.5, 0.12, 0.5, 5.2); g.stroke(); g.beginPath(); g.arc(0.1, -0.5, 0.12, 4.2, 8.9); g.stroke(); line(g, [[-0.17, -0.26], [0.07, -0.42]], g.lineWidth, g.strokeStyle); line(g, [[0.17, -0.26], [-0.07, -0.42]], g.lineWidth, g.strokeStyle); };
      pr();
      g.lineWidth = 0.055;
      g.strokeStyle = '#eda84c';
      pr();
    });
    blade('sgn1', '#f4f4ee', () => { box(g, '#12824c', -0.085, 0.2, 0.17, 0.5); box(g, '#12824c', -0.25, 0.365, 0.5, 0.17); });
    blade('sgn2', '#3a1f52', () => {
      [[-1, 1], [1, -1]].forEach(([s]) => { line(g, [[s * 0.13, -0.66], [-s * 0.07, -0.36]], 0.04, '#e8ecf2'); g.strokeStyle = '#ffb4ea'; g.lineWidth = 0.035; g.beginPath(); g.arc(-s * 0.11, -0.28, 0.065, 0, TAU); g.stroke(); });
      oval(g, '#8a90a0', 0, 0.47, 0.018);
    });
    blade('sgn3', '#6a1712', () => {
      box(g, '#ffc24a', -0.15, 0.22, 0.24, 0.36);
      [-0.1, -0.03, 0.04].forEach((x) => box(g, 'rgba(160,90,10,.5)', x - 0.01, 0.25, 0.02, 0.28));
      g.strokeStyle = '#ffc24a';
      g.lineWidth = 0.04;
      g.beginPath();
      g.arc(0.1, -0.4, 0.085, -1.5, 1.5);
      g.stroke();
      [-0.12, -0.03, 0.06].forEach((x) => oval(g, '#fff8e6', x, 0.6, 0.07, 0.055));
    });
    blade('sgn4', '#12306b', () => text(g, '24H', 0, 0.45, 0.3, SANS, '#ffe066', 0.64));
    // liście, ćma, dym i światło
    [[206, 120, 40], [224, 168, 56], [168, 74, 34], [128, 120, 52]].forEach((c, i) => add('leaf' + i, 0.2, 0.2, 210, 0.5, () => {
      g.translate(0, -0.1);
      g.rotate(0.6);
      g.fillStyle = rgb(c);
      g.beginPath();
      g.moveTo(-0.085, 0);
      g.quadraticCurveTo(-0.01, -0.07, 0.08, 0);
      g.quadraticCurveTo(-0.01, 0.07, -0.085, 0);
      g.fill();
      line(g, [[-0.095, 0], [0.075, 0]], 0.007, rgb(c, 0.5));
      [-0.03, 0.01, 0.04].forEach((x) => { line(g, [[x, 0], [x + 0.02, -0.03]], 0.004, rgb(c, 0.6)); line(g, [[x, 0], [x + 0.02, 0.03]], 0.004, rgb(c, 0.6)); });
    }));
    add('dot', 1, 1, 22, 0.5, () => oval(g, '#fff', 0, 0.5, 0.46));
    add('glow', 1, 1, 150, 0.5, () => {
      const l = g.createRadialGradient(0, -0.5, 0, 0, -0.5, 0.5);
      [[0, 1], [0.08, 0.72], [0.2, 0.36], [0.42, 0.12], [0.7, 0.03], [1, 0]].forEach(([s, v]) => l.addColorStop(s, 'rgba(255,255,255,' + v + ')'));
      g.fillStyle = l;
      g.fillRect(-0.5, -1, 1, 1);
    });
    add('shade', 1, 1, 110, 0.5, () => {
      const l = g.createRadialGradient(0, -0.5, 0, 0, -0.5, 0.5);
      [[0, 1], [0.36, 0.84], [0.64, 0.4], [0.86, 0.08], [1, 0]].forEach(([s, v]) => l.addColorStop(s, 'rgba(0,0,0,' + v + ')'));
      g.fillStyle = l;
      g.fillRect(-0.5, -1, 1, 1);
    });
    add('puff', 1, 1, 110, 0.5, () => {
      for (let i = 0; i < 9; i++) halo(g, (r() - 0.5) * 0.44, 0.5 + (r() - 0.5) * 0.44, 0.17 + r() * 0.1, '255,255,255', 0.34);
    });
    // stożek światła: z każdą kolejną warstwą węższy i jaśniejszy
    add('cone', 1, 1, 200, 0.5, () => {
      for (let i = 0; i < 16; i++) {
        const k = 1 - i / 16;
        poly(g, vgrad(g, 0, 1, ['rgba(255,255,255,0)', 'rgba(255,255,255,.012)', 'rgba(255,255,255,.05)']), [[-0.49 * k, 0], [0.49 * k, 0], [0.05 * k, 1], [-0.05 * k, 1]]);
      }
    });
    yield { n: 'props', c: P.c, map };
  };

  /* ---------- kolejność budowania; null = chwila oddechu dla animacji ---------- */
  window.bpsTekstury = function* (q, qf) {
    const N = yield* makeNoise();
    yield { n: 'noise', c: N.tex };
    yield* walk(q, N);
    yield* road(q, N);
    yield* facade(qf || q, N);
    yield* tavern(q, N);
    yield* props(q, N);
  };
})();
