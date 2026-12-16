/* A small ABAP interpreter for the practice system S4D: enough ABAP Objects to activate and run the console classes of
   SAP's ISLM tutorials (IF_OO_ADT_CLASSRUN~MAIN) and variations of them.
   Supported: CLASS … DEFINITION / IMPLEMENTATION, PUBLIC/PROTECTED/PRIVATE SECTION, INTERFACES, DATA / CONSTANTS (also
   chained with ":"), METHOD if_oo_adt_classrun~main, inline DATA( ) and FINAL( ), assignments, string literals '…' and
   `…`, string templates |…{ expr }…|, &&, + - * /, method call chains (-> and =>) with positional or named parameters,
   VALUE #( ( … ) ), TRY / CATCH … INTO / ENDTRY, IF / ELSEIF / ELSE / ENDIF with = <> IS INITIAL, CLEAR, out->write( ).
   The ABAP AI SDK classes (CL_AIC_ISLM_COMPL_API_FACTORY, CL_AIC_ISLM_ORCH_API_FACTORY, AIC_PROMPT_MESSAGE_TYPE) call
   S4.islm (s4-islm.js). Syntax errors carry line numbers like the ADT Problems view. */
'use strict';
(function () {
  const S4 = window.S4; if (!S4) return;
  class AbapErr extends Error { constructor(msg, line) { super(msg); this.line = line; } }
  class AbapExc extends Error { constructor(cls, text) { super(text); this.abapClass = cls; } }

  /* ---------- tokenizer ---------- */
  function tokenize(src) {
    const t = []; let i = 0; let line = 1; const n = src.length;
    const push = (k, v, l) => t.push({ k, v, line: l || line });
    while (i < n) {
      const ch = src[i];
      if (ch === '\n') { line++; i++; continue; }
      if (/\s/.test(ch)) { i++; continue; }
      if (ch === '*' && (i === 0 || src[i - 1] === '\n')) { while (i < n && src[i] !== '\n') i++; continue; }
      if (ch === '"') { while (i < n && src[i] !== '\n') i++; continue; }
      if (ch === "'" || ch === '`') { const q = ch; let s = ''; const l0 = line; i++; for (;;) { if (i >= n || src[i] === '\n') throw new AbapErr('Literal not closed: the closing quote is missing', l0); if (src[i] === q) { if (src[i + 1] === q) { s += q; i += 2; continue; } i++; break; } s += src[i++]; } push('str', s, l0); continue; }
      if (ch === '|') { // string template: parts of text and expressions
        const l0 = line; i++; const parts = []; let s = '';
        for (;;) {
          if (i >= n) throw new AbapErr('String template not closed: the closing | is missing', l0);
          const c = src[i];
          if (c === '\\') { const e = src[i + 1]; s += e === 'n' ? '\n' : e === 't' ? '\t' : e; i += 2; continue; }
          if (c === '|') { i++; break; }
          if (c === '{') { if (s) parts.push(s); s = ''; let d = 1; let j = i + 1; while (j < n && d) { if (src[j] === '{') d++; else if (src[j] === '}') d--; if (d) j++; } if (d) throw new AbapErr('String template: "}" missing', line); parts.push({ expr: src.slice(i + 1, j), line }); i = j + 1; continue; }
          if (c === '\n') line++;
          s += c; i++;
        }
        if (s) parts.push(s); push('tpl', parts, l0); continue;
      }
      if (/[0-9]/.test(ch)) { let s = ''; while (i < n && /[0-9]/.test(src[i])) s += src[i++]; push('num', +s); continue; }
      if (/[A-Za-z_]/.test(ch) || (ch === '/' && /[A-Za-z]/.test(src[i + 1] || '') && /[\s(]/.test(src[i - 1] || ' ') && /\//.test(src.slice(i + 1, i + 12)))) { let s = ''; while (i < n && /[A-Za-z0-9_~\/$]/.test(src[i])) s += src[i++]; push('id', s); continue; }
      if (ch === '$') { let s = ''; while (i < n && /[A-Za-z0-9_$]/.test(src[i])) s += src[i++]; push('id', s); continue; }
      const two = src.slice(i, i + 2);
      if (['->', '=>', '&&', '<>', '<=', '>='].includes(two)) { push('op', two); i += 2; continue; }
      if ('=().,:+-*/#<>[]@'.includes(ch)) { push('op', ch); i++; continue; }
      throw new AbapErr(`Unexpected character "${ch}"`, line);
    }
    return t;
  }
  // statements end with "." (outside parentheses); a chain "DATA: a …, b …." becomes several statements
  function statements(toks) {
    const out = []; let cur = []; let depth = 0;
    for (const tk of toks) {
      if (tk.k === 'op' && tk.v === '(') depth++;
      if (tk.k === 'op' && tk.v === ')') depth--;
      if (tk.k === 'op' && tk.v === '.' && depth <= 0) { if (cur.length) out.push(cur); cur = []; depth = 0; continue; }
      cur.push(tk);
    }
    if (cur.length) throw new AbapErr('The last statement is not closed with a period "."', cur[cur.length - 1].line);
    // a keyword that starts a statement in the middle of one: the period before it is missing
    out.forEach(st => { const k = st.findIndex((x, j) => j > 0 && x.k === 'id' && x.line !== st[0].line && ['ENDMETHOD', 'ENDCLASS', 'ENDTRY', 'ENDIF', 'CATCH', 'TRY', 'METHOD', 'ELSE', 'ELSEIF'].includes(x.v.toUpperCase()) && x.line !== (st[j - 1] || {}).line);
      if (k > 0) throw new AbapErr(`The statement is not closed with a period "." before ${st[k].v.toUpperCase()}`, st[k - 1].line); });
    const res = [];
    out.forEach(st => { const ci = st.findIndex(x => x.k === 'op' && x.v === ':'); if (ci < 0) { res.push(st); return; }
      const head = st.slice(0, ci); let part = []; let d = 0; const parts = [];
      st.slice(ci + 1).forEach(x => { if (x.k === 'op' && x.v === '(') d++; if (x.k === 'op' && x.v === ')') d--; if (x.k === 'op' && x.v === ',' && d === 0) { parts.push(part); part = []; } else part.push(x); });
      if (part.length) parts.push(part); parts.forEach(p => res.push(head.concat(p))); });
    return res;
  }
  const U = s => String(s).toUpperCase();
  const isKw = (tk, w) => tk && tk.k === 'id' && U(tk.v) === w;

  /* ---------- known types, classes and methods ---------- */
  const TYPES = ['STRING', 'I', 'INT4', 'INT8', 'C', 'N', 'D', 'T', 'P', 'F', 'DECFLOAT34', 'XSTRING', 'ABAP_BOOL', 'ISLM_DE_SBS_IS_NAME', 'CHAR30', 'CHAR255', 'SYST_UNAME', 'TIMESTAMP', 'TIMESTAMPL'];
  const STATIC = { CL_AIC_ISLM_COMPL_API_FACTORY: 1, CL_AIC_ISLM_ORCH_API_FACTORY: 1, AIC_PROMPT_MESSAGE_TYPE: 1, CL_ABAP_CHAR_UTILITIES: 1, ABAP_TRUE: 1, ABAP_FALSE: 1 };
  const METHODS = ['GET', 'CREATE_INSTANCE', 'CREATE_MESSAGE_CONTAINER', 'SET_SYSTEM_ROLE', 'ADD_USER_MESSAGE', 'ADD_ASSISTANT_MESSAGE', 'ADD_SYSTEM_MESSAGE', 'EXECUTE_FOR_MESSAGES', 'EXECUTE_FOR_STRING', 'GET_COMPLETION', 'GET_TOTAL_TOKEN_COUNT', 'GET_PROMPT_TOKEN_COUNT', 'GET_COMPLETION_TOKEN_COUNT', 'GET_FINISH_REASON', 'GET_PARAMETER_SETTER', 'SET_TEMPERATURE', 'SET_MAXIMUM_TOKENS',
    'CONFIGURE_TEMPLATING', 'ADD_PROMPT_TEMPLATE', 'SET_INPUT_PARAMETER', 'CONFIGURE_GROUNDING', 'ADD_GROUNDING_TEMPLATE', 'EXECUTE', 'ORCHESTRATION_RESULT', 'COMPLETION', 'GROUNDING_RESULT', 'OUTPUT', 'WRITE', 'GET_LONGTEXT', 'GET_TEXT'];
  const PARAMS = { CREATE_INSTANCE: ['ISLM_SCENARIO'], SET_SYSTEM_ROLE: ['SYSTEM_ROLE'], ADD_USER_MESSAGE: ['MESSAGE'], ADD_ASSISTANT_MESSAGE: ['MESSAGE'], ADD_SYSTEM_MESSAGE: ['MESSAGE'], EXECUTE_FOR_MESSAGES: ['MESSAGES'], EXECUTE_FOR_STRING: ['PROMPT'], SET_TEMPERATURE: ['TEMPERATURE'], SET_MAXIMUM_TOKENS: ['MAXIMUM_TOKENS'],
    ADD_PROMPT_TEMPLATE: ['TEMPLATE_ID', 'MESSAGE_TYPE'], SET_INPUT_PARAMETER: ['NAME', 'VALUE'], ADD_GROUNDING_TEMPLATE: ['TEMPLATE_ID', 'TEMPLATE_PARAMETERS'], WRITE: ['DATA', 'NAME'] };

  /* ---------- class structure ---------- */
  function parseClass(src) {
    const toks = tokenize(src); const sts = statements(toks); const errs = [];
    const cls = { name: '', attrs: {}, consts: {}, interfaces: [], main: null, decl: [] };
    let i = 0; const st = () => sts[i]; const word = (s, k = 0) => s && s[k] && s[k].k === 'id' ? U(s[k].v) : '';
    if (word(st()) !== 'CLASS' || word(st(), 2) !== 'DEFINITION') throw new AbapErr('The source must start with CLASS <name> DEFINITION', st() ? st()[0].line : 1);
    cls.name = U(st()[1].v); i++;
    for (; i < sts.length && word(st()) !== 'ENDCLASS'; i++) {
      const s = st(); const w = word(s);
      if (['PUBLIC', 'PROTECTED', 'PRIVATE'].includes(w) && word(s, 1) === 'SECTION') continue;
      if (w === 'INTERFACES') { cls.interfaces.push(U(s[1].v)); continue; }
      if (w === 'DATA' || w === 'CONSTANTS' || w === 'CLASS-DATA') { cls.decl.push(s); continue; }
      if (w === 'METHODS' || w === 'CLASS-METHODS' || w === 'TYPES' || w === 'ALIASES') { errs.push(new AbapErr(`${w} is not supported in this practice system: keep the logic in IF_OO_ADT_CLASSRUN~MAIN`, s[0].line)); continue; }
      errs.push(new AbapErr(`Statement "${s.map(x => x.v).join(' ').slice(0, 40)}" is not expected in the class definition`, s[0].line));
    }
    if (word(st()) !== 'ENDCLASS') throw new AbapErr('ENDCLASS of the definition is missing', toks.length ? toks[toks.length - 1].line : 1);
    i++;
    const ci = st(); if (!ci || word(ci) !== 'CLASS' || word(ci, 2) !== 'IMPLEMENTATION') throw new AbapErr(`CLASS ${cls.name.toLowerCase()} IMPLEMENTATION is missing`, ci ? ci[0].line : 1);
    if (U(ci[1].v) !== cls.name) errs.push(new AbapErr(`The implementation is for class ${U(ci[1].v)}, the definition is ${cls.name}`, ci[0].line));
    i++;
    for (; i < sts.length && word(st()) !== 'ENDCLASS'; i++) {
      const s = st();
      if (word(s) !== 'METHOD') { errs.push(new AbapErr('Only METHOD … ENDMETHOD blocks are allowed in the implementation', s[0].line)); continue; }
      const mname = U(s[1].v); const body = []; i++;
      while (i < sts.length && word(st()) !== 'ENDMETHOD') { if (word(st()) === 'ENDCLASS') break; body.push(st()); i++; }
      if (word(st()) !== 'ENDMETHOD') throw new AbapErr(`ENDMETHOD of method ${mname.toLowerCase()} is missing`, s[0].line);
      if (mname === 'IF_OO_ADT_CLASSRUN~MAIN') cls.main = { body, line: s[0].line }; else errs.push(new AbapErr(`Method ${mname} is not declared in the definition`, s[0].line));
    }
    if (!st() || word(st()) !== 'ENDCLASS') throw new AbapErr('ENDCLASS of the implementation is missing', toks.length ? toks[toks.length - 1].line : 1);
    if (sts.length > i + 1) errs.push(new AbapErr('Statements after ENDCLASS are not allowed', sts[i + 1][0].line));
    if (cls.main && !cls.interfaces.includes('IF_OO_ADT_CLASSRUN')) errs.push(new AbapErr('Method IF_OO_ADT_CLASSRUN~MAIN needs INTERFACES if_oo_adt_classrun. in the PUBLIC SECTION', cls.main.line));
    return { cls, errs };
  }

  /* ---------- expressions ---------- */
  function Parser(toks, line) {
    let p = 0; const peek = (k = 0) => toks[p + k]; const next = () => toks[p++];
    const isOp = (v, k = 0) => peek(k) && peek(k).k === 'op' && peek(k).v === v;
    const expect = v => { const t = next(); if (!t || t.v !== v) throw new AbapErr(`"${v}" expected${t ? `, not "${t.v}"` : ''}`, t ? t.line : line); return t; };
    function expr() { let l = term(); while (peek() && peek().k === 'op' && ['&&', '+', '-'].includes(peek().v)) { const op = next().v; const r = term(); l = { k: 'bin', op, l, r }; } return l; }
    function term() { let l = primary(); while (peek() && peek().k === 'op' && ['*', '/'].includes(peek().v)) { const op = next().v; const r = primary(); l = { k: 'bin', op, l, r }; } return l; }
    function args() { // after "(": until ")"
      const a = { pos: null, named: {} };
      if (isOp(')')) { next(); return a; }
      if (isKw(peek(), 'EXPORTING')) next();
      if (peek() && peek().k === 'id' && isOp('=', 1)) { while (!isOp(')')) { const n = next(); if (!n || n.k !== 'id') throw new AbapErr('Parameter name expected', n ? n.line : line); expect('='); a.named[U(n.v)] = expr(); if (isKw(peek(), 'IMPORTING') || isKw(peek(), 'EXPORTING')) next(); } next(); return a; }
      a.pos = expr(); expect(')'); return a;
    }
    function primary() {
      const t = next(); if (!t) throw new AbapErr('Operand expected', line);
      if (t.k === 'str') return { k: 'lit', v: t.v };
      if (t.k === 'num') return { k: 'lit', v: t.v };
      if (t.k === 'tpl') return { k: 'tpl', parts: t.v.map(x => typeof x === 'string' ? x : { e: new Parser(tokenize(x.expr.replace(/\b(ALIGN|WIDTH|PAD|CASE|DATE|TIME|NUMBER|DECIMALS|STYLE)\s*=\s*\S+/gi, '')), x.line).whole() }) };
      if (t.k === 'op' && t.v === '(') { const e = expr(); expect(')'); return e; }
      if (t.k === 'op' && t.v === '-') return { k: 'bin', op: '-', l: { k: 'lit', v: 0 }, r: primary() };
      if (t.k === 'id' && U(t.v) === 'VALUE' && isOp('#')) { next(); expect('('); const rows = []; while (isOp('(')) { next(); const row = {}; while (!isOp(')')) { const n = next(); expect('='); row[U(n.v)] = expr(); } next(); rows.push(row); } expect(')'); return { k: 'table', rows, line: t.line }; }
      if (t.k === 'id') {
        let node = { k: 'id', n: U(t.v), line: t.line };
        if (isOp('=>')) { next(); const m = next(); if (!m || m.k !== 'id') throw new AbapErr('Name expected after =>', t.line); node = { k: 'static', c: U(t.v), m: U(m.v), line: t.line }; if (isOp('(')) { next(); node.args = args(); node.call = true; } }
        else if (isOp('(')) { next(); node = { k: 'fcall', n: U(t.v), args: args(), line: t.line }; }
        while (isOp('->')) { next(); const m = next(); if (!m || m.k !== 'id') throw new AbapErr('Method name expected after ->', t.line); if (isOp('(')) { next(); node = { k: 'call', o: node, m: U(m.v), args: args(), line: m.line }; } else node = { k: 'attr', o: node, a: U(m.v), line: m.line }; }
        return node;
      }
      throw new AbapErr(`Unexpected "${t.v}"`, t.line);
    }
    this.whole = () => { const e = expr(); if (p < toks.length) throw new AbapErr(`Unexpected "${toks[p].v}"`, toks[p].line); return e; };
    this.expr = expr; this.rest = () => toks.slice(p); this.at = () => p;
  }
  const parseExpr = (toks, line) => new Parser(toks, line).whole();

  /* ---------- compile: statements of the method into a small tree, with checks ---------- */
  function compile(src) {
    const { cls, errs } = parseClass(src);
    const vars = {}; // declared names
    const declare = (s, isConst) => { // DATA name TYPE t [VALUE v] / CONSTANTS name TYPE t VALUE v
      const n = s[1]; if (!n || n.k !== 'id') throw new AbapErr('Name expected', s[0].line);
      const ti = s.findIndex(x => isKw(x, 'TYPE')); const vi = s.findIndex(x => isKw(x, 'VALUE'));
      if (ti < 0 && !s.some(x => isKw(x, 'LIKE'))) throw new AbapErr(`Type of ${n.v} missing: add TYPE`, s[0].line);
      if (ti >= 0) { const tt = s[ti + 1]; const ty = tt ? U(tt.v) : ''; if (ty === 'REF') { /* TYPE REF TO … */ } else if (ty === 'TABLE' || ty === 'STANDARD') { /* tables */ } else if (!TYPES.includes(ty) && !/^(IF_|CL_|ZCL_|ZIF_|C\d|CHAR\d)/.test(ty)) throw new AbapErr(`Type "${tt ? tt.v : ''}" is unknown`, s[0].line); }
      if (isConst && vi < 0) throw new AbapErr(`Constant ${n.v} needs a VALUE`, s[0].line);
      const init = vi >= 0 ? parseExpr(s.slice(vi + 1), s[0].line) : null;
      return { n: U(n.v), init, isConst };
    };
    cls.decl.forEach(s => { try { const d = declare(s, U(s[0].v) === 'CONSTANTS'); cls[d.isConst ? 'consts' : 'attrs'][d.n] = d; vars[d.n] = d.isConst ? 'const' : 'var'; } catch (e) { errs.push(e); } });
    vars.OUT = 'var'; vars.ME = 'var'; vars['SY-UNAME'] = 'var';
    const body = [];
    const check = (e, line) => { // unknown fields and methods
      const w = x => { if (!x || typeof x !== 'object') return;
        if (x.k === 'id' && !vars[x.n] && !STATIC[x.n]) throw new AbapErr(`The field "${x.n}" is unknown`, x.line || line);
        if (x.k === 'static' && !STATIC[x.c]) throw new AbapErr(`Type "${x.c}" is unknown`, x.line || line);
        if (x.k === 'call' && !METHODS.includes(x.m)) throw new AbapErr(`Method "${x.m}" is unknown or PROTECTED or PRIVATE`, x.line || line);
        if (x.k === 'fcall') throw new AbapErr(`"${x.n}" is not a built-in function supported here`, x.line || line);
        Object.values(x).forEach(v => { if (Array.isArray(v)) v.forEach(w); else if (v && typeof v === 'object') w(v); }); };
      w(e);
    };
    const stack = [{ k: 'block', body }];
    const cur = () => stack[stack.length - 1];
    const add = n => { const c = cur(); (c.k === 'try' ? (c.catches.length ? c.catches[c.catches.length - 1].body : c.body) : c.k === 'if' ? c.branches[c.branches.length - 1].body : c.body).push(n); };
    (cls.main ? cls.main.body : []).forEach(s => {
      const line = s[0].line; const w = s[0].k === 'id' ? U(s[0].v) : '';
      try {
        if (w === 'TRY' && s.length === 1) { const n = { k: 'try', body: [], catches: [], line }; add(n); stack.push(n); return; }
        if (w === 'CATCH') { const c = cur(); if (c.k !== 'try') throw new AbapErr('CATCH outside TRY', line); const ii = s.findIndex(x => isKw(x, 'INTO')); const classes = s.slice(1, ii < 0 ? s.length : ii).map(x => U(x.v)).filter(x => x !== 'BEFORE' && x !== 'UNWIND'); let into = null;
          if (ii >= 0) { const t = s.slice(ii + 1); if (isKw(t[0], 'DATA') || isKw(t[0], 'FINAL')) { into = U(t[2].v); vars[into] = 'var'; } else { into = U(t[0].v); if (!vars[into]) throw new AbapErr(`The field "${into}" is unknown`, line); } }
          classes.forEach(cn => { if (!/^CX_/.test(cn) && !/^ZCX_/.test(cn)) throw new AbapErr(`"${cn}" is not an exception class`, line); }); c.catches.push({ classes, into, body: [] }); return; }
        if (w === 'ENDTRY') { if (cur().k !== 'try') throw new AbapErr('ENDTRY without TRY', line); stack.pop(); return; }
        if (w === 'IF') { const n = { k: 'if', branches: [{ cond: cond(s.slice(1), line), body: [] }], line }; add(n); stack.push(n); return; }
        if (w === 'ELSEIF') { const c = cur(); if (c.k !== 'if') throw new AbapErr('ELSEIF without IF', line); c.branches.push({ cond: cond(s.slice(1), line), body: [] }); return; }
        if (w === 'ELSE') { const c = cur(); if (c.k !== 'if') throw new AbapErr('ELSE without IF', line); c.branches.push({ cond: null, body: [] }); return; }
        if (w === 'ENDIF') { if (cur().k !== 'if') throw new AbapErr('ENDIF without IF', line); stack.pop(); return; }
        if ((w === 'DATA' || w === 'FINAL') && s[1] && s[1].v === '(') { // inline declaration
          const n = U(s[2].v); if (s[3].v !== ')' || !s[4] || s[4].v !== '=') throw new AbapErr(`${w}( ) needs "= <expression>"`, line); const e = parseExpr(s.slice(5), line); check(e, line); vars[n] = w === 'FINAL' ? 'final' : 'var'; add({ k: 'set', n, e, line, decl: true }); return; }
        if (w === 'DATA' || w === 'CONSTANTS') { const d = declare(s, w === 'CONSTANTS'); if (d.init) check(d.init, line); vars[d.n] = d.isConst ? 'const' : 'var'; add({ k: 'set', n: d.n, e: d.init || { k: 'lit', v: '' }, line, decl: true }); return; }
        if (w === 'CLEAR') { s.slice(1).forEach(x => { const n = U(x.v); if (!vars[n]) throw new AbapErr(`The field "${n}" is unknown`, line); add({ k: 'set', n, e: { k: 'lit', v: '' }, line }); }); return; }
        if (s.length > 2 && s[0].k === 'id' && s[1].k === 'op' && s[1].v === '=') { const n = U(s[0].v); if (!vars[n]) throw new AbapErr(`The field "${n}" is unknown`, line); if (vars[n] === 'const') throw new AbapErr(`The field "${n}" is a constant and cannot be changed`, line); if (vars[n] === 'final') throw new AbapErr(`The field "${n}" was declared with FINAL and cannot be changed`, line); const e = parseExpr(s.slice(2), line); check(e, line); add({ k: 'set', n, e, line }); return; }
        if (['WRITE', 'MESSAGE', 'SELECT', 'LOOP', 'CALL', 'SUBMIT', 'COMMIT', 'MODIFY', 'INSERT', 'UPDATE', 'DELETE'].includes(w)) throw new AbapErr(`Statement ${w} is not supported in this practice system${w === 'WRITE' ? ': use out->write( ) in a console class' : ''}`, line);
        const e = parseExpr(s, line); if (e.k !== 'call' && !(e.k === 'static' && e.call)) throw new AbapErr(`"${s.map(x => x.v).join(' ').slice(0, 40)}" is not a statement`, line); check(e, line); add({ k: 'do', e, line });
      } catch (err) { if (err instanceof AbapErr) errs.push(err); else errs.push(new AbapErr(err.message, line)); }
    });
    if (stack.length > 1) errs.push(new AbapErr(`${cur().k === 'try' ? 'ENDTRY' : 'ENDIF'} is missing`, cur().line));
    function cond(t, line) { const ii = t.findIndex(x => isKw(x, 'IS')); if (ii >= 0) { const neg = isKw(t[ii + 1], 'NOT'); const e = parseExpr(t.slice(0, ii), line); check(e, line); return { k: 'init', e, neg }; } const oi = t.findIndex(x => x.k === 'op' && ['=', '<>', '<', '>', '<=', '>='].includes(x.v)); if (oi < 0) throw new AbapErr('Condition expected (=, <>, IS INITIAL)', line); const l = parseExpr(t.slice(0, oi), line), r = parseExpr(t.slice(oi + 1), line); check(l, line); check(r, line); return { k: 'cmp', op: t[oi].v, l, r }; }
    if (!cls.main && !errs.length) errs.push(new AbapErr('The class has no method IF_OO_ADT_CLASSRUN~MAIN: it cannot run as an ABAP application (console)', 1));
    return { cls, body, errs: errs.sort((a, b) => (a.line || 0) - (b.line || 0)) };
  }

  /* ---------- runtime objects of the ABAP AI SDK ---------- */
  const val = (a, name) => a.named[name] !== undefined ? a.named[name] : a.pos;
  function obj(cls, methods) { return { __cls: cls, m: methods }; }
  function excObj(e) { return obj(e.abapClass, { GET_LONGTEXT: () => e.message, GET_TEXT: () => e.message.split('. ')[0] }); }
  const STATIC_RT = {
    CL_AIC_ISLM_COMPL_API_FACTORY: { GET: () => obj('CL_AIC_ISLM_COMPL_API_FACTORY', { CREATE_INSTANCE: a => complApi(S4.islm.instance(val(a, 'ISLM_SCENARIO'), 'compl')) }) },
    CL_AIC_ISLM_ORCH_API_FACTORY: { GET: () => obj('CL_AIC_ISLM_ORCH_API_FACTORY', { CREATE_INSTANCE: a => orchApi(S4.islm.instance(val(a, 'ISLM_SCENARIO'), 'orch')) }) },
  };
  const CONSTS = { AIC_PROMPT_MESSAGE_TYPE: { USER_MESSAGE: 'user', SYSTEM_ROLE: 'system', ASSISTANT_MESSAGE: 'assistant' }, CL_ABAP_CHAR_UTILITIES: { NEWLINE: '\n', CR_LF: '\r\n', HORIZONTAL_TAB: '\t' } };
  function complApi(inst) {
    const prm = {};
    const result = r => obj('IF_AIC_COMPLETION_API_RESULT', { GET_COMPLETION: () => r.text, GET_TOTAL_TOKEN_COUNT: () => r.usage.total_tokens || 0, GET_PROMPT_TOKEN_COUNT: () => r.usage.prompt_tokens || 0, GET_COMPLETION_TOKEN_COUNT: () => r.usage.completion_tokens || 0, GET_FINISH_REASON: () => r.finish });
    return obj('IF_AIC_COMPLETION_API', {
      CREATE_MESSAGE_CONTAINER: () => { const msgs = []; const c = obj('IF_AIC_MESSAGE_CONTAINER', { SET_SYSTEM_ROLE: a => { const i = msgs.findIndex(x => x.role === 'system'); const m = { role: 'system', content: String(val(a, 'SYSTEM_ROLE')) }; if (i >= 0) msgs[i] = m; else msgs.unshift(m); }, ADD_USER_MESSAGE: a => { msgs.push({ role: 'user', content: String(val(a, 'MESSAGE')) }); }, ADD_ASSISTANT_MESSAGE: a => { msgs.push({ role: 'assistant', content: String(val(a, 'MESSAGE')) }); } }); c.msgs = msgs; return c; },
      EXECUTE_FOR_MESSAGES: a => { const c = val(a, 'MESSAGES'); if (!c || !c.msgs) throw new AbapExc('CX_AIC_COMPLETION_API', 'Parameter MESSAGES must be a message container'); if (!c.msgs.some(m => m.role === 'user')) throw new AbapExc('CX_AIC_COMPLETION_API', 'The message container has no user message'); return result(S4.islm.complete(inst, c.msgs, prm)); },
      EXECUTE_FOR_STRING: a => result(S4.islm.complete(inst, [{ role: 'user', content: String(val(a, 'PROMPT')) }], prm)),
      GET_PARAMETER_SETTER: () => obj('IF_AIC_COMPLETION_PARAMETERS', { SET_TEMPERATURE: a => { prm.temperature = +val(a, 'TEMPERATURE'); }, SET_MAXIMUM_TOKENS: a => { prm.max_tokens = +val(a, 'MAXIMUM_TOKENS'); } }),
    });
  }
  function orchApi(inst) {
    const st = { messages: [], params: {}, grounding: [] };
    const tm = obj('IF_AIC_ORCH_TEMPLATING', {
      ADD_USER_MESSAGE: a => { st.messages.push({ role: 'user', content: String(val(a, 'MESSAGE')) }); }, ADD_ASSISTANT_MESSAGE: a => { st.messages.push({ role: 'assistant', content: String(val(a, 'MESSAGE')) }); }, ADD_SYSTEM_MESSAGE: a => { st.messages.push({ role: 'system', content: String(val(a, 'MESSAGE')) }); },
      ADD_PROMPT_TEMPLATE: a => { const id = String(a.named.TEMPLATE_ID !== undefined ? a.named.TEMPLATE_ID : a.pos); const role = a.named.MESSAGE_TYPE || 'user'; st.messages.push({ role, tpl: id }); } });
    const gr = obj('IF_AIC_ORCH_GROUNDING', { ADD_GROUNDING_TEMPLATE: a => { const rows = a.named.TEMPLATE_PARAMETERS || []; const p = {}; (Array.isArray(rows) ? rows : []).forEach(r => { p[String(r.NAME)] = String(r.VALUE); }); st.grounding.push({ id: String(a.named.TEMPLATE_ID !== undefined ? a.named.TEMPLATE_ID : a.pos), params: p }); } });
    return obj('IF_AIC_ORCHESTRATION_API', {
      CONFIGURE_TEMPLATING: () => tm, CONFIGURE_GROUNDING: () => gr,
      SET_INPUT_PARAMETER: a => { st.params[String(val(a, 'NAME'))] = String(a.named.VALUE != null ? a.named.VALUE : ''); },
      EXECUTE: () => { const r = S4.islm.orchestrate(inst, st); return obj('IF_AIC_ORCH_RESULT', { ORCHESTRATION_RESULT: () => obj('IF_AIC_ORCH_LLM_RESULT', { COMPLETION: () => r.text }), GROUNDING_RESULT: () => obj('IF_AIC_ORCH_GROUNDING_RESULT', { OUTPUT: () => r.grounding || '' }) }); },
    });
  }

  /* ---------- run ---------- */
  function run(src) {
    const c = compile(src); if (c.errs.length) return { ok: false, syntax: c.errs, out: [] };
    const out = []; const env = {};
    const outObj = obj('IF_OO_ADT_CLASSRUN_OUT', { WRITE: a => { const v = a.named.DATA !== undefined ? a.named.DATA : a.pos; const nm = a.named.NAME; if (nm) out.push(String(nm)); out.push(v && v.__cls ? `{O:${v.__cls}}` : Array.isArray(v) ? JSON.stringify(v, null, 2) : String(v ?? '')); } });
    env.OUT = outObj; env.ME = obj(c.cls.name, {}); env['SY-UNAME'] = S4.X().user;
    const ev = (e) => {
      switch (e.k) {
        case 'lit': return e.v;
        case 'tpl': return e.parts.map(p => typeof p === 'string' ? p : String(ev(p.e) ?? '')).join('');
        case 'id': if (e.n in env) return env[e.n]; if (e.n === 'ABAP_TRUE') return 'X'; if (e.n === 'ABAP_FALSE') return ''; throw new AbapErr(`Field ${e.n} has no value`, e.line);
        case 'bin': { const l = ev(e.l), r = ev(e.r); if (e.op === '&&') return String(l ?? '') + String(r ?? ''); const a = +l, b = +r; return e.op === '+' ? a + b : e.op === '-' ? a - b : e.op === '*' ? a * b : (b === 0 ? (() => { throw new AbapExc('CX_SY_ZERODIVIDE', 'Division by zero'); })() : a / b); }
        case 'table': return e.rows.map(r => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, ev(v)])));
        case 'static': { if (CONSTS[e.c] && !e.call) { const v = CONSTS[e.c][e.m]; if (v === undefined) throw new AbapErr(`${e.c}=>${e.m} is unknown`, e.line); return v; } const C = STATIC_RT[e.c]; if (!C || !C[e.m]) throw new AbapErr(`Method ${e.c}=>${e.m} is unknown`, e.line); return C[e.m](evArgs(e.args || { named: {} })); }
        case 'attr': throw new AbapErr(`Attribute access ${e.a} is not supported`, e.line);
        case 'call': { const o = ev(e.o); if (!o || !o.m) throw new AbapExc('CX_SY_REF_IS_INITIAL', `Dereferencing the NULL reference (method ${e.m})`); const fn = o.m[e.m]; if (!fn) throw new AbapExc('CX_SY_DYN_CALL_ILLEGAL_METHOD', `Method ${e.m} does not exist in ${o.__cls}`); try { return fn(evArgs(e.args)); } catch (x) { if (x instanceof AbapExc || x instanceof AbapErr) throw x; if (x.abapClass) throw new AbapExc(x.abapClass, x.message); throw x; } }
        default: throw new AbapErr('Cannot evaluate', e.line);
      }
    };
    const evArgs = a => ({ pos: a.pos ? ev(a.pos) : undefined, named: Object.fromEntries(Object.entries(a.named || {}).map(([k, v]) => [k, ev(v)])) });
    const truthy = c => { if (c.k === 'init') { const v = ev(c.e); const init = v === '' || v === 0 || v == null || (Array.isArray(v) && !v.length); return c.neg ? !init : init; } const l = ev(c.l), r = ev(c.r); switch (c.op) { case '=': return String(l) === String(r); case '<>': return String(l) !== String(r); case '<': return +l < +r; case '>': return +l > +r; case '<=': return +l <= +r; default: return +l >= +r; } };
    const exec = list => list.forEach(n => {
      if (n.k === 'set') env[n.n] = ev(n.e);
      else if (n.k === 'do') ev(n.e);
      else if (n.k === 'if') { const b = n.branches.find(x => !x.cond || truthy(x.cond)); if (b) exec(b.body); }
      else if (n.k === 'try') { try { exec(n.body); } catch (x) { if (!(x instanceof AbapExc)) throw x; const h = n.catches.find(c => c.classes.some(k => k === x.abapClass || k === 'CX_ROOT' || (k === 'CX_STATIC_CHECK' && /^CX_AIC/.test(x.abapClass)) || (k === 'CX_DYNAMIC_CHECK' && /^CX_SY/.test(x.abapClass)))); if (!h) throw x; if (h.into) env[h.into] = excObj(x); exec(h.body); } }
    });
    Object.values(c.cls.consts).concat(Object.values(c.cls.attrs)).forEach(d => { env[d.n] = d.init ? ev(d.init) : ''; });
    try { exec(c.body); } catch (x) {
      if (x instanceof AbapExc) return { ok: false, dump: { kind: 'UNCAUGHT_EXCEPTION', cls: x.abapClass, text: x.message }, out };
      if (x instanceof AbapErr) return { ok: false, dump: { kind: 'RUNTIME_ERROR', cls: '', text: x.message, line: x.line }, out };
      if (x && x.abapClass) return { ok: false, dump: { kind: 'UNCAUGHT_EXCEPTION', cls: x.abapClass, text: x.message }, out };
      return { ok: false, dump: { kind: 'SYSTEM_CORE_DUMPED', cls: '', text: String(x && x.message || x) }, out };
    }
    return { ok: true, out };
  }
  S4.abap = { tokenize, compile, run, check: src => { try { return compile(src).errs; } catch (e) { return [e instanceof AbapErr ? e : new AbapErr(e.message, 1)]; } } };
  // run with syntax errors wrapped (a thrown AbapErr from the class structure)
  const run0 = run; S4.abap.run = src => { try { return run0(src); } catch (e) { if (e instanceof AbapErr) return { ok: false, syntax: [e], out: [] }; throw e; } };
  S4.abap.template = (name, desc, classrun) => `CLASS ${name.toLowerCase()} DEFINITION\n  PUBLIC\n  FINAL\n  CREATE PUBLIC .\n\n  PUBLIC SECTION.\n${classrun ? '    INTERFACES if_oo_adt_classrun.\n' : ''}  PROTECTED SECTION.\n  PRIVATE SECTION.\nENDCLASS.\n\n\n\nCLASS ${name.toLowerCase()} IMPLEMENTATION.\n${classrun ? '  METHOD if_oo_adt_classrun~main.\n  ENDMETHOD.\n' : ''}ENDCLASS.\n`;
})();
