/* SAP-RPT-TS (model sap-rpt-ts): forecasts of time series on a foundation-models deployment of executable aicore-sap.
   POST <deployment>/forecast   { horizon, data: [{ target, timestamp, past_covariates, future_covariates }], options }
   Fields, limits and the shapes of the answer follow SAP Help (SAP-RPT-TS) and the API pages of SAP's RPT playground; the path on SAP AI Core
   is not published there (see docs/GUESSES.md).
   The real model is a pretrained transformer. This stand-in is trained on nothing either: for every series it tries a few classic
   forecasts (exponential smoothing, damped trend, theta, straight line; each with and without seasons, also on the logarithm), lets them
   predict the end of the history that they have not seen, and mixes the best ones. Those errors give the width of the distribution.
   Covariates are used when they make the hidden end of the history better. RPTTS.forecast(body) returns the answer or { e, loc }. */
'use strict';
(function () {
  const TS = window.RPTTS = {}; const MODEL = 'sap-rpt-ts';
  const LIM = TS.LIMITS = { history: 8192, horizon: 1024, series: 128 };
  const GRID = TS.GRID = [0.01, ...Array.from({ length: 19 }, (_, i) => Math.round((i + 1) * 5) / 100), 0.99]; // the 21 quantiles of output_quantile

  /* ---------- numbers ---------- */
  const mean = l => { let s = 0; for (const x of l) s += x; return l.length ? s / l.length : 0; };
  const rms = l => Math.sqrt(mean(l.map(x => x * x))); const spread = l => { const m = mean(l); return rms(l.map(x => x - m)); };
  // the inverse of the normal distribution (Acklam's approximation)
  const Z = p => {
    const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239], b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
    const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783], d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
    const tail = q => (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    if (p < 0.02425) return tail(Math.sqrt(-2 * Math.log(p))); if (p > 0.97575) return -tail(Math.sqrt(-2 * Math.log(1 - p)));
    const q = p - 0.5, r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  };
  // solves A x = B (Gauss with pivots); B has one or more columns
  function solve(A, B) {
    const n = A.length; const M = A.map((r, i) => r.concat(B[i]));
    for (let i = 0; i < n; i++) {
      let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(M[k][i]) > Math.abs(M[p][i])) p = k; [M[i], M[p]] = [M[p], M[i]]; const d = M[i][i] || 1e-12;
      for (let k = 0; k < n; k++) { if (k === i) continue; const f = M[k][i] / d; if (f) for (let j = i; j < M[k].length; j++) M[k][j] -= f * M[i][j]; }
    }
    return M.map((r, i) => r.slice(n).map(x => x / (r[i] || 1e-12)));
  }

  /* ---------- time ---------- */
  const DAY = 864e5; const UNIT = [['week', 7 * DAY], ['day', DAY], ['hour', 36e5], ['minute', 6e4], ['second', 1e3]];
  const stamp = v => {
    if (typeof v === 'number') return isFinite(v) ? v : null; const m = /^(\d{4})-(\d\d)(?:-(\d\d)(?:[T ](\d\d):(\d\d)(?::(\d\d)(\.\d+)?)?(Z|[+-]\d\d:?\d\d)?)?)?$/.exec(String(v).trim()); if (!m) return null;
    const t = Date.UTC(+m[1], m[2] - 1, +(m[3] || 1), +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)); return isNaN(t) ? null : t; };
  const two = n => String(n).padStart(2, '0');
  /* the regular grid behind the timestamps of a series: { unit, value, at: the position of each value, n: all positions, next(h) } or { e } */
  function axis(ts) {
    const t = ts.map(stamp); const lost = t.findIndex(x => x == null); if (lost >= 0) return { e: `Could not read the timestamp ${JSON.stringify(ts[lost])}. Use ISO 8601, for example "2026-12-24" or "2026-12-24T08:00:00", or numbers.` };
    if (t.some((x, i) => i && x <= t[i - 1])) return { e: 'The timestamps must be in ascending order, without duplicates.' };
    const n = t.length; if (n < 2) return { e: 'At least two timestamps are needed to find the interval of a series.' };
    const plain = typeof ts[0] === 'number'; const often = l => { const c = new Map(); l.forEach(x => c.set(x, (c.get(x) || 0) + 1)); return [...c.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0]; };
    let steps, unit, value, next;
    const D = t.map(x => new Date(x)); const last = x => new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(); const ends = D.every(x => x.getUTCDate() === last(x));
    if (!plain && (ends || D.every(x => x.getUTCDate() === D[0].getUTCDate())) && D.every((x, i) => !i || x.getUTCFullYear() * 12 + x.getUTCMonth() > D[i - 1].getUTCFullYear() * 12 + D[i - 1].getUTCMonth())) {
      const mo = D.map(x => x.getUTCFullYear() * 12 + x.getUTCMonth()); const gap = mo.slice(1).map((x, i) => x - mo[i]); const s = often(gap); steps = gap.map(g => g / s); [unit, value] = s % 12 ? ['month', s] : ['year', s / 12];
      next = h => { const m = mo[n - 1] + s * h; const y = Math.floor(m / 12); const e = new Date(Date.UTC(y, m % 12 + 1, 0)).getUTCDate(); return Date.UTC(y, m % 12, ends ? e : Math.min(e, D[0].getUTCDate()), D[0].getUTCHours(), D[0].getUTCMinutes(), D[0].getUTCSeconds()); };
    } else {
      const gap = t.slice(1).map((x, i) => x - t[i]); const s = often(gap); steps = gap.map(g => g / s); next = h => t[n - 1] + s * h;
      const ms = !plain ? s : t[0] > 1e11 ? s : t[0] > 1e8 ? s * 1000 : 0; const u = ms && UNIT.find(x => ms % x[1] === 0); if (u) [unit, value] = [u[0], ms / u[1]];
    }
    if (steps.some(x => Math.abs(x - Math.round(x)) > 0.02 || x < 0.98)) return { e: 'The timestamps are not evenly spaced. Send a series with one fixed interval, for example one value per day.' };
    const at = [0]; steps.forEach(x => at.push(at[at.length - 1] + Math.round(x))); const all = at[n - 1] + 1; const max = Math.ceil(0.2 * n);
    if (all - n > max) return { e: `Too many missing timestamps: ${all - n} would have to be filled in, at most 20 % of the ${n} supplied timestamps (${max}) are allowed.` };
    const s0 = String(ts[0]); const form = x => { if (plain) return x; const d = new Date(x); const day = `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`; return s0.length <= 7 ? day.slice(0, 7) : s0.length <= 10 ? day : `${day}${s0[10]}${two(d.getUTCHours())}:${two(d.getUTCMinutes())}${/:\d\d:\d\d/.test(s0) ? ':' + two(d.getUTCSeconds()) : ''}${(/(?:Z|[+-]\d\d:?\d\d)$/.exec(s0.slice(11)) || [''])[0]}`; };
    return { unit, value, at, n: all, next: h => form(next(h)) };
  }
  // the seasons that a calendar suggests, as numbers of steps
  const seasonsOf = (unit, value) => ({ second: [60, 3600], minute: [60, 1440], hour: [24, 168], day: [7, 365], week: [52], month: [12], year: [] }[unit] || []).map(x => x / (value || 1)).filter(x => Number.isInteger(x) && x > 1);

  /* ---------- the parts of a series ---------- */
  // missing values are filled along a straight line; the model itself sees them as unknown
  function fill(y) { const v = y.slice(); let a = -1; for (let i = 0; i <= v.length; i++) { if (i < v.length && v[i] == null) continue; if (i - a > 1) { const from = a >= 0 ? v[a] : v[i], to = i < v.length ? v[i] : v[a]; for (let k = a + 1; k < i; k++) v[k] = from + (to - from) * (k - a) / (i - a); } a = i; } return v; }
  // a centered moving average over m steps, with shorter windows at both ends
  function smooth(z, m) { const n = z.length; const c = new Float64Array(n + 1); for (let i = 0; i < n; i++) c[i + 1] = c[i] + z[i]; const h = m >> 1; return z.map((_, i) => { const k = Math.min(h, i, n - 1 - i); if (!(m % 2) && k === h) return ((c[i + h] - c[i - h]) + (c[i + h + 1] - c[i - h + 1])) / (2 * m); return (c[i + k + 1] - c[i - k]) / (2 * k + 1); }); }
  // the pattern of a season as m numbers with the mean 0; newer seasons count more. shared: the pattern of the other series (cross_learning).
  // With one season and a part of the next one, the last season is the pattern, and the values that exist twice give the growth from season to season
  function pattern(z, m, shared) {
    const n = z.length; const full = Math.floor(n / m); const other = shared && shared[m]; if (n < 2 * m && other) return other.map((_, i) => other[i]); if (n - m < Math.max(3, m / 4)) return null; let p;
    if (n < 2 * m) { let g = 0; for (let i = m; i < n; i++) g += (z[i] - z[i - m]) / m; g /= n - m; const mid = n - (m + 1) / 2; p = new Array(m); for (let i = n - m; i < n; i++) p[i % m] = z[i] - g * (i - mid); }
    else { const t = smooth(z, m); const h = m >> 1; const s = new Float64Array(m), w = new Float64Array(m); for (let i = h; i < n - h; i++) { const k = 0.92 ** Math.floor((n - 1 - i) / m); s[i % m] += k * (z[i] - t[i]); w[i % m] += k; } p = Array.from(s, (x, i) => (w[i] ? x / w[i] : 0)); }
    if (m > 100) { const r = Math.max(1, Math.round(m / 104)); p = p.map((_, i) => { let a = 0; for (let k = -r; k <= r; k++) a += p[(i + k + m) % m]; return a / (2 * r + 1); }); }
    if (other) p = p.map((x, i) => (x * full + other[i] * 2) / (full + 2)); const a = mean(p); return p.map(x => x - a);
  }
  // the strongest repetition in a series without a calendar: the lag with the highest autocorrelation
  function rhythm(y) {
    const n = y.length; if (n < 12) return 0; const t = smooth(y, Math.max(3, Math.floor(n / 6) * 2 + 1)); const d = y.map((x, i) => x - t[i]); const v = mean(d.map(x => x * x)) || 1; let best = 0, top = 0.35;
    const ac = k => { let s = 0; for (let i = k; i < n; i++) s += d[i] * d[i - k]; return s / (n - k) / v; }; let a = ac(1), b = ac(2); for (let k = 2; k <= Math.min(400, n >> 1) - 1; k++) { const c = ac(k + 1); if (b > a && b >= c && b > top + 0.02) { top = b; best = k; } a = b; b = c; } return best;
  }

  /* ---------- level and trend: functions of the steps ahead ---------- */
  const line = d => { const n = d.length; const mx = (n - 1) / 2, my = mean(d); let a = 0, b = 0; for (let i = 0; i < n; i++) { a += (i - mx) * (d[i] - my); b += (i - mx) ** 2; } const k = b ? a / b : 0; return { k, at: i => my + k * (i - mx) }; };
  const ses = d => { let best = null; for (const a of [0.03, 0.1, 0.2, 0.35, 0.55, 0.8]) { let l = mean(d.slice(0, Math.min(6, d.length))), s = 0; for (const x of d) { const e = x - l; s += e * e; l += a * e; } if (!best || s < best.s) best = { s, l, a }; } return best; };
  const LEVELS = {
    last: d => () => d[d.length - 1],
    level: d => { const b = ses(d); return () => b.l; },
    damped: d => { let best = null; const n = d.length; const k = line(d.slice(0, Math.min(n, 12))).k; for (const a of [0.15, 0.4, 0.75]) for (const g of [0.05, 0.25]) for (const f of [0.88, 0.97]) { let l = d[0], b = k, s = 0; for (let i = 1; i < n; i++) { const p = l + f * b; const e = d[i] - p; s += e * e; l = p + a * e; b = f * b + a * g * e; } if (!best || s < best.s) best = { s, l, b, f }; } return h => best.l + best.b * best.f * (1 - best.f ** h) / (1 - best.f); },
    theta: d => { const b = ses(d); const k = line(d).k / 2; const n = d.length; return h => b.l + k * (h - 1 + (1 - (1 - b.a) ** n) / b.a); },
    line: d => { const n = d.length; const l = line(d); const r = mean(d.slice(-3).map((x, i) => x - l.at(n - Math.min(3, n) + i))); return h => l.at(n - 1 + h) + r * 0.6 ** h; },
    recent: d => { const n = d.length; const c = d.slice(-Math.max(6, Math.floor(n / 3))); const l = line(c); return h => l.at(c.length - 1 + h); },
  };
  const BOLD = { line: 1.06, recent: 1.08, damped: 1.03, theta: 1.02 }; // a trend has to be clearly better than none
  const own = (log, y) => (log ? y.map(Math.log) : y); const back = (log, x) => (log ? Math.exp(Math.min(60, x)) : x);

  // one way to forecast: c = { log, seasons, level }; returns the values of the next H steps on the working scale. The shared patterns are logarithms
  function run(z, H, c, shared) {
    const n = z.length; let d = z; const pats = []; for (const m of c.seasons) { const p = pattern(d, m, c.log ? shared : null); if (!p) return null; pats.push([m, p]); d = d.map((x, i) => x - p[i % m]); }
    const f = LEVELS[c.level](d.length > 3000 ? d.slice(-3000) : d); return Array.from({ length: H }, (_, h) => pats.reduce((s, [m, p]) => s + p[(n + h) % m], f(h + 1)));
  }
  // the effect of covariates: how z moves with them once trend and seasons are taken out of both; X = columns of numbers
  function effects(z, X, seasons) {
    const n = z.length; const m = seasons[0] || 0; const flat = v => { if (n < 12) { const a = mean(v); return v.map(x => x - a); } const w = Math.min(n >> 1, Math.max(7, m)) | 1; let d = v; for (const s of seasons.slice(0, 1)) { const p = pattern(d, s); if (p) d = d.map((x, i) => x - p[i % s]); } const t = smooth(d, w); return d.map((x, i) => x - t[i]); };
    const cols = X.map(flat); const y = flat(z); const A = cols.map((a, i) => cols.map((b, j) => { let s = 0; for (let k = 0; k < n; k++) s += a[k] * b[k]; return s + (i === j ? 1e-3 * s + 1e-9 : 0); })); const B = cols.map(a => { let s = 0; for (let k = 0; k < n; k++) s += a[k] * y[k]; return [s]; });
    return cols.length ? solve(A, B).map(r => r[0]) : [];
  }

  /* ---------- one series ---------- */
  // y: values without gaps, H: steps; cov: { past: [columns], next: [columns] } as numbers; o: { seasons, shared, enhanced }. Returns { q(p): values of a quantile, point, sd }
  function series(y, H, cov, o) {
    const n = y.length; const pos = y.every(x => x > 0), none = y.every(x => x >= 0); const zeros = y.filter(x => x === 0).length / n;
    const same = y.every(x => x === y[0]); if (same) return { point: Array(H).fill(y[0]), sd: Array(H).fill(0), q: () => Array(H).fill(y[0]) };
    if (none && zeros >= 0.35 && n >= 8) return sparse(y, H, o);
    const cal = (o.seasons || []).filter(m => n - m >= Math.max(3, m / 4) || (o.shared && o.shared[m])); const own0 = rhythm(y); const S = [[], ...cal.map(m => [m])]; if (cal.length > 1) S.push(cal.slice(0, 2)); if (own0 && !cal.includes(own0) && !cal.some(m => own0 % m === 0) && n >= 2 * own0) S.push([own0]);
    const ways = []; for (const log of pos ? [false, true] : [false]) for (const seasons of S) for (const level of Object.keys(LEVELS)) { if (n < 6 && level !== 'level' && level !== 'theta') continue; ways.push({ log, seasons, level }); }
    // the end of the history that the ways have to predict, a few times
    const hb = Math.max(1, Math.min(H, Math.floor(n / 4), 200)); const cuts = []; for (let w = 1; w <= (o.enhanced ? 6 : 3); w++) { const at = n - w * hb; if (at >= Math.max(4, hb)) cuts.push(at); }
    // the mean error of a way, compared with a simple one on the same cuts: a season needs a longer history than the early cuts have
    const plain = cuts.map(at => { const f = run(y.slice(0, at), Math.min(hb, n - at), { log: false, seasons: [], level: 'level' }); return mean(f.map((v, h) => Math.abs(y[at + h] - v))); });
    const test = (c, B) => {
      const err = [], ahead = []; let sum = 0, ref = 0, used = 0;
      cuts.forEach((at, w) => {
        let z = own(c.log, y.slice(0, at)); let b = null, m0 = null;
        if (B) { b = effects(z, B.past.map(x => x.slice(0, at)), c.seasons); m0 = B.past.map(x => mean(x.slice(0, at))); z = z.map((v, i) => v - b.reduce((s, k, j) => s + k * (B.past[j][i] - m0[j]), 0)); }
        const f = run(z, Math.min(hb, n - at), c, o.shared); if (!f) return; used++; ref += plain[w];
        sum += mean(f.map((v, h) => { const x = v + (b ? b.reduce((s, k, j) => s + k * (B.past[j][at + h] - m0[j]), 0) : 0); err.push(own(c.log, [y[at + h]])[0] - x); ahead.push(h + 1); return Math.abs(y[at + h] - back(c.log, x)); }));
      });
      if (!used) return null; const borrowed = c.log && o.shared && c.seasons.some(m => n < 2 * m);
      return { mae: (ref ? sum / ref * mean(plain) : sum / used) * (borrowed ? 0.7 : 1 + 0.015 * c.seasons.length) * (used < cuts.length ? 1.05 : 1) * (BOLD[c.level] || 1), err, ahead };
    };
    let rank = ways.map(c => Object.assign({ c }, test(c) || { mae: Infinity, err: [] }));
    if (!cuts.length) { const lend = pos && o.shared && cal.length ? 1 : 0; rank.forEach(({ c }, i) => { rank[i].mae = c.log === !!lend && c.seasons.length === lend ? { theta: 1, level: 1.1 }[c.level] || 1.5 : 2; }); }
    rank = rank.filter(r => r.mae < Infinity).sort((a, b) => a.mae - b.mae);
    // covariates: all together, then one by one without those that do not help
    let use = null; if (cov && cov.past.length) {
      const c = rank[0].c; const cols = cov.past.map((x, i) => i).filter(i => spread(cov.past[i]) > 1e-9); const pick = l => ({ past: l.map(i => cov.past[i]), next: l.map(i => cov.next[i]) }); let l = cols;
      if (cuts.length && n >= 12) { let best = rank[0].mae; const mae = x => (x.length ? (test(c, pick(x)) || { mae: Infinity }).mae : rank[0].mae); const all = mae(l); let cur = l.length > 12 ? Infinity : all; for (const i of l.length <= 12 ? l.slice() : []) { const without = l.filter(j => j !== i); const m = mae(without); if (m <= cur * 1.005) { l = without; cur = m; } } if (cur < best * 0.98) use = pick(l); }
      else if (cols.length) { const B = pick(cols.slice(0, Math.max(1, Math.floor(n / 4)))); const z = own(c.log, y); const b = effects(z, B.past, []); const m0 = B.past.map(mean); const r = z.map((v, i) => v - b.reduce((s, k, j) => s + k * (B.past[j][i] - m0[j]), 0)); if (spread(r) < 0.7 * spread(z)) use = B; }
      if (use) rank = ways.map(w => Object.assign({ c: w }, test(w, use) || { mae: Infinity, err: [] })).map(r => (cuts.length ? r : Object.assign(r, { mae: r.c.log || r.c.seasons.length || r.c.level !== 'level' ? 2 : 1 }))).filter(r => r.mae < Infinity).sort((a, b) => a.mae - b.mae);
    }
    // the best ways together, weighted by their errors
    const top = rank.slice(0, cuts.length ? (o.enhanced ? 5 : 3) : 1).filter((r, i) => !i || r.mae < rank[0].mae * 1.6); const scale = spread(y) || 1; const wt = top.map(r => 1 / (r.mae + 0.01 * scale) ** 2); const sum = wt.reduce((a, b) => a + b, 0);
    const outs = top.map(({ c }) => { let z = own(c.log, y); let add = null; if (use) { const b = effects(z, use.past, c.seasons); const m0 = use.past.map(mean); z = z.map((v, i) => v - b.reduce((s, k, j) => s + k * (use.past[j][i] - m0[j]), 0)); add = h => b.reduce((s, k, j) => s + k * (use.next[j][h] - m0[j]), 0); } return run(z, H, c, o.shared).map((v, h) => back(c.log, v + (add ? add(h) : 0))); });
    const point = Array.from({ length: H }, (_, h) => outs.reduce((s, f, i) => s + f[h] * wt[i], 0) / sum); const log = top[0].c.log;
    // the width: the errors of the hidden ends, wider with every step
    const z = own(log, y); const step = rms(z.slice(1).map((x, i) => x - z[i])); const e = top[0].err || []; let a = ((e.length ? Math.max(rms(e) * Math.sqrt(1 + 8 / e.length), 0.02 * spread(z)) : step || 0.1 * Math.abs(mean(z))) * (1 + 1 / n)) ** 2, b = 0.12 * a;
    if (e.length > 5 && hb > 1) { const ah = top[0].ahead; const mh = mean(ah); const v = e.map(x => x * x); b = Math.max(0, ah.reduce((s, h, i) => s + (h - mh) * (v[i] - a), 0) / ah.reduce((s, h) => s + (h - mh) ** 2, 0)) * e.length / (e.length + 20); a = Math.max(0.25 * a, a - b * mh); } // does the error grow with the steps?
    const width = h => Math.sqrt(a + b * h); const q = p => point.map((v, h) => { const d = Z(p) * (p < 0.03 || p > 0.97 ? 1.12 : 1) * width(h + 1); const x = log ? (v > 0 ? v * Math.exp(Math.max(-8, Math.min(8, d))) : v) : v + d; return none ? Math.max(0, x) : x; });
    return { point: none ? point.map(x => Math.max(0, x)) : point, sd: point.map((v, h) => width(h + 1) * (log ? Math.abs(v) : 1)), q, used: use ? use.past.length : 0, way: top[0].c };
  }
  // demand with many zeros: how often something is needed, and how much then. The median is often 0, the mean is not
  function sparse(y, H, o) {
    const n = y.length; const m = (o.seasons || []).find(x => n >= 4 * x && x <= 31) || 1; const size = y.filter(x => x > 0).sort((a, b) => a - b); const all = size.length / n; const at = Array.from({ length: m }, (_, k) => { const l = y.filter((_, i) => i % m === k); return (l.filter(x => x > 0).length + 4 * all) / (l.length + 4); });
    const quant = (p, h) => { const need = at[(n + h) % m]; const r = (p - (1 - need)) / need; return r <= 0 ? 0 : size[Math.min(size.length - 1, Math.floor(r * size.length))]; };
    const q = p => Array.from({ length: H }, (_, h) => quant(p, h)); return { point: q(0.5), sd: Array(H).fill(spread(y)), q, used: 0, sparse: true };
  }

  /* ---------- hierarchies: the sums of the lower levels equal the upper levels (MinT with the variances as weights) ---------- */
  function reconcile(nodes, leaves, H) {
    const S = nodes.map(nd => leaves.map(l => (nd.leaves.includes(l) ? 1 : 0))); const w = nodes.map(nd => 1 / Math.max(1e-9, mean(nd.f.sd.map(x => x * x))));
    const A = leaves.map((_, i) => leaves.map((_, j) => nodes.reduce((s, _, k) => s + S[k][i] * w[k] * S[k][j], 0))); const B = leaves.map((_, i) => Array.from({ length: H }, (_, h) => nodes.reduce((s, nd, k) => s + S[k][i] * w[k] * nd.f.point[h], 0)));
    const low = solve(A, B); return nodes.map((_, k) => Array.from({ length: H }, (_, h) => leaves.reduce((s, _, i) => s + S[k][i] * low[i][h], 0)));
  }

  /* ---------- a request ---------- */
  const OPT = ['confidence_interval', 'quantile_levels', 'output_quantile', 'point_forecast', 'clip_min', 'clip_max', 'enhanced_forecast', 'cross_learning', 'rules', 'hierarchical_labels', 'hierarchical_levels'];
  const OPS = { '==': (a, b) => a === b, '!=': (a, b) => a !== b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '>': (a, b) => a > b, '<': (a, b) => a < b };
  const isNum = v => typeof v === 'number' && isFinite(v); const no = (loc, e, type, code) => ({ e, loc, type: type || 'value_error', code: code || 422 });
  const extra = (o, l, loc) => { const k = Object.keys(o).find(x => !l.includes(x)); return k ? no([...loc, k], 'Extra inputs are not permitted', 'extra_forbidden') : null; };
  function check(b) {
    if (!b || typeof b !== 'object' || Array.isArray(b)) return no([], 'Input should be a JSON object', 'type_error'); const x = extra(b, ['horizon', 'data', 'options'], []); if (x) return x;
    if (b.horizon == null) return no(['horizon'], 'Field required', 'missing'); if (!Number.isInteger(b.horizon) || b.horizon < 1) return no(['horizon'], 'Input should be an integer greater than 0', 'greater_than');
    if (b.data == null) return no(['data'], 'Field required', 'missing'); if (!Array.isArray(b.data) || !b.data.length) return no(['data'], 'List should have at least 1 item', 'too_short');
    const H = b.horizon;
    for (let i = 0; i < b.data.length; i++) {
      const s = b.data[i] || {}; const at = (...k) => ['data', i, ...k]; const y = extra(s, ['target', 'timestamp', 'past_covariates', 'future_covariates'], at()); if (y) return y;
      if (!Array.isArray(s.target) || !s.target.length) return no(at('target'), s.target == null ? 'Field required' : 'List should have at least 1 item', s.target == null ? 'missing' : 'too_short');
      const many = Array.isArray(s.target[0]); const T = many ? s.target : [s.target]; const n = T[0].length; if (!n) return no(at('target'), 'List should have at least 1 item', 'too_short');
      for (let k = 0; k < T.length; k++) { if (!Array.isArray(T[k]) || T[k].length !== n) return no(at('target', k), 'All targets of a series need the same number of values.'); const w = T[k].findIndex(v => v !== null && !isNum(v)); if (w >= 0) return no(at('target', ...(many ? [k] : []), w), 'Input should be a valid number or null', 'float_type'); }
      if (s.timestamp != null && (!Array.isArray(s.timestamp) || s.timestamp.length !== n)) return no(at('timestamp'), `The timestamps need the same length as the target: ${n} values.`);
      const past = s.past_covariates || {}, next = s.future_covariates || {}; for (const [k, v] of Object.entries(past)) if (!Array.isArray(v) || v.length !== n) return no(at('past_covariates', k), `A past covariate needs the same length as the target: ${n} values.`);
      for (const [k, v] of Object.entries(next)) { if (!(k in past)) return no(at('future_covariates', k), `The future covariate "${k}" is missing in past_covariates.`); if (!Array.isArray(v) || v.length !== H) return no(at('future_covariates', k), `A future covariate needs one value per step of the horizon: ${H} values.`); }
      if (T.length + Object.keys(past).length > LIM.series) return no(at(), `Too many columns: a series can have up to ${LIM.series} targets and covariates.`);
    }
    const o = b.options || {}; const y = extra(o, OPT, ['options']); if (y) return y; const at = (...k) => ['options', ...k];
    if (o.confidence_interval != null && !(isNum(o.confidence_interval) && o.confidence_interval > 0 && o.confidence_interval < 1)) return no(at('confidence_interval'), 'Input should be greater than 0 and less than 1');
    if (o.quantile_levels != null) { if (!Array.isArray(o.quantile_levels) || !o.quantile_levels.length) return no(at('quantile_levels'), 'List should have at least 1 item', 'too_short'); const w = o.quantile_levels.findIndex(q => !(isNum(q) && q > 0 && q < 1)); if (w >= 0) return no(at('quantile_levels', w), 'Input should be greater than 0 and less than 1'); }
    if (o.point_forecast != null && !['median', 'mean', 'hierarchical_forecast'].includes(o.point_forecast)) return no(at('point_forecast'), "Input should be 'median', 'mean' or 'hierarchical_forecast'", 'literal_error');
    for (const k of ['output_quantile', 'enhanced_forecast', 'cross_learning']) if (o[k] != null && typeof o[k] !== 'boolean') return no(at(k), 'Input should be a valid boolean', 'bool_type');
    for (const k of ['clip_min', 'clip_max']) if (o[k] != null && !isNum(o[k])) return no(at(k), 'Input should be a valid number', 'float_type'); if (o.clip_min != null && o.clip_max != null && o.clip_min > o.clip_max) return no(at('clip_min'), 'clip_min must not be greater than clip_max');
    for (const [i, r] of (o.rules || []).entries()) { if (!r || !r.covariate) return no(at('rules', i, 'covariate'), 'Field required', 'missing'); if (!OPS[r.operator]) return no(at('rules', i, 'operator'), "Input should be '==', '!=', '>=', '<=', '>' or '<'", 'literal_error'); for (const k of ['threshold', 'forecast_value']) if (!isNum(r[k])) return no(at('rules', i, k), r[k] == null ? 'Field required' : 'Input should be a valid number', r[k] == null ? 'missing' : 'float_type');
      if (b.data.some(s => !(r.covariate in (s.future_covariates || {})))) return no(at('rules', i, 'covariate'), `The rule needs the future covariate "${r.covariate}" in every series.`); }
    if (o.point_forecast === 'hierarchical_forecast') {
      const l = o.hierarchical_labels, v = o.hierarchical_levels; if (!Array.isArray(l) || l.length !== b.data.length) return no(at('hierarchical_labels'), l == null ? 'hierarchical_forecast needs hierarchical_labels: one object of labels per series' : `One object of labels per series is needed: ${b.data.length} objects`);
      if (!Array.isArray(v) || !v.length) return no(at('hierarchical_levels'), 'hierarchical_forecast needs hierarchical_levels, from the coarsest to the finest level'); for (const k of v.filter(x => x !== null)) { const w = l.findIndex(x => !x || x[k] == null); if (w >= 0) return no(at('hierarchical_labels', w, k), 'Field required', 'missing'); }
      const size = s => (Array.isArray(s.target[0]) ? s.target[0].length : s.target.length); if (b.data.some(s => size(s) !== size(b.data[0]))) return no(['data'], 'The series of a hierarchy need the same timeline: the same number of values in every series.'); if (v[v.length - 1] === null) return no(at('hierarchical_levels'), 'The finest level must be a label. null stands for the grand total and comes first.');
    }
    return null;
  }
  // a covariate as columns of numbers: numbers stay, true/false become 1/0, texts one column per value (except the first)
  function columns(past, next) {
    const seen = past.concat(next).filter(v => v != null); if (seen.every(isNum)) { const p = fill(past); return [[p, next.map(v => (v == null ? p[p.length - 1] : v))]]; } if (seen.every(v => typeof v === 'boolean')) return [[past.map(Number), next.map(Number)]];
    const vals = [...new Set(past.filter(v => v != null).map(String))].slice(0, 24); const count = v => past.filter(x => String(x) === v).length; vals.sort((a, b) => count(b) - count(a)); return vals.slice(1).map(v => [past.map(x => +(String(x) === v)), next.map(x => +(String(x) === v))]);
  }
  // the mean of a distribution from some of its quantiles (trapezoids; the ends are flat)
  const trapeze = (q, lv) => { const l = [...new Set(lv)].sort((a, b) => a - b); const v = l.map(q); return v[0].map((_, h) => { let s = l[0] * v[0][h] + (1 - l[l.length - 1]) * v[l.length - 1][h]; for (let i = 1; i < l.length; i++) s += (l[i] - l[i - 1]) * (v[i][h] + v[i - 1][h]) / 2; return s; }); };

  TS.forecast = b => {
    const bad = check(b); if (bad) return bad; const o = b.options || {}; const H = Math.min(b.horizon, LIM.horizon); const nulls = [];
    // every series on its regular grid, cut to the newest values
    const list = []; for (let i = 0; i < b.data.length; i++) {
      const s = b.data[i]; const T = Array.isArray(s.target[0]) ? s.target : [s.target]; let ax = null; if (s.timestamp) { ax = axis(s.timestamp); if (ax.e) return no(['data', i, 'timestamp'], ax.e, 'value_error', 400); }
      const grid = v => { let l = v; if (ax && ax.n > v.length) { l = Array(ax.n).fill(null); v.forEach((x, k) => { l[ax.at[k]] = x; }); } return l.slice(-LIM.history); };
      const cov = Object.keys(s.future_covariates || {}).flatMap(k => columns(grid(s.past_covariates[k]), s.future_covariates[k].slice(0, H))); const lost = T.map((t, k) => (t.every(v => v === null) ? k : -1)).filter(k => k >= 0); if (lost.length) nulls.push({ series_index: i, target_indices: lost });
      list.push({ T: T.map(t => (t.every(v => v === null) ? null : fill(grid(t)))), cov: { past: cov.map(c => c[0]), next: cov.map(c => c[1]) }, ax, seasons: ax ? seasonsOf(ax.unit, ax.value) : [], next: s.future_covariates || {} });
    }
    // cross_learning: the seasonal pattern that the series have in common, relative to their size
    const kin = m => { const l = list.flatMap(s => (s.seasons.includes(m) ? s.T.filter(y => y && y.length >= 2 * m).map(y => ({ y, shift: s.ax })) : [])); if (l.length < 1) return null; const p = l.map(({ y }) => { const pos = y.every(v => v > 0); return { pos, n: y.length, p: pattern(pos ? y.map(Math.log) : y.map(v => v / (spread(y) || 1)), m) }; }).filter(x => x.pos); return p.length ? { p, m } : null; };
    // the patterns start at different points in time: they are turned so that they end together
    const shared = y => { if (!o.cross_learning || list.length < 2 || !y.every(v => v > 0)) return null; const out = {}; for (const m of [...new Set(list.flatMap(s => s.seasons))]) { const k = kin(m); if (k) out[m] = Array.from({ length: m }, (_, i) => mean(k.p.map(x => x.p[(((i - y.length + x.n) % m) + m) % m]))); } return Object.keys(out).length ? out : null; };
    const one = (y, s) => { const sh = shared(y); const w = { seasons: s.seasons, shared: null, enhanced: o.enhanced_forecast }; return series(y, H, s.cov, sh ? Object.assign(w, { shared: sh }) : w); };
    const res = list.map(s => s.T.map(y => (y ? one(y, s) : null))); const each = f => res.map(l => l.map(r => (r ? f(r) : null)));
    const mode = o.point_forecast || 'median'; const width = o.confidence_interval === undefined ? 0.8 : o.confidence_interval; const lv = o.quantile_levels;
    const clip = x => Math.min(o.clip_max != null ? o.clip_max : Infinity, Math.max(o.clip_min != null ? o.clip_min : -Infinity, x)); const rule = (l, i) => l.map((x, h) => (o.rules || []).reduce((v, r) => (OPS[r.operator](Number(list[i].next[r.covariate][h]), r.threshold) ? r.forecast_value : v), x));
    let tree = null; if (mode === 'hierarchical_forecast') {
      const levels = o.hierarchical_levels; const labels = o.hierarchical_labels; const upto = i => levels.slice(0, i + 1).filter(x => x !== null); const nodes = []; const T = list[0].T.length;
      levels.forEach((k, i) => { const by = new Map(); labels.forEach((l, s) => { const key = k === null ? 'total' : upto(i).map(x => l[x]).join('/'); if (!by.has(key)) by.set(key, { key, name: k === null ? 'total' : String(l[k]), level: i, from: [] }); by.get(key).from.push(s); }); nodes.push(...by.values()); });
      const fine = nodes.filter(x => x.level === levels.length - 1); nodes.forEach(nd => { nd.leaves = fine.filter(f => f.from.some(s => nd.from.includes(s))); }); const twice = nm => nodes.filter(x => x.name === nm).length > 1; tree = Object.fromEntries(nodes.map(nd => [twice(nd.name) ? nd.key : nd.name, []]));
      for (let t = 0; t < T; t++) { nodes.forEach(nd => { const ys = nd.from.map(s => list[s].T[t]).filter(Boolean); nd.f = series(ys[0].map((_, i) => ys.reduce((a, y) => a + y[i], 0)), H, null, { seasons: list[nd.from[0]].seasons, enhanced: o.enhanced_forecast }); }); reconcile(nodes, fine, H).forEach((f, k) => tree[twice(nodes[k].name) ? nodes[k].key : nodes[k].name].push(f.map(clip))); }
    }
    return { all_null_targets: nulls, confidence_interval_output: width === null || tree ? null : each(r => [r.q((1 - width) / 2), r.q((1 + width) / 2)]), detected_interval: list.map(s => (s.ax && s.ax.unit ? { unit: s.ax.unit, value: s.ax.value } : null)), group_results: null, hierarchical_result: tree, quantile_result: o.output_quantile ? each(r => GRID.map(r.q)) : null,
      result: tree ? [] : res.map((l, i) => l.map(r => (r ? rule((mode === 'mean' ? trapeze(r.q, lv || GRID) : r.point).map(clip), i) : null))), result_timestamp: list.map(s => (s.ax ? Array.from({ length: H }, (_, h) => s.ax.next(h + 1)) : null)), selected_quantile_result: lv ? each(r => lv.map(r.q)) : null };
  };
  TS.debug = { series, axis, pattern, rhythm };

  // the route on the deployment URL
  TS.route = (d, c, method, sub, body) => {
    if (sub !== '/forecast') return [404, { error: { code: '404', message: `No route ${sub} on ${MODEL}: use /forecast with the values of one or more time series` } }]; if (method !== 'POST') return [405, { error: { code: '405', message: 'Method not allowed: use POST' } }];
    const r = TS.forecast(body); if (r.e) return RPT.bad(r.loc, r.e, r.type, r.code); const S0 = body.data; const o = body.options || {};
    if (window.PR) PR.emit('rpt-forecast', { model: MODEL, series: S0.length, targets: Array.isArray(S0[0].target[0]) ? S0[0].target.length : 1, history: Math.max(...S0.map(s => (Array.isArray(s.target[0]) ? s.target[0].length : s.target.length))), horizon: Math.min(body.horizon, LIM.horizon), covariates: [...new Set(S0.flatMap(s => Object.keys(s.future_covariates || {})))], options: Object.keys(o), point: o.point_forecast || 'median', unit: ((r.detected_interval[0]) || {}).unit || '', via: (window.AIC && AIC._via) || 'api' });
    return [200, r];
  };
})();
