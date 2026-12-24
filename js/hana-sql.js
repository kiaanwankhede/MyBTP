/* SAP HANA Cloud, SAP HANA database: a small SQL engine for practice (catalog, DDL, DML, queries, vector engine).
   Supports: CREATE/DROP/SET SCHEMA; CREATE [COLUMN|ROW] TABLE (types, PRIMARY KEY, NOT NULL, UNIQUE, DEFAULT, COMMENT, HIDDEN,
   FOREIGN KEY ... REFERENCES with ON DELETE and ON UPDATE, CHECK (condition), CONSTRAINT names,
   GENERATED ALWAYS AS IDENTITY | expression); ALTER TABLE ADD/DROP/ALTER columns, ADD/DROP keys and constraints; DROP TABLE; RENAME TABLE/COLUMN/INDEX; CREATE [OR REPLACE]/DROP VIEW; CREATE [UNIQUE]/DROP INDEX;
   INSERT (VALUES, SELECT); UPDATE; DELETE; TRUNCATE; SELECT (TOP, DISTINCT, joins, WHERE, GROUP BY, HAVING, ORDER BY, LIMIT/OFFSET,
   UNION [ALL], EXCEPT, INTERSECT, WITH name AS (...), subqueries, window functions with PARTITION BY, ORDER BY and ROWS); date, number and text functions, CAST, EXTRACT;
   vector types REAL_VECTOR/HALF_VECTOR and functions (TO_REAL_VECTOR, TO_HALF_VECTOR, TO_NVARCHAR, TO_ARRAY, CARDINALITY,
   MEMBER_AT, SUBVECTOR, L2NORM, L2NORMALIZE, COSINE_SIMILARITY, L2DISTANCE, VECTOR_EMBEDDING, CROSS_ENCODE ... OVER ());
   CREATE/ALTER/DROP/RENAME HNSW VECTOR INDEX; CREATE/ALTER/DROP PSE; CREATE/DROP REMOTE SOURCE (sapgenaihub);
   AI_TEXT_COMPLETION; CALL CREATE_VECTOR_EMBEDDINGS, GET_REMOTE_SOURCE_AI_MODELS; system views DUMMY, SCHEMAS, TABLES,
   TABLE_COLUMNS, VIEWS, INDEXES, M_TABLES, VECTOR_INDEXES, NLP_VECTOR_EMBEDDING_MODELS, NLP_CROSS_ENCODE_MODELS, REMOTE_SOURCES, PSES.
   Sources: SAP HANA Cloud Vector Engine Guide (2026 QRC3), SQL Reference Guide (system views), AI Development Guide
   (AI_TEXT_COMPLETION, CREATE_VECTOR_EMBEDDINGS, GET_REMOTE_SOURCE_AI_MODELS), Data Access Guide ("Create a Generative
   AI Hub Remote Source"). Error numbers follow SAP HANA (257 syntax, 259 table, 260 column, 288 duplicate, 301 unique, ...). */
'use strict';
var HSQL_orchIn, HSQL_ragAnswer;
const HSQL = (() => {
  class HErr extends Error { constructor(code, text, pos) { super(text); this.code = code; this.pos = pos; } }
  const E = (code, text, pos) => { throw new HErr(code, text, pos); };
  const ERRN = { 7: 'feature not supported', 257: 'sql syntax error', 259: 'invalid table name', 260: 'invalid column name', 266: 'inconsistent datatype', 268: 'insufficient privilege', 274: 'inserted value too large for column', 287: 'cannot insert NULL or update to NULL', 288: 'cannot use duplicate table name', 301: 'unique constraint violated', 328: 'invalid name of function or procedure', 362: 'invalid schema name', 386: 'cannot use duplicate schema name', 403: 'internal error', 471: 'invalid data source name', 476: 'invalid remote object name', 2048: 'column store error', 261: 'invalid index name', 307: 'numeric value out of range', 339: 'invalid number', 461: 'foreign key constraint violation', 462: 'failed on update or delete by foreign key constraint violation', 2583: 'PSE not found' };

  /* ---------- values ---------- */
  const isVec = x => x && typeof x === 'object' && x.$v;
  const half = x => { if (!x) return 0; const e = Math.floor(Math.log2(Math.abs(x))); const s = Math.pow(2, e - 10); return Math.round(x / s) * s; };
  const vArr = x => { if (x.a) return x.a; const a = EMB.embed(x.e.t, x.e.m, x.e.ty); return x.$v === 'H' ? a.map(half) : a; };
  const mkVec = (a, k = 'R') => ({ $v: k, a: k === 'H' ? a.map(half) : a.map(n => Math.fround(n)) });
  const fnum = n => { if (!n) return '0'; const f = Math.fround(n); for (let p = 1; p <= 9; p++) { const x = Number(f.toPrecision(p)); if (Math.fround(x) === f) return String(x); } return String(f); };
  const vText = x => '[' + vArr(x).map(fnum).join(',') + ']';
  const vDim = x => x.a ? x.a.length : x.d;
  const parseVecText = (s, k) => { const m = String(s).trim(); if (!/^\[\s*-?[\d.eE+-]+(\s*,\s*-?[\d.eE+-]+)*\s*\]$/.test(m)) E(2048, `invalid vector text format: '${m.slice(0, 40)}'. Expected '[' <number> ( ',' <number> )* ']'`); const a = JSON.parse(m); if (a.length > 65000) E(7, 'vector dimension must be between 1 and 65000'); return mkVec(a, k); };
  const parseVecHex = (hex, k) => { const b = hex.match(/../g).map(h => parseInt(h, 16)); const dv = new DataView(new Uint8Array(b).buffer); const n = dv.getUint32(0, true); const a = []; for (let i = 0; i < n; i++) a.push(k === 'H' ? f16(dv.getUint16(4 + i * 2, true)) : dv.getFloat32(4 + i * 4, true)); return mkVec(a, k); };
  const f16 = h => { const s = (h & 0x8000) ? -1 : 1, e = (h >> 10) & 0x1f, f = h & 0x3ff; return e === 0 ? s * Math.pow(2, -14) * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * Math.pow(2, e - 15) * (1 + f / 1024); };
  const show = v => v === null || v === undefined ? '?' : isVec(v) ? vText(v) : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v);

  /* ---------- tokenizer ---------- */
  function lex(sql) {
    const out = []; let i = 0; const n = sql.length;
    while (i < n) {
      const c = sql[i];
      if (/\s/.test(c)) { i++; continue; }
      if (c === '-' && sql[i + 1] === '-') { while (i < n && sql[i] !== '\n') i++; continue; }
      if (c === '/' && sql[i + 1] === '*') { const j = sql.indexOf('*/', i + 2); i = j < 0 ? n : j + 2; continue; }
      const p = i;
      if ((c === 'x' || c === 'X') && sql[i + 1] === "'") { const j = sql.indexOf("'", i + 2); out.push({ t: 'hex', v: sql.slice(i + 2, j), p }); i = j + 1; continue; }
      if (c === "'") { let s = ''; i++; while (i < n) { if (sql[i] === "'") { if (sql[i + 1] === "'") { s += "'"; i += 2; continue; } break; } s += sql[i++]; } if (i >= n) E(257, 'sql syntax error: unterminated string literal', p); i++; out.push({ t: 'str', v: s, p }); continue; }
      if (c === '"') { const j = sql.indexOf('"', i + 1); if (j < 0) E(257, 'sql syntax error: unterminated quoted identifier', p); out.push({ t: 'id', v: sql.slice(i + 1, j), q: true, p }); i = j + 1; continue; }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(sql[i + 1]))) { const m = /^\d*\.?\d+(?:[eE][+-]?\d+)?/.exec(sql.slice(i)); out.push({ t: 'num', v: Number(m[0]), p }); i += m[0].length; continue; }
      if (/[A-Za-z_#$]/.test(c)) { const m = /^[A-Za-z_#$][A-Za-z0-9_#$]*/.exec(sql.slice(i)); out.push({ t: 'id', v: m[0].toUpperCase(), raw: m[0], p }); i += m[0].length; continue; }
      const two = sql.slice(i, i + 2);
      if (['<=', '>=', '<>', '!=', '||', '=>'].includes(two)) { out.push({ t: 'op', v: two, p }); i += 2; continue; }
      if ('(),.;=<>+-*/?:'.includes(c)) { out.push({ t: 'op', v: c, p }); i++; continue; }
      E(257, `sql syntax error: incorrect syntax near "${c}"`, p);
    }
    out.push({ t: 'eof', v: '', p: n }); return out;
  }
  // split a script into statements at ; outside strings/comments
  function split(sql) {
    const res = []; let cur = '', start = 0, i = 0, q = null;
    while (i < sql.length) {
      const c = sql[i];
      if (q) { cur += c; if (c === q) { if (sql[i + 1] === q) { cur += q; i += 2; continue; } q = null; } i++; continue; }
      if (c === "'" || c === '"') { q = c; cur += c; i++; continue; }
      if (c === '-' && sql[i + 1] === '-') { while (i < sql.length && sql[i] !== '\n') { cur += sql[i]; i++; } continue; }
      if (c === ';') { if (cur.trim()) res.push({ sql: cur.trim(), off: start + cur.search(/\S/) }); cur = ''; start = i + 1; i++; continue; }
      cur += c; i++;
    }
    if (cur.trim()) res.push({ sql: cur.trim(), off: start + cur.search(/\S/) });
    return res;
  }

  /* ---------- parser ---------- */
  const RESERVED = new Set('SELECT FROM WHERE GROUP ORDER BY HAVING LIMIT OFFSET UNION EXCEPT INTERSECT MINUS ALL JOIN INNER LEFT RIGHT OUTER CROSS ON AS AND OR NOT IN IS NULL LIKE BETWEEN ASC DESC TOP DISTINCT INTO VALUES SET WITH CASE WHEN THEN ELSE END OVER'.split(' '));
  class P {
    constructor(sql) { this.sql = sql; this.k = lex(sql); this.i = 0; }
    get c() { return this.k[this.i]; }
    peek(o = 0) { return this.k[this.i + o]; }
    next() { return this.k[this.i++]; }
    is(v, o = 0) { const t = this.k[this.i + o]; return t && (t.t === 'id' && !t.q || t.t === 'op') && t.v === v; }
    eat(v) { if (this.is(v)) { this.i++; return true; } return false; }
    need(v) { if (!this.eat(v)) this.err(); }
    err(t = this.c) { E(257, `sql syntax error: incorrect syntax near "${t.t === 'eof' ? 'end of statement' : t.raw || t.v}": line 1 col ${t.p + 1} (at pos ${t.p})`, t.p); }
    ident() { const t = this.c; if (t.t !== 'id') this.err(); this.i++; return t.v; }
    name() { let a = this.ident(); if (this.eat('.')) return { schema: a, name: this.ident() }; return { schema: null, name: a }; }
    str() { const t = this.c; if (t.t !== 'str') this.err(); this.i++; return t.v; }
    end() { if (this.c.t !== 'eof' && !this.is(';')) this.err(); }
    // expressions
    expr() { return this.or(); }
    or() { let l = this.and(); while (this.eat('OR')) l = { k: 'or', l, r: this.and() }; return l; }
    and() { let l = this.not(); while (this.eat('AND')) l = { k: 'and', l, r: this.not() }; return l; }
    not() { if (this.eat('NOT')) return { k: 'not', e: this.not() }; return this.cmp(); }
    cmp() {
      if (this.is('EXISTS') && this.is('(', 1)) { this.i += 2; const q = this.query(); this.need(')'); return { k: 'exists', q }; }
      const l = this.add();
      if (this.c.t === 'op' && ['=', '<>', '!=', '<', '>', '<=', '>='].includes(this.c.v)) { const op = this.next().v; return { k: 'cmp', op, l, r: this.add() }; }
      if (this.is('IS')) { this.next(); const neg = this.eat('NOT'); this.need('NULL'); return { k: 'isnull', e: l, neg }; }
      let neg = false; if (this.is('NOT') && (this.is('LIKE', 1) || this.is('LIKE_REGEXPR', 1) || this.is('IN', 1) || this.is('BETWEEN', 1))) { this.next(); neg = true; }
      if (this.eat('LIKE')) return { k: 'like', l, r: this.add(), neg };
      if (this.eat('LIKE_REGEXPR')) { const r = this.add(); const flag = this.eat('FLAG') ? this.str() : ''; return { k: 'like', l, r, neg, regex: true, flag }; }
      if (this.eat('BETWEEN')) { const a = this.add(); this.need('AND'); return { k: 'between', e: l, a, b: this.add(), neg }; }
      if (this.eat('IN')) { this.need('('); if (this.is('SELECT')) { const q = this.query(); this.need(')'); return { k: 'insub', e: l, q, neg }; } const list = [this.expr()]; while (this.eat(',')) list.push(this.expr()); this.need(')'); return { k: 'in', e: l, list, neg }; }
      return l;
    }
    add() { let l = this.mul(); while (this.c.t === 'op' && ['+', '-', '||'].includes(this.c.v)) { const op = this.next().v; l = { k: 'bin', op, l, r: this.mul() }; } return l; }
    mul() { let l = this.unary(); while (this.c.t === 'op' && ['*', '/'].includes(this.c.v)) { const op = this.next().v; l = { k: 'bin', op, l, r: this.unary() }; } return l; }
    unary() { if (this.c.t === 'op' && this.c.v === '-') { this.next(); return { k: 'neg', e: this.unary() }; } if (this.c.t === 'op' && this.c.v === '+') { this.next(); } return this.prim(); }
    prim() {
      const t = this.c;
      if (t.t === 'num') { this.i++; return { k: 'lit', v: t.v }; }
      if (t.t === 'str') { this.i++; return { k: 'lit', v: t.v }; }
      if (t.t === 'hex') { this.i++; return { k: 'hex', v: t.v }; }
      if (t.t === 'op' && t.v === '?') { this.i++; this.pn = (this.pn || 0) + 1; return { k: 'param', p: t.p, n: this.pn - 1 }; }
      if (t.t === 'op' && t.v === '(') { this.i++; if (this.is('SELECT')) { const q = this.query(); this.need(')'); return { k: 'sub', q }; } const e = this.expr(); this.need(')'); return e; }
      if (this.is('NULL')) { this.i++; return { k: 'lit', v: null }; }
      if (this.is('TRUE') || this.is('FALSE')) { this.i++; return { k: 'lit', v: t.v === 'TRUE' }; }
      if (this.is('CASE')) return this.caseExpr();
      if (this.is('CAST') && this.is('(', 1)) { this.i += 2; const e = this.expr(); this.need('AS'); const ty = this.ident(); let len, dec; if (this.eat('(')) { len = this.next().v; if (this.eat(',')) dec = this.next().v; this.need(')'); } this.need(')'); return { k: 'cast', e, ty, len, dec }; }
      if (this.is('EXTRACT') && this.is('(', 1)) { this.i += 2; const p = this.c; const part = { YEAR: 'YEAR', MONTH: 'MONTH', DAY: 'DAYOFMONTH', HOUR: 'HOUR', MINUTE: 'MINUTE', SECOND: 'SECOND' }[this.ident()]; if (!part) this.err(p); this.need('FROM'); const e = this.expr(); this.need(')'); return { k: 'fn', n: part, args: [e], p: p.p }; }
      if (t.t === 'id') {
        this.i++;
        if (this.is('(')) { // quoted names call functions too: "COSINE_SIMILARITY"(...)
          this.i++; const args = []; let star = false, distinct = false;
          if (this.eat('*')) star = true; else if (!this.is(')')) { distinct = this.eat('DISTINCT'); args.push(this.expr()); while (this.eat(',')) args.push(this.expr()); }
          this.need(')');
          let over = false, win; if (this.eat('OVER')) { win = this.window(); over = true; }
          return { k: 'fn', n: t.v, args, star, distinct, over, win, p: t.p };
        }
        if (this.is('.') && this.peek(1).t === 'id') { this.i++; const c = this.next(); if (this.is('.') && this.peek(1).t === 'id') { this.i++; const c2 = this.next(); return { k: 'col', t: c.v, n: c2.v, s: t.v, p: c2.p }; } return { k: 'col', t: t.v, n: c.v, p: c.p }; }
        if (this.is('.') && this.is('*', 1)) { this.i += 2; return { k: 'tstar', t: t.v }; }
        if (!t.q && ['CURRENT_SCHEMA', 'CURRENT_USER', 'CURRENT_TIMESTAMP', 'CURRENT_DATE', 'CURRENT_UTCTIMESTAMP', 'CURRENT_UTCDATE', 'CURRENT_TIME', 'CURRENT_UTCTIME'].includes(t.v)) return { k: 'fn', n: t.v, args: [] };
        return { k: 'col', t: null, n: t.v, p: t.p };
      }
      this.err();
    }
    // OVER (PARTITION BY a ORDER BY b DESC ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)
    window() {
      this.need('('); const w = { part: [], order: [], rows: null }; if (this.eat('PARTITION')) { this.need('BY'); do w.part.push(this.expr()); while (this.eat(',')); } if (this.eat('ORDER')) { this.need('BY'); do { const e = this.expr(); let desc = false; if (this.eat('DESC')) desc = true; else this.eat('ASC'); w.order.push({ e, desc }); } while (this.eat(',')); }
      const edge = () => { if (this.eat('CURRENT')) { this.need('ROW'); return 0; } const n = this.eat('UNBOUNDED') ? Infinity : this.c.t === 'num' ? this.next().v : this.err(); return this.eat('PRECEDING') ? -n : (this.need('FOLLOWING'), n); };
      if (this.eat('ROWS')) { if (this.eat('BETWEEN')) { const a = edge(); this.need('AND'); w.rows = [a, edge()]; } else w.rows = [edge(), 0]; } this.need(')'); return w;
    }
    caseExpr() { this.need('CASE'); let base = null; if (!this.is('WHEN')) base = this.expr(); const whens = []; while (this.eat('WHEN')) { const w = this.expr(); this.need('THEN'); whens.push([w, this.expr()]); } let el = null; if (this.eat('ELSE')) el = this.expr(); this.need('END'); return { k: 'case', base, whens, el }; }
    // queries
    query() {
      let q = this.select();
      while (['UNION', 'EXCEPT', 'INTERSECT', 'MINUS'].some(w => this.is(w))) { const op = this.next().v; const all = op === 'UNION' && this.eat('ALL'); q = { k: 'union', op, l: q, r: this.select(), all }; }
      // ORDER BY and LIMIT behind the last SELECT belong to the whole result, unless brackets say something else
      if (q.k === 'union') { if (!q.r.par) ['order', 'limit', 'offset'].forEach(k => { if (q.r[k]) { q[k] = q.r[k]; q.r[k] = undefined; } }); this.tail(q); }
      return q;
    }
    tail(q) {
      if (this.eat('ORDER')) { this.need('BY'); q.order = []; do { const e = this.expr(); let desc = false; if (this.eat('DESC')) desc = true; else this.eat('ASC'); q.order.push({ e, desc }); } while (this.eat(',')); }
      if (this.eat('LIMIT')) { q.limit = this.expr(); if (this.eat('OFFSET')) q.offset = this.expr(); }
      if (this.is('WITH') && this.is('HINT', 1)) { this.i += 2; this.need('('); q.hints = []; while (!this.is(')')) { q.hints.push(this.c.v); this.i++; this.eat(','); } this.need(')'); }
    }
    select() {
      if (this.is('(')) { this.i++; const q = this.query(); this.need(')'); q.par = true; return q; }
      this.need('SELECT'); const q = { k: 'select', cols: [], from: [] };
      if (this.eat('TOP')) { const t = this.c; if (t.t !== 'num' && !(t.t === 'op' && t.v === '?')) this.err(); q.top = this.prim(); }
      q.distinct = this.eat('DISTINCT'); this.eat('ALL');
      do {
        if (this.eat('*')) { q.cols.push({ star: true }); continue; }
        const e = this.expr(); let alias = null;
        if (this.eat('AS')) alias = this.ident(); else if (this.c.t === 'id' && !RESERVED.has(this.c.v)) alias = this.ident();
        q.cols.push(e.k === 'tstar' ? { tstar: e.t } : { e, alias });
      } while (this.eat(','));
      if (this.eat('FROM')) {
        q.from.push(this.source());
        for (;;) {
          if (this.eat(',')) { q.from.push(Object.assign(this.source(), { join: 'cross' })); continue; }
          let jt = null;
          if (this.is('JOIN') || this.is('INNER')) { this.eat('INNER'); jt = 'inner'; }
          else if (this.is('LEFT')) { this.next(); this.eat('OUTER'); jt = 'left'; }
          else if (this.is('CROSS')) { this.next(); jt = 'cross'; }
          if (!jt) break;
          this.need('JOIN'); const s = this.source(); s.join = jt; if (jt !== 'cross') { this.need('ON'); s.on = this.expr(); } q.from.push(s);
        }
      }
      if (this.eat('WHERE')) q.where = this.expr();
      if (this.eat('GROUP')) { this.need('BY'); q.group = [this.expr()]; while (this.eat(',')) q.group.push(this.expr()); }
      if (this.eat('HAVING')) q.having = this.expr();
      this.tail(q);
      return q;
    }
    source() {
      let s;
      if (this.eat('(')) { const q = this.query(); this.need(')'); s = { sub: q }; }
      else s = { ref: this.name(), p: this.peek(-1).p };
      if (this.eat('AS')) s.alias = this.ident(); else if (this.c.t === 'id' && !RESERVED.has(this.c.v) && !['WHERE', 'GROUP', 'ORDER', 'LIMIT', 'JOIN', 'INNER', 'LEFT', 'CROSS', 'ON', 'UNION', 'HAVING', 'WITH'].includes(this.c.v)) s.alias = this.ident();
      return s;
    }
    typeDef() {
      const t = this.ident(); const d = { type: t };
      if (this.eat('(')) { const a = this.c; if (a.t !== 'num') this.err(); this.i++; d.len = a.v; if (this.eat(',')) { d.scale = this.next().v; } this.need(')'); }
      const map = { INT: 'INTEGER', VARCHAR: 'VARCHAR', STRING: 'NVARCHAR', TEXT: 'NCLOB', FLOAT: 'DOUBLE', DEC: 'DECIMAL', BOOL: 'BOOLEAN' }; d.type = map[d.type] || d.type;
      const KNOWN = ['INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'DOUBLE', 'REAL', 'DECIMAL', 'NVARCHAR', 'VARCHAR', 'NCLOB', 'CLOB', 'BLOB', 'BOOLEAN', 'DATE', 'TIME', 'TIMESTAMP', 'SECONDDATE', 'REAL_VECTOR', 'HALF_VECTOR', 'VARBINARY', 'ST_GEOMETRY', 'ST_POINT'];
      if (!KNOWN.includes(d.type)) E(257, `sql syntax error: unknown data type "${t}"`);
      if ((d.type === 'REAL_VECTOR' || d.type === 'HALF_VECTOR') && d.len !== undefined && (d.len < 1 || d.len > 65000)) E(7, 'feature not supported: the vector dimension must be an integer between 1 and 65,000');
      return d;
    }
  }

  /* ---------- catalog ---------- */
  const SYSV = ['DUMMY', 'SCHEMAS', 'TABLES', 'TABLE_COLUMNS', 'VIEWS', 'INDEXES', 'M_TABLES', 'VECTOR_INDEXES', 'NLP_VECTOR_EMBEDDING_MODELS', 'NLP_CROSS_ENCODE_MODELS', 'REMOTE_SOURCES', 'PSES', 'USERS', 'M_DATABASE'];
  const NLP_MODELS = [['SAP_GXY', '20250407', 512, 1024, 'de, en, es, fr, it, ja, pt, zh', 768, 'SAP GXY Model'], ['SAP_NEB', '20240715', 256, 1024, 'de, en, es, fr, pt', 768, 'SAP NEB Model']];
  const CER_MODELS = [['SAP_CER', '20250701', 512, 'de, en, es, fr, it, ja, pt, zh', 'SAP cross-encoder model']];
  function newDb(user) { const t = new Date().toISOString(); return { v: 1, user, cur: user, schemas: { [user]: { owner: user, created: t, tables: {} } }, idx: [], rs: {}, pse: {}, oid: 140000 }; }
  const typeName = c => c.type + (c.len !== undefined && !['INTEGER', 'BIGINT', 'DOUBLE', 'NCLOB', 'BOOLEAN', 'DATE', 'TIMESTAMP'].includes(c.type) ? `(${c.len}${c.scale !== undefined ? ',' + c.scale : ''})` : '');

  /* ---------- execution context ---------- */
  function Ctx(db, inst, opt) { this.db = db; this.inst = inst || {}; this.opt = opt || {}; this.params = (opt && opt.params) || []; this.pi = 0; this.notes = []; this.idxUsed = []; }
  const up = n => n;
  function schemaOf(cx, s, p) { const n = s || cx.db.cur; const sc = cx.db.schemas[n]; if (!sc) E(362, `invalid schema name: ${n}: line 1 col ${(p || 0) + 1} (at pos ${p || 0})`, p); return sc; }
  function findTable(cx, ref, p, noErr) {
    if ((!ref.schema || ref.schema === 'SYS' || ref.schema === 'PUBLIC') && SYSV.includes(ref.name)) return { sys: ref.name };
    const sc = cx.db.schemas[ref.schema || cx.db.cur];
    const t = sc && sc.tables[ref.name]; const v = !t && sc && sc.views && sc.views[ref.name]; if (v) return { sys: ref.name, view: v, schema: ref.schema || cx.db.cur };
    if (!t) { if (noErr) return null; E(259, `invalid table name:  Could not find table/view ${ref.name} in schema ${ref.schema || cx.db.cur}: line 1 col ${(p || 0) + 1} (at pos ${p || 0})`, p); }
    return t;
  }
  // a view runs its query again each time, in the schema in which it stands
  function viewRows(cx, t) {
    if ((cx.deep || 0) > 20) E(7, `feature not supported: the view ${t.sys} reads itself`); const cur = cx.db.cur; cx.deep = (cx.deep || 0) + 1; cx.db.cur = t.schema;
    try { const r = runQuery(cx, new P(t.view.sql).query(), null); return { cols: t.view.cols || r.cols, rows: r.rows, types: r.types }; } finally { cx.db.cur = cur; cx.deep--; }
  }
  function sysRows(cx, n) {
    const db = cx.db; const T = (cols, rows) => ({ cols, rows });
    const all = []; Object.entries(db.schemas).forEach(([sn, s]) => Object.values(s.tables).forEach(t => all.push([sn, t])));
    switch (n) {
      case 'DUMMY': return T(['DUMMY'], [['X']]);
      case 'SCHEMAS': return T(['SCHEMA_NAME', 'SCHEMA_OWNER', 'HAS_PRIVILEGES', 'CREATE_TIME'], [...Object.entries(db.schemas).map(([n, s]) => [n, s.owner, 'TRUE', s.created]), ['SYS', 'SYS', 'TRUE', '2026-01-01 00:00:00.0'], ['PUBLIC', 'SYS', 'TRUE', '2026-01-01 00:00:00.0']]);
      case 'TABLES': return T(['SCHEMA_NAME', 'TABLE_NAME', 'TABLE_OID', 'COMMENTS', 'IS_COLUMN_TABLE', 'TABLE_TYPE', 'HAS_PRIMARY_KEY', 'CREATE_TIME'], all.map(([s, t]) => [s, t.name, t.oid, t.comment || null, t.kind === 'COLUMN' ? 'TRUE' : 'FALSE', t.kind, t.cols.some(c => c.pk) ? 'TRUE' : 'FALSE', t.created]));
      case 'TABLE_COLUMNS': return T(['SCHEMA_NAME', 'TABLE_NAME', 'TABLE_OID', 'COLUMN_NAME', 'POSITION', 'DATA_TYPE_NAME', 'LENGTH', 'SCALE', 'IS_NULLABLE', 'DEFAULT_VALUE', 'COMMENTS', 'GENERATION_TYPE', 'IS_HIDDEN'], all.flatMap(([s, t]) => t.cols.map((c, i) => [s, t.name, t.oid, c.name, i + 1, c.type, c.len ?? null, c.scale ?? null, c.nn || c.pk ? 'FALSE' : 'TRUE', c.def === undefined ? null : show(c.def), c.comment || null, c.ident ? 'ALWAYS AS IDENTITY' : c.gen ? 'ALWAYS AS' : null, c.hidden ? 'TRUE' : 'FALSE'])));
      case 'VIEWS': return T(['SCHEMA_NAME', 'VIEW_NAME', 'DEFINITION', 'CREATE_TIME'], Object.entries(db.schemas).flatMap(([sn, sc]) => Object.values(sc.views || {}).map(v => [sn, v.name, v.sql, v.created])));
      case 'INDEXES': return T(['SCHEMA_NAME', 'TABLE_NAME', 'INDEX_NAME', 'INDEX_TYPE', 'CONSTRAINT', 'CREATE_TIME'], all.flatMap(([s, t]) => [...(t.cols.some(c => c.pk) ? [[s, t.name, `_SYS_TREE_CS_#${t.oid}_#0_#P0`, 'CPBTREE', 'PRIMARY KEY', t.created]] : []), ...(t.ix || []).map(x => [s, t.name, x.name, 'CPBTREE', x.unique ? 'UNIQUE' : null, x.created])]));
      case 'M_TABLES': return T(['SCHEMA_NAME', 'TABLE_NAME', 'RECORD_COUNT', 'TABLE_SIZE', 'IS_COLUMN_TABLE'], all.map(([s, t]) => [s, t.name, t.rows.length, tableSize(t), t.kind === 'COLUMN' ? 'TRUE' : 'FALSE']));
      case 'VECTOR_INDEXES': return T(['SCHEMA_NAME', 'TABLE_NAME', 'COLUMN_NAME', 'INDEX_TYPE', 'INDEX_NAME', 'SIMILARITY_FUNCTION', 'BUILD_CONFIGURATION', 'SEARCH_CONFIGURATION', 'CREATE_TIME'], db.idx.map(x => [x.schema, x.table, x.col, 'HNSW', x.name, x.sim, x.build, x.search, x.created]));
      case 'NLP_VECTOR_EMBEDDING_MODELS': return T(['MODEL_NAME', 'MODEL_VERSION', 'DEFAULT_TOKEN_LIMIT', 'MAX_TOKEN_LIMIT', 'SUPPORTED_LANGUAGES', 'VECTOR_DIMENSION', 'DESCRIPTION'], cx.inst.nlp ? NLP_MODELS.map(r => [r[0] + '.' + r[1], ...r.slice(1)]) : []);
      case 'NLP_CROSS_ENCODE_MODELS': return T(['MODEL_NAME', 'MODEL_VERSION', 'MAX_TOKEN_LIMIT', 'SUPPORTED_LANGUAGES', 'DESCRIPTION'], cx.inst.nlp ? CER_MODELS.map(r => [r[0] + '.' + r[1], r[1], r[2], r[3], r[4]]) : []);
      case 'REMOTE_SOURCES': return T(['REMOTE_SOURCE_OID', 'REMOTE_SOURCE_SCHEMA_NAME', 'REMOTE_SOURCE_NAME', 'ADAPTER_NAME', 'CONNECTION_INFO', 'LOCATION', 'AGENT_NAME', 'CREATE_TIME'], Object.entries(db.rs).map(([n, r]) => [r.oid, null, n, r.adapter, r.cfg, 'indexserver', null, r.created]));
      case 'PSES': return T(['PSE_NAME', 'PSE_OWNER', 'HAS_OWN_CERTIFICATE', 'CREATE_TIME'], Object.entries(db.pse).map(([n, p]) => [n, db.user, p.own ? 'TRUE' : 'FALSE', p.created]));
      case 'USERS': return T(['USER_NAME', 'USERGROUP_NAME', 'CREATOR', 'CREATE_TIME', 'USER_DEACTIVATED'], [[db.user, 'DEFAULT', 'SYSTEM', db.schemas[db.user]?.created || '', 'FALSE']]);
      case 'M_DATABASE': return T(['SYSTEM_ID', 'DATABASE_NAME', 'HOST', 'START_TIME', 'VERSION', 'USAGE'], [['H00', 'H00', (cx.inst.id || 'hana').slice(0, 18), cx.inst.created || '', '4.00.000.00.' + (cx.inst.ver || '2026.28.17'), 'DEVELOPMENT']]);
    }
  }
  const tableSize = t => t.rows.reduce((s, r) => s + r.reduce((a, v) => a + (isVec(v) ? vDim(v) * 4 + 4 : v === null ? 1 : String(v).length + 2), 8), 4096);

  /* ---------- expression evaluation ---------- */
  function colLookup(env, e) {
    const keyN = e.n;
    if (e.t) { const scope = env.sc[e.t]; if (!scope && env.outer) return colLookup(env.outer, e); if (!scope) E(260, `invalid column name: ${e.t}.${e.n}: line 1 col ${(e.p || 0) + 1} (at pos ${e.p || 0})`, e.p); if (!(keyN in scope.row)) E(260, `invalid column name: ${e.t}.${e.n}: line 1 col ${(e.p || 0) + 1} (at pos ${e.p || 0})`, e.p); return scope.row[keyN]; }
    let found; let hits = 0;
    for (const s of Object.values(env.sc)) if (keyN in s.row) { found = s.row[keyN]; hits++; }
    if (!hits && env.alias && keyN in env.alias) return env.alias[keyN];
    if (!hits) { if (env.outer) return colLookup(env.outer, e); E(260, `invalid column name: ${e.n}: line 1 col ${(e.p || 0) + 1} (at pos ${e.p || 0})`, e.p); }
    if (hits > 1) E(268, `column ambiguously defined: ${e.n}`);
    return found;
  }
  const AGG = ['COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'STRING_AGG'];
  const isQuery = e => e.k === 'select' || e.k === 'union'; // an aggregate inside a sub-query does not group the outer one
  const hasAgg = e => !!e && typeof e === 'object' && !isQuery(e) && ((e.k === 'fn' && AGG.includes(e.n) && !e.over) || Object.values(e).some(v => Array.isArray(v) ? v.some(hasAgg) : v && typeof v === 'object' && v.k && hasAgg(v)));
  function cmpVals(a, b) { if (a === null || b === null) return null; if (isVec(a) || isVec(b)) E(7, 'feature not supported: comparison of REAL_VECTOR values. There is no order defined on vector data types'); if (typeof a === 'number' && typeof b === 'string' && b.trim() !== '' && !isNaN(b)) b = Number(b); if (typeof b === 'number' && typeof a === 'string' && a.trim() !== '' && !isNaN(a)) a = Number(a); return a < b ? -1 : a > b ? 1 : 0; }
  const truthy = v => v === true || (typeof v === 'number' && v !== 0);
  const tidy = n => (Number.isInteger(n) || !Number.isFinite(n) ? n : +n.toPrecision(15)); // 3 * 39.90 is 119.70 for a DECIMAL, not 119.69999999999999
  function ev(cx, e, env) {
    switch (e.k) {
      case 'lit': return e.v;
      case 'hex': return { $hex: e.v };
      case 'param': { const ix = e.n != null ? e.n : cx.pi++; if (ix >= cx.params.length) E(257, `parameter ${ix + 1} has no value. Use Run › Prepare Statement or the parameter dialog to enter it`, e.p); const v = cx.params[ix]; return v === '' ? null : v; }
      case 'col': return colLookup(env, e);
      case 'neg': { const v = ev(cx, e.e, env); return v === null ? null : -v; }
      case 'not': { const v = ev(cx, e.e, env); return v === null ? null : !truthy(v); }
      case 'and': { const a = ev(cx, e.l, env); if (a === false) return false; const b = ev(cx, e.r, env); return a === null || b === null ? (a === false || b === false ? false : null) : truthy(a) && truthy(b); }
      case 'or': { const a = ev(cx, e.l, env); if (truthy(a)) return true; const b = ev(cx, e.r, env); return truthy(b) ? true : a === null || b === null ? null : false; }
      case 'cmp': { const c = cmpVals(ev(cx, e.l, env), ev(cx, e.r, env)); if (c === null) return null; return { '=': c === 0, '<>': c !== 0, '!=': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[e.op]; }
      case 'isnull': { const v = ev(cx, e.e, env); return e.neg ? v !== null && v !== undefined : v === null || v === undefined; }
      case 'like': { const v = ev(cx, e.l, env), p = ev(cx, e.r, env); if (v === null || p === null) return null; if (e.regex) { let rx; try { rx = new RegExp(String(p), (e.flag || '').replace(/[^ims]/g, '')); } catch (err) { E(1507, `regular expression error: ${p}`); } return rx.test(String(v)) !== e.neg; } const re = new RegExp('^' + String(p).replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.') + '$', 's'); return re.test(String(v)) !== e.neg; }
      // an empty value makes the answer unknown: x NOT IN (1, NULL) gives no row
      case 'between': { const v = ev(cx, e.e, env), lo = cmpVals(v, ev(cx, e.a, env)), hi = cmpVals(v, ev(cx, e.b, env)); if ((lo !== null && lo < 0) || (hi !== null && hi > 0)) return e.neg; return lo === null || hi === null ? null : !e.neg; }
      case 'in': { const v = ev(cx, e.e, env); let open = false; for (const x of e.list) { const c = cmpVals(v, ev(cx, x, env)); if (c === 0) return !e.neg; if (c === null) open = true; } return open ? null : e.neg; }
      case 'insub': { const v = ev(cx, e.e, env); const l = runQuery(cx, e.q, env).rows.map(x => cmpVals(v, x[0])); if (l.includes(0)) return !e.neg; return l.includes(null) ? null : e.neg; }
      case 'exists': return runQuery(cx, e.q, env).rows.length > 0;
      case 'sub': { const rs = runQuery(cx, e.q, env); if (rs.rows.length > 1) E(305, 'single-row query returns more than one row'); return rs.rows.length ? rs.rows[0][0] : null; }
      case 'case': { const b = e.base ? ev(cx, e.base, env) : undefined; for (const [w, t] of e.whens) { const wv = ev(cx, w, env); if (e.base ? cmpVals(b, wv) === 0 : truthy(wv)) return ev(cx, t, env); } return e.el ? ev(cx, e.el, env) : null; }
      case 'bin': {
        const a = ev(cx, e.l, env), b = ev(cx, e.r, env);
        if (e.op === '||') return a === null || b === null ? null : show(a) + show(b);
        if (a === null || b === null) return null;
        if (isVec(a) || isVec(b)) return vecArith(e.op, a, b);
        const x = Number(a), y = Number(b); if (isNaN(x) || isNaN(y)) E(339, `invalid number: not a valid number string '${isNaN(x) ? a : b}'`);
        return tidy(e.op === '+' ? x + y : e.op === '-' ? x - y : e.op === '*' ? x * y : (y === 0 ? E(307, 'numeric value out of range: division by zero') : x / y));
      }
      case 'fn': return fn(cx, e, env);
      case 'cast': { const v = ev(cx, e.e, env); if (v === null || v === undefined) return null; const t = e.ty; if (/^(?:TINYINT|SMALLINT|INTEGER|INT|BIGINT)$/.test(t)) { const n = Number(v); if (isNaN(n)) E(339, `invalid number: not a valid number string '${v}'`); return Math.trunc(n); } if (/^(?:DECIMAL|SMALLDECIMAL|DOUBLE|REAL|FLOAT)$/.test(t)) { const n = Number(v); if (isNaN(n)) E(339, `invalid number: not a valid number string '${v}'`); return e.dec === undefined ? n : Math.round(n * 10 ** e.dec) / 10 ** e.dec; } if (t === 'DATE') return dayText(when(v).d); if (/^(?:TIMESTAMP|SECONDDATE)$/.test(t)) return stamp(when(v).d); if (/^N?(?:VARCHAR|CLOB)$|^STRING$/.test(t)) { const s = show(v); return e.len ? s.slice(0, e.len) : s; } return E(264, `invalid datatype: ${t}`); }
      case 'tstar': E(257, 'sql syntax error: incorrect syntax near "*"');
    }
    E(257, 'sql syntax error');
  }
  function vecArith(op, a, b) {
    if (isVec(a) && isVec(b)) { if (op === '*' || op === '/') E(266, 'inconsistent datatype: only + and - are defined between two vectors'); const x = vArr(a), y = vArr(b); if (x.length !== y.length) E(266, `inconsistent datatype: vector dimensions differ (${x.length} and ${y.length})`); return mkVec(x.map((v, i) => op === '+' ? v + y[i] : v - y[i]), a.$v); }
    const v = isVec(a) ? a : b, s = Number(isVec(a) ? b : a); if (op !== '*' && !(op === '/' && isVec(a))) E(266, 'inconsistent datatype: a vector can only be multiplied by or divided by a number');
    return mkVec(vArr(v).map(x => op === '*' ? x * s : x / s), v.$v);
  }
  const needVec = (v, f) => { if (v === null) return null; if (!isVec(v)) E(266, `inconsistent datatype: ${f} expects REAL_VECTOR or HALF_VECTOR arguments; use TO_REAL_VECTOR to construct a vector`); return v; };
  const modelArg = m => String(m || '').replace(/"/g, '');
  // running orchestration deployments of SAP AI Core (the AI Launchpad state), in the remote source's resource group
  function orchIn(rg, prefer) {
    if (typeof S === 'undefined' || !S.ai || !S.ai.deployments) return null;
    const ok = S.ai.deployments.filter(d => d.status === 'RUNNING' && (d.rg || 'default') === rg && (S.ai.configs || []).some(c => c.id === d.config && c.scenario === 'orchestration'));
    return ok.find(d => d.id === prefer) || ok[0] || null;
  }
  HSQL_orchIn = orchIn; HSQL_ragAnswer = p => ragAnswer(p);
  // a prompt that carries context and a question (RAG): answer from the best matching context sentences only
  function ragAnswer(prompt) {
    const m = /context\s*[:\-]\s*([\s\S]+?)\s*(?:question|query)\s*:\s*([\s\S]+)$/i.exec(prompt); if (!m) return null;
    const ctx = m[1].trim(), q = m[2].trim(); if (!ctx) return 'The context is empty, so I cannot answer the question.';
    const qt = new Set(typeof EMB !== 'undefined' ? EMB.topic(q) : q.toLowerCase().split(/\W+/));
    const sents = ctx.split(/(?<=[.!?])\s+/).filter(x => x.length > 3);
    const sc = sents.map((x, k) => ({ x, k, n: (typeof EMB !== 'undefined' ? EMB.tokens(x) : x.toLowerCase().split(/\W+/)).filter(t => qt.has(t)).length })).filter(o => o.n > 0).sort((a, b) => b.n - a.n || a.k - b.k);
    if (!sc.length) return 'The given context does not contain information about this question, so I cannot answer it.';
    const best = sc.filter(o => o.n >= sc[0].n / 2); // a sentence with only one word in common is no answer next to one with three
    const want = (/(\w+)\s+sentences?/i.exec(prompt) || [])[1]; const n = { one: 1, two: 2, three: 3, '1': 1, '2': 2, '3': 3 }[String(want || '').toLowerCase()] || 2;
    return best.slice(0, n).sort((a, b) => a.k - b.k).map(o => o.x).join(' ');
  }
  function remote(cx, name, kind, model) {
    const rs = cx.db.rs[String(name || '').toUpperCase()] || cx.db.rs[name];
    if (!rs) E(471, `invalid data source name: ${name}. Create it with CREATE REMOTE SOURCE ... ADAPTER "sapgenaihub"`);
    const depId = (/deploymentId=([^;\s']+)/.exec(rs.cfg) || [])[1]; const rg = (/resourceGroup=([^;\s']+)/.exec(rs.cfg) || [])[1] || 'default';
    const dep = orchIn(rg, depId);
    if (!dep) E(403, `internal error: SAP AI Core request failed for remote source ${name}: no RUNNING orchestration deployment found in resource group ${(/resourceGroup=([^;\s']+)/.exec(rs.cfg) || [])[1] || 'default'}. Create one in SAP AI Launchpad (ML Operations › Deployments, scenario orchestration)`);
    if (depId !== dep.id) E(403, `internal error: SAP AI Core request failed for remote source ${name}: deployment ${depId} not found (HTTP 404). The running orchestration deployment is ${dep.id}; update deploymentId in the remote source configuration`);
    if (model) { const id = modelArg(model).replace(/\.(\d[\w.-]*)$/, ''); const m = (typeof MODELS !== 'undefined' ? MODELS : []).find(x => x.id === id); if (!m) E(403, `internal error: model ${modelArg(model)} is not available through remote source ${name}. CALL GET_REMOTE_SOURCE_AI_MODELS('${name}', ?) lists the models`); if (kind === 'embedding' && !m.caps.includes('Embedding')) E(403, `internal error: model ${m.id} has no embedding capability`); if (kind === 'text' && !m.caps.includes('Text Generation')) E(403, `internal error: model ${m.id} has no text-generation capability`); return m; }
    return rs;
  }
  function embedVal(cx, text, type, model, rsName) {
    if (text === null) return null;
    const ty = String(type || '').toUpperCase(); if (!['DOCUMENT', 'QUERY'].includes(ty)) E(266, `inconsistent datatype: the text type must be 'DOCUMENT' or 'QUERY', not '${type}'`);
    const m = modelArg(model);
    if (rsName) { remote(cx, rsName, 'embedding', model); }
    else { const nm = NLP_MODELS.find(x => x[0] + '.' + x[1] === m); if (!nm) E(403, `internal error: unknown embedding model '${m}'. SELECT * FROM NLP_VECTOR_EMBEDDING_MODELS lists the NLP models; models of SAP AI Core need a remote source as 4th argument`); if (!cx.inst.nlp) E(7, 'feature not supported: the Natural Language Processing (NLP) service is not enabled for this instance. Enable it in SAP HANA Cloud Central › Manage Configuration › Additional Features'); }
    cx.calls = (cx.calls || 0) + 1;
    return { $v: 'R', e: { t: String(text), m, ty }, d: EMB.dim(m) };
  }
  // dates are texts such as 2026-12-24, timestamps have a time behind it
  const when = v => { const s = String(v).trim(); const m = /^(\d{4})-?(\d{2})-?(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3})\d*)?)?Z?)?$/.exec(s); const d = m && new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0), +(m[7] || '0').padEnd(3, '0'))); if (!m || isNaN(d) || d.getUTCDate() !== +m[3] || d.getUTCMonth() !== m[2] - 1) E(303, `invalid DATE, TIME or TIMESTAMP value: '${s}'`); return { d, time: !!m[4] }; };
  const dayText = d => d.toISOString().slice(0, 10), stamp = d => d.toISOString().replace('T', ' ').replace('Z', '');
  const DAYN = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'], MONN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  const addMonths = (d, n) => { const x = new Date(d); const day = x.getUTCDate(); x.setUTCDate(1); x.setUTCMonth(x.getUTCMonth() + n); const last = new Date(Date.UTC(x.getUTCFullYear(), x.getUTCMonth() + 1, 0)).getUTCDate(); x.setUTCDate(Math.min(day, last)); return x; };
  const monthsBetween = (a, b) => { const sign = b < a ? -1 : 1; const [x, y] = sign < 0 ? [b, a] : [a, b]; let n = (y.getUTCFullYear() - x.getUTCFullYear()) * 12 + y.getUTCMonth() - x.getUTCMonth(); if (addMonths(x, n) > y) n--; return sign * n; };
  const isoWeek = d => { const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7)); return [x.getUTCFullYear(), Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7)]; };
  const dayOfYear = d => Math.floor((Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - Date.UTC(d.getUTCFullYear(), 0, 0)) / 864e5);
  // TO_VARCHAR(d, 'DD.MM.YYYY') and TO_DATE('24.12.2026', 'DD.MM.YYYY')
  const byFormat = (d, f) => String(f).replace(/YYYY|YY|MONTH|MON|MM|DDD|DD|DAY|HH24|HH|MI|SS|Q/gi, k => { const two = n => String(n).padStart(2, '0'); const u = k.toUpperCase(); return u === 'YYYY' ? String(d.getUTCFullYear()) : u === 'YY' ? two(d.getUTCFullYear() % 100) : u === 'MM' ? two(d.getUTCMonth() + 1) : u === 'MONTH' ? MONN[d.getUTCMonth()] : u === 'MON' ? MONN[d.getUTCMonth()].slice(0, 3) : u === 'DD' ? two(d.getUTCDate()) : u === 'DDD' ? String(dayOfYear(d)).padStart(3, '0') : u === 'DAY' ? DAYN[(d.getUTCDay() + 6) % 7] : /^HH/.test(u) ? two(d.getUTCHours()) : u === 'MI' ? two(d.getUTCMinutes()) : u === 'SS' ? two(d.getUTCSeconds()) : String(Math.floor(d.getUTCMonth() / 3) + 1); });
  const fromFormat = (s, f) => { const keys = []; const re = String(f).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/YYYY|MM|DD|HH24|MI|SS/gi, k => { keys.push(k.toUpperCase()); return `(\\d{${k.length === 4 && /y/i.test(k) ? 4 : '1,2'}})`; }); const m = new RegExp(`^${re}$`).exec(String(s).trim()); if (!m) E(303, `invalid DATE, TIME or TIMESTAMP value: '${s}' does not fit the format '${f}'`); const g = k => { const i = keys.indexOf(k); return i < 0 ? null : m[i + 1].padStart(2, '0'); }; return when(`${g('YYYY') || '1970'}-${g('MM') || '01'}-${g('DD') || '01'}${g('HH24') ? ` ${g('HH24')}:${g('MI') || '00'}:${g('SS') || '00'}` : ''}`); };
  const WINF = ['ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE'];
  const isWin = e => e.k === 'fn' && !!e.win && (WINF.includes(e.n) || AGG.includes(e.n)); const hasWin = e => !!e && typeof e === 'object' && !isQuery(e) && (isWin(e) || Object.values(e).some(v => Array.isArray(v) ? v.some(hasWin) : v && typeof v === 'object' && v.k && hasWin(v)));
  // a value for each row, calculated once for all rows of the query
  function windowed(cx, e, env) {
    if (!env.all) E(257, `sql syntax error: the window function ${e.n} is only allowed in the SELECT list and in ORDER BY. To filter by it, put the query into brackets behind FROM`, e.p); if (WINF.includes(e.n) && !e.win.order.length && e.n !== 'ROW_NUMBER') E(257, `sql syntax error: ${e.n} needs ORDER BY inside OVER (...)`, e.p);
    if (!e.cache || e.cache.all !== env.all) {
      const all = env.all, val = [], parts = new Map(); all.forEach((en, i) => { const k = e.win.part.map(p => show(ev(cx, p, en))).join('\u0001'); if (!parts.has(k)) parts.set(k, []); parts.get(k).push(i); }); const arg = (i, j) => (e.args[j] ? ev(cx, e.args[j], all[i]) : undefined);
      parts.forEach(ixs => {
        const key = new Map(ixs.map(i => [i, e.win.order.map(o => ev(cx, o.e, all[i]))])); const cmp = (a, b) => { const x = key.get(a), y = key.get(b); for (let i = 0; i < x.length; i++) { if (x[i] === y[i]) continue; const d = e.win.order[i].desc ? -1 : 1; if (x[i] === null) return -d; if (y[i] === null) return d; const c = cmpVals(x[i], y[i]); if (c) return c * d; } return 0; };
        const s = ixs.slice().sort((a, b) => cmp(a, b) || a - b); let rank = 0, dense = 0; s.forEach((i, pos) => {
          if (!pos || cmp(s[pos - 1], i)) { rank = pos + 1; dense++; } const frame = () => { if (e.win.rows) return s.slice(Math.max(0, pos + e.win.rows[0]), Math.max(0, pos + e.win.rows[1] + 1)); if (!e.win.order.length) return s; let end = pos; while (end + 1 < s.length && !cmp(s[end + 1], i)) end++; return s.slice(0, end + 1); };
          const step = () => { const v = arg(i, 1); return v === undefined ? 1 : Number(v); }, other = at => { const v = at >= 0 && at < s.length ? arg(s[at], 0) : arg(i, 2); return v === undefined ? null : v; };
          val[i] = e.n === 'ROW_NUMBER' ? pos + 1 : e.n === 'RANK' ? rank : e.n === 'DENSE_RANK' ? dense : e.n === 'NTILE' ? Math.floor(pos * Number(arg(i, 0)) / s.length) + 1 : e.n === 'LAG' ? other(pos - step()) : e.n === 'LEAD' ? other(pos + step()) : e.n === 'FIRST_VALUE' ? arg(frame()[0], 0) : e.n === 'LAST_VALUE' ? arg(frame().slice(-1)[0], 0) : aggregate(cx, e, { group: frame().map(x => all[x]) });
        });
      });
      Object.defineProperty(e, 'cache', { value: { all, val }, enumerable: false, configurable: true });
    }
    return e.cache.val[env.ix];
  }
  function fn(cx, e, env) {
    const n = e.n; const A = i => e.args[i] ? ev(cx, e.args[i], env) : undefined; if (isWin(e)) return windowed(cx, e, env);
    if (AGG.includes(n) && !e.over) { if (!env.group) E(257, `sql syntax error: aggregate function ${n} is not allowed here`); return aggregate(cx, e, env); }
    switch (n) {
      case 'TO_REAL_VECTOR': case 'TO_HALF_VECTOR': { const v = A(0); const k = n === 'TO_REAL_VECTOR' ? 'R' : 'H'; if (v === null) return null; if (isVec(v)) return mkVec(vArr(v), k); if (v && v.$hex) return parseVecHex(v.$hex, k); if (Array.isArray(v)) return mkVec(v.map(Number), k); return parseVecText(v, k); }
      case 'ARRAY': return e.args.map((x, i) => Number(A(i)));
      case 'TO_ARRAY': { const v = A(0); return v === null ? null : isVec(v) ? vArr(v).map(x => +fnum(x)) : v; }
      case 'TO_NVARCHAR': case 'TO_VARCHAR': case 'TO_NCLOB': case 'TO_CLOB': { const v = A(0); return v === null ? null : e.args[1] && /^\d{4}-\d{2}-\d{2}/.test(String(v)) ? byFormat(when(v).d, A(1)) : Array.isArray(v) ? '[' + v.join(', ') + ']' : show(v); }
      case 'TO_VARBINARY': case 'TO_BINARY': case 'TO_BLOB': { const v = A(0); if (!isVec(v)) return v === null ? null : show(v); const a = vArr(v); const h = v.$v === 'H'; const b = new DataView(new ArrayBuffer(4 + a.length * (h ? 2 : 4))); b.setUint32(0, a.length, true); a.forEach((x, i) => h ? b.setUint16(4 + i * 2, toF16(x), true) : b.setFloat32(4 + i * 4, x, true)); return [...new Uint8Array(b.buffer)].map(x => x.toString(16).padStart(2, '0')).join('').toUpperCase(); }
      case 'CARDINALITY': { const v = A(0); if (v === null) return null; return isVec(v) ? vDim(v) : Array.isArray(v) ? v.length : E(266, 'inconsistent datatype: CARDINALITY expects a vector or an array'); }
      case 'MEMBER_AT': { const v = needVec(A(0), n); if (!v) return null; const i = Number(A(1)); const a = vArr(v); if (i < 1 || i > a.length) return null; return +fnum(a[i - 1]); }
      case 'SUBVECTOR': { const v = needVec(A(0), n); if (!v) return null; const s = Number(A(1)), l = Number(A(2)); const a = vArr(v); if (s < 1 || s > a.length) E(7, `SUBVECTOR start position ${s} is outside the vector (dimension ${a.length})`); return mkVec(a.slice(s - 1, s - 1 + l), v.$v); }
      case 'L2NORM': { const v = needVec(A(0), n); return v ? +fnum(EMB.norm(vArr(v))) : null; }
      case 'L2NORMALIZE': { const v = needVec(A(0), n); if (!v) return null; const a = vArr(v); const s = EMB.norm(a); if (!s) return null; return mkVec(a.map(x => x / s), v.$v); }
      case 'COSINE_SIMILARITY': case 'L2DISTANCE': {
        const a = needVec(A(0), n), b = needVec(A(1), n); if (!a || !b) return null; const x = vArr(a), y = vArr(b);
        if (x.length !== y.length) E(266, `inconsistent datatype: the dimensions of the vectors differ (${x.length} and ${y.length}). Both vectors must come from the same embedding model`);
        if (x.some(v => Math.abs(v) > 1e18) || y.some(v => Math.abs(v) > 1e18)) return null;
        const r = n === 'L2DISTANCE' ? EMB.l2(x, y) : EMB.cosine(x, y); return r === null ? null : +fnum(r);
      }
      case 'VECTOR_EMBEDDING': return embedVal(cx, A(0), A(1), A(2), e.args[3] ? (e.args[3].k === 'col' ? e.args[3].n : A(3)) : null);
      case 'CROSS_ENCODE': { if (!e.over) E(257, 'sql syntax error: CROSS_ENCODE is a window function and needs OVER ()'); const m = modelArg(A(2)); if (!CER_MODELS.some(x => x[0] + '.' + x[1] === m)) E(403, `internal error: unknown cross-encoder model '${m}'. SELECT * FROM NLP_CROSS_ENCODE_MODELS lists the models`); if (!cx.inst.nlp) E(7, 'feature not supported: the NLP service is not enabled for this instance (SAP HANA Cloud Central › Manage Configuration › Additional Features)'); return EMB.cross(show(A(0)), show(A(1))); }
      case 'AI_TEXT_COMPLETION': {
        const prompt = A(0); const model = A(1); const rs = A(3); if (prompt === null) return null;
        if (!rs) E(471, 'invalid data source name: AI_TEXT_COMPLETION needs the remote source name as 4th argument');
        remote(cx, rs, 'text', model);
        const ra = ragAnswer(String(prompt)); if (ra) { cx.calls = (cx.calls || 0) + 1; return ra; }
        const r = (typeof FakeLLM !== 'undefined') ? FakeLLM.reply(String(prompt), { model: modelArg(model).replace(/\.(\d[\w.-]*)$/, '') }) : 'OK'; const out = r && typeof r === 'object' ? r.text : r;
        cx.calls = (cx.calls || 0) + 1; return String(out).replace(/\*\*/g, '').replace(/^#+\s*/gm, '').trim();
      }
      case 'AI_CORE_REQUEST': { const rs = A(1) || A(0); remote(cx, rs); return '{"status":"ok"}'; }
      case 'UPPER': case 'UCASE': { const v = A(0); return v === null ? null : String(v).toUpperCase(); }
      case 'LOWER': case 'LCASE': { const v = A(0); return v === null ? null : String(v).toLowerCase(); }
      case 'LENGTH': { const v = A(0); return v === null ? null : String(show(v)).length; }
      case 'SUBSTRING': case 'SUBSTR': { const v = A(0); if (v === null) return null; const s = Number(A(1)), l = A(2); return String(v).substr(s - 1, l === undefined ? undefined : Number(l)); }
      case 'CONCAT': return e.args.map((x, i) => A(i)).some(v => v === null) ? null : e.args.map((x, i) => show(A(i))).join('');
      case 'TRIM': { const v = A(0); return v === null ? null : String(v).trim(); }
      case 'LEFT': { const v = A(0); return v === null ? null : String(v).slice(0, Number(A(1))); }
      case 'RIGHT': { const v = A(0); return v === null ? null : String(v).slice(-Number(A(1))); }
      case 'REPLACE': { const v = A(0); return v === null ? null : String(v).split(String(A(1))).join(String(A(2))); }
      case 'LOCATE': { const v = A(0); return v === null ? null : String(v).indexOf(String(A(1))) + 1; }
      case 'COALESCE': case 'IFNULL': case 'NVL': { for (let i = 0; i < e.args.length; i++) { const v = A(i); if (v !== null && v !== undefined) return v; } return null; }
      case 'ROUND': { const v = A(0); if (v === null) return null; const d = Number(A(1) || 0); return Math.round(Number(v) * 10 ** d) / 10 ** d; }
      case 'CEIL': case 'CEILING': case 'FLOOR': case 'SQRT': case 'EXP': case 'LN': case 'SIGN': { const v = A(0); if (v === null) return null; const x = Number(v); if (isNaN(x)) E(339, `invalid number: not a valid number string '${v}'`); if ((n === 'SQRT' && x < 0) || (n === 'LN' && x <= 0)) E(304, `division by zero undefined: the domain error in function ${n}`); return { CEIL: Math.ceil, CEILING: Math.ceil, FLOOR: Math.floor, SQRT: Math.sqrt, EXP: Math.exp, LN: Math.log, SIGN: Math.sign }[n](x); }
      case 'MOD': case 'POWER': { const a = A(0), b = A(1); if (a === null || b === null) return null; if (n === 'MOD' && !Number(b)) return Number(a); return n === 'MOD' ? Number(a) % Number(b) : Number(a) ** Number(b); }
      case 'GREATEST': case 'LEAST': { const l = e.args.map((x, i) => A(i)); return l.some(v => v === null) ? null : l.reduce((a, b) => ((cmpVals(a, b) >= 0) === (n === 'GREATEST') ? a : b)); }
      case 'NULLIF': { const a = A(0), b = A(1); return a !== null && b !== null && cmpVals(a, b) === 0 ? null : a; }
      case 'RAND': return Math.random();
      case 'LPAD': case 'RPAD': { const v = A(0); if (v === null) return null; const w = Number(A(1)), c = e.args[2] ? String(A(2)) : ' '; const s = String(show(v)).slice(0, w); return n === 'LPAD' ? s.padStart(w, c) : s.padEnd(w, c); }
      case 'LTRIM': { const v = A(0); return v === null ? null : String(v).trimStart(); }
      case 'RTRIM': { const v = A(0); return v === null ? null : String(v).trimEnd(); }
      case 'INITCAP': { const v = A(0); return v === null ? null : String(v).toLowerCase().replace(/(^|[^\p{L}\p{N}'])(\p{L})/gu, (a, b, c) => b + c.toUpperCase()); }
      case 'SUBSTR_BEFORE': case 'SUBSTR_AFTER': { const v = A(0), p = A(1); if (v === null || p === null) return null; const i = String(v).indexOf(String(p)); return i < 0 ? '' : n === 'SUBSTR_BEFORE' ? String(v).slice(0, i) : String(v).slice(i + String(p).length); }
      case 'ADD_DAYS': case 'ADD_MONTHS': case 'ADD_YEARS': case 'ADD_SECONDS': { const v = A(0), k = A(1); if (v === null || k === null) return null; const w = when(v), i = Number(k); if (isNaN(i)) E(339, `invalid number: not a valid number string '${k}'`); const d = n === 'ADD_DAYS' ? new Date(+w.d + Math.trunc(i) * 864e5) : n === 'ADD_SECONDS' ? new Date(+w.d + i * 1000) : addMonths(w.d, Math.trunc(i) * (n === 'ADD_YEARS' ? 12 : 1)); return w.time || n === 'ADD_SECONDS' ? stamp(d) : dayText(d); }
      case 'DAYS_BETWEEN': case 'SECONDS_BETWEEN': case 'MONTHS_BETWEEN': case 'YEARS_BETWEEN': { const a = A(0), b = A(1); if (a === null || b === null) return null; const x = when(a).d, y = when(b).d; return n === 'DAYS_BETWEEN' ? Math.trunc((y - x) / 864e5) : n === 'SECONDS_BETWEEN' ? Math.trunc((y - x) / 1000) : Math.trunc(monthsBetween(x, y) / (n === 'YEARS_BETWEEN' ? 12 : 1)); }
      case 'YEAR': case 'MONTH': case 'DAYOFMONTH': case 'DAYOFYEAR': case 'HOUR': case 'MINUTE': case 'SECOND': case 'WEEK': case 'WEEKDAY': case 'ISOWEEK': case 'QUARTER': case 'DAYNAME': case 'MONTHNAME': case 'LAST_DAY': case 'TO_DATS': {
        const v = A(0); if (v === null) return null; const d = when(v).d; const wd = (d.getUTCDay() + 6) % 7; if (n === 'ISOWEEK') { const [y, w] = isoWeek(d); return `${y}-W${String(w).padStart(2, '0')}`; }
        return { YEAR: d.getUTCFullYear(), MONTH: d.getUTCMonth() + 1, DAYOFMONTH: d.getUTCDate(), DAYOFYEAR: dayOfYear(d), HOUR: d.getUTCHours(), MINUTE: d.getUTCMinutes(), SECOND: d.getUTCSeconds(), WEEK: Math.ceil((dayOfYear(d) + (new Date(Date.UTC(d.getUTCFullYear(), 0, 1)).getUTCDay() + 6) % 7) / 7), WEEKDAY: wd, QUARTER: `${d.getUTCFullYear()}-Q${Math.floor(d.getUTCMonth() / 3) + 1}`, DAYNAME: DAYN[wd], MONTHNAME: MONN[d.getUTCMonth()], LAST_DAY: dayText(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0))), TO_DATS: dayText(d).replace(/-/g, '') }[n];
      }
      case 'TO_DATE': case 'TO_TIMESTAMP': case 'TO_SECONDDATE': { const v = A(0); if (v === null) return null; const w = e.args[1] ? fromFormat(v, A(1)) : when(v); return n === 'TO_DATE' ? dayText(w.d) : stamp(w.d); }
      case 'ABS': { const v = A(0); return v === null ? null : Math.abs(Number(v)); }
      case 'TO_INTEGER': case 'TO_INT': case 'TO_BIGINT': { const v = A(0); return v === null ? null : Math.trunc(Number(v)); }
      case 'TO_DOUBLE': case 'TO_DECIMAL': case 'TO_REAL': { const v = A(0); return v === null ? null : Number(v); }
      case 'NEWUID': case 'SYSUUID': return Array.from({ length: 32 }, () => '0123456789ABCDEF'[Math.floor(Math.random() * 16)]).join('');
      case 'CURRENT_SCHEMA': return cx.db.cur;
      case 'CURRENT_USER': return cx.db.user;
      case 'CURRENT_TIMESTAMP': case 'CURRENT_UTCTIMESTAMP': case 'NOW': return new Date().toISOString().replace('T', ' ').replace('Z', '');
      case 'CURRENT_DATE': case 'CURRENT_UTCDATE': return new Date().toISOString().slice(0, 10);
      case 'CURRENT_TIME': case 'CURRENT_UTCTIME': return new Date().toISOString().slice(11, 19);
      case 'JSON_VALUE': { const v = A(0); if (v === null) return null; try { let o = JSON.parse(v); String(A(1)).replace(/^\$\.?/, '').split('.').filter(Boolean).forEach(k => { o = o == null ? o : o[k]; }); return o == null ? null : typeof o === 'object' ? JSON.stringify(o) : o; } catch (x) { return null; } }
    }
    E(328, `invalid name of function or procedure: ${n}: line 1 col ${(e.p || 0) + 1} (at pos ${e.p || 0})`, e.p);
  }
  const toF16 = v => { const f = new Float32Array([v]); const i = new Uint32Array(f.buffer)[0]; const s = (i >> 16) & 0x8000; let e = ((i >> 23) & 0xff) - 127 + 15; let m = i & 0x7fffff; if (e <= 0) return s; if (e >= 31) return s | 0x7c00; return s | (e << 10) | Math.round(m / 8192); };
  function aggregate(cx, e, env) {
    const rows = env.group; const vals = e.star ? rows : rows.map(r => ev(cx, e.args[0], r)).filter(v => v !== null && v !== undefined);
    if (vals.some(isVec) && e.n !== 'COUNT') E(7, `feature not supported: ${e.n} on vector values`);
    const uniq = e.distinct ? [...new Set(vals.map(show))].map(s => vals.find(v => show(v) === s)) : vals;
    switch (e.n) {
      case 'COUNT': return uniq.length;
      case 'SUM': return uniq.length ? tidy(uniq.reduce((a, b) => a + Number(b), 0)) : null;
      case 'AVG': return uniq.length ? tidy(uniq.reduce((a, b) => a + Number(b), 0) / uniq.length) : null;
      case 'MIN': return uniq.length ? uniq.reduce((a, b) => cmpVals(a, b) <= 0 ? a : b) : null;
      case 'MAX': return uniq.length ? uniq.reduce((a, b) => cmpVals(a, b) >= 0 ? a : b) : null;
      case 'STRING_AGG': { const sep = e.args[1] ? ev(cx, e.args[1], rows[0] || env) : ','; return uniq.map(show).join(sep); }
    }
  }

  /* ---------- queries ---------- */
  function sourceRows(cx, s, outer) {
    if (s.sub) { const rs = runQuery(cx, s.sub, outer); return { name: s.alias || 'SUBQUERY', cols: rs.cols, rows: rs.rows, types: rs.types }; }
    const w = !s.ref.schema && cx.cte && cx.cte[s.ref.name]; if (w) return { name: s.alias || s.ref.name, cols: w.cols, rows: w.rows, types: w.types };
    const t = findTable(cx, s.ref, s.p);
    if (t.sys) { const r = t.view ? viewRows(cx, t) : sysRows(cx, t.sys); return { name: s.alias || t.sys, cols: r.cols, rows: r.rows, types: r.types }; }
    return { name: s.alias || s.ref.name, cols: t.cols.map(c => c.name), hidden: t.cols.filter(c => c.hidden).map(c => c.name), rows: t.rows, types: t.cols.map(typeName), tab: t, schema: s.ref.schema || cx.db.cur };
  }
  function runQuery(cx, q, outer) {
    if (q.k === 'union') {
      const a = runQuery(cx, q.l, outer), b = runQuery(cx, q.r, outer);
      if (a.cols.length !== b.cols.length) E(257, `sql syntax error: the number of columns in ${q.op === 'UNION' ? 'a UNION' : q.op} must be the same`);
      const inB = q.op === 'UNION' ? null : new Set(b.rows.map(r => r.map(show).join('\u0001'))); let rows = inB ? a.rows.filter(r => inB.has(r.map(show).join('\u0001')) === (q.op === 'INTERSECT')) : a.rows.concat(b.rows); if (!q.all) { const seen = new Set(); rows = rows.filter(r => { const k = r.map(show).join('\u0001'); if (seen.has(k)) return false; seen.add(k); return true; }); }
      const res = { cols: a.cols, types: a.types, rows };
      if (q.order) { const envs = rows.map(r => ({ sc: { U: { row: Object.fromEntries(a.cols.map((c, i) => [c, r[i]])) } } })); sortRows(cx, res, envs, q.order, a.cols); }
      return limitRows(cx, q, res);
    }
    // FROM: build environments
    let envs;
    if (!q.from.length) envs = [{ sc: {}, outer }];
    else {
      envs = null;
      for (const s of q.from) {
        const src = sourceRows(cx, s, outer);
        const mk = r => ({ row: Object.fromEntries(src.cols.map((c, i) => [c, r[i]])) });
        if (!envs) { envs = src.rows.map(r => ({ sc: { [src.name]: mk(r) }, outer, srcs: [src] })); envs.srcs = [src]; continue; }
        const next = []; const srcs = envs.srcs.concat([src]);
        for (const en of envs) {
          let hit = false;
          for (const r of src.rows) { const ne = { sc: Object.assign({}, en.sc, { [src.name]: mk(r) }), outer }; if (s.join === 'cross' || truthy(ev(cx, s.on, ne))) { next.push(ne); hit = true; } }
          if (!hit && s.join === 'left') next.push({ sc: Object.assign({}, en.sc, { [src.name]: { row: Object.fromEntries(src.cols.map(c => [c, null])) } }), outer });
        }
        envs = next; envs.srcs = srcs;
      }
      if (!envs.srcs) envs.srcs = [];
    }
    const srcs = envs.srcs || [];
    if (q.where) envs = envs.filter(en => truthy(ev(cx, q.where, en)));
    // projection list
    const items = [];
    q.cols.forEach(c => {
      if (c.star || c.tstar) {
        if (!srcs.length) E(257, 'sql syntax error: * needs a FROM clause');
        srcs.filter(s => !c.tstar || s.name === c.tstar).forEach(s => s.cols.forEach((cn, i) => { if (!(s.hidden || []).includes(cn)) items.push({ name: cn, type: s.types ? s.types[i] : '', e: { k: 'col', t: s.name, n: cn } }); }));
      } else items.push({ name: c.alias || (c.e.k === 'col' ? c.e.n : exprText(c.e)), e: c.e });
    });
    if (q.where && hasWin(q.where)) E(257, 'sql syntax error: a window function is not allowed in WHERE. Put the query into brackets behind FROM and filter outside');
    const grouped = q.group || items.some(it => hasAgg(it.e)) || (q.having && hasAgg(q.having));
    let outEnvs, rows;
    if (grouped) {
      const groups = new Map();
      envs.forEach(en => { const k = (q.group || []).map(g => show(ev(cx, g, en))).join('\u0001'); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(en); });
      if (!groups.size && !q.group) groups.set('', []);
      outEnvs = [...groups.values()].map(g => Object.assign({}, g[0] || { sc: {} }, { group: g, outer }));
      if (q.having) outEnvs = outEnvs.filter(en => truthy(ev(cx, q.having, en)));
    } else outEnvs = envs;
    if (items.some(it => hasWin(it.e)) || (q.order || []).some(o => hasWin(o.e))) { const all = outEnvs = outEnvs.map(en => Object.assign({}, en)); all.forEach((en, i) => { en.all = all; en.ix = i; }); }
    rows = outEnvs.map(en => items.map(it => { const v = ev(cx, it.e, en); return v === undefined ? null : v; }));
    const res = { cols: items.map(i => i.name), types: items.map(i => i.type || ''), rows };
    // ORDER BY may use select aliases
    if (q.order) {
      q.order.forEach(o => { if (o.e.k === 'col' && !o.e.t && !srcs.some(s => s.cols.includes(o.e.n)) && res.cols.includes(o.e.n)) o.alias = true; });
      const ordEnvs = outEnvs.map((en, i) => Object.assign({}, en, { alias: Object.fromEntries(res.cols.map((c, j) => [c, rows[i][j]])) }));
      // vector index use (SAP Help: the index is used automatically for top-k queries with the matching similarity function)
      q.order.forEach(o => { if (o.e.k === 'fn' && ['COSINE_SIMILARITY', 'L2DISTANCE'].includes(o.e.n)) { const col = o.e.args.find(a => a.k === 'col'); if (col) { const src = srcs.find(s => s.tab && s.cols.includes(col.n)); const ix = src && cx.db.idx.find(x => x.schema === src.schema && x.table === src.tab.name && x.col === col.n && x.sim === o.e.n); if (ix) cx.idxUsed.push((q.hints || []).includes('NO_VECTOR_INDEX') ? `NO_VECTOR_INDEX hint: exact search, vector index ${ix.name} not used` : `vector index ${ix.name} (HNSW, ${ix.sim}) used for the top-k search`); } } });
      sortRows(cx, res, ordEnvs, q.order, res.cols);
    }
    if (q.distinct) { const seen = new Set(); res.rows = res.rows.filter(r => { const k = r.map(show).join('\u0001'); if (seen.has(k)) return false; seen.add(k); return true; }); }
    if (q.top) { const n = Number(ev(cx, q.top, { sc: {} })); res.rows = res.rows.slice(0, n); }
    return limitRows(cx, q, res);
  }
  function limitRows(cx, q, res) { if (q.limit) { const off = q.offset ? Number(ev(cx, q.offset, { sc: {} })) : 0; res.rows = res.rows.slice(off, off + Number(ev(cx, q.limit, { sc: {} }))); } return res; }
  function sortRows(cx, res, envs, order, cols) {
    const keyed = res.rows.map((r, i) => ({ r, k: order.map(o => { const v = o.alias ? envs[i].alias[o.e.n] : ev(cx, o.e, envs[i]); if (isVec(v)) E(7, 'feature not supported: ORDER BY on a vector column. There is no order defined on vector data types; order by a similarity measure such as COSINE_SIMILARITY(...) instead'); return v; }) }));
    keyed.sort((a, b) => { for (let i = 0; i < order.length; i++) { const x = a.k[i], y = b.k[i]; if (x === y) continue; if (x === null) return order[i].desc ? 1 : -1; if (y === null) return order[i].desc ? -1 : 1; const c = cmpVals(x, y); if (c) return order[i].desc ? -c : c; } return 0; });
    res.rows = keyed.map(x => x.r);
  }
  function exprText(e) {
    switch (e.k) { case 'lit': return e.v === null ? 'NULL' : typeof e.v === 'string' ? `'${e.v}'` : String(e.v); case 'col': return (e.t ? e.t + '.' : '') + e.n; case 'fn': return `${e.n}(${e.star ? '*' : e.args.map(exprText).join(',')})`; case 'bin': return exprText(e.l) + e.op + exprText(e.r); case 'neg': return '-' + exprText(e.e); case 'param': return '?'; case 'cast': return `CAST(${exprText(e.e)} AS ${e.ty})`; default: return 'EXPR'; }
  }

  /* ---------- values into columns ---------- */
  function coerce(c, v, tname) {
    if (v === null || v === undefined) return null;
    const isV = c.type === 'REAL_VECTOR' || c.type === 'HALF_VECTOR';
    if (isV) {
      if (!isVec(v)) E(266, `inconsistent datatype: ${typeof v === 'number' ? 'INTEGER' : 'NVARCHAR'} is incompatible with ${c.type} for column ${c.name}. There is no implicit conversion: construct the vector with TO_REAL_VECTOR('[...]')`);
      const d = vDim(v); if (c.len !== undefined && d !== c.len) E(266, `inconsistent datatype: the dimension of the inserted vector (${d}) differs from the dimension of column ${c.name} (${c.len})`);
      if (c.type === 'HALF_VECTOR' && v.$v !== 'H') return v.a ? mkVec(v.a, 'H') : Object.assign({}, v, { $v: 'H' });
      if (c.type === 'REAL_VECTOR' && v.$v !== 'R') return v.a ? mkVec(v.a, 'R') : Object.assign({}, v, { $v: 'R' });
      return v;
    }
    if (isVec(v)) E(266, `inconsistent datatype: ${v.$v === 'H' ? 'HALF_VECTOR' : 'REAL_VECTOR'} is incompatible with ${c.type} for column ${c.name}. Use TO_NVARCHAR to serialize a vector`);
    if (['INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT'].includes(c.type)) { const n = Number(v); if (isNaN(n) || typeof v === 'boolean') E(339, `invalid number: not a valid number string '${v}' for column ${c.name}`); return Math.trunc(n); }
    if (['DOUBLE', 'REAL', 'DECIMAL'].includes(c.type)) { const n = Number(v); if (isNaN(n)) E(339, `invalid number: not a valid number string '${v}' for column ${c.name}`); return c.scale !== undefined ? +n.toFixed(c.scale) : n; }
    if (c.type === 'BOOLEAN') return v === true || v === 1 || String(v).toUpperCase() === 'TRUE';
    const s = Array.isArray(v) ? '[' + v.join(', ') + ']' : String(v);
    if ((c.type === 'NVARCHAR' || c.type === 'VARCHAR') && c.len !== undefined && s.length > c.len) E(274, `inserted value too large for column: ${c.name}: the value has ${s.length} characters, the column allows ${c.len}`);
    return s;
  }
  function fillRow(cx, t, vals, given) {
    const row = t.cols.map(() => null);
    t.cols.forEach((c, i) => {
      if (c.ident) { if (given.includes(i)) E(7, `feature not supported: cannot insert into the generated identity column ${c.name}`); t.seq = (t.seq || 0) + 1; row[i] = t.seq; return; }
      if (c.gen) { if (given.includes(i)) E(7, `feature not supported: cannot insert into the generated column ${c.name}`); return; }
      const gi = given.indexOf(i); row[i] = gi >= 0 ? coerce(c, vals[gi], t.name) : c.def !== undefined ? c.def : null;
    });
    computeGen(cx, t, row);
    t.cols.forEach((c, i) => { if ((c.nn || c.pk) && row[i] === null) E(287, `cannot insert NULL or update to NULL: ${c.name}`); });
    return row;
  }
  function computeGen(cx, t, row) { t.cols.forEach((c, i) => { if (c.gen) { const env = { sc: { [t.name]: { row: Object.fromEntries(t.cols.map((cc, j) => [cc.name, row[j]])) } } }; row[i] = coerce(c, ev(cx, c.gen, env), t.name); } }); }
  function checkUnique(t, ix, rows) { const at = ix.cols.map(c => t.cols.findIndex(x => x.name === c)); const seen = new Set(); rows.forEach(r => { if (at.some(i => r[i] === null)) return; const k = at.map(i => show(r[i])).join('\u0001'); if (seen.has(k)) E(301, `unique constraint violated: Table(${t.name}), Index(${ix.name}) with key (${at.map(i => t.cols[i].name + '=' + show(r[i])).join(', ')})`); seen.add(k); }); }
  // the columns that an expression names; a new column name also changes the expressions
  const eachCol = (e, f) => { if (Array.isArray(e)) e.forEach(x => eachCol(x, f)); else if (e && typeof e === 'object') { if (e.k === 'col') f(e); else Object.values(e).forEach(x => eachCol(x, f)); } };
  const colsIn = e => { const l = []; eachCol(e, c => l.push(c.n)); return l; };
  // CHECK (condition): only a condition that is false refuses the row, NULL (unknown) is accepted
  function checkRules(cx, t, rows) { (t.ck || []).forEach(k => rows.forEach(row => { const v = ev(cx, k.e, { sc: { [t.name]: { row: Object.fromEntries(t.cols.map((c, i) => [c.name, row[i]])) } } }); if (v !== null && v !== undefined && !truthy(v)) E(677, `check constraint violation: ${t.name}, constraint ${k.name}: ${k.sql}`); })); }
  const checkOf = (p, name) => { p.need('('); const st = p.c.p, e = p.expr(), sql = p.sql.slice(st, p.c.p).trim(); p.need(')'); return { name, e, sql }; };
  function checkPk(t, rows) { (t.ix || []).filter(x => x.unique).forEach(x => checkUnique(t, x, rows)); const pk = t.cols.map((c, i) => c.pk ? i : -1).filter(i => i >= 0); if (!pk.length) return; const seen = new Set(); rows.forEach(r => { const k = pk.map(i => show(r[i])).join('\u0001'); if (seen.has(k)) E(301, `unique constraint violated: Table(${t.name}), Index(_SYS_TREE_CS_#${t.oid}_#0_#P0) with key (${pk.map(i => t.cols[i].name + '=' + show(r[i])).join(', ')})`); seen.add(k); }); }

  // foreign keys: t.fk = [{ cols, schema, to, toCols, del, name? }]; a value of the child must stand in the parent, NULL is allowed
  const nameList = p => { p.need('('); const l = [p.ident()]; while (p.eat(',')) l.push(p.ident()); p.need(')'); return l; };
  const references = (cx, p, own) => { p.need('REFERENCES'); const to = p.name(); const f = { cols: own, schema: to.schema || cx.db.cur, to: to.name, toCols: p.is('(') ? nameList(p) : null, del: 'RESTRICT' }; while (p.eat('ON')) { const del = p.eat('DELETE'); if (!del) p.need('UPDATE'); const act = p.eat('CASCADE') ? 'CASCADE' : p.eat('RESTRICT') ? 'RESTRICT' : (p.need('SET'), p.eat('NULL') ? 'SET NULL' : (p.need('DEFAULT'), 'RESTRICT')); if (del) f.del = act; } return f; };
  // the columns of the parent: the ones in the statement, else its primary key
  const resolveFk = (cx, f, t) => { const to = f.to === t.name && f.schema === t.schema ? t : findTable(cx, { schema: f.schema, name: f.to }); f.toCols = f.toCols || to.cols.filter(c => c.pk).map(c => c.name); f.toCols.forEach(n => { if (!to.cols.some(c => c.name === n)) E(260, `invalid column name: ${n}`); }); if (f.toCols.length !== f.cols.length) E(257, `sql syntax error: the foreign key has ${f.cols.length} column(s), ${f.to} is referenced with ${f.toCols.length}`); };
  const keyOf = (t, names, row) => { const v = names.map(n => row[t.cols.findIndex(c => c.name === n)]); return v.some(x => x === null || x === undefined) ? null : v.map(show).join('\u0001'); };
  function checkFk(cx, t, rows, all) { (t.fk || []).forEach(f => { const own = f.to === t.name && f.schema === t.schema; const to = own ? t : ((cx.db.schemas[f.schema] || {}).tables || {})[f.to]; if (!to) return; const have = new Set((own ? all : to.rows).map(r => keyOf(to, f.toCols, r))); rows.forEach(r => { const k = keyOf(t, f.cols, r); if (k !== null && !have.has(k)) E(461, `foreign key constraint violation: ${t.name}.${f.cols.join(', ')} = ${k.split('\u0001').join(', ')} has no row in ${f.to} (${f.toCols.join(', ')})`); }); }); }
  // the foreign keys of all tables that point to this one
  const pointing = (cx, t) => Object.values(cx.db.schemas).flatMap(s => Object.values(s.tables)).flatMap(c => (c.fk || []).filter(f => f.to === t.name && cx.db.schemas[f.schema] && cx.db.schemas[f.schema].tables[f.to] === t));
  // rows of the parent change or go: the children keep them (error), go too (CASCADE) or lose the value (SET NULL)
  function parentRows(cx, t, rows) {
    const kids = Object.values(cx.db.schemas).flatMap(s => Object.values(s.tables)).flatMap(c => (c.fk || []).filter(f => f.to === t.name && cx.db.schemas[f.schema] && cx.db.schemas[f.schema].tables[f.to] === t).map(f => ({ c, f }))); const todo = [];
    kids.forEach(({ c, f }) => { const have = new Set(rows.map(r => keyOf(t, f.toCols, r))); const list = c === t ? rows : c.rows; const lost = list.filter(r => { const k = keyOf(c, f.cols, r); return k !== null && !have.has(k); }); if (!lost.length) return; if (f.del === 'CASCADE') todo.push(() => { const keep = c.rows.filter(r => !lost.includes(r)); parentRows(cx, c, keep); c.rows = keep; }); else if (f.del === 'SET NULL') todo.push(() => lost.forEach(r => f.cols.forEach(n => { r[c.cols.findIndex(x => x.name === n)] = null; }))); else E(462, `failed on update or delete by foreign key constraint violation: ${lost.length === 1 ? 'a row' : `${lost.length} rows`} in ${c.name} (${f.cols.join(', ')}) still point${lost.length === 1 ? 's' : ''} to ${t.name}`); });
    todo.forEach(x => x());
  }

  /* ---------- statements ---------- */
  function stmt(cx, sql) {
    const p = new P(sql); const t = p.c;
    if (t.t === 'eof') return null;
    if (p.is('SELECT') || p.is('(')) { const q = p.query(); p.end(); const r = runQuery(cx, q); return { type: 'rs', cols: r.cols, types: r.types, rows: r.rows }; }
    if (p.eat('WITH')) {
      cx.cte = {};
      do { const n = p.ident(); let cols = null; if (p.eat('(')) { cols = [p.ident()]; while (p.eat(',')) cols.push(p.ident()); p.need(')'); } p.need('AS'); p.need('('); const w = p.query(); p.need(')'); const r = runQuery(cx, w); if (cols && cols.length !== r.cols.length) E(257, `sql syntax error: ${n} has ${cols.length} column names, but its query returns ${r.cols.length} columns`); cx.cte[n] = { cols: cols || r.cols, rows: r.rows, types: r.types }; } while (p.eat(','));
      const q = p.query(); p.end(); const r = runQuery(cx, q); return { type: 'rs', cols: r.cols, types: r.types, rows: r.rows };
    }
    if (p.eat('CREATE')) return create(cx, p);
    if (p.eat('DROP')) return drop(cx, p);
    if (p.eat('ALTER')) return alter(cx, p);
    if (p.eat('INSERT')) return insert(cx, p);
    if (p.eat('UPDATE')) return update(cx, p);
    if (p.eat('DELETE')) return del(cx, p);
    if (p.eat('UPSERT')) return insert(cx, p, true);
    if (p.eat('TRUNCATE')) { p.need('TABLE'); const r = p.name(); const tb = findTable(cx, r); if (tb.sys) E(7, `feature not supported: TRUNCATE on a ${tb.view ? 'view' : 'system view'}`); const n = tb.rows.length; tb.rows = []; p.end(); return ok(0, `${n} rows removed`); }
    if (p.eat('SET')) { if (p.eat('SCHEMA')) { const s = p.ident(); p.end(); if (!cx.db.schemas[s]) E(362, `invalid schema name: ${s}`); cx.db.cur = s; return ok(); } p.err(); }
    if (p.eat('RENAME')) { if (p.eat('TABLE')) { const r = p.name(); p.need('TO'); const nn = p.ident(); p.end(); const tb = findTable(cx, r); const sc = schemaOf(cx, r.schema); if (sc.tables[nn]) E(288, `cannot use duplicate table name: ${nn}`); pointing(cx, tb).forEach(f => { f.to = nn; }); delete sc.tables[r.name]; tb.name = nn; sc.tables[nn] = tb; cx.db.idx.filter(x => x.table === r.name).forEach(x => { x.table = nn; }); return ok(); }
      if (p.eat('COLUMN')) { const at = [p.ident()]; while (p.eat('.')) at.push(p.ident()); p.need('TO'); const nn = p.ident(); p.end(); const cn = at.pop(); if (!at.length) E(257, `sql syntax error: write the table in front of the column: RENAME COLUMN <table>.${cn} TO ${nn}`); const tb = findTable(cx, { name: at.pop(), schema: at.pop() || null }); if (tb.sys) E(7, 'feature not supported: RENAME COLUMN on a view'); const c = tb.cols.find(x => x.name === cn); if (!c) E(260, `invalid column name: ${cn}`); if (tb.cols.some(x => x.name === nn)) E(261, `invalid column name: ${nn} already exists`); c.name = nn; tb.cols.forEach(x => eachCol(x.gen, y => { if (y.n === cn) y.n = nn; })); (tb.ck || []).forEach(k => { eachCol(k.e, y => { if (y.n === cn) y.n = nn; }); k.sql = k.sql.replace(new RegExp(`\\b${cn}\\b`, 'gi'), nn); }); const renamed = l => l.map(y => (y === cn ? nn : y)); (tb.ix || []).forEach(x => { x.cols = renamed(x.cols); }); (tb.fk || []).forEach(f => { f.cols = renamed(f.cols); }); pointing(cx, tb).forEach(f => { f.toCols = renamed(f.toCols); }); cx.db.idx.filter(x => x.table === tb.name && x.col === cn).forEach(x => { x.col = nn; }); return ok(); }
      if (p.eat('INDEX')) { const o = p.name().name; p.need('TO'); const nn = p.ident(); p.end(); const all = Object.values(cx.db.schemas).flatMap(s => Object.values(s.tables)).flatMap(x => x.ix || []); const ix = all.find(x => x.name === o); if (!ix) E(261, `invalid index name: ${o}`); if (all.some(x => x.name === nn)) E(289, `cannot use duplicate index name: ${nn}`); ix.name = nn; return ok(); }
      if (p.eat('VECTOR')) { p.need('INDEX'); const o = p.name(); p.need('TO'); const nn = p.ident(); p.end(); const ix = cx.db.idx.find(x => x.name === o.name); if (!ix) E(261, `invalid index name: ${o.name}`); ix.name = nn; return ok(); } p.err(); }
    if (p.eat('CALL')) return call(cx, p);
    if (p.eat('GRANT') || p.eat('REVOKE')) { while (p.c.t !== 'eof' && !p.is(';')) p.i++; return ok(); }
    if (p.eat('COMMIT') || p.eat('ROLLBACK')) return ok();
    if (p.eat('COMMENT')) { p.need('ON'); const kind = p.ident(); const r = p.name(); let col = null; if (kind === 'COLUMN') { col = r.name; } p.need('IS'); const txt = p.str(); p.end(); if (kind === 'TABLE') { findTable(cx, r).comment = txt; } else if (kind === 'COLUMN') { const parts = sql.match(/ON\s+COLUMN\s+(.+?)\s+IS/i)[1].replace(/"/g, '').toUpperCase().split('.'); const cn = parts.pop(); const tn = parts.pop(); const tb = findTable(cx, { schema: parts.pop() || null, name: tn }); const c = tb.cols.find(x => x.name === cn); if (!c) E(260, `invalid column name: ${cn}`); c.comment = txt; } return ok(); }
    if (p.eat('EXPLAIN')) { p.need('PLAN'); while (!p.is('SELECT') && p.c.t !== 'eof') p.i++; const q = p.query(); const r = runQuery(cx, q); return { type: 'rs', cols: ['OPERATOR_NAME', 'OPERATOR_DETAILS', 'OUTPUT_SIZE'], rows: [['COLUMN SEARCH', cx.idxUsed[0] || 'full scan', r.rows.length], ['  TABLE SCAN', (q.from || []).map(f => f.ref ? f.ref.name : 'SUBQUERY').join(', ') || 'DUMMY', r.rows.length]] }; }
    p.err();
  }
  const noDml = n => [7, `feature not supported: this practice database changes data in tables only. Change the table behind the view ${n}`];
  const ok = (rows, msg) => ({ type: 'msg', rows: rows ?? null, msg: msg || '' });
  function create(cx, p) {
    if (p.eat('SCHEMA')) { const s = p.ident(); p.end(); if (cx.db.schemas[s]) E(386, `cannot use duplicate schema name: ${s}`); cx.db.schemas[s] = { owner: cx.db.user, created: new Date().toISOString(), tables: {} }; return ok(); }
    const again = p.is('OR') && p.is('REPLACE', 1) && p.is('VIEW', 2); if (again) p.i += 2;
    if (p.eat('VIEW')) {
      const r = p.name(); let cols = null; if (p.eat('(')) { cols = [p.ident()]; while (p.eat(',')) cols.push(p.ident()); p.need(')'); } p.need('AS'); const from = p.c.p; const q = p.query(); const to = p.c.t === 'eof' ? p.sql.length : p.c.p; if (p.eat('WITH')) { p.need('READ'); p.need('ONLY'); } p.end();
      const sc = schemaOf(cx, r.schema); if (sc.tables[r.name] || (!again && (sc.views || {})[r.name])) E(288, `cannot use duplicate table name: ${r.name}`); const rs = runQuery(cx, q, null); if (cols && cols.length !== rs.cols.length) E(257, `sql syntax error: the view has ${cols.length} column names, but the query returns ${rs.cols.length} columns`);
      const twice = (cols || rs.cols).find((c, i, l) => l.indexOf(c) !== i); if (twice) E(268, `column ambiguously defined: ${twice}. Give each column of a view a name of its own with AS`); sc.views = sc.views || {}; sc.views[r.name] = { name: r.name, sql: p.sql.slice(from, to).trim(), cols, created: new Date().toISOString() }; return ok();
    }
    if (p.is('INDEX') || (p.is('UNIQUE') && p.is('INDEX', 1))) {
      const unique = p.eat('UNIQUE'); p.need('INDEX'); const n = p.name().name; p.need('ON'); const r = p.name(); p.need('('); const cols = []; do { cols.push(p.ident()); if (!p.eat('DESC')) p.eat('ASC'); } while (p.eat(',')); p.need(')'); p.end(); const t = findTable(cx, r); if (t.sys) E(7, 'feature not supported: index on a view');
      cols.forEach(c => { const x = t.cols.find(y => y.name === c); if (!x) E(260, `invalid column name: ${c}`); if (/VECTOR$/.test(x.type)) E(7, `feature not supported: ${c} is a vector column. Use CREATE HNSW VECTOR INDEX`); }); if (cx.db.idx.some(x => x.name === n) || Object.values(cx.db.schemas).some(s => Object.values(s.tables).some(y => (y.ix || []).some(z => z.name === n)))) E(289, `cannot use duplicate index name: ${n}`);
      const ix = { name: n, cols, unique, created: new Date().toISOString() }; if (unique) checkUnique(t, ix, t.rows); t.ix = [...(t.ix || []), ix]; return ok();
    }
    if (p.eat('PSE')) { const n = p.ident(); p.end(); if (cx.db.pse[n]) E(5634, `PSE ${n} already exists`); cx.db.pse[n] = { created: new Date().toISOString(), own: '' }; return ok(); }
    if (p.eat('REMOTE')) {
      p.need('SOURCE'); const n = p.ident(); p.need('ADAPTER'); const ad = p.ident(); let cfg = ''; let ctype = '', pse = '';
      if (p.eat('CONFIGURATION')) cfg = p.str();
      if (p.eat('WITH')) { p.need('CREDENTIAL'); p.need('TYPE'); ctype = p.str(); if (p.eat('PSE')) pse = p.ident(); else if (p.eat('USING')) p.str(); }
      p.end();
      if (cx.db.rs[n]) E(471, `invalid data source name: remote source ${n} already exists`);
      const ADAPTERS = ['sapgenaihub', 'hanaodbc', 'odbc', 'sdi', 'sparksql'];
      if (!ADAPTERS.includes(ad)) E(403, `internal error: adapter "${ad}" not found. For SAP AI Core use ADAPTER "sapgenaihub" (case-sensitive, in double quotes)`);
      if (ad === 'sapgenaihub') {
        const need = ['aiApiUrl', 'authUrl', 'resourceGroup', 'deploymentId', 'clientId'].filter(k => !new RegExp(k + '=\\S').test(cfg));
        if (need.length) E(403, `internal error: configuration of remote source ${n} is missing ${need.join(', ')}`);
        if (String(ctype).toUpperCase() !== 'X509') E(403, `internal error: for generative AI hub remote sources the credential type must be X.509 (WITH CREDENTIAL TYPE 'X509' PSE <pse_name>)`);
        if (!pse || !cx.db.pse[pse]) E(2583, `PSE ${pse || '(none)'} not found. Create it with CREATE PSE and ALTER PSE ... SET OWN CERTIFICATE`);
        if (!cx.db.pse[pse].own) E(403, `internal error: PSE ${pse} has no own certificate. Run ALTER PSE ${pse} SET OWN CERTIFICATE '<private key + certificate of the SAP AI Core service key>'`);
      }
      cx.db.rs[n] = { adapter: ad, cfg: cfg.replace(/\s+/g, ' ').trim(), pse, ctype, oid: ++cx.db.oid, created: new Date().toISOString() }; return ok();
    }
    let temp = false; if (p.eat('LOCAL') || p.eat('GLOBAL')) { p.need('TEMPORARY'); temp = true; } // temporary tables (#NAME): kept like ordinary tables in MyBTP
    let kind = 'COLUMN'; if (p.eat('ROW')) kind = 'ROW'; else p.eat('COLUMN');
    if (p.is('HNSW') || p.is('VECTOR')) return createIndex(cx, p);
    if (p.eat('TABLE')) {
      const r = p.name(); const sc = schemaOf(cx, r.schema);
      if (sc.tables[r.name] || (sc.views || {})[r.name] || SYSV.includes(r.name)) E(288, `cannot use duplicate table name: ${r.name}`);
      if (p.eat('AS')) { p.need('('); const q = p.query(); p.need(')'); const withData = !p.eat('WITH') || !p.eat('NO'); if (p.is('DATA')) p.i++; p.end(); const rs = runQuery(cx, q); const cols = rs.cols.map((c, i) => { const v = rs.rows.find(rr => rr[i] !== null); const vv = v ? v[i] : null; return { name: c, type: isVec(vv) ? (vv.$v === 'H' ? 'HALF_VECTOR' : 'REAL_VECTOR') : typeof vv === 'number' ? (Number.isInteger(vv) ? 'INTEGER' : 'DOUBLE') : 'NVARCHAR', len: typeof vv === 'string' || vv === null ? 5000 : undefined }; }); sc.tables[r.name] = { name: r.name, kind, cols, rows: withData ? rs.rows.map(x => x.slice()) : [], oid: ++cx.db.oid, created: new Date().toISOString() }; return ok(withData ? rs.rows.length : 0); }
      p.need('('); const cols = []; let tpk = null; const fks = [], uniques = [], checks = []; let cname = null; const refer = own => { fks.push(Object.assign(references(cx, p, own), cname ? { name: cname } : {})); };
      do {
        cname = null; if (p.is('CONSTRAINT') && /^(?:PRIMARY|FOREIGN|UNIQUE|CHECK)$/.test(String((p.k[p.i + 2] || {}).v).toUpperCase())) { p.i++; cname = p.ident(); }
        if (p.is('CHECK') && p.is('(', 1)) { p.i++; checks.push(checkOf(p, cname)); continue; }
        if (p.is('FOREIGN') && p.is('KEY', 1)) { p.i += 2; refer(nameList(p)); continue; }
        if (p.is('UNIQUE') && p.is('(', 1)) { p.i++; uniques.push(Object.assign(nameList(p), { cname })); continue; }
        if (p.eat('PRIMARY')) { p.need('KEY'); p.need('('); tpk = [p.ident()]; while (p.eat(',')) tpk.push(p.ident()); p.need(')'); continue; }
        const c = Object.assign({ name: p.ident() }, p.typeDef());
        for (;;) {
          if (p.eat('PRIMARY')) { p.need('KEY'); c.pk = true; continue; }
          if (p.eat('NOT')) { p.need('NULL'); c.nn = true; continue; }
          if (p.eat('NULL')) continue;
          if (p.eat('DEFAULT')) { c.def = ev(cx, p.prim(), { sc: {} }); continue; }
          if (p.eat('COMMENT')) { c.comment = p.str(); continue; }
          if (p.eat('HIDDEN')) { c.hidden = true; continue; }
          if (p.eat('UNIQUE')) { uniques.push([c.name]); continue; }
          if (p.eat('CHECK')) { checks.push(checkOf(p, null)); continue; }
          if (p.is('REFERENCES')) { refer([c.name]); continue; }
          if (p.eat('GENERATED')) { p.need('ALWAYS'); p.need('AS'); if (p.eat('IDENTITY')) { c.ident = true; if (p.eat('(')) { let d = 1; while (d) { if (p.is('(')) d++; if (p.is(')')) d--; p.i++; } } } else { const st = p.c.p; c.gen = p.expr(); c.genSql = p.sql.slice(st, p.c.p).trim(); if (c.type === 'NCLOB') E(7, 'feature not supported: GENERATED ALWAYS AS is not supported for NCLOB columns; use NVARCHAR or a trigger'); } continue; }
          break;
        }
        cols.push(c);
      } while (p.eat(','));
      p.need(')');
      let comment = null; if (p.eat('COMMENT')) comment = p.str();
      p.end();
      if (tpk) tpk.forEach(n => { const c = cols.find(x => x.name === n); if (!c) E(260, `invalid column name: ${n}`); c.pk = true; });
      const dup = cols.find((c, i) => cols.findIndex(x => x.name === c.name) !== i); if (dup) E(260, `invalid column name: ${dup.name}: duplicate column name`);
      if (kind === 'ROW' && cols.some(c => /VECTOR$/.test(c.type))) E(7, 'feature not supported: REAL_VECTOR and HALF_VECTOR columns are not supported in row tables; create a column table');
      uniques.concat(fks.map(f => f.cols)).flat().forEach(n => { if (!cols.some(c => c.name === n)) E(260, `invalid column name: ${n}`); });
      fks.forEach(f => resolveFk(cx, f, { name: r.name, schema: r.schema || cx.db.cur, cols }));
      const oid = ++cx.db.oid; sc.tables[r.name] = Object.assign({ name: r.name, kind, cols, rows: [], oid, created: new Date().toISOString(), comment }, fks.length ? { fk: fks, schema: r.schema || cx.db.cur } : {}, uniques.length ? { ix: uniques.map((l, i) => ({ name: l.cname || `_SYS_TREE_CS_#${oid}_#0_#U${i + 1}`, cols: l.slice(), unique: true, created: new Date().toISOString() })) } : {}, checks.length ? { ck: checks.map((k, i) => ({ ...k, name: k.name || `_SYS_CHECK_#${oid}_#${i + 1}` })) } : {});
      checks.forEach(k => { const miss = colsIn(k.e).find(n => !cols.some(c => c.name === n)); if (miss) { delete sc.tables[r.name]; E(260, `invalid column name: ${miss}`); } });
      return ok();
    }
    p.err();
  }
  function createIndex(cx, p) {
    let type = 'HNSW'; if (p.eat('HNSW')) type = 'HNSW'; p.need('VECTOR'); p.need('INDEX');
    const n = p.ident(); p.need('ON'); const r = p.name(); p.need('('); const col = p.ident(); p.need(')');
    p.need('SIMILARITY'); p.need('FUNCTION'); const sim = p.ident(); let build = '', search = '', online = false;
    for (;;) { if (p.eat('BUILD')) { p.need('CONFIGURATION'); build = p.str(); continue; } if (p.eat('SEARCH')) { p.need('CONFIGURATION'); search = p.str(); continue; } if (p.eat('ONLINE')) { online = true; continue; } break; }
    p.end();
    const t = findTable(cx, r); if (t.sys) E(7, 'feature not supported: index on a view');
    const c = t.cols.find(x => x.name === col); if (!c) E(260, `invalid column name: ${col}`);
    if (!/VECTOR$/.test(c.type)) E(7, `feature not supported: vector indexes can only be created on REAL_VECTOR or HALF_VECTOR columns; ${col} is ${c.type}`);
    if (!['COSINE_SIMILARITY', 'L2DISTANCE'].includes(sim)) E(257, `sql syntax error: similarity function must be COSINE_SIMILARITY or L2DISTANCE, not ${sim}`);
    if (cx.db.idx.some(x => x.name === n)) E(261, `invalid index name: ${n} already exists`);
    const schema = r.schema || cx.db.cur;
    if (cx.db.idx.some(x => x.schema === schema && x.table === t.name && x.col === col && x.sim === sim)) E(7, `feature not supported: column ${col} already has a vector index for ${sim}. Only one index per similarity function and column is allowed`);
    const chk = (s, keys) => { if (!s) return {}; let o; try { o = JSON.parse(s); } catch (e) { E(257, `sql syntax error: configuration '${s}' is not a JSON object`); } Object.entries(o).forEach(([k, v]) => { const lim = keys[k]; if (!lim) E(257, `sql syntax error: unknown HNSW option ${k}. Allowed: ${Object.keys(keys).join(', ')}`); if (!Number.isInteger(v) || v < lim[0] || v > lim[1]) E(257, `sql syntax error: ${k} must be an integer in [${lim[0]}, ${lim[1]}]`); }); return o; };
    const b = chk(build, { M: [4, 1000], efConstruction: [1, 100000] }); const s = chk(search, { efSearch: [1, 100000] });
    const dims = new Set(t.rows.map(row => row[t.cols.indexOf(c)]).filter(isVec).map(vDim)); if (c.len === undefined && dims.size > 1) E(7, `feature not supported: vector index needs vectors of one dimension; column ${col} holds dimensions ${[...dims].join(', ')}. Declare the column as ${c.type}(<n>)`);
    cx.db.idx.push({ schema, table: t.name, col, name: n, type, sim, build: JSON.stringify(Object.assign({ M: 64, efConstruction: 128 }, b)), search: JSON.stringify(Object.assign({ efSearch: 256 }, s)), online, created: new Date().toISOString() });
    return ok(null, online ? '' : 'The table was locked exclusively while the index was built (no ONLINE keyword)');
  }
  function drop(cx, p) {
    if (p.eat('VIEW')) { const r = p.name(); p.eat('CASCADE'); p.eat('RESTRICT'); p.end(); const sc = schemaOf(cx, r.schema); if (!(sc.views || {})[r.name]) E(321, `invalid view name: ${r.name}`); delete sc.views[r.name]; return ok(); }
    if (p.eat('INDEX')) { const n = p.name().name; p.end(); const t = Object.values(cx.db.schemas).flatMap(s => Object.values(s.tables)).find(x => (x.ix || []).some(y => y.name === n)); if (!t) E(261, `invalid index name: ${n}`); t.ix = t.ix.filter(x => x.name !== n); return ok(); }
    if (p.eat('TABLE')) { const r = p.name(); p.eat('CASCADE'); p.eat('RESTRICT'); p.end(); const t = findTable(cx, r); if (t.view) E(259, `invalid table name: ${r.name} is a view. Use DROP VIEW`); if (t.sys) E(7, 'feature not supported: cannot drop a system view'); const s = r.schema || cx.db.cur; delete cx.db.schemas[s].tables[r.name]; cx.db.idx = cx.db.idx.filter(x => !(x.schema === s && x.table === r.name)); return ok(); }
    if (p.eat('SCHEMA')) { const s = p.ident(); const cas = p.eat('CASCADE'); p.end(); const sc = cx.db.schemas[s]; if (!sc) E(362, `invalid schema name: ${s}`); if (Object.keys(sc.tables).length + Object.keys(sc.views || {}).length && !cas) E(417, `can't drop without CASCADE specification: schema ${s} is not empty`); delete cx.db.schemas[s]; cx.db.idx = cx.db.idx.filter(x => x.schema !== s); if (cx.db.cur === s) cx.db.cur = cx.db.user; return ok(); }
    if (p.eat('VECTOR')) { p.need('INDEX'); const r = p.name(); p.end(); const i = cx.db.idx.findIndex(x => x.name === r.name); if (i < 0) E(261, `invalid index name: ${r.name}`); cx.db.idx.splice(i, 1); return ok(); }
    if (p.eat('PSE')) { const n = p.ident(); p.eat('CASCADE'); p.end(); if (!cx.db.pse[n]) E(2583, `PSE ${n} not found`); if (Object.values(cx.db.rs).some(r => r.pse === n)) E(403, `internal error: PSE ${n} is used by a remote source; drop the remote source first or use CASCADE`); delete cx.db.pse[n]; return ok(); }
    if (p.eat('REMOTE')) { p.need('SOURCE'); const n = p.ident(); p.eat('CASCADE'); p.end(); if (!cx.db.rs[n]) E(471, `invalid data source name: ${n}`); delete cx.db.rs[n]; return ok(); }
    p.err();
  }
  // ALTER TABLE ... ADD [CONSTRAINT name] FOREIGN KEY | UNIQUE | PRIMARY KEY: the rows that are there must fit
  function addConstraint(cx, p, r, t) {
    const name = p.eat('CONSTRAINT') ? p.ident() : null; const known = l => l.forEach(n => { if (!t.cols.some(c => c.name === n)) E(260, `invalid column name: ${n}`); });
    if (p.eat('FOREIGN')) { p.need('KEY'); const f = Object.assign(references(cx, p, nameList(p)), name ? { name } : {}); p.end(); known(f.cols); t.schema = t.schema || r.schema || cx.db.cur; resolveFk(cx, f, t); checkFk(cx, { ...t, fk: [f] }, t.rows, t.rows); t.fk = (t.fk || []).concat(f); return ok(); }
    if (p.eat('UNIQUE')) { const l = nameList(p); p.end(); known(l); const ix = { name: name || `_SYS_TREE_CS_#${t.oid}_#0_#U${(t.ix || []).length + 1}`, cols: l, unique: true, created: new Date().toISOString() }; checkUnique(t, ix, t.rows); t.ix = (t.ix || []).concat(ix); return ok(); }
    if (p.eat('CHECK')) { const k = checkOf(p, name || `_SYS_CHECK_#${t.oid}_#${(t.ck || []).length + 1}`); p.end(); known(colsIn(k.e)); if ((t.ck || []).some(x => x.name === k.name)) E(288, `cannot use duplicate constraint name: ${k.name}`); checkRules(cx, { ...t, ck: [k] }, t.rows); t.ck = (t.ck || []).concat(k); return ok(); }
    p.need('PRIMARY'); p.need('KEY'); const l = nameList(p); p.end(); known(l); if (t.cols.some(c => c.pk)) E(285, `primary key already exists: ${t.name}`); const on = v => t.cols.forEach(c => { if (l.includes(c.name)) c.pk = v; });
    t.cols.forEach((c, i) => { if (l.includes(c.name) && t.rows.some(row => row[i] === null)) E(287, `cannot insert NULL or update to NULL: ${c.name}`); }); on(true); try { checkPk(t, t.rows); } catch (e) { on(false); throw e; } return ok();
  }
  function alter(cx, p) {
    if (p.eat('PSE')) { const n = p.ident(); if (!cx.db.pse[n]) E(2583, `PSE ${n} not found`); p.need('SET'); p.need('OWN'); p.need('CERTIFICATE'); const c = p.str(); p.end(); if (!/BEGIN (RSA |EC )?PRIVATE KEY/.test(c) || !/BEGIN CERTIFICATE/.test(c)) E(5635, 'the own certificate must contain the private key followed by the certificate (-----BEGIN RSA PRIVATE KEY----- ... -----BEGIN CERTIFICATE----- ...). Copy both from the SAP AI Core service key (X.509) and replace \\n by line breaks'); if (/\\n/.test(c)) E(5635, 'the certificate text contains "\\n" sequences. Unescape it first: replace \\n with real line breaks'); cx.db.pse[n].own = c.slice(0, 60) + '…'; return ok(); }
    if (p.eat('VECTOR')) { p.need('INDEX'); const n = p.ident(); const ix = cx.db.idx.find(x => x.name === n); if (!ix) E(261, `invalid index name: ${n}`); if (p.eat('SEARCH')) { p.need('CONFIGURATION'); const s = p.str(); try { JSON.parse(s); } catch (e) { E(257, 'sql syntax error: search configuration is not JSON'); } ix.search = s; } else if (p.eat('REBUILD')) { p.eat('ONLINE'); } p.end(); return ok(); }
    p.need('TABLE'); const r = p.name(); const t = findTable(cx, r); if (t.sys) E(7, `feature not supported: ALTER TABLE on a ${t.view ? 'view' : 'system view'}`);
    if (p.eat('ADD')) {
      if (['CONSTRAINT', 'FOREIGN', 'UNIQUE', 'PRIMARY', 'CHECK'].some(k => p.is(k))) return addConstraint(cx, p, r, t);
      p.need('('); const added = [];
      do { const c = Object.assign({ name: p.ident() }, p.typeDef()); for (;;) { if (p.eat('COMMENT')) { c.comment = p.str(); continue; } if (p.eat('DEFAULT')) { c.def = ev(cx, p.prim(), { sc: {} }); continue; } if (p.eat('NOT')) { p.need('NULL'); c.nn = true; continue; } if (p.eat('HIDDEN')) { c.hidden = true; continue; } if (p.eat('GENERATED')) { p.need('ALWAYS'); p.need('AS'); c.gen = p.expr(); continue; } break; } if (t.cols.some(x => x.name === c.name)) E(260, `invalid column name: ${c.name}: column already exists`); if (t.kind === 'ROW' && /VECTOR$/.test(c.type)) E(7, 'feature not supported: vector columns are not supported in row tables'); added.push(c); } while (p.eat(','));
      p.need(')'); p.end();
      added.forEach(c => { t.cols.push(c); t.rows.forEach(row => row.push(c.def !== undefined ? c.def : null)); if (c.gen) t.rows.forEach(row => computeGen(cx, t, row)); }); return ok();
    }
    if (p.eat('DROP')) {
      if (p.eat('CONSTRAINT')) { const n = p.ident(); p.end(); const has = l => (l || []).some(x => x.name === n); if (!has(t.fk) && !has(t.ix) && !has(t.ck)) E(397, `invalid constraint name: ${n}`); if (t.ck) t.ck = t.ck.filter(x => x.name !== n); if (t.fk) t.fk = t.fk.filter(x => x.name !== n); if (t.ix) t.ix = t.ix.filter(x => x.name !== n); return ok(); }
      if (p.eat('PRIMARY')) { p.need('KEY'); p.end(); t.cols.forEach(c => { if (c.pk) { c.pk = false; c.nn = true; } }); return ok(); }
      p.need('('); const names = [p.ident()]; while (p.eat(',')) names.push(p.ident()); p.need(')'); p.end(); names.forEach(n => { const i = t.cols.findIndex(c => c.name === n); if (i < 0) E(260, `invalid column name: ${n}`); t.cols.splice(i, 1); t.rows.forEach(row => row.splice(i, 1)); if (t.ix) t.ix = t.ix.filter(x => !x.cols.includes(n)); if (t.fk) t.fk = t.fk.filter(x => !x.cols.includes(n)); if (t.ck) t.ck = t.ck.filter(x => !colsIn(x.e).includes(n)); cx.db.idx = cx.db.idx.filter(x => !(x.table === t.name && x.col === n)); }); return ok();
    }
    if (p.eat('ALTER')) {
      p.need('('); const all = [];
      do { const d = Object.assign({ name: p.ident() }, p.typeDef()); for (;;) { if (p.eat('NOT')) { p.need('NULL'); d.nn = true; continue; } if (p.eat('NULL')) { d.nn = false; continue; } if (p.eat('DEFAULT')) { d.def = ev(cx, p.prim(), { sc: {} }); continue; } if (p.eat('COMMENT')) { d.comment = p.str(); continue; } break; } all.push(d); } while (p.eat(','));
      p.need(')'); p.end();
      all.forEach(d => { const c = t.cols.find(x => x.name === d.name); if (!c) E(260, `invalid column name: ${d.name}`); const i = t.cols.indexOf(c); const nc = Object.assign({}, c, d); if (nc.nn && t.rows.some(row => row[i] === null)) E(287, `cannot insert NULL or update to NULL: ${c.name}`); t.rows.forEach(row => { row[i] = coerce(nc, row[i], t.name); }); Object.assign(c, d); }); return ok();
    }
    p.err();
  }
  function insert(cx, p, upsert) {
    p.eat('INTO'); const r = p.name(); const t = findTable(cx, r); if (t.sys) E(...(t.view ? noDml(r.name) : [259, `invalid table name: cannot insert into system view ${r.name}`]));
    let cols = null; if (p.is('(') && !p.is('SELECT', 1)) { p.need('('); cols = [p.ident()]; while (p.eat(',')) cols.push(p.ident()); p.need(')'); }
    const idx = (cols || t.cols.filter(c => !c.ident && !c.gen && !c.hidden).map(c => c.name)).map(n => { const i = t.cols.findIndex(c => c.name === n); if (i < 0) E(260, `invalid column name: ${n}`); return i; });
    let rowsIn = [];
    if (p.eat('VALUES')) { do { p.need('('); const vals = [p.expr()]; while (p.eat(',')) vals.push(p.expr()); p.need(')'); rowsIn.push(vals.map(e => ev(cx, e, { sc: {} }))); } while (p.eat(',')); }
    else if (p.is('SELECT') || p.is('(')) { const q = p.query(); rowsIn = runQuery(cx, q).rows; }
    else p.err();
    if (upsert && p.eat('WITH')) { p.need('PRIMARY'); p.need('KEY'); }
    p.end();
    rowsIn.forEach(v => { if (v.length !== idx.length) E(257, `sql syntax error: not enough values: ${v.length} values for ${idx.length} columns`); });
    const newRows = rowsIn.map(v => fillRow(cx, t, v, idx)); checkRules(cx, t, newRows); checkFk(cx, t, newRows, t.rows.concat(newRows));
    if (upsert) { const pk = t.cols.map((c, i) => c.pk ? i : -1).filter(i => i >= 0); newRows.forEach(nr => { const ex = t.rows.findIndex(row => pk.length && pk.every(i => show(row[i]) === show(nr[i]))); if (ex >= 0) t.rows[ex] = nr; else t.rows.push(nr); }); return ok(newRows.length); }
    checkPk(t, t.rows.concat(newRows)); t.rows.push(...newRows); return ok(newRows.length);
  }
  function update(cx, p) {
    const r = p.name(); let alias = null; if (p.c.t === 'id' && !p.is('SET')) alias = p.ident(); const t = findTable(cx, r); if (t.sys) E(...(t.view ? noDml(r.name) : [259, 'invalid table name: cannot update a system view']));
    p.need('SET'); const sets = []; do { const n = p.ident(); p.need('='); sets.push([n, p.expr()]); } while (p.eat(','));
    let where = null; if (p.eat('WHERE')) where = p.expr(); p.end();
    const name = alias || t.name; let n = 0; const copy = t.rows.map(x => x.slice());
    copy.forEach(row => { const env = { sc: { [name]: { row: Object.fromEntries(t.cols.map((c, i) => [c.name, row[i]])) } } }; if (where && !truthy(ev(cx, where, env))) return; sets.forEach(([cn, e]) => { const i = t.cols.findIndex(c => c.name === cn); if (i < 0) E(260, `invalid column name: ${cn}`); if (t.cols[i].gen || t.cols[i].ident) E(7, `feature not supported: cannot update the generated column ${cn}`); row[i] = coerce(t.cols[i], ev(cx, e, env), t.name); }); computeGen(cx, t, row); n++; });
    checkRules(cx, t, copy); checkPk(t, copy); checkFk(cx, t, copy, copy); parentRows(cx, t, copy); t.rows = copy; return ok(n);
  }
  function del(cx, p) {
    p.eat('FROM'); const r = p.name(); let alias = null; if (p.c.t === 'id' && !p.is('WHERE')) alias = p.ident(); const t = findTable(cx, r); if (t.sys) E(...(t.view ? noDml(r.name) : [259, 'invalid table name: cannot delete from a system view']));
    let where = null; if (p.eat('WHERE')) where = p.expr(); p.end();
    const name = alias || t.name; const keep = t.rows.filter(row => where && !truthy(ev(cx, where, { sc: { [name]: { row: Object.fromEntries(t.cols.map((c, i) => [c.name, row[i]])) } } })));
    const n = t.rows.length - keep.length; if (n) parentRows(cx, t, keep); t.rows = keep; return ok(n);
  }
  function call(cx, p) {
    let r = p.name();
    // Predictive Analysis Library and other AFL procedures: arguments are tables (name or #TEMP) or ? for a returned result (hana-pal.js)
    if (r.schema === '_SYS_AFL') { if (!HSQL.afl) E(328, `invalid name of function or procedure: _SYS_AFL.${r.name}`); p.need('('); const args = [];
      if (!p.is(')')) do { if (p.is('?')) { p.i++; args.push({ out: true }); } else { const n = p.name(); args.push({ ref: n }); } } while (p.eat(','));
      p.need(')'); p.end(); return HSQL.afl(cx, r.name, args, { findTable, schemaOf, ok, E }); }
    if (r.schema && r.schema !== 'SYS') E(328, `invalid name of function or procedure: ${r.schema}.${r.name}`);
    p.need('('); const args = {}; const pos = [];
    if (!p.is(')')) do { if (p.c.t === 'id' && p.is('=>', 1)) { const k = p.ident(); p.i++; args[k] = p.expr(); } else pos.push(p.expr()); } while (p.eat(','));
    p.need(')'); p.end();
    const V = k => args[k] ? ev(cx, args[k], { sc: {} }) : undefined;
    if (r.name === 'CREATE_VECTOR_EMBEDDINGS') {
      const sn = V('SCHEMA_NAME') || cx.db.cur, tn = V('TABLE_NAME'), tc = V('TEXT_COLUMN_NAME'), ec = V('EMBEDDING_COLUMN_NAME'), ty = V('TEXT_TYPE') || 'DOCUMENT', m = V('MODEL_AND_VERSION'), rs = V('REMOTE_SOURCE_NAME');
      ['TABLE_NAME', 'TEXT_COLUMN_NAME', 'EMBEDDING_COLUMN_NAME', 'MODEL_AND_VERSION'].forEach(k => { if (!args[k]) E(257, `sql syntax error: parameter ${k} is required`); });
      const t = findTable(cx, { schema: sn, name: tn }); const ti = t.cols.findIndex(c => c.name === tc), ei = t.cols.findIndex(c => c.name === ec);
      if (ti < 0) E(260, `invalid column name: ${tc}`); if (ei < 0) E(260, `invalid column name: ${ec}`); if (!/VECTOR$/.test(t.cols[ei].type)) E(266, `inconsistent datatype: ${ec} is not a REAL_VECTOR column`);
      let n = 0; t.rows.forEach(row => { if (row[ei] === null && row[ti] !== null && row[ti] !== '') { row[ei] = coerce(t.cols[ei], embedVal(cx, row[ti], ty, m, rs), t.name); n++; } });
      return ok(null, `${n} embeddings created in ${sn}.${tn}.${ec} with ${modelArg(m)}`);
    }
    if (r.name === 'GET_REMOTE_SOURCE_AI_MODELS') {
      const n = pos[0] ? ev(cx, pos[0], { sc: {} }) : V('REMOTE_SOURCE_NAME'); remote(cx, n);
      const rows = (typeof MODELS !== 'undefined' ? MODELS : []).filter(m => !m.old).map(m => ['RUNNING', m.id, m.version, m.caps.map(c => c.toLowerCase().replace(/ /g, '-')).join(',')]);
      return { type: 'rs', cols: ['DEPLOYMENT_STATUS', 'MODEL_NAME', 'MODEL_VERSION', 'MODEL_CAPABILITIES'], rows };
    }
    E(328, `invalid name of function or procedure: ${r.name}`);
  }

  /* ---------- run a script ---------- */
  function run(db, inst, sql, opt = {}) {
    const parts = split(sql); const out = [];
    for (const part of parts) {
      const cx = new Ctx(db, inst, opt); const t0 = performance.now();
      try {
        const r0 = stmt(cx, part.sql); if (!r0) continue;
        const ms = performance.now() - t0 + (cx.calls ? 180 + cx.calls * 35 : 2) + (cx.pal || 0) + Math.random() * 3;
        (Array.isArray(r0) ? r0 : [r0]).forEach(r => out.push(Object.assign(r, { sql: part.sql, off: part.off, ms, notes: cx.idxUsed.concat(r.msg ? [r.msg] : []) })));
      } catch (e) {
        if (!(e instanceof HErr)) { console.error(e); e = new HErr(403, 'internal error: ' + e.message); }
        out.push({ type: 'err', sql: part.sql, off: part.off, code: e.code, text: `[${e.code}]: ${e.message}`, pos: e.pos, ms: performance.now() - t0 });
        if (opt.stopOnError !== false) break;
      }
    }
    return out;
  }
  const API = { run, split, newDb, show, isVec, vText, vArr, vDim, typeName, ERRN, lex, NLP_MODELS, sysRows: (db, inst, n) => sysRows(new Ctx(db, inst), n) };
  return API;
})();
