/* A small reader for Apache Parquet files: flat tables, the way pandas and pyarrow write them (df.to_parquet).
   Layout of a file: "PAR1", the pages of all columns, FileMetaData in the Thrift compact protocol, its length (4 bytes), "PAR1".
   It reads data pages of version 1 and 2 with their dictionary pages, the encodings PLAIN, RLE and dictionary, files without
   compression or with Snappy, and the types text, number, decimal, date, time and timestamp. Other files get an error that says
   what to change. Used by /predict_parquet of the practice model (rpt.js).
   PARQUET.read(bytes) -> { names, n, rows: [{ column: value }] }; PARQUET.rowsOf(base64) -> rows */
'use strict';
(function () {
  const fail = m => { throw new Error(m); };
  const TEXT = new TextDecoder();
  const CODEC = ['', 'Snappy', 'GZIP', 'LZO', 'Brotli', 'LZ4', 'ZSTD', 'LZ4'];
  const ENC = { 4: 'BIT_PACKED', 5: 'DELTA_BINARY_PACKED', 6: 'DELTA_LENGTH_BYTE_ARRAY', 7: 'DELTA_BYTE_ARRAY', 9: 'BYTE_STREAM_SPLIT' };
  const view = u => new DataView(u.buffer, u.byteOffset, u.byteLength);
  const pad = n => String(n).padStart(2, '0');

  // Thrift compact protocol: a struct becomes { field id: value }, a binary value a Uint8Array
  function thrift(u, at) {
    let p = at; const dv = view(u);
    const varint = () => { let r = 0, m = 1, b; do { if (p >= u.length) fail('The file ends too early'); b = u[p++]; r += (b & 127) * m; m *= 128; } while (b & 128); return r; };
    const zigzag = () => { const n = varint(); return n % 2 ? -(n + 1) / 2 : n / 2; };
    const bytes = () => { const n = varint(); p += n; return u.subarray(p - n, p); };
    const list = () => { const h = u[p++]; const t = h & 15; const n = h >> 4 === 15 ? varint() : h >> 4; const out = []; for (let i = 0; i < n; i++) out.push(t < 3 ? u[p++] === 1 : value(t)); return out; };
    const map = () => { const n = varint(); const out = []; if (n) { const t = u[p++]; for (let i = 0; i < n; i++) out.push([value(t >> 4), value(t & 15)]); } return out; };
    const struct = () => { const out = {}; let id = 0; for (;;) { if (p >= u.length) fail('The file ends too early'); const h = u[p++]; if (!h) return out; id = h >> 4 ? id + (h >> 4) : zigzag(); out[id] = value(h & 15); } };
    function value(t) {
      if (t === 1 || t === 2) return t === 1;
      if (t === 3) return dv.getInt8(p++);
      if (t >= 4 && t <= 6) return zigzag();
      if (t === 7) { p += 8; return dv.getFloat64(p - 8, true); }
      return t === 8 ? bytes() : t === 9 || t === 10 ? list() : t === 11 ? map() : t === 12 ? struct() : fail('This is not a valid Parquet file');
    }
    const v = struct(); return { v, at: p };
  }

  function snappy(u) {
    let p = 0, n = 0, s = 0, b; do { b = u[p++]; n += (b & 127) * 2 ** s; s += 7; } while (b & 128);
    const out = new Uint8Array(n); let o = 0;
    while (p < u.length) {
      const tag = u[p++]; const kind = tag & 3; let len, back;
      if (!kind) {
        len = tag >> 2; if (len > 59) { const k = len - 59; len = 0; for (let i = 0; i < k; i++) len += u[p++] * 2 ** (8 * i); }
        len++; out.set(u.subarray(p, p + len), o); p += len; o += len; continue;
      }
      if (kind === 1) { len = ((tag >> 2) & 7) + 4; back = ((tag >> 5) << 8) | u[p++]; }
      else { len = (tag >> 2) + 1; back = u[p++] | (u[p++] << 8); if (kind === 3) back += (u[p++] | (u[p++] << 8)) * 65536; }
      for (let i = 0; i < len; i++, o++) out[o] = out[o - back];
    }
    return out;
  }

  // repeated values and bit-packed groups in turn: null flags, positions in the dictionary, booleans
  function hybrid(u, at, width, n) {
    const out = []; const size = 2 ** width; let p = at;
    while (out.length < n && p < u.length) {
      let h = 0, s = 0, b; do { b = u[p++]; h += (b & 127) * 2 ** s; s += 7; } while (b & 128);
      if (h % 2) { let bits = 0, acc = 0; for (let i = (h - 1) * 4; i > 0; i--) { while (bits < width) { acc += (u[p++] || 0) * 2 ** bits; bits += 8; } if (out.length < n) out.push(acc % size); acc = Math.floor(acc / size); bits -= width; } }
      else { let v = 0; for (let i = 0; i < width; i += 8) v += u[p++] * 2 ** i; for (let i = h / 2; i > 0 && out.length < n; i--) out.push(v); }
    }
    return out;
  }

  const TYPE = { BOOL: 0, INT32: 1, INT64: 2, INT96: 3, FLOAT: 4, DOUBLE: 5, BYTES: 6, FIXED: 7 };
  function plain(type, u, at, n, width) {
    const dv = view(u); const out = []; let p = at;
    for (let i = 0; i < n; i++) {
      if (type === TYPE.BOOL) out.push(!!((u[at + (i >> 3)] >> (i & 7)) & 1));
      else if (type === TYPE.INT32) { out.push(dv.getInt32(p, true)); p += 4; }
      else if (type === TYPE.INT64) { out.push(dv.getBigInt64(p, true)); p += 8; }
      else if (type === TYPE.INT96) { out.push(BigInt(dv.getInt32(p + 8, true) - 2440588) * 86400000000000n + dv.getBigInt64(p, true)); p += 12; }
      else if (type === TYPE.FLOAT) { out.push(dv.getFloat32(p, true)); p += 4; }
      else if (type === TYPE.DOUBLE) { out.push(dv.getFloat64(p, true)); p += 8; }
      else { const len = type === TYPE.FIXED ? width : dv.getUint32(p, true); if (type === TYPE.BYTES) p += 4; out.push(u.subarray(p, p + len)); p += len; }
    }
    return out;
  }

  // what a stored value means: the logical type of the column (field 10), in older files its converted type (field 6)
  function reader(el) {
    const type = el[1], old = el[6], l = el[10] || {}; const scale = 10 ** ((l[5] || {})[1] || el[7] || 0);
    const clock = ms => { const d = new Date(ms); return `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`; };
    const day = ms => new Date(ms).toISOString().slice(0, 10);
    const stamp = ms => clock(ms) === '00:00:00' ? day(ms) : `${day(ms)}T${clock(ms)}`;
    if (l[5] || old === 5) return type === TYPE.BYTES || type === TYPE.FIXED ? v => { let n = v[0] > 127 ? -1n : 0n; v.forEach(b => { n = n * 256n + BigInt(b); }); return Number(n) / scale; } : v => Number(v) / scale;
    if (l[6] || old === 6) return v => day(v * 864e5);
    if (type === TYPE.INT96) return v => stamp(Number(v / 1000000n));
    const unit = (l[8] || l[7] || {})[2] || {}; const per = unit[3] ? 1000000 : unit[2] || old === 10 || old === 8 ? 1000 : 1; // to milliseconds
    if (l[8] || old === 9 || old === 10) return v => stamp(Math.floor(Number(v) / per));
    if (l[7] || old === 7 || old === 8) return v => clock(Math.floor(Number(v) / per));
    if (type === TYPE.BYTES || type === TYPE.FIXED) return v => TEXT.decode(v);
    const signed = !(l[10] && l[10][2] === false || old >= 11 && old <= 14);
    if (type === TYPE.INT64) return v => Number(signed ? v : BigInt.asUintN(64, v));
    if (type === TYPE.INT32) return v => signed ? v : v >>> 0;
    if (type === TYPE.FLOAT) return v => Number.isNaN(v) ? null : +v.toPrecision(7);
    return type === TYPE.DOUBLE ? v => Number.isNaN(v) ? null : v : v => v;
  }

  // the values of one column in one row group
  function chunk(u, md, el, name) {
    const type = md[1], codec = md[4] || 0; const optional = el[3] === 1; const conv = reader(el); const out = []; let dict = null;
    if (codec > 1) fail(`The column ${name} is compressed with ${CODEC[codec] || 'an unknown method'}: write the file with compression="snappy", the default of pandas`);
    const unpack = b => codec ? snappy(b) : b; let p = md[11] > 0 ? Math.min(md[11], md[9]) : md[9];
    while (out.length < md[5]) {
      const h = thrift(u, p); p = h.at; const page = h.v; const raw = u.subarray(p, p + page[3]); p += page[3];
      if (page[1] === 2) { dict = plain(type, unpack(raw), 0, page[7][1], el[2]); continue; }
      if (page[1] === 1) continue;
      const v2 = page[1] === 3; const d = v2 ? page[8] : page[5]; const n = d[1]; let body, q = 0, there = null;
      if (v2) { const lev = (d[6] || 0) + (d[5] || 0); if (optional) there = hybrid(raw.subarray(d[6] || 0, lev), 0, 1, n); const rest = raw.subarray(lev); body = d[7] === false ? rest : unpack(rest); }
      else { body = unpack(raw); if (optional) { q = 4 + view(body).getUint32(0, true); there = hybrid(body.subarray(4, q), 0, 1, n); } }
      const m = there ? there.reduce((a, b) => a + b, 0) : n; const enc = d[v2 ? 4 : 2]; let vals;
      if (!enc) vals = plain(type, body, q, m, el[2]);
      else if (enc === 2 || enc === 8) vals = m ? hybrid(body, q + 1, body[q], m).map(i => dict[i]) : [];
      else if (enc === 3 && type === TYPE.BOOL) vals = hybrid(body, q + 4, 1, m).map(Boolean);
      else fail(`The column ${name} uses the encoding ${ENC[enc] || enc}: write the file with the default settings of pandas`);
      for (let i = 0, k = 0; i < n; i++) out.push(there && !there[i] ? null : conv(vals[k++]));
    }
    return out;
  }

  function read(u) {
    const mark = i => String.fromCharCode(...u.subarray(i, i + 4)); if (u.length < 12 || mark(0) !== 'PAR1' || mark(u.length - 4) !== 'PAR1') fail('This is not a Parquet file: it neither starts nor ends with "PAR1"');
    const size = view(u).getUint32(u.length - 8, true); if (size > u.length - 12) fail('The Parquet file is incomplete'); const meta = thrift(u, u.length - 8 - size).v; const schema = meta[2]; const els = schema.slice(1); const names = els.map(e => TEXT.decode(e[4]));
    els.forEach((e, i) => { if (e[5] || e[3] === 2) fail(`The column ${names[i]} holds lists or structures: a table for predictions needs one value in each cell`); });
    const cols = els.map(() => []); (meta[4] || []).forEach(g => g[1].forEach((c, i) => { const got = chunk(u, c[3], els[i], names[i]); for (const v of got) cols[i].push(v); }));
    const n = cols.length ? cols[0].length : 0; const rows = Array.from({ length: n }, (_, r) => { const o = {}; names.forEach((k, i) => { o[k] = cols[i][r]; }); return o; }); return { names, n, rows };
  }

  // the rows of a file that came as base64 text, with or without the head of a data URL
  const rowsOf = b64 => read(Uint8Array.from(atob(String(b64 || '').replace(/^data:[^,]*,/, '')), c => c.charCodeAt(0))).rows;
  window.PARQUET = { read, rowsOf, snappy };
})();
