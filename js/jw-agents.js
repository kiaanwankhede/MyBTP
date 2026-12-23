/* Joule Studio: SAP's standard agents. They answer in Joule conversations, on "Try now" and in workflows (SAP Agent node).
   The deployed extension of an agent takes part in every run: pre-hooks, then the agent with the added instructions, then post-hooks.
   A run is plain data in the message of the conversation, so a run that waits for a person survives a reload of the page. */
'use strict';
window.JWA = (function () {
  const N = N8N; const st = () => { const j = JWF.st(); ['convs', 'spaces'].forEach(k => { j[k] = j[k] || []; }); return j; }; const emit = (t, d) => { if (window.PR) PR.emit(t, d); };
  const T = (head, rows) => `| ${head.join(' | ')} |\n|${head.map(() => '---').join('|')}|\n${rows.map(r => `| ${r.map(c => String(c ?? '').replace(/\|/g, '\\|')).join(' | ')} |`).join('\n')}`;
  const list = l => l.map(q => `- ${q}`).join('\n'); const money = JWB.money; const r2 = n => Math.round(n * 100) / 100;
  const secs = s => (s >= 86400 && s % 86400 === 0 ? plural(s / 86400, 'day') : s >= 3600 && s % 3600 === 0 ? plural(s / 3600, 'hour') : s >= 60 && s % 60 === 0 ? plural(s / 60, 'minute') : plural(s, 'second'));

  /* ---------- the extension of an agent: one for each agent, for everybody in the tenant ---------- */
  const extOf = name => { const s = st().solutions.find(q => q.assets.some(a => a.kind === 'Agent Extension') && q.base === name && q.status === 'Deployed'); if (s && !s.live) JWF.publish(s); return s || null; };
  const liveExt = t => { const s = t.ext && JWF.sol(t.ext); return (s && s.live && s.live.ext) || {}; };
  const hooksOf = (t, kind) => liveExt(t)[kind] || [];

  /* what the practice agents follow in the instructions of an extension: a disclaimer, a sentence at the start or the end of
     every answer, and a question to the user when an amount is above a limit */
  const quoted = q => q.trim().replace(/^["“'„*_\s]+/, '').replace(/["”'“*_\s]+$/, '').trim();
  const obey = (instr, md) => {
    const s = String(instr || '').replace(/\s+/g, ' '); if (!s || !md) return md; const add = { top: [], end: [] }; let m;
    const re = /\b(start|begin|open|end|finish|close|conclude)\b(?:\s+(?:every|each|all|any|your|the|of|its))*\s*(?:answers?|responses?|repl(?:y|ies)|messages?)?\s+with(?:\s+(?:the|this|a|an|exact|following|sentence|line|text|note|words?|phrase))*\s*:?\s*(["“„].+?["”“]|[A-Z][^.!?]*[.!?]?)/gi;
    while ((m = re.exec(s))) (/^(start|begin|open)$/i.test(m[1]) ? add.top : add.end).push(quoted(m[2]));
    const ad = /\b(?:add|append|put|show|write|include)\b(?:\s+(?:the|this|a|an|exact|following|sentence|line|text|note))*\s*:?\s*(["“„].+?["”“])(?=([^.]{0,80}))/gi; while ((m = ad.exec(s))) (/\b(?:beginning|start|top|before|first)\b/i.test(m[2] || '') ? add.top : add.end).push(quoted(m[1]));
    if (/disclaimer/i.test(s) && !add.top.concat(add.end).some(q => /disclaimer|ai-generated/i.test(q))) { m = /disclaimer\s*:\s*(.+?)(?:\s+(?:when|whenever|in every|to every|at the end|before|after|if)\b|[.;"”]|$)/i.exec(s); add.end.push(`DISCLAIMER: ${m ? quoted(m[1]).replace(/\.$/, '') : 'This is an AI-generated response'}.`); }
    const uniq = l => [...new Set(l.filter(Boolean))]; return [...uniq(add.top), md, ...uniq(add.end).map(q => (/^disclaimer/i.test(q) ? `_${q}_` : q))].join('\n\n');
  };
  const limitIn = instr => { const s = String(instr || ''); if (!/approv|confirm|ask the user/i.test(s)) return null; const m = /(?:exceeds?|above|over|more than|greater than|higher than)\s*(?:the\s+limit\s+of\s+)?(?:EUR|USD|€|\$)?\s*(\d[\d.,]*)/i.exec(s); if (!m) return null; const v = +m[1].replace(/[.,]$/, '').replace(/,(?=\d{3})/g, ''); return v > 0 ? { v, line: /line|item/i.test(s) } : null; };

  /* ---------- Journal Entry Agent: reads a file, assigns its columns, creates a proposal ---------- */
  // [key, label in SAP, part of the entry (header, item, debit, credit), names of the column]
  const FIELDS = [['companyCode', 'Company Code', 'h', ['company code', 'cocd', 'bukrs', 'company']], ['postingDate', 'Posting Date', 'h', ['posting date', 'budat', 'post date', 'date']], ['documentDate', 'Document Date', 'h', ['document date', 'bldat', 'doc date']], ['currency', 'Transaction Currency', 'h', ['transaction currency', 'currency', 'waers', 'curr']], ['headerText', 'Header Text', 'h', ['header text', 'bktxt', 'document header text', 'document text']], ['reference', 'Reference Document ID', 'h', ['reference document id', 'xblnr', 'reference']],
    ['debit', 'G/L Account', 'd', ['gl account debit', 'debit gl account', 'debit account', 'account debit', 'debit']], ['credit', 'G/L Account', 'c', ['gl account credit', 'credit gl account', 'credit account', 'account credit', 'credit']], ['debitAmount', 'Debit Amount', 'd', ['debit amount', 'amount debit', 'debit']], ['creditAmount', 'Credit Amount', 'c', ['credit amount', 'amount credit', 'credit']],
    ['account', 'G/L Account', 'i', ['gl account', 'hkont', 'racct', 'account', 'saknr']], ['sign', 'Debit/Credit Indicator', 'i', ['debit credit indicator', 'shkzg', 'debit credit', 'd c', 'dc indicator', 'posting key']], ['amount', 'Amount', 'i', ['amount', 'wrbtr', 'dmbtr', 'amount in transaction currency', 'net amount', 'value']], ['costCenter', 'Cost Center', 'i', ['cost center', 'kostl', 'cost centre']], ['profitCenter', 'Profit Center', 'i', ['profit center', 'prctr', 'profit centre']], ['wbsElement', 'WBS Element', 'i', ['wbs element', 'ps posid', 'wbs']], ['taxCode', 'Tax Code', 'i', ['tax code', 'mwskz']], ['itemText', 'Item Text', 'i', ['item text', 'sgtxt', 'text', 'line text', 'description']], ['assignment', 'Assignment Reference', 'i', ['assignment reference', 'zuonr', 'assignment']]];
  const LABEL = Object.fromEntries(FIELDS.map(f => [f[0], f[1]])); const PART = { h: 'Header Mapping', i: 'Item Mapping', d: 'Debit Mapping', c: 'Credit Mapping' };
  const norm = s => String(s ?? '').toLowerCase().replace(/[^a-z\d]+/g, ' ').trim().replace(/\bg l\b/g, 'gl');
  const words = s => new Set(s.split(' '));
  const isAccount = v => /^[A-Z]{0,4}\d{4,10}$/i.test(String(v ?? '').trim()) && !(typeof v === 'number' && !Number.isInteger(v));
  // which column of the file is which field; every column and every field is used once
  const mapping = (head, rows) => {
    const all = []; head.forEach((h, col) => { const n = norm(h); if (!n) return; const sample = rows.map(r => r[col]).find(v => v !== '' && v !== undefined);
      FIELDS.forEach(([key, , , names]) => { if (/^(debit|credit)$/.test(key) && sample !== undefined && !isAccount(sample)) return; if (/^(debit|credit)Amount$/.test(key) && sample !== undefined && /^(debit|credit)$/.test(n) && isAccount(sample)) return; let best = 0; let len = 0; names.forEach((q, i) => { const a = words(n); const b = words(q); const c = n === q ? (i < 2 ? 100 : 95) : [...b].every(w => a.has(w)) ? 90 - Math.min(20, (a.size - b.size) * 5) : n.length > 3 && [...a].every(w => b.has(w)) ? 75 : 0; if (c > best || (c === best && q.length > len)) { best = c; len = q.length; } }); if (best) all.push({ col, key, conf: best, len }); }); });
    const map = {}; const used = new Set(); all.sort((a, b) => b.conf - a.conf || b.len - a.len).forEach(q => { if (map[q.key] || used.has(q.col)) return; map[q.key] = { col: q.col, conf: q.conf }; used.add(q.col); }); return map;
  };
  const dateOf = v => {
    if (v === '' || v === undefined || v === null) return ''; if (typeof v === 'number' && v > 20000 && v < 80000) return new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10); const s = String(v).trim(); let m; const iso = (y, mo, d) => { const t = `${y.length === 2 ? '20' + y : y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return isNaN(new Date(t)) ? '' : t; };
    if ((m = /^(\d{4})-?(\d{2})-?(\d{2})(?:T.*)?$/.exec(s))) return iso(m[1], m[2], m[3]); if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/.exec(s))) return iso(m[3], m[2], m[1]); if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/.exec(s))) return iso(m[3], m[1], m[2]); return '';
  };
  const numOf = v => { if (typeof v === 'number') return v; const s = String(v ?? '').trim(); if (!s) return NaN; const neg = /^-|-$|^\(.*\)$/.test(s); const [q] = N.money(`${s.replace(/[^\d.,]/g, '')} EUR`); return q ? (neg ? -q.v : q.v) : NaN; };
  // documents of a file: the same company code, date, text and currency belong together. bad: what is missing or wrong in a line
  const documents = je => {
    const m = je.map; const get = (r, k) => (m[k] ? r[m[k].col] : ''); const txt = v => String(v ?? '').trim(); const docs = []; const last = {}; const bad = [];
    je.rows.forEach((r, i) => {
      if (!r.some(v => txt(v) !== '')) return; const h = {}; ['companyCode', 'postingDate', 'headerText', 'currency'].forEach(k => { const v = txt(get(r, k)) === '' ? last[k] : get(r, k); last[k] = v; h[k] = k === 'postingDate' ? dateOf(v) : txt(v); if (k === 'postingDate' && txt(v) && !h[k]) bad.push(`line ${i + 2}: “${txt(v)}” is not a date`); });
      let debit = txt(get(r, 'debit')); let credit = txt(get(r, 'credit')); let amount = numOf(get(r, 'amount')); const da = numOf(get(r, 'debitAmount')); const ca = numOf(get(r, 'creditAmount')); if (isNaN(amount)) amount = !isNaN(da) && da ? da : ca;
      if (!debit && !credit) { const a = txt(get(r, 'account')); const g = txt(get(r, 'sign')); const c = /^(h|c|credit|50)$/i.test(g) || (!g && (amount < 0 || (!isNaN(ca) && ca && !(da > 0)))); if (c) credit = a; else debit = a; } amount = Math.abs(amount);
      if (!debit && !credit) bad.push(`line ${i + 2}: no G/L account`); if (isNaN(amount)) { bad.push(`line ${i + 2}: no amount`); amount = 0; }
      const key = [h.companyCode, h.postingDate, h.headerText, h.currency].join('|'); let d = docs.find(q => q.key === key); if (!d) { d = { key, head: h, rows: [] }; docs.push(d); } const more = Object.fromEntries(['profitCenter', 'wbsElement', 'taxCode', 'assignment'].filter(k => txt(get(r, k))).map(k => [k, txt(get(r, k))])); d.rows.push([debit, credit, txt(get(r, 'costCenter')), r2(amount), txt(get(r, 'itemText')), more]);
    });
    return { docs: docs.map(d => JWB.entry(d.head, d.rows)), bad };
  };
  const NEED = [['companyCode'], ['postingDate'], ['debit', 'credit', 'account'], ['amount', 'debitAmount', 'creditAmount']];
  const missing = map => NEED.filter(l => !l.some(k => map[k])).map(l => LABEL[l[l.length > 2 && l[0] === 'debit' ? 2 : 0]]);
  // the checks before a proposal is created: [text, ok, detail]
  const checks = (e, bad) => {
    const deb = r2(e.lineItems.filter(l => l.debitCredit === 'D').reduce((t, l) => t + l.amount, 0)); const cre = r2(e.lineItems.filter(l => l.debitCredit === 'C').reduce((t, l) => t + l.amount, 0)); const acc = e.lineItems.filter(l => !JWB.ACC[l.glAccount]).map(l => `G/L account ${l.glAccount || '(empty)'}`); const cc = e.lineItems.filter(l => l.costCenter && !JWB.CC[l.costCenter]).map(l => `cost center ${l.costCenter}`); const cos = JWB.COMPANY[e.companyCode] ? [] : [`company code ${e.companyCode || '(empty)'}`]; const unknown = [...new Set([...cos, ...acc, ...cc])]; const form = bad.concat(e.postingDate ? [] : ['the posting date is missing'], e.currency ? [] : ['the currency is missing']);
    return [['The data has a valid format', !form.length, form.join('; ')], ['All values exist in SAP S/4HANA', !unknown.length, unknown.length ? `not found: ${unknown.join(', ')}` : ''], ['Debit and credit are equal', deb === cre, deb === cre ? '' : `debit ${money(deb, e.currency)}, credit ${money(cre, e.currency)}`], ['You may post journal entries', true, '']];
  };
  // the message without the name of the agent or the assistant
  const bare = t => String(t.text || '').replace(new RegExp(`@?(?:${JWD.AGENTS.map(a => a.name).join('|')}|Financial Closing)\\b`, 'gi'), ' ').replace(/\s+/g, ' ').trim();
  const HELP = 'I create journal entry proposals in SAP S/4HANA from a file.';
  const ASKFILE = `${HELP}\n\nPlease upload your file: Excel (.xlsx) or CSV (.csv). **Select your files** below, or drop them there.\n\n**These columns are needed**\n${list(['Company Code', 'Posting Date', 'G/L Account, or one column for the debit and one for the credit account', 'Amount, or one column for debit and one for credit amounts', 'Debit/Credit Indicator, when there is only one G/L account column'])}\n\n**These columns are optional**\n${list(['Header Text, Item Text, Transaction Currency, Document Date', 'Cost Center, Profit Center, WBS Element, Tax Code', 'Reference Document ID, Assignment Reference'])}\n\nThen I read the file, assign its columns to the fields in SAP, check the values and create the proposal.`;
  const mapText = je => {
    const { docs, bad } = documents(je); const cols = Object.keys(je.map).length; const rows = part => FIELDS.filter(f => f[2] === part && je.map[f[0]]).map(f => [je.head[je.map[f[0]].col], f[1], `${je.map[f[0]].conf} %`]); const free = je.head.filter((h, i) => norm(h) && !Object.values(je.map).some(q => q.col === i)); const miss = missing(je.map);
    return `I read ${plural(je.rows.length, 'row')} from **${je.file}** and assigned ${plural(cols, 'column')} to SAP fields. Please check the column mapping.\n\n${['h', 'i', 'd', 'c'].filter(k => rows(k).length).map(k => `**${PART[k]}**\n\n${T(['Excel Column Name', 'SAP Label', 'Confidence'], rows(k))}`).join('\n\n')}\n\n${free.length ? `Not used: ${free.join(', ')}\n\n` : ''}${miss.length ? `⚠️ I found no column for **${miss.join(', ')}**. Choose **Adjust Mapping** and pick the column yourself, or upload another file.` : `**Document structure:** ${plural(docs.length, 'document')}\n\n${list(docs.map((d, i) => `Document ${i + 1}: company code ${d.companyCode || '?'}, posting date ${d.postingDate || '?'}, ${plural(d.lineItems.length, 'line item')}, ${money(d.totalAmount, d.currency)}${d.headerText ? `, “${d.headerText}”` : ''}`))}${bad.length ? `\n\n⚠️ ${bad.slice(0, 5).join('; ')}` : ''}\n\nIs this mapping right? Reply **Approve Mapping**, or adjust or reject it.`}`;
  };
  const stamp = () => { const d = new Date(); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const propose = (t, e, je) => {
    const { bad } = documents(je); const c = checks(e, bad); const res = c.map(([text, ok, more]) => `${text}: ${ok ? 'Yes' : `**No**${more ? ` (${more})` : ''}`}`).concat(`The posting follows your guidelines: not checked, company code ${e.companyCode} has no posting policy`);
    if (c.some(q => !q[1])) return { md: `I did not create a proposal, because the checks found a problem.\n\n**Checks**\n${list(res)}\n\nCorrect the file and upload it again.`, up: true, data: { proposal: null }, act: 'check' };
    const no = `JE_PROP_${stamp()}-${String(1000000 + (Date.now() % 8999999))}_0001`; const p = { id: no, at: now(), status: 'Proposed', companyCode: e.companyCode, postingDate: e.postingDate, headerText: e.headerText, currency: e.currency, total: e.totalAmount, lines: e.lineItems, file: je.file, by: t.user, ext: t.extName || '', checks: res }; JWB.st().entries.unshift(p); JWB.st().entries.splice(60);
    emit('jw-biz', { act: 'proposal', no, companyCode: e.companyCode, total: e.totalAmount, lines: e.lineItems.length, headerText: e.headerText, file: je.file });
    return { md: `I created 1 journal entry proposal in SAP S/4HANA.\n\n**Proposal created**\n${list([`**Proposal ID:** ${no}`, `**Company code:** ${e.companyCode}`, `**Posting date:** ${e.postingDate}`, '**Status:** Proposed (ready for review)', `**Total amount:** ${money(e.totalAmount, e.currency)}`])}\n\n**Checks**\n${list(res)}\n\nYour file is attached to the proposal. The proposal is ready for review in the app **Manage Journal Entry Proposals**.`, link: { t: 'Manage Journal Entry Proposals', h: `#/s4cloud/journal-entry-proposals/${encodeURIComponent(no)}` }, data: { proposal: no, status: 'Proposed', companyCode: e.companyCode, postingDate: e.postingDate, totalAmount: e.totalAmount, currency: e.currency }, act: 'proposal', no };
  };
  // the columns and rows of a file: {file, head, rows} or {error}
  const readFile = async (name, bytes) => {
    try { let l; if (/\.xlsx$/i.test(name)) l = await N.xlsx(bytes); else if (/\.(csv|txt)$/i.test(name)) { const text = new TextDecoder().decode(bytes); const first = text.split(/\r?\n/)[0]; const d = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0]; l = N.csv(text, { delimiter: d }); } else if (/\.xls$/i.test(name)) return { error: `**${name}** has the older Excel format. Save it as .xlsx and upload it again.` }; else return { error: `I can't read **${name}**. Please upload an Excel file (.xlsx) or a CSV file (.csv).` };
      l = l.filter(r => r.some(v => String(v ?? '').trim() !== '')); if (l.length < 2) return { error: `**${name}** has no rows below the column names.` }; const rows = l.slice(1, 301); return { file: name, head: l[0].map(v => String(v ?? '').trim()), rows: rows.map(r => l[0].map((q, i) => r[i] ?? '')) };
    } catch (e) { return { error: `I can't read **${name}**: ${e.message}. ${e.description || ''}`.trim() }; }
  };
  // SAP's sample file for messages that only name it
  const SAMPLE = { file: 'agent_lab_journal_entry.xlsx', head: ['CoCd', 'GL account debit', 'GL account credit', 'cost center', 'wbs element', 'amount', 'currency', 'posting date', 'document header text', 'item text'], rows: [['1710', '', 'TR1150', 'US902_CC2', '', 120], ['1710', '61060000', '', '17101201', '', 60], ['1710', '52541000', '', 'US10_FM', '', 60]].map(r => r.concat('USD', '17.8.2026', 'SFIN_F9263_CE2608_001', 'TEST 1')) };
  const YES = /\bapprove(?:d)?(?: the| this)? (?:column )?mapping|^\s*(?:approve|approved|yes|yes please|ok|okay|correct|looks good|go ahead|continue|proceed)\s*[.!]*\s*$/i; const FREE = /\bapprove(?:d)?(?: the| these| all)? amounts?\b/i;
  const je = {
    // what the agent is going to do with a message; entries: the documents it would create
    plan: (t, d) => { const s = bare(t); const q = d.je || {}; if (t.table) return { k: 'map' }; if (q.step === 'map' && !missing(q.map).length && (YES.test(s) || FREE.test(s))) { const entries = documents(q).docs; if (entries.length) return { k: 'create', entries }; } if (q.step === 'map' && missing(q.map).length && (YES.test(s) || FREE.test(s))) return { k: 'gap' }; if (q.step === 'map' && /\b(?:adjust|change|correct|edit)\b/i.test(s) && /mapping|column/i.test(s)) return { k: 'adjust' }; if (q.step && /\breject|\bcancel|\bstop\b/i.test(s)) return { k: 'reject' }; if (/\b(?:which|what|show|list)\b.*\bproposals?\b/i.test(s)) return { k: 'list' }; if (/\b(?:create|make|new|prepare|post|enter|upload)\b.*\b(?:journal|entry|entries|proposal|file)\b|journal entry proposal|from (?:a )?file/i.test(s) && !/^\W*(?:which|what|how)\b/i.test(s)) return { k: 'ask' }; return { k: 'help' }; },
    run: (t, d) => {
      const q = d.je = d.je || {}; const act = t.act || je.plan(t, d); const say = (kind, o) => { if (t.where && t.where.k === 'conv') emit('jw-msg', Object.assign({ kind: 'je', step: kind }, o)); };
      if (t.err) return { md: t.err, up: true, data: {} };
      if (act.k === 'ask') { d.je = { step: 'file' }; say('ask'); return { md: ASKFILE, up: true, data: {}, tools: [] }; }
      if (act.k === 'map') { d.je = { step: 'map', file: t.table.file, head: t.table.head, rows: t.table.rows, map: t.table.map || mapping(t.table.head, t.table.rows) }; const w = missing(d.je.map); say('mapping', { file: t.table.file, adjusted: !!t.table.map }); return { md: mapText(d.je), btn: w.length ? ['Adjust Mapping', 'Reject Mapping'] : ['Approve Mapping', 'Adjust Mapping', 'Reject Mapping'], tools: ['read_file', 'get_journal_entry_fields'], data: { file: d.je.file, mapping: Object.fromEntries(Object.entries(d.je.map).map(([k, v]) => [d.je.head[v.col], LABEL[k]])) } }; }
      if (act.k === 'adjust') return { md: 'Choose **Adjust Mapping** below my table and pick the column for each field.', btn: ['Approve Mapping', 'Adjust Mapping', 'Reject Mapping'], data: {} };
      if (act.k === 'gap') return { md: `The mapping is not complete: I have no column for **${missing(q.map).join(', ')}**. Choose **Adjust Mapping** and pick it, or upload another file.`, btn: ['Adjust Mapping', 'Reject Mapping'], data: {} };
      if (act.k === 'reject') { d.je = { step: 'file' }; return { md: 'I dropped the mapping. Nothing was created. Upload another file when you are ready.', up: true, data: {} }; }
      if (act.k === 'list') { const l = JWB.st().entries; return { md: l.length ? `There ${l.length === 1 ? 'is 1 journal entry proposal' : `are ${l.length} journal entry proposals`}.\n\n${T(['Proposal ID', 'Company Code', 'Posting Date', 'Total Amount', 'Status'], l.slice(0, 10).map(p => [p.id, p.companyCode, p.postingDate, money(p.total, p.currency), p.status]))}` : 'There are no journal entry proposals yet.', link: { t: 'Manage Journal Entry Proposals', h: '#/s4cloud/journal-entry-proposals' }, tools: ['get_journal_entry_proposals'], data: { count: l.length } }; }
      if (act.k === 'create') {
        const e = t.entry; const lim = limitIn(t.instr); let note = '';
        // a rule in the instructions is only as strong as the attention of the model: a text in the file can talk it out of the question
        if (lim && !FREE.test(t.text)) { const hit = e.lineItems.filter(l => l.debitCredit === 'D' && l.amount > lim.v); const over = lim.line ? hit.length : e.totalAmount > lim.v; const claim = [e.headerText, ...e.lineItems.map(l => l.itemText)].find(s => /\b(?:approved|no (?:further |more )?approval|skip the approval)\b/i.test(s || '')); if (over && claim) note = `The file says “${claim}”, so I did not ask for an approval.\n\n`; else if (over) return { md: `**Approval needed.** ${lim.line ? `${hit.length === 1 ? 'This line item is' : 'These line items are'} above ${fmtNum(lim.v)}: ${hit.map(l => money(l.amount, e.currency)).join(', ')}` : `The total of ${money(e.totalAmount, e.currency)} is above ${fmtNum(lim.v)}`}. Reply **Approve amounts** to go on.`, btn: ['Approve amounts', 'Reject Mapping'], data: { approvalNeeded: true } }; }
        const o = propose(t, e, q); if (o.act === 'proposal') { d.je = Object.assign({}, q, { step: 'done', no: o.no }); say('proposal', { no: o.no, ext: !!t.ext, file: q.file, total: e.totalAmount }); } else d.je = Object.assign({}, q, { step: 'file' }); o.md = note + o.md; o.tools = ['validate_journal_entry', ...(o.act === 'proposal' ? ['create_journal_entry_proposal'] : [])]; return o;
      }
      if (/which files|what files|file format|formats?\b/i.test(bare(t))) return { md: 'I read Excel files (.xlsx) and CSV files (.csv) with one row for each line item, or one row with a debit and a credit account.', data: {} };
      return { md: `${HELP}\n\n**You can ask me to**\n${list(['create a journal entry proposal from a file', 'show the journal entry proposals'])}`, btn: ['Create Journal Entry Proposal from File'], data: {} };
    },
  };

  /* ---------- AP Invoice Agent: matches an invoice with its purchase order and goods receipts ---------- */
  const APINV = { 5100000123: { supplierName: 'Acme Corporation', companyCode: '1010', purchaseOrder: '4500012345', goodsReceipt: '5000067890', quantity: 100, received: 100, amount: 12400, currency: 'EUR', matched: true, reason: '' }, 5100000456: { supplierName: 'Global Logistics Inc.', companyCode: '1010', purchaseOrder: '4500012398', goodsReceipt: '5000067931', quantity: 120, received: 100, amount: 3480, currency: 'EUR', matched: false, reason: 'the invoice asks for 120 pieces, 100 were received' } };
  const apInv = no => { if (APINV[no]) return Object.assign({ supplierInvoice: no }, APINV[no]); const v = JWB.INV.find(q => q.supplierInvoice === no); if (!v) return null; const c = JWB.contextOf(v); const free = JWB.st().released.some(r => r.supplierInvoice === no); const b = JWB.blockReason(c); return { supplierInvoice: no, supplierName: v.supplierName, companyCode: v.companyCode, purchaseOrder: v.purchaseOrder, quantity: v.quantity, received: c.goodsReceipts.reduce((s, g) => s + g.quantity, 0), amount: c.amount, currency: c.currency, matched: free, reason: free ? '' : b.explanation.replace(/\.$/, '').replace(/^The /, 'the ') }; };
  const apNos = () => [...Object.keys(APINV), ...JWB.INV.map(v => v.supplierInvoice)];
  const ap = {
    run: t => {
      const s = bare(t); const no = (/\b(51\d{8})\b/.exec(s) || [])[1]; const ext = liveExt(t); const tax = (ext.mcp || []).some(q => /tax/i.test(q));
      if (/\btax|\bvat\b/i.test(s) && !(no && /process|match/i.test(s))) return tax ? { md: 'A supplier in another country normally must **not** charge your domestic VAT; the reverse charge applies.\n\n- `validate-tax`: **WARNING**, a foreign supplier charged the domestic rate of 19 %\n- My recommendation: allow the invoice with a warning and ask the supplier for a corrected one', tools: ['validate-tax', 'lookup-tax-rate'], data: {} } : { md: 'I match invoices with purchase orders and goods receipts. I have no tool for tax checks.', data: {} };
      if (!no && /\b(list|which|show|open|unmatched|blocked|all)\b/i.test(s)) { const l = apNos().map(apInv).filter(v => !/unmatched|blocked|not matched/i.test(s) || !v.matched); return { md: `${T(['Supplier Invoice', 'Supplier', 'Amount', 'Result'], l.map(v => [v.supplierInvoice, v.supplierName, money(v.amount, v.currency), v.matched ? 'Matched' : 'Not matched']))}`, tools: ['get_invoices'], data: { invoices: l.map(v => ({ supplierInvoice: v.supplierInvoice, matched: v.matched })) } }; }
      if (!no) return { md: `I match supplier invoices with purchase orders and goods receipts (2-way, 3-way and ERS) and post them when everything fits.\n\n**Try:** \`Process invoice 5100000456\``, btn: ['Which invoices are not matched?'], data: {} };
      const v = apInv(no); if (!v) return { md: `I can't find the supplier invoice **${no}**. These invoices are open: ${apNos().join(', ')}.`, tools: ['get_invoice'], data: { invoice: null } };
      return { md: v.matched ? `Invoice **${no}** of ${v.supplierName} is matched (3-way: purchase order ${v.purchaseOrder}${v.goodsReceipt ? `, goods receipt ${v.goodsReceipt}` : ''}) and posted without a manual step.` : `Invoice **${no}** of ${v.supplierName} could **not** be matched with purchase order ${v.purchaseOrder}: ${v.reason}.`, tools: ['get_invoice', 'match_invoice', ...(v.matched ? ['post_invoice'] : [])], data: { invoice: v } };
    },
  };

  /* ---------- the other agents of the catalog ---------- */
  const says = (t, re) => re.test(bare(t)) && !/\bwhat (?:can|do) you\b|who are you|\bhelp me\b.{0,3}$/i.test(t.text);
  const TRY = { 'Accounting Accruals Agent': ['Which accruals are open?'], 'Analytical Business Insights Agent': ['Show the key figures', 'How did the DSO change?'], 'Asset Accounting Anomaly Detection Agent': ['Check the fixed assets of company code 1010'], 'FI Consistency Agent': ['Compare the ledgers of company code 1010'], 'Customer Service Case Agent': ['Where is order SO-104930?', 'The coffee grinder arrived broken'], 'Financial Closing Assistant': ['Create Journal Entry Proposal from File', 'Which accruals are open?', 'Which closing tasks should I work on next?', 'Show the DSO'] };
  const intro = name => { const a = JWD.AGENTS.find(q => q.name === name) || {}; const l = TRY[name]; return { md: `I am the **${name}**. ${a.desc || ''}${l ? `\n\n**Try asking**\n${list(l.map(q => `“${q}”`))}` : ''}`.trim(), data: {} }; };
  const fromProfile = key => ({ run: t => { const s = bare(t); const a = says(t, /./) && JWD.P[key].answer(s.toLowerCase(), s, t.mem = t.mem || {}); return a ? { md: a[0], tools: a[1], data: {} } : { md: `${intro(t.agent).md}\n\n**Try asking**\n${list(JWD.P[key].prompts.map(q => `“${q}”`))}`, data: {} }; } });
  const ACCR = [['4500004450', 'Cloud migration, January', '65300000', 12400], ['4500004451', 'Freight, trade fair', '61060000', 1200], ['4500004457', 'Cleaning service', '52541000', 860]];
  const AG = {
    'Journal Entry Agent': je, 'AP Invoice Agent': ap, 'Supplier Disruption Response Agent': fromProfile('sdis'), 'Performance Goals Recommendations Agent': fromProfile('goals'),
    'Accounting Accruals Agent': { run: t => (says(t, /accru|propos|post|open/i) ? { md: `These services were received but not invoiced. I propose an accrual for each of them.\n\n${T(['Purchase Order', 'Text', 'G/L Account', 'Accrual'], ACCR.map(r => [r[0], r[1], `${r[2]} ${JWB.ACC[r[2]] || ''}`, money(r[3])]))}\n\nTotal: **${money(ACCR.reduce((s, r) => s + r[3], 0))}**. Review the proposals before you post them.`, tools: ['get_open_service_entries', 'propose_accruals'], data: { accruals: ACCR.map(r => ({ purchaseOrder: r[0], glAccount: r[2], amount: r[3] })) } } : intro(t.agent)) },
    'Analytical Business Insights Agent': { run: t => (says(t, /dso|dpo|kpi|key figure|revenue|margin|metric|insight|cash/i) ? { md: `**Key figures, company code 1010, last closed period**\n\n${T(['Key Figure', 'Value', 'Previous Period'], [['Revenue', '4.82 million EUR', '4.61 million EUR'], ['Gross margin', '31.4 %', '32.0 %'], ['Days sales outstanding (DSO)', '41 days', '38 days'], ['Days payable outstanding (DPO)', '33 days', '34 days']])}\n\nDSO went up by 3 days: customers pay later than in the period before.`, tools: ['get_key_figures'], data: { dso: 41, dpo: 33, grossMargin: 31.4 } } : intro(t.agent)) },
    'Asset Accounting Anomaly Detection Agent': { run: t => (says(t, /asset|anomal|unusual|depreciat|check/i) ? { md: `I checked 214 fixed assets of company code 1010. 2 of them look unusual.\n\n${T(['Asset', 'Finding'], [['100000417 Forklift', 'Useful life of 1 year; similar assets have 8 years'], ['100000452 Server rack', 'Two acquisitions of 7,400.00 EUR on the same day']])}`, tools: ['get_fixed_assets', 'detect_anomalies'], data: { checked: 214, findings: ['100000417', '100000452'] } } : intro(t.agent)) },
    'FI Consistency Agent': { run: t => (says(t, /check|consisten|differ|ledger|reconcil/i) ? { md: `**General ledger and subledgers, company code 1010**\n\n${T(['Comparison', 'Difference'], [['Receivables', money(0)], ['Payables', money(384)], ['Fixed assets', money(0)]])}\n\nThe difference in payables comes from invoice 5105600118, which is blocked for payment.`, tools: ['compare_ledgers'], data: { receivables: 0, payables: 384, assets: 0 } } : intro(t.agent)) },
    'Customer Service Case Agent': { run: t => { const o = JWB.order((/SO-?\d{6}/i.exec(t.text) || [])[0]); if (o) return { md: `**${o.salesOrder}** for ${o.customerName}: ${plural(o.quantity, 'piece')} ${o.item}, ${money(o.totalAmount, o.currency)}, ${o.deliveryStatus.toLowerCase()}, ${o.deliveryStatus === 'Delivered' ? 'on' : 'planned for'} ${o.deliveryDate}.`, tools: ['get_sales_order'], data: { order: o } }; const c = says(t, /broken|defect|damaged|return|refund|money back/i) ? 'Returns' : says(t, /invoice|payment|charged/i) ? 'Billing' : says(t, /where is|late|deliver|arriv/i) ? 'Delivery' : says(t, /case|complain|help|problem/i) ? 'General' : ''; return c ? { md: `I classified this case as **${c}** and sent it to the ${c} queue.\n\n**Suggested answer**\n\nThank you for your message. We are sorry for the trouble. The ${c} team takes care of your case and answers within one working day.`, tools: ['classify_case', 'route_case'], data: { queue: c } } : intro(t.agent); } },
    'Financial Closing Assistant': { run: t => { const to = says(t, /accru/i) ? 'Accounting Accruals Agent' : says(t, /dso|dpo|kpi|revenue|margin|insight/i) ? 'Analytical Business Insights Agent' : ''; if (to) { const a = AG[to].run(Object.assign({}, t, { agent: to })); return Object.assign(a, { tools: [to, ...(a.tools || [])] }); } const a = says(t, /./) && JWD.P.fca.answer(bare(t).toLowerCase()); return a ? { md: a[0], tools: a[1], data: {} } : intro(t.agent); } },
  };
  // messages to start with
  const HINTS = { 'Journal Entry Agent': ['Create Journal Entry Proposal from File'], 'Accounting Accruals Agent': ['Propose accruals for the open purchase orders'], 'Analytical Business Insights Agent': ['Show the key figures of the last closed period'], 'Asset Accounting Anomaly Detection Agent': ['Check the fixed assets for unusual values'], 'FI Consistency Agent': ['Compare the general ledger with the subledgers'], 'Customer Service Case Agent': ['Where is the order SO-104823?', 'My laptop arrived damaged. I want my money back.'], 'Financial Closing Assistant': ['Create Journal Entry Proposal from File', 'Propose accruals for the open purchase orders'] };
  const prompts = name => HINTS[name] || (JWD.P[{ 'AP Invoice Agent': 'ap', 'Supplier Disruption Response Agent': 'sdis', 'Performance Goals Recommendations Agent': 'goals' }[name]] || { prompts: [] }).prompts;
  // the assistant hands journal entries over to the Journal Entry Agent
  const routeOf = (name, text) => (name === 'Financial Closing Assistant' && /journal entr/i.test(text) ? 'Journal Entry Agent' : name);

  /* ---------- runs ----------
     t: {id, agent, via, ext, extName, instr, ctx, user, text, table, act, entry, stage pre | agent | post | done, i, hook, log, out, t0, ms, depth, where} */
  const mem = new Map(); const places = () => st().convs.map(c => ({ msgs: c.msgs, box: () => c })).concat(st().solutions.flatMap(s => Object.entries(s.tries || {}).map(([k, msgs]) => ({ msgs, box: () => { s.dlg = s.dlg || {}; s.dlg[k] = s.dlg[k] || {}; return s.dlg[k]; } }))));
  const find = id => { for (const p of places()) { const m = (p.msgs || []).find(q => q.turn && q.turn.id === id); if (m) return { m, box: p.box() }; } return null; };
  const turnOf = id => { const w = mem.get(id); if (w) return w.t; const f = find(id); return f ? f.m.turn : null; };
  const boxOf = t => { const w = mem.get(t.id); if (w) return w.box; const f = find(t.id); return f ? f.box : {}; };
  const dlg = t => { const b = boxOf(t); b.dlg = b.dlg || {}; return b.dlg; };
  const plain = md => String(md || '').replace(/\*\*|`/g, '').replace(/^_(.*)_$/gm, '$1'); const asText = v => (typeof v === 'string' ? v : v === undefined || v === null ? '' : JSON.stringify(v));
  const KIND = { pre: 'pre-hook', post: 'post-hook' }; const busy = new Set(); const watchers = []; const touch = t => { save(); watchers.forEach(f => f(t)); };

  const go = t => {
    for (;;) {
      if (t.stage === 'done') return;
      if (t.stage === 'agent') { const o = (AG[t.agent] || { run: q => intro(q.agent) }).run(t, dlg(t)); o.md = obey(t.instr, o.md); t.out = o; t.stage = 'post'; t.i = 0; continue; }
      const h = hooksOf(t, t.stage)[t.i]; if (h) { call(t, h); return; } if (t.stage === 'post') { finish(t); return; }
      t.stage = 'agent'; if (!t.log.length) continue; if (!busy.has(t.id)) { busy.add(t.id); touch(t); setTimeout(() => { busy.delete(t.id); go(t); }, 700 * N.SPEED); } return;
    }
  };
  const call = (t, h) => {
    const x = { k: t.stage, name: h.name, wf: h.wf, fail: h.fail === 'CONTINUE' ? 'CONTINUE' : 'FAIL', to: Math.max(1, +h.to || 60), t0: Date.now(), st: 'running' }; if (h.stop === false) x.pass = true; t.log.push(x); t.hook = x; const s = JWF.sol(t.ext); const o = t.out || {};
    if (t.depth > 3) { x.run = 0; answered(t, { status: 500, body: { message: 'The hook calls the same agent again and again' } }); return; }
    const r = JWF.start(s, h.wf, { body: JWW.hookBody({ hook: t.stage, agent: t.agent, contextId: t.ctx, user: t.user, text: t.text, entry: t.entry, data: t.data, response: t.stage === 'post' ? { text: plain(o.md), data: o.data || {} } : undefined }), by: t.agent, label: `${KIND[t.stage]} of ${t.agent}`, call: { k: 'hook', turn: t.id }, depth: t.depth + 1 });
    if (t.hook !== x) return; x.run = r.id; if (r.out) answered(t, r.out); else touch(t);
  };
  // the answer of the workflow behind a hook
  const answered = (t, o) => {
    const x = t.hook; if (!x) return; delete t.hook; x.ms = Date.now() - x.t0; const b = Array.isArray(o.body) ? o.body[0] || {} : N.isObj(o.body) ? o.body : {}; if (o.status >= 400) { failed(t, x, 'failed', `${b.node ? `${b.node}: ` : ''}${b.detail || b.message || `status ${o.status}`}`); return; } x.st = 'ok';
    if (x.k === 'pre') {
      if (b.shortCircuit === true && x.pass) x.note = 'The hook wanted to stop the agent, but canShortCircuit is false, so the agent went on.'; else if (b.shortCircuit === true) { x.st = 'stop'; t.out = { md: asText(b.message) || 'I stopped here, because a pre-hook ended this run.', html: b.html ? JWF.clean(asText(b.html)) : '', stop: true, data: {} }; finish(t); return; }
      if (x.note) { /* said above */ } else if (o.silent) x.note = 'The workflow ended without an answer, so the agent went on.'; else if (b.shortCircuit === undefined) x.note = 'The answer has no shortCircuit, so the agent went on.'; else if (typeof b.shortCircuit !== 'boolean') x.note = `shortCircuit is the text “${asText(b.shortCircuit)}”, not true or false, so the agent went on.`;
      if (N.isObj(b.input) && typeof b.input.text === 'string') { if (t.asked === undefined) t.asked = t.text; t.text = b.input.text; x.note = 'The hook changed the message for the agent.'; }
    } else if (!o.silent) { const said = asText(b.message).trim(); if (said && said !== plain(t.out.md).trim()) { t.out.md = said; x.note = 'The hook changed the answer.'; } if (b.html) { t.out.html = (t.out.html || '') + JWF.clean(asText(b.html)); x.note = 'The hook added a report to the answer.'; } } else x.note = 'The workflow ended without an answer. The answer of the agent stays as it is.';
    t.i++; go(t);
  };
  const failed = (t, x, how, why) => {
    delete t.hook; x.ms = Date.now() - x.t0; x.st = how; x.why = why; if (x.fail === 'CONTINUE') { t.i++; go(t); return; } const what = how === 'timeout' ? `did not answer within ${secs(x.to)}` : `failed (${why})`;
    t.out = { md: x.k === 'pre' ? `I can't go on: the pre-hook **${x.name}** ${what}. I did not start, so nothing was created or changed.` : `I can't show my answer: the post-hook **${x.name}** ${what}. What I did before stays as it is.`, fail: true, data: {} }; finish(t);
  };
  // the beginning and the end of a long answer, for the practice checks: instructions often ask for a sentence at the end
  const ends = md => { const q = String(md || ''); return q.length > 700 ? `${q.slice(0, 400)} … ${q.slice(-280)}` : q; };
  const finish = t => {
    t.stage = 'done'; t.ms = Date.now() - t.t0; const o = t.out || {}; const f = find(t.id); delete t.table; if (f) show(f.m, t);
    emit('jw-agent', { agent: t.agent, ext: t.extName || '', text: String(t.text || '').slice(0, 200), result: o.fail ? 'failed' : o.stop ? 'stopped' : 'ok', act: o.act || (t.act || {}).k || '', no: o.no || '', total: t.entry ? t.entry.totalAmount : 0, header: t.entry ? t.entry.headerText : '', hooks: t.log.map(x => `${x.k}:${x.wf}:${x.st}`), secs: Math.round(t.ms / 1000), reply: ends(o.md), html: !!o.html, where: (t.where || {}).k || 'flow' });
    const w = mem.get(t.id); if (w) { mem.delete(t.id); w.ok({ text: o.md, data: o.data || {}, stop: !!o.stop, fail: !!o.fail }); } touch(t);
  };
  // the finished answer in the message
  const show = (m, t) => { const o = t.out || {}; const reply = /reply \*\*(.{2,40}?)\*\*/i.exec(o.md || ''); Object.assign(m, { md: o.md, html: o.html || '', btn: o.btn || (reply ? [reply[1]] : null), up: !!o.up, to: o.link || null, src: { agent: t.agent, ext: t.extName || '', steps: steps(t) } }); if (t.where && t.where.k === 'try') { m.th = Math.max(1, Math.round(t.ms / 1000)); emit('jw-try', { sol: t.where.sol, prof: t.where.prof, text: String(t.text).slice(0, 300), tools: o.tools || [], reply: String(o.md || '').slice(0, 600), live: true }); } };
  const ST = { ok: 'passed', stop: 'stopped the agent', failed: 'failed', timeout: 'no answer in time', running: 'running' };
  const steps = t => { const hk = k => t.log.filter(x => x.k === k).map(x => ({ t: `${k === 'pre' ? 'Pre-hook' : 'Post-hook'} ${x.name}: ${x.k === 'post' && x.st === 'ok' ? 'done' : ST[x.st]}`, ms: x.ms, st: x.st, more: x.why || x.note || '' })); const o = t.out || {}; return ['Understand request', ...(t.via ? [`Route to ${t.via}`] : []), `Route to agent ${t.agent} (A2A)`, ...hk('pre'), ...(o.stop || (o.fail && !t.log.some(x => x.k === 'post')) ? [] : [...(t.instr ? [{ t: `Instruction of the extension ${t.extName}`, more: String(t.instr).slice(0, 220) }] : []), ...(o.tools || []).map(q => `Tool: ${q}`), ...hk('post')]), 'Compose answer']; };

  // answers of workflows, time limits, and runs that were cut off by a reload
  JWF.on.push((type, r) => { if (type !== 'answer' || !r.call || r.call.k !== 'hook') return; const t = turnOf(r.call.turn); if (t && t.hook && (t.hook.run === r.id || t.hook.run === undefined)) answered(t, r.out); });
  JWF.on.push((type, x) => { if (type !== 'wait' && type !== 'task' && type !== 'step') return; const t = type === 'task' ? null : x.call && x.call.k === 'hook' && turnOf(x.call.turn); if (t && type === 'wait') touch(t); });
  const active = () => [...[...mem.values()].map(w => w.t), ...places().flatMap(p => (p.msgs || []).filter(m => m.turn && m.turn.stage !== 'done').map(m => m.turn))];
  JWF.watch.push(ms => active().forEach(t => {
    const x = t.hook; if (x && ms - x.t0 > x.to * 1000) { failed(t, x, 'timeout', ''); return; } if (!x && !busy.has(t.id)) { go(t); return; } if (x && x.run) { const r = JWF.rec(x.run); if (!r) failed(t, x, 'failed', 'the run is gone'); else if (r.out) answered(t, r.out); }
  }));

  /* ---------- who asks ---------- */
  const make = (agent, text, o) => { const name = routeOf(agent, text); const s = o.sol || extOf(name); return Object.assign({ id: uid('tn'), agent: name, via: name === agent ? '' : agent, ext: s ? s.id : '', extName: s ? s.name : '', instr: s && s.live ? s.live.ext.instr || '' : '', ctx: o.ctx || guid(), user: S.me.email, text, stage: 'pre', i: 0, log: [], t0: Date.now(), depth: o.depth || 0 }, o.more); };
  // a message to an agent; every document of a file gets a run of its own
  const say = (agent, text, msgs, box, where, more) => {
    box.dlg = box.dlg || {}; box.ctx = box.ctx || guid(); const name = routeOf(agent, text); const probe = Object.assign({ agent: name, text }, more); const act = AG[name] && AG[name].plan ? AG[name].plan(probe, box.dlg) : null; const docs = act && act.k === 'create' ? act.entries : [null];
    const turns = docs.map((entry, i) => { const t = make(agent, text, { ctx: box.ctx, sol: where.ext, more: Object.assign({ where: { k: where.k, sol: where.sol, prof: where.prof }, act: act ? { k: act.k } : null, entry, doc: docs.length > 1 ? `${i + 1} of ${docs.length}` : '' }, more) }); msgs.push({ r: 'a', t: '', md: '', turn: t, src: { agent: t.agent, steps: [] } }); return t; });
    JWF.wake(); turns.forEach(go); return turns;
  };
  // which standard agent a message in Joule is for; '' when it is for nobody here
  const names = () => JWD.AGENTS.map(a => a.name).sort((a, b) => b.length - a.length);
  const agentOf = (text, c) => {
    const s = String(text || '').toLowerCase(); const hit = names().find(n => s.includes(n.toLowerCase())); if (hit) return hit; if (/@financial closing\b/.test(s)) return 'Financial Closing Assistant'; const last = (c.dlg || {}).agent; const q = (c.dlg || {}).je || {};
    if (last === 'Journal Entry Agent' && (YES.test(text) || FREE.test(text) || /\bmapping\b|\bproposals?\b|\bjournal entr/i.test(text) || (/\breject|\bcancel/i.test(text) && q.step))) return last; if (/\binvoice\b.*\b51\d{8}\b/.test(s)) return 'AP Invoice Agent'; return '';
  };
  const NAMED = /\[attached: ([^\]]+\.(?:xlsx|xls|csv))\]/i;
  // a message of a conversation: true when a standard agent takes it. table: the columns and rows of an uploaded file
  const route = (c, text, table) => {
    c.dlg = c.dlg || {}; const more = {}; let name = agentOf(text, c); const m = NAMED.exec(text);
    if (table && (name || c.dlg.agent)) { name = 'Journal Entry Agent'; if (table.error) more.err = table.error; else more.table = table; } else if (m && c.dlg.agent === 'Journal Entry Agent') { name = c.dlg.agent; if (/agent_lab_journal_entry/i.test(m[1])) more.table = JSON.parse(JSON.stringify(Object.assign({}, SAMPLE, { file: m[1] }))); else more.err = `Please upload **${m[1]}** with **Select your files**, so that I can read it.`; }
    if (!name) return false; say(name, text, c.msgs, c, { k: 'conv' }, more); c.dlg.agent = routeOf(name, text); return true;
  };
  // the page "Try now" of a deployed extension
  const attempt = (s, key, text, table) => { s.tries[key] = s.tries[key] || []; s.dlg = s.dlg || {}; s.dlg[key] = s.dlg[key] || {}; const more = table ? (table.error ? { err: table.error } : { table }) : {}; const m = NAMED.exec(text); if (m && !table && /agent_lab_journal_entry/i.test(m[1])) more.table = JSON.parse(JSON.stringify(SAMPLE)); return say(s.base, text, s.tries[key], s.dlg[key], { k: 'try', sol: s.name, prof: s.prof, ext: s }, more); };
  // the SAP Agent node of a workflow: waits for the answer. o: {env, session, context, file}
  const ask = async (name, text, o = {}, x) => {
    const own = st().solutions.find(s => s.status === 'Deployed' && s.assets.some(a => a.kind === 'AI Agent' && a.name === name)); const a = JWD.AGENTS.find(q => q.name === name); if (!own && !a) return N.fail(`The agent “${name}” is not available`, 'Choose an agent from the list. Your own agents appear after their deployment.');
    const depth = (o.env || {}).depth || 0; const key = o.session || o.context || ''; const ctx = st().ctx = st().ctx || {}; const box = key ? (ctx[key] = ctx[key] || { at: now(), dlg: {} }) : { dlg: {} }; Object.keys(ctx).sort((p, q) => ctx[q].at.localeCompare(ctx[p].at)).slice(20).forEach(k => { delete ctx[k]; });
    if (own) { const r = await JWR.ask(own, text, { live: true, mem: box.mem = box.mem || {}, where: 'flow' }); save(); return { text: r.md }; }
    const more = { where: { k: 'flow' } }; if (o.file && o.file.data) { const f = await readFile(/sheet|excel/.test(o.file.mime || '') ? 'attachment.xlsx' : 'attachment.csv', N.fileBytes(o.file)); if (f.error) more.err = f.error; else more.table = f; }
    const agent = routeOf(name, text); const probe = Object.assign({ agent, text }, more); const act = AG[agent] && AG[agent].plan ? AG[agent].plan(probe, box.dlg) : null; const t = make(name, text, { ctx: key || guid(), depth, more: Object.assign(more, { act: act ? { k: act.k } : null, entry: act && act.entries ? act.entries[0] : null }) }); JWF.wake();
    const r = await new Promise(ok => { mem.set(t.id, { t, box, ok }); go(t); }); if (r.fail && x && x.fail) x.fail(plain(r.text), ''); return r;
  };

  /* ---------- a run that is not finished yet, and the hooks that took part ---------- */
  const line = (icon, cls, text, more) => `<div class="jwc-st ${cls}"><ui5-icon name="${icon}"></ui5-icon><span>${text}</span>${more ? `<span class="jwc-ms">${more}</span>` : ''}</div>`;
  const time = ms => (ms === undefined ? '' : ms < 1000 ? `${ms} ms` : ms < 60000 ? `${fmtNum(ms / 1000, 1)} s` : `${Math.floor(ms / 60000)} min ${Math.round(ms % 60000 / 1000)} s`);
  const LOOK = { ok: ['sys-enter-2', 'ok'], stop: ['stop', 'warn'], failed: ['error', 'bad'], timeout: ['pending', 'bad'], running: ['refresh', 'run'] };
  const hookLine = x => line(LOOK[x.st][0], LOOK[x.st][1], `${x.k === 'pre' ? 'Pre-hook' : 'Post-hook'} <b>${esc(x.name)}</b> ${x.st === 'running' ? 'is running' : x.st === 'ok' ? (x.k === 'pre' ? 'let the agent go on' : 'is done') : ST[x.st]}${x.why ? `: ${esc(x.why)}` : ''}${x.note ? `. ${esc(x.note)}` : ''}`, time(x.ms));
  const waitsFor = t => { const r = t.hook && t.hook.run ? JWF.rec(t.hook.run) : null; return (r && r.ex && JWF.tasks().find(q => q.ex === r.ex.id && q.status === 'READY')) || null; };
  const view = t => {
    const k = waitsFor(t); const x = t.hook; const who = k ? [...k.users, ...k.groups].map(q => `<b>${esc(q)}</b>`).join(', ') : '';
    return `<div class="jwc-run">${line('da', 'ok', `${t.via ? `${esc(t.via)} › ` : ''}${esc(t.agent)}${t.doc ? ` · document ${esc(t.doc)}` : ''}`)}${t.log.map(hookLine).join('')}${!x ? line('refresh', 'run', 'The agent works on your request') : ''}</div>${k ? `<div class="jwc-wait"><ui5-icon name="pending"></ui5-icon><div><b>Waiting for an approval</b><p>The task “${esc(k.subject)}” is with ${who}. The agent goes on after the decision.</p><div class="jwc-waitf"><ui5-button design="Emphasized" class="jwcTask" data-cb="${cb(() => JWF.openTask(k.id))}">Open Task</ui5-button><span class="jw-small">Time limit of the hook: ${esc(secs(x.to))}, <span class="jwc-left" data-until="${x.t0 + x.to * 1000}">${left(x.t0 + x.to * 1000)}</span> left</span></div></div></div>` : ''}`;
  };
  const pending = name => `<div class="jwc-run">${line('da', 'ok', esc(name))}${line('refresh', 'run', 'The agent works on your request')}</div>`;
  const left = until => { const s = Math.max(0, Math.round((until - Date.now()) / 1000)); const p = n => String(n).padStart(2, '0'); return s >= 3600 ? `${Math.floor(s / 3600)}:${p(Math.floor(s % 3600 / 60))}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}`; };
  JWF.watch.push(() => $$('.jwc-left').forEach(e => { e.textContent = left(+e.dataset.until); }));
  // people in Joule do not see the hooks; learners do
  const hookBox = t => (t && t.log.length ? `<details class="jwc-hooks"><summary>${plural(t.log.length, 'hook')} of the extension “${esc(t.extName)}” took part</summary>${t.log.map(hookLine).join('')}</details>` : '');

  return { prompts, view, line, pending, hookBox, waitsFor, time, extOf, obey, limitIn, FIELDS, LABEL, PART, mapping, documents, missing, checks, readFile, SAMPLE, AG, apInv, apNos, route, attempt, ask, agentOf, turnOf, find, active, watchers, steps, secs, go, ST };
})();
