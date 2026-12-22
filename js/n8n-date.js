'use strict';
/* n8n in the practice Joule Studio, part 2: what expressions and the Code node can call besides plain JavaScript.
   DateTime, Duration and Interval work like the Luxon classes that n8n uses; the helper functions on text, numbers, lists,
   objects and dates exist only while an expression runs; $jmespath understands the common part of JMESPath. */
(function () {
  const N = window.N8N; const own = N.own; const isObj = N.isObj; const fail = N.fail;
  const pad = (n, l = 2) => String(Math.abs(n)).padStart(l, '0');

  /* ---------- time zones ---------- */
  N.zone = 'UTC'; // time zone of a workflow without a setting of its own
  const fmts = {};
  const partsIn = (ts, tz) => { const f = fmts[tz] = fmts[tz] || new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); const o = {}; f.formatToParts(new Date(ts)).forEach(p => { if (p.type !== 'literal') o[p.type] = +p.value; }); return o; };
  const zoneOf = z => {
    if (z === undefined || z === null || z === '' || /^(default|local|system)$/i.test(z)) return N.zone; if (typeof z === 'number') return z ? `UTC${z < 0 ? '-' : '+'}${Math.floor(Math.abs(z) / 60)}${z % 60 ? ':' + pad(z % 60) : ''}` : 'UTC';
    if (/^(utc|gmt|z|etc\/utc)$/i.test(z)) return 'UTC'; const m = /^(?:utc|gmt)?([+-])(\d{1,2})(?::?(\d\d))?$/i.exec(String(z)); if (m) return +m[2] || +m[3] ? `UTC${m[1]}${+m[2]}${m[3] && +m[3] ? ':' + m[3] : ''}` : 'UTC';
    try { partsIn(0, z); return z; } catch (e) { return null; }
  };
  const offset = (zone, ts) => { if (zone === 'UTC') return 0; const m = /^UTC([+-])(\d+)(?::(\d\d))?$/.exec(zone); if (m) return (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +(m[3] || 0)); const p = partsIn(ts, zone); return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ts / 1000) * 1000) / 6e4); };
  const stamp = (c, zone) => { const u = Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute, c.second, c.millisecond); let o = offset(zone, u); const ts = u - o * 6e4; const o2 = offset(zone, ts); if (o2 !== o) o = o2; return u - o * 6e4; };

  /* ---------- units ---------- */
  const UNITS = ['years', 'quarters', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds', 'milliseconds'];
  const SHORT = { y: 'years', yr: 'years', q: 'quarters', mo: 'months', w: 'weeks', wk: 'weeks', d: 'days', h: 'hours', hr: 'hours', m: 'minutes', min: 'minutes', s: 'seconds', sec: 'seconds', ms: 'milliseconds' };
  const unit = u => { const t = String(u || '').toLowerCase(); const v = SHORT[t] || (t.endsWith('s') ? t : t + 's'); if (!UNITS.includes(v)) fail(`${u} is not a unit of time`, 'Use years, quarters, months, weeks, days, hours, minutes, seconds or milliseconds.'); return v; };
  const MS = { weeks: 6048e5, days: 864e5, hours: 36e5, minutes: 6e4, seconds: 1e3, milliseconds: 1 }; const ABOUT = Object.assign({ years: 31557600000, quarters: 7889400000, months: 2629800000 }, MS);
  const durObj = (a, u) => { if (a instanceof Duration) return a.values; if (typeof a === 'number' || (typeof a === 'string' && a !== '' && !isNaN(a))) return { [unit(u || 'milliseconds')]: +a }; if (!isObj(a)) return fail('This is not a duration', 'Use an object such as {days: 7}, or a number and a unit.'); const o = {}; Object.entries(a).forEach(([k, v]) => { o[unit(k)] = +v; }); return o; };
  const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();

  class Duration {
    constructor(v) { this.values = v; }
    static fromObject(o) { return new Duration(durObj(o)); }
    static fromMillis(ms) { return new Duration({ milliseconds: ms }); }
    static fromISO(t) { const m = /^(-)?P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(String(t)); if (!m) return fail('This is not an ISO duration', 'Example: P3DT12H30M'); const s = m[1] ? -1 : 1; const o = {}; ['years', 'months', 'weeks', 'days', 'hours', 'minutes', 'seconds'].forEach((u, i) => { if (m[i + 2]) o[u] = s * +m[i + 2]; }); return new Duration(o); }
    toMillis() { return Object.entries(this.values).reduce((a, [u, v]) => a + v * ABOUT[u], 0); }
    valueOf() { return this.toMillis(); }
    as(u) { return this.toMillis() / ABOUT[unit(u)]; }
    shiftTo(...us) { let ms = this.toMillis(); const o = {}; const l = us.flat().map(unit).sort((a, b) => UNITS.indexOf(a) - UNITS.indexOf(b)); l.forEach((u, i) => { const v = ms / ABOUT[u]; const n = i === l.length - 1 ? v : Math.trunc(v); o[u] = n; ms -= n * ABOUT[u]; }); return new Duration(o); }
    normalize() { return this.shiftTo(...Object.keys(this.values)); }
    plus(a, u) { const b = durObj(a, u); const o = Object.assign({}, this.values); Object.entries(b).forEach(([k, v]) => { o[k] = (o[k] || 0) + v; }); return new Duration(o); }
    minus(a, u) { const b = durObj(a, u); return this.plus(Object.fromEntries(Object.entries(b).map(([k, v]) => [k, -v]))); }
    negate() { return new Duration(Object.fromEntries(Object.entries(this.values).map(([k, v]) => [k, -v]))); }
    get(u) { return this.values[unit(u)] || 0; }
    toObject() { return Object.assign({}, this.values); }
    toISO() { const v = this.values; const d = ['years', 'months', 'weeks', 'days'].map((u, i) => { const n = (v[u] || 0) + (u === 'months' ? (v.quarters || 0) * 3 : 0); return n ? n + 'YMWD'[i] : ''; }).join(''); const s = (v.seconds || 0) + (v.milliseconds || 0) / 1000; const t = [[v.hours, 'H'], [v.minutes, 'M'], [s, 'S']].map(([n, c]) => (n ? +(+n).toFixed(3) + c : '')).join(''); return d || t ? `P${d}${t ? 'T' + t : ''}` : 'PT0S'; }
    toJSON() { return this.toISO(); }
    toString() { return this.toISO(); }
    toFormat(f) { const l = [['y', 'years'], ['M', 'months'], ['w', 'weeks'], ['d', 'days'], ['h', 'hours'], ['m', 'minutes'], ['s', 'seconds'], ['S', 'milliseconds']]; const us = l.filter(([c]) => f.includes(c)).map(x => x[1]); const o = this.shiftTo(...(us.length ? us : ['milliseconds'])).values; return f.replace(/([yMwdhmsS])\1*/g, (m, c) => pad(Math.floor(o[l.find(x => x[0] === c)[1]] || 0), m.length)); }
    toHuman() { return Object.entries(this.values).map(([u, v]) => `${+v.toFixed(3)} ${v === 1 ? u.slice(0, -1) : u}`).join(', '); }
    get isValid() { return true; }
  }
  UNITS.forEach(u => Object.defineProperty(Duration.prototype, u, { get() { return this.values[u] || 0; } }));

  /* ---------- DateTime ---------- */
  const SHAPES = { DATE_SHORT: { year: 'numeric', month: 'numeric', day: 'numeric' }, DATE_MED: { year: 'numeric', month: 'short', day: 'numeric' }, DATE_MED_WITH_WEEKDAY: { year: 'numeric', month: 'short', day: 'numeric', weekday: 'short' }, DATE_FULL: { year: 'numeric', month: 'long', day: 'numeric' }, DATE_HUGE: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' },
    TIME_SIMPLE: { hour: 'numeric', minute: '2-digit' }, TIME_WITH_SECONDS: { hour: 'numeric', minute: '2-digit', second: '2-digit' }, TIME_24_SIMPLE: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }, TIME_24_WITH_SECONDS: { hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' },
    DATETIME_SHORT: { year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }, DATETIME_MED: { year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }, DATETIME_FULL: { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' }, DATETIME_HUGE: { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long', hour: 'numeric', minute: '2-digit', timeZoneName: 'long' } };
  const MACRO = { D: 'DATE_SHORT', DD: 'DATE_MED', DDD: 'DATE_FULL', DDDD: 'DATE_HUGE', t: 'TIME_SIMPLE', tt: 'TIME_WITH_SECONDS', T: 'TIME_24_SIMPLE', TT: 'TIME_24_WITH_SECONDS', f: 'DATETIME_SHORT', ff: 'DATETIME_MED', fff: 'DATETIME_FULL', ffff: 'DATETIME_HUGE' };
  const hide = (o, k, v) => Object.defineProperty(o, k, { value: v, enumerable: false, writable: true });

  class DateTime {
    constructor(ts, zone, loc, bad) { this.ts = ts; hide(this, 'z', zone); hide(this, 'loc', loc || 'en-US'); hide(this, 'bad', bad || null); hide(this, 'memo', null); }
    static invalid(why) { return new DateTime(NaN, N.zone, 'en-US', why); }
    static now() { return new DateTime(Date.now(), N.zone); }
    static fromMillis(ms, o = {}) { const z = zoneOf(o.zone); return z === null ? DateTime.invalid('unsupported zone') : typeof ms !== 'number' || isNaN(ms) ? DateTime.invalid('invalid input') : new DateTime(ms, z, o.locale); }
    static fromSeconds(s, o) { return DateTime.fromMillis(s * 1000, o); }
    static fromJSDate(d, o) { return DateTime.fromMillis(d instanceof Date ? d.getTime() : NaN, o); }
    static fromObject(c, o = {}) { const z = zoneOf(o.zone); if (z === null) return DateTime.invalid('unsupported zone'); const n = DateTime.now().setZone(z).toObject(); const v = {}; Object.entries(c || {}).forEach(([k, x]) => { v[k.replace(/s$/, '')] = +x; }); const order = ['year', 'month', 'day', 'hour', 'minute', 'second', 'millisecond']; let given = false; const r = {}; order.forEach(u => { if (own(v, u)) { given = true; r[u] = v[u]; } else r[u] = given ? (u === 'month' || u === 'day' ? 1 : 0) : n[u]; }); if (!given) order.forEach(u => { r[u] = n[u]; }); if (r.month < 1 || r.month > 12 || r.day < 1 || r.day > dim(r.year, r.month) || r.hour > 24 || r.minute > 59 || r.second > 59) return DateTime.invalid('unit out of range'); return new DateTime(stamp(r, z), z, o.locale); }
    static local(...a) { const c = {}; ['year', 'month', 'day', 'hour', 'minute', 'second', 'millisecond'].forEach((u, i) => { if (typeof a[i] === 'number') c[u] = a[i]; }); return a.length ? DateTime.fromObject(c) : DateTime.now(); }
    static utc(...a) { const c = {}; ['year', 'month', 'day', 'hour', 'minute', 'second', 'millisecond'].forEach((u, i) => { if (typeof a[i] === 'number') c[u] = a[i]; }); return a.length ? DateTime.fromObject(c, { zone: 'UTC' }) : new DateTime(Date.now(), 'UTC'); }
    static fromISO(t, o = {}) {
      const s = String(t).trim(); const z = zoneOf(o.zone); if (z === null) return DateTime.invalid('unsupported zone'); let m;
      if ((m = /^(\d{4})-?W(\d\d)(?:-?(\d))?$/.exec(s))) { const j4 = new Date(Date.UTC(+m[1], 0, 4)); const mon = Date.UTC(+m[1], 0, 4) - ((j4.getUTCDay() || 7) - 1) * 864e5; const d = new Date(mon + ((+m[2] - 1) * 7 + (+(m[3] || 1) - 1)) * 864e5); return DateTime.fromObject({ year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }, o); }
      m = /^(\d{4})(?:-?(\d\d)(?:-?(\d\d))?)?(?:[T ](\d\d)(?::?(\d\d)(?::?(\d\d)(?:[.,](\d{1,9}))?)?)?)?\s*(Z|[+-]\d\d(?::?\d\d)?)?$/i.exec(s); if (!m) return DateTime.invalid('unparsable');
      const c = { year: +m[1], month: +(m[2] || 1), day: +(m[3] || 1), hour: +(m[4] || 0), minute: +(m[5] || 0), second: +(m[6] || 0), millisecond: m[7] ? Math.floor(+('0.' + m[7]) * 1000) : 0 }; if (c.month < 1 || c.month > 12 || c.day < 1 || c.day > dim(c.year, c.month) || c.hour > 24 || c.minute > 59 || c.second > 59) return DateTime.invalid('unit out of range');
      const from = m[8] ? zoneOf(m[8]) : z; return new DateTime(stamp(c, from), o.setZone && m[8] ? from : z, o.locale);
    }
    static fromSQL(t, o) { return DateTime.fromISO(String(t).trim().replace(' ', 'T'), o); }
    static fromFormat(t, f, o = {}) {
      const toks = tokens(f); const get = []; const months = l => Array.from({ length: 12 }, (x, i) => new Intl.DateTimeFormat('en-US', { month: l, timeZone: 'UTC' }).format(new Date(Date.UTC(2024, i, 1))));
      const R = { yyyy: ['\\d{4}', 'year'], yy: ['\\d{2}', 'year2'], y: ['\\d{1,4}', 'year'], MM: ['\\d{2}', 'month'], M: ['\\d{1,2}', 'month'], LL: ['\\d{2}', 'month'], L: ['\\d{1,2}', 'month'], MMM: ['[A-Za-z]{3}', 'monS'], MMMM: ['[A-Za-z]+', 'monL'], LLL: ['[A-Za-z]{3}', 'monS'], LLLL: ['[A-Za-z]+', 'monL'], dd: ['\\d{2}', 'day'], d: ['\\d{1,2}', 'day'], HH: ['\\d{2}', 'hour'], H: ['\\d{1,2}', 'hour'], hh: ['\\d{2}', 'h12'], h: ['\\d{1,2}', 'h12'], mm: ['\\d{2}', 'minute'], m: ['\\d{1,2}', 'minute'], ss: ['\\d{2}', 'second'], s: ['\\d{1,2}', 'second'], SSS: ['\\d{3}', 'millisecond'], S: ['\\d{1,3}', 'millisecond'], a: ['[AaPp]\\.?[Mm]\\.?', 'ap'], Z: ['[+-]\\d{1,2}(?::?\\d\\d)?', 'off'], ZZ: ['[+-]\\d\\d:\\d\\d', 'off'], ZZZ: ['[+-]\\d{4}', 'off'], z: ['[A-Za-z_]+(?:/[A-Za-z_]+)*', 'tz'], EEE: ['[A-Za-z]{3}', ''], EEEE: ['[A-Za-z]+', ''], ccc: ['[A-Za-z]{3}', ''], cccc: ['[A-Za-z]+', ''], X: ['-?\\d+(?:\\.\\d+)?', 'X'], x: ['-?\\d+', 'x'] };
      let re = ''; for (const k of toks) { if (k.lit !== undefined) re += k.lit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s'); else { const r = R[k.t]; if (!r) return DateTime.invalid('unknown token ' + k.t); re += `(${r[0]})`; get.push(r[1]); } }
      const m = new RegExp(`^${re}$`, 'i').exec(String(t).trim()); if (!m) return DateTime.invalid('unparsable'); const v = {}; get.forEach((g, i) => { if (g) v[g] = m[i + 1]; });
      if (v.X) return DateTime.fromMillis(+v.X * 1000, o); if (v.x) return DateTime.fromMillis(+v.x, o); const c = {}; ['year', 'month', 'day', 'hour', 'minute', 'second', 'millisecond'].forEach(u => { if (v[u] !== undefined) c[u] = +v[u]; });
      if (v.year2) c.year = +v.year2 + (+v.year2 > 60 ? 1900 : 2000); const mi = v.monS ? months('short').findIndex(x => x.toLowerCase() === v.monS.toLowerCase()) : v.monL ? months('long').findIndex(x => x.toLowerCase() === v.monL.toLowerCase()) : null; if (mi === -1) return DateTime.invalid('unparsable'); if (mi !== null) c.month = mi + 1;
      if (v.h12) c.hour = (+v.h12 % 12) + (/^p/i.test(v.ap || '') ? 12 : 0); const z = v.off || v.tz || o.zone; const r = DateTime.fromObject(c, Object.assign({}, o, { zone: z })); return r.isValid && (v.off || v.tz) && !o.setZone ? r.setZone(o.zone) : r;
    }
    static isDateTime(d) { return d instanceof DateTime; }
    static max(...a) { return a.reduce((x, y) => (y.ts > x.ts ? y : x)); }
    static min(...a) { return a.reduce((x, y) => (y.ts < x.ts ? y : x)); }
    get c() { if (this.memo) return this.memo; const d = new Date(this.ts + offset(this.z, this.ts) * 6e4); return (this.memo = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), millisecond: d.getUTCMilliseconds(), wd: d.getUTCDay() || 7 }); }
    get isValid() { return !isNaN(this.ts); }
    get invalidReason() { return this.bad; }
    get year() { return this.c.year; } get month() { return this.c.month; } get day() { return this.c.day; } get hour() { return this.c.hour; } get minute() { return this.c.minute; } get second() { return this.c.second; } get millisecond() { return this.c.millisecond; }
    get weekday() { return this.c.wd; } get quarter() { return Math.ceil(this.c.month / 3); } get ordinal() { return Math.round((Date.UTC(this.year, this.month - 1, this.day) - Date.UTC(this.year, 0, 1)) / 864e5) + 1; }
    get weekNumber() { return this.isoWeek[1]; } get weekYear() { return this.isoWeek[0]; }
    get isoWeek() { const d = Date.UTC(this.year, this.month - 1, this.day) + (4 - this.weekday) * 864e5; const y = new Date(d).getUTCFullYear(); return [y, Math.floor((d - Date.UTC(y, 0, 1)) / 6048e5) + 1]; }
    get daysInMonth() { return dim(this.year, this.month); } get isInLeapYear() { return dim(this.year, 2) === 29; } get daysInYear() { return this.isInLeapYear ? 366 : 365; }
    get zoneName() { return this.z; } get zone() { return { name: this.z }; } get offset() { return offset(this.z, this.ts); } get locale() { return this.loc; }
    get isInDST() { const y = this.year; const a = offset(this.z, Date.UTC(y, 0, 1)); const b = offset(this.z, Date.UTC(y, 6, 1)); return a !== b && this.offset === Math.max(a, b); }
    get monthLong() { return this.intl({ month: 'long' }); } get monthShort() { return this.intl({ month: 'short' }); } get weekdayLong() { return this.intl({ weekday: 'long' }); } get weekdayShort() { return this.intl({ weekday: 'short' }); }
    intl(o) { const m = /^UTC[+-]/.test(this.z); return new Intl.DateTimeFormat(this.loc, Object.assign({}, o, { timeZone: m ? 'UTC' : this.z })).format(new Date(this.ts + (m ? this.offset * 6e4 : 0))).replace(/\u202f/g, ' '); }
    make(c) { return new DateTime(stamp(c, this.z), this.z, this.loc); }
    plus(a, u) { const d = durObj(a, u); if (!this.isValid) return this; const c = Object.assign({}, this.c); const mon = (d.years || 0) * 12 + (d.quarters || 0) * 3 + (d.months || 0); if (mon) { const t = c.year * 12 + c.month - 1 + Math.trunc(mon); c.year = Math.floor(t / 12); c.month = t - c.year * 12 + 1; c.day = Math.min(c.day, dim(c.year, c.month)); } const days = (d.weeks || 0) * 7 + (d.days || 0); const ms = (d.hours || 0) * 36e5 + (d.minutes || 0) * 6e4 + (d.seconds || 0) * 1e3 + (d.milliseconds || 0); let ts = this.ts; if (mon || days) { const x = new Date(Date.UTC(c.year, c.month - 1, c.day) + Math.trunc(days) * 864e5); Object.assign(c, { year: x.getUTCFullYear(), month: x.getUTCMonth() + 1, day: x.getUTCDate() }); ts = stamp(c, this.z) + (days % 1) * 864e5; } return new DateTime(ts + ms, this.z, this.loc); }
    minus(a, u) { const d = durObj(a, u); return this.plus(Object.fromEntries(Object.entries(d).map(([k, v]) => [k, -v]))); }
    set(a, v) { const o = isObj(a) ? a : { [a]: v }; const c = Object.assign({}, this.c); let week = null; Object.entries(o).forEach(([k, x]) => { const u = String(k).replace(/s$/, ''); if (['weekday', 'weekNumber', 'weekYear'].includes(u)) (week = week || {})[u] = +x; else c[u] = +x; }); c.day = Math.min(c.day, dim(c.year, c.month)); let r = this.make(c); if (week) { if (week.weekNumber) r = r.plus({ weeks: week.weekNumber - r.weekNumber }); if (week.weekday) r = r.plus({ days: week.weekday - r.weekday }); } return r; }
    startOf(u) { const k = unit(u); const c = Object.assign({}, this.c); if (!this.isValid) return this; if (k === 'weeks') return this.startOf('day').minus({ days: this.weekday - 1 }); if (k === 'quarters') { c.month = (this.quarter - 1) * 3 + 1; Object.assign(c, { day: 1, hour: 0, minute: 0, second: 0, millisecond: 0 }); return this.make(c); } const at = ['years', 'months', 'days', 'hours', 'minutes', 'seconds', 'milliseconds'].indexOf(k); ['month', 'day', 'hour', 'minute', 'second', 'millisecond'].forEach((x, i) => { if (i >= at) c[x] = i < 2 ? 1 : 0; }); return this.make(c); }
    endOf(u) { const k = unit(u); return this.startOf(k).plus({ [k]: 1 }).minus({ milliseconds: 1 }); }
    diff(other, us) {
      const o = asDate(other); const l = [].concat(us || 'milliseconds').map(unit).sort((a, b) => UNITS.indexOf(a) - UNITS.indexOf(b)); const neg = this.ts < o.ts; const from = neg ? this : o; const to = neg ? o : this; let cur = from.setZone(this.z); const v = {};
      l.forEach((u, i) => { const lastU = i === l.length - 1; if (MS[u] && !['weeks', 'days'].includes(u)) { const q = (to.ts - cur.ts) / MS[u]; v[u] = lastU ? q : Math.floor(q); cur = new DateTime(cur.ts + v[u] * MS[u], cur.z); return; } let n = Math.max(0, Math.floor((to.ts - cur.ts) / ABOUT[u]) - 1); while (cur.plus({ [u]: n + 1 }).ts <= to.ts) n++; const at = cur.plus({ [u]: n }); v[u] = lastU ? n + (to.ts - at.ts) / (cur.plus({ [u]: n + 1 }).ts - at.ts) : n; cur = at; });
      if (neg) Object.keys(v).forEach(k => { v[k] = v[k] ? -v[k] : 0; }); return new Duration(v);
    }
    diffNow(us) { return this.diff(DateTime.now(), us); }
    // helpers that n8n adds to the class
    diffTo(other, us) { const l = [].concat(us || 'days'); const d = asDate(other).diff(this, l); return l.length === 1 ? d.values[unit(l[0])] : d.toObject(); }
    diffToNow(us) { return this.diffTo(DateTime.now(), us); }
    extract(u = 'week') { const k = String(u).toLowerCase(); if (/^week(number)?s?$/.test(k)) return this.weekNumber; if (k === 'yeardaynumber') return this.ordinal; return this[k.replace(/s$/, '')]; }
    isBetween(a, b) { const x = asDate(a).ts; const y = asDate(b).ts; return this.ts > Math.min(x, y) && this.ts < Math.max(x, y); }
    isWeekend() { return this.weekday > 5; }
    isInLast(n = 0, u = 'minutes') { const f = DateTime.now().minus({ [unit(u)]: n }); return this.ts >= f.ts && this.ts <= Date.now(); }
    beginningOf(u = 'week') { return this.startOf(u); }
    endOfMonth() { return this.endOf('month'); }
    isEmpty() { return false; } isNotEmpty() { return true; } toDateTime() { return this; } toInt() { return this.ts; }
    format(f) { return this.toFormat(f || 'yyyy-MM-dd'); }
    hasSame(o, u) { const k = unit(u); const x = asDate(o).setZone(this.z); return x.startOf(k).ts === this.startOf(k).ts; }
    equals(o) { return o instanceof DateTime && o.ts === this.ts && o.z === this.z; }
    setZone(z) { const n = zoneOf(z && z.name ? z.name : z); return n === null ? DateTime.invalid('unsupported zone') : new DateTime(this.ts, n, this.loc); }
    toUTC(o = 0) { return this.setZone(o || 'UTC'); } toLocal() { return this.setZone(); } setLocale(l) { return new DateTime(this.ts, this.z, l); } reconfigure(o) { return o && o.locale ? this.setLocale(o.locale) : this; }
    toMillis() { return this.ts; } toSeconds() { return this.ts / 1000; } toUnixInteger() { return Math.floor(this.ts / 1000); } valueOf() { return this.ts; } toJSDate() { return new Date(this.ts); } toBSON() { return this.toJSDate(); }
    toObject() { const { wd, ...o } = this.c; return o; }
    off(sep, short) { const o = this.offset; const s = o < 0 ? '-' : '+'; const h = Math.floor(Math.abs(o) / 60); const m = Math.abs(o) % 60; return short ? `${s}${h}${m ? ':' + pad(m) : ''}` : `${s}${pad(h)}${sep}${pad(m)}`; }
    toISODate() { return this.isValid ? `${pad(this.year, 4)}-${pad(this.month)}-${pad(this.day)}` : null; }
    toISOTime(o = {}) { if (!this.isValid) return null; const c = this.c; const ms = o.suppressMilliseconds && !c.millisecond ? '' : '.' + pad(c.millisecond, 3); return `${pad(c.hour)}:${pad(c.minute)}${o.suppressSeconds && !c.second && !c.millisecond ? '' : `:${pad(c.second)}${ms}`}${o.includeOffset === false ? '' : this.z === 'UTC' ? 'Z' : this.off(':')}`; }
    toISO(o) { return this.isValid ? `${this.toISODate()}T${this.toISOTime(o)}` : null; }
    toISOWeekDate() { return `${this.weekYear}-W${pad(this.weekNumber)}-${this.weekday}`; } toSQLDate() { return this.toISODate(); } toSQL() { return `${this.toISODate()} ${pad(this.hour)}:${pad(this.minute)}:${pad(this.second)}.${pad(this.millisecond, 3)} ${this.off(':')}`; } toHTTP() { return this.toJSDate().toUTCString(); } toRFC2822() { return this.setLocale('en-US').toUTC().toFormat('EEE, dd LLL yyyy HH:mm:ss') + ' +0000'; }
    toString() { return this.isValid ? this.toISO() : 'Invalid DateTime'; }
    toJSON() { return this.toISO(); }
    toLocaleString(f) { const o = !f ? SHAPES.DATE_SHORT : typeof f === 'string' ? SHAPES.DATE_SHORT : f; return (typeof f === 'string' ? this.setLocale(f) : this).intl(o); }
    toRelative(o = {}) { const base = o.base ? asDate(o.base) : DateTime.now(); const s = (this.ts - base.ts) / 1000; const l = [['year', 31557600], ['month', 2629800], ['week', 604800], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1]]; const [u, d] = o.unit ? l.find(x => x[0] === String(o.unit).replace(/s$/, '')) || l[3] : l.filter(x => x[0] !== 'week').find(x => Math.abs(s) >= x[1]) || l[6]; return new Intl.RelativeTimeFormat(o.locale || this.loc, { numeric: 'always' }).format(Math.trunc(s / d), u); }
    toFormat(f) {
      if (!this.isValid) return 'Invalid DateTime'; const c = this.c; const h = c.hour % 12 || 12;
      const T = { yyyy: () => pad(c.year, 4), yy: () => String(c.year).slice(-2), y: () => String(c.year), MMMM: () => this.monthLong, MMM: () => this.monthShort, MM: () => pad(c.month), M: () => c.month, LLLL: () => this.monthLong, LLL: () => this.monthShort, LL: () => pad(c.month), L: () => c.month, dd: () => pad(c.day), d: () => c.day, EEEE: () => this.weekdayLong, EEE: () => this.weekdayShort, E: () => c.wd, cccc: () => this.weekdayLong, ccc: () => this.weekdayShort, c: () => c.wd,
        HH: () => pad(c.hour), H: () => c.hour, hh: () => pad(h), h: () => h, mm: () => pad(c.minute), m: () => c.minute, ss: () => pad(c.second), s: () => c.second, SSS: () => pad(c.millisecond, 3), S: () => c.millisecond, u: () => pad(c.millisecond, 3), a: () => (c.hour < 12 ? 'AM' : 'PM'), Z: () => this.off(':', true), ZZ: () => this.off(':'), ZZZ: () => this.off(''), ZZZZ: () => this.intl({ timeZoneName: 'short' }).split(', ').pop(), ZZZZZ: () => this.intl({ timeZoneName: 'long' }).split(', ').pop(), z: () => this.z,
        ooo: () => pad(this.ordinal, 3), o: () => this.ordinal, q: () => this.quarter, qq: () => pad(this.quarter), W: () => this.weekNumber, WW: () => pad(this.weekNumber), kk: () => String(this.weekYear).slice(-2), kkkk: () => this.weekYear, X: () => Math.floor(this.ts / 1000), x: () => this.ts, G: () => 'AD' };
      return tokens(f).map(k => (k.lit !== undefined ? k.lit : T[k.t] ? T[k.t]() : MACRO[k.t] ? this.intl(SHAPES[MACRO[k.t]]) : k.t)).join('');
    }
  }
  Object.entries(SHAPES).forEach(([k, v]) => { DateTime[k] = v; });
  // a format to tokens: runs of the same letter, quoted text and everything else as it is
  function tokens(f) { const out = []; const re = /'((?:[^']|'')*)'|([a-zA-Z])\2*|([^a-zA-Z']+)/g; let m; while ((m = re.exec(String(f)))) { if (m[1] !== undefined) out.push({ lit: m[1] || "'" }); else if (m[2]) out.push({ t: m[0] }); else out.push({ lit: m[3] }); } return out; }
  class Interval {
    constructor(a, b) { this.s = a; this.e = b; }
    static fromDateTimes(a, b) { return new Interval(asDate(a), asDate(b)); }
    static after(a, d) { const s = asDate(a); return new Interval(s, s.plus(d)); }
    static before(b, d) { const e = asDate(b); return new Interval(e.minus(d), e); }
    get start() { return this.s; } get end() { return this.e; }
    length(u) { return this.e.diff(this.s, u || 'milliseconds').values[unit(u || 'milliseconds')]; }
    count(u = 'milliseconds') { return Math.floor(this.e.startOf(u).diff(this.s.startOf(u), u).get(u)) + 1; }
    contains(d) { const t = asDate(d).ts; return t >= this.s.ts && t < this.e.ts; }
    overlaps(o) { return this.e.ts > o.s.ts && this.s.ts < o.e.ts; }
    splitBy(d) { const out = []; let a = this.s; while (a.ts < this.e.ts && out.length < 1000) { const b = a.plus(d); out.push(new Interval(a, b.ts > this.e.ts ? this.e : b)); a = b; } return out; }
    toDuration(u) { return this.e.diff(this.s, u); }
    toString() { return `[${this.s} – ${this.e})`; } toISO() { return `${this.s.toISO()}/${this.e.toISO()}`; } toJSON() { return this.toISO(); }
  }
  N.isDate = v => v instanceof DateTime;
  // anything that can stand for a date: DateTime, Date, ISO text, a few common formats, seconds or milliseconds since 1970
  N.toDate = (v, zone) => {
    if (v instanceof DateTime) return v; if (v instanceof Date) return DateTime.fromJSDate(v, { zone }); if (typeof v === 'number') return DateTime.fromMillis(Math.abs(v) < 1e11 ? v * 1000 : v, { zone }); const t = String(v || '').trim(); if (!t) return DateTime.invalid('empty');
    if (/^-?\d{9,14}$/.test(t)) return N.toDate(+t, zone); let d = DateTime.fromISO(t, { zone }); for (const f of ['yyyy-MM-dd HH:mm:ss', 'dd.MM.yyyy', 'dd.MM.yyyy HH:mm', 'dd.MM.yyyy HH:mm:ss', 'M/d/yyyy', 'M/d/yyyy HH:mm', 'yyyy/M/d', 'd LLL yyyy', 'd LLLL yyyy', 'LLL d, yyyy', 'LLLL d, yyyy', 'EEE, d LLL yyyy HH:mm:ss ZZZ']) { if (d.isValid) break; d = DateTime.fromFormat(t, f, { zone }); }
    if (!d.isValid) { const j = Date.parse(t); if (!isNaN(j) && /\d{4}/.test(t)) d = DateTime.fromMillis(j, { zone }); } return d;
  };
  function asDate(v) { const d = N.toDate(v); if (!d.isValid) fail(`“${v}” is not a date`, 'Use an ISO date such as 2027-03-15, or convert the text with DateTime.fromFormat().'); return d; }
  Object.assign(N, { DateTime, Duration, Interval, unit });

  /* ---------- helper functions of expressions ---------- */
  const num = v => { if (typeof v !== 'number') fail('This list holds values that are not numbers', `The first one is ${JSON.stringify(v)}.`); return v; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b); const uniq = (l, k) => l.filter((x, i) => l.findIndex(y => (k.length ? k.every(f => same((x || {})[f], (y || {})[f])) : same(x, y))) === i);
  const MAIL = /(([^<>()[\]\\.,;:\s@"]+(\.[^<>()[\]\\.,;:\s@"]+)*)|(".+"))@((\[[0-9]{1,3}(\.[0-9]{1,3}){3}])|(([a-zA-Z\-0-9]+\.)+[a-zA-Z]{2,}))/; const WEB = /https?:\/\/[^\s<>"'“”]+[^\s<>"'“”.,;:!?)\]]/; const DOM = /\b(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}\b/i;
  const words = s => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  // md5 and sha for hash(); written for short text
  const md5 = str => { const b = [...new TextEncoder().encode(str)]; const n = b.length; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 0; i < 8; i++) b.push(i < 4 ? (n * 8 >>> (8 * i)) & 255 : 0); const K = Array.from({ length: 64 }, (x, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0); const R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]; let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
    for (let o = 0; o < b.length; o += 64) { const M = Array.from({ length: 16 }, (x, i) => b[o + i * 4] | b[o + i * 4 + 1] << 8 | b[o + i * 4 + 2] << 16 | b[o + i * 4 + 3] << 24); let [A, B, C, D] = [a0, b0, c0, d0]; for (let i = 0; i < 64; i++) { const q = i >> 4; let F = q === 0 ? (B & C) | (~B & D) : q === 1 ? (D & B) | (~D & C) : q === 2 ? B ^ C ^ D : C ^ (B | ~D); const g = [i, (5 * i + 1) % 16, (3 * i + 5) % 16, (7 * i) % 16][q]; F = (F + A + K[i] + M[g]) | 0; A = D; D = C; C = B; const r = R[q * 4 + i % 4]; B = (B + (F << r | F >>> (32 - r))) | 0; } a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0; }
    return [a0, b0, c0, d0].map(v => [0, 8, 16, 24].map(s => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join(''); };
  const sha256 = str => { const rr = (x, n) => x >>> n | x << (32 - n); const pr = []; for (let c = 2; pr.length < 64; c++) if (!pr.some(q => c % q === 0)) pr.push(c); const fr = (x, e) => Math.floor((Math.pow(x, e) % 1) * 4294967296) | 0; const K = pr.map(x => fr(x, 1 / 3)); const H = pr.slice(0, 8).map(x => fr(x, 1 / 2)); const b = [...new TextEncoder().encode(str)]; const n = b.length * 8; b.push(128); while (b.length % 64 !== 56) b.push(0); for (let i = 7; i >= 0; i--) b.push(i < 4 ? (n >>> (8 * i)) & 255 : 0);
    for (let o = 0; o < b.length; o += 64) { const w = Array.from({ length: 16 }, (x, i) => b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3]); for (let i = 16; i < 64; i++) { const s0 = rr(w[i - 15], 7) ^ rr(w[i - 15], 18) ^ (w[i - 15] >>> 3); const s1 = rr(w[i - 2], 17) ^ rr(w[i - 2], 19) ^ (w[i - 2] >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; } let [A, B, C, D, E, F, G, X] = H; for (let i = 0; i < 64; i++) { const t1 = (X + (rr(E, 6) ^ rr(E, 11) ^ rr(E, 25)) + ((E & F) ^ (~E & G)) + K[i] + w[i]) | 0; const t2 = ((rr(A, 2) ^ rr(A, 13) ^ rr(A, 22)) + ((A & B) ^ (A & C) ^ (B & C))) | 0; X = G; G = F; F = E; E = (D + t1) | 0; D = C; C = B; B = A; A = (t1 + t2) | 0; } [A, B, C, D, E, F, G, X].forEach((v, i) => { H[i] = (H[i] + v) | 0; }); }
    return H.map(v => (v >>> 0).toString(16).padStart(8, '0')).join(''); };
  const EXT = {
    String: {
      toDateTime: (s, f) => { const d = f && f !== 'ms' && f !== 's' ? DateTime.fromFormat(s, f) : f === 'ms' ? DateTime.fromMillis(+s) : f === 's' ? DateTime.fromMillis(+s * 1000) : N.toDate(s); if (!d.isValid) fail(`“${s}” cannot be read as a date`, 'Give the format of the text, for example toDateTime("dd.MM.yyyy").'); return d; },
      toNumber: s => { const v = Number(s.trim().replace(/^\+/, '')); if (s.trim() === '' || isNaN(v)) fail(`“${s}” cannot be read as a number`, 'Remove units and thousands separators first, for example with replace().'); return v; }, toInt: s => parseInt(s, 10), toFloat: s => parseFloat(s), toWholeNumber: s => parseInt(s, 10), toDecimalNumber: s => parseFloat(s),
      toBoolean: s => !['', '0', 'false', 'no'].includes(s.trim().toLowerCase()), toJsonString: s => JSON.stringify(s), parseJson: s => { try { return JSON.parse(s); } catch (e) { return fail('This text is not valid JSON', e.message); } },
      isEmpty: s => s === '', isNotEmpty: s => s !== '', isNumeric: s => s.trim() !== '' && !isNaN(s.trim()), isEmail: s => new RegExp(`^${MAIL.source}$`).test(s), isUrl: s => new RegExp(`^${WEB.source}$`).test(s), isDomain: s => new RegExp(`^${DOM.source}$`, 'i').test(s),
      extractEmail: s => (MAIL.exec(s) || [])[0], extractUrl: s => (WEB.exec(s) || [])[0], extractDomain: s => { const e = MAIL.exec(s); if (e && !WEB.test(s)) return e[0].split('@').pop(); const u = WEB.exec(s); return u ? new URL(u[0]).hostname : (DOM.exec(s) || [])[0]; }, extractUrlPath: s => { const u = WEB.exec(s); return u ? new URL(u[0]).pathname : undefined; },
      toTitleCase: s => s.toLowerCase().replace(/(^|[\s\-–(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), toSentenceCase: s => s.toLowerCase().replace(/(^\s*|[.!?]\s+)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()), toSnakeCase: s => words(s).join('_').toLowerCase(), toCamelCase: s => words(s).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join(''),
      removeTags: s => s.replace(/<[^>]*>/g, ''), removeMarkdown: s => s.replace(/```[\s\S]*?```/g, m => m.replace(/```\w*\n?/g, '')).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '').replace(/(\*\*|__|\*|_|~~|`)(.+?)\1/g, '$2'), replaceSpecialChars: s => s.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss').normalize('NFD').replace(/[\u0300-\u036f]/g, ''),
      urlEncode: (s, all) => (all ? encodeURI(s) : encodeURIComponent(s)), urlDecode: (s, all) => (all ? decodeURI(s) : decodeURIComponent(s)), quote: (s, m = '"') => m + s.split(m).join('\\' + m) + m, base64Encode: s => btoa(unescape(encodeURIComponent(s))), base64Decode: s => { try { return decodeURIComponent(escape(atob(s))); } catch (e) { return fail('This text is not valid Base64', ''); } },
      hash: (s, a = 'md5') => (a === 'base64' ? btoa(unescape(encodeURIComponent(s))) : a === 'sha256' ? sha256(s) : a === 'md5' ? md5(s) : fail(`hash("${a}") is not part of this practice system`, 'Use md5, sha256 or base64.')),
    },
    Number: {
      round: (n, d = 0) => +(Math.round(+(n + 'e' + d)) + 'e-' + d), ceil: n => Math.ceil(n), floor: n => Math.floor(n), abs: n => Math.abs(n), isEven: n => n % 2 === 0, isOdd: n => Math.abs(n % 2) === 1, isInteger: n => Number.isInteger(n), isEmpty: n => isNaN(n), isNotEmpty: n => !isNaN(n), toBoolean: n => n !== 0, toInt: n => Math.trunc(n), toFloat: n => n, toNumber: n => n,
      format: (n, l = 'en-US', o) => new Intl.NumberFormat(l, o).format(n), toDateTime: (n, f) => DateTime.fromMillis(f === 's' ? n * 1000 : n),
    },
    Boolean: { isEmpty: () => false, isNotEmpty: () => true, toNumber: b => +b, toInt: b => +b },
    Array: {
      first: a => a[0], last: a => a[a.length - 1], append: (a, ...x) => a.concat(x), isEmpty: a => !a.length, isNotEmpty: a => a.length > 0, average: a => (a.length ? a.reduce((s, v) => s + num(v), 0) / a.length : 0), sum: a => a.reduce((s, v) => s + (typeof v === 'string' && v.trim() !== '' && !isNaN(v) ? +v : num(v)), 0), max: a => Math.max(...a.map(num)), min: a => Math.min(...a.map(num)),
      chunk: (a, n) => { if (!(n > 0)) fail('chunk() needs a length above 0', ''); const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; }, compact: a => a.filter(v => v !== null && v !== undefined && v !== ''), pluck: (a, ...f) => a.map(o => (!f.length ? o : f.length === 1 ? (o || {})[f[0]] : Object.fromEntries(f.filter(k => own(o, k)).map(k => [k, o[k]])))),
      unique: (a, ...k) => uniq(a, k.flat()), removeDuplicates: (a, ...k) => uniq(a, k.flat().join(',').split(',').map(x => x.trim()).filter(Boolean)), difference: (a, b) => a.filter(x => !(b || []).some(y => same(x, y))), intersection: (a, b) => uniq(a.filter(x => (b || []).some(y => same(x, y))), []), union: (a, b) => uniq(a.concat(b || []), []), merge: (a, b) => Object.assign({}, ...(b ? a.map((x, i) => Object.assign({}, (b || [])[i], x)) : a)),
      randomItem: a => a[Math.floor(Math.random() * a.length)], renameKeys: (a, ...p) => a.map(o => { const r = {}; Object.entries(o || {}).forEach(([k, v]) => { const i = p.findIndex((x, j) => j % 2 === 0 && x === k); r[i >= 0 ? p[i + 1] : k] = v; }); return r; }), smartJoin: (a, k, v) => Object.fromEntries(a.filter(o => o && o[k] !== undefined).map(o => [o[k], o[v]])), toJsonString: a => JSON.stringify(a),
    },
    Object: {
      isEmpty: o => !Object.keys(o).length, isNotEmpty: o => Object.keys(o).length > 0, hasField: (o, k) => own(o, k), keys: o => Object.keys(o), values: o => Object.values(o), compact: o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && v !== '' && v !== 'nil')), merge: (o, b) => Object.assign({}, b, o),
      removeField: (o, k) => { const r = Object.assign({}, o); delete r[k]; return r; }, removeFieldsContaining: (o, t) => Object.fromEntries(Object.entries(o).filter(([, v]) => !(typeof v === 'string' && v.includes(t)))), keepFieldsContaining: (o, t) => Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'string' && v.includes(t))), toJsonString: o => JSON.stringify(o), urlEncode: o => new URLSearchParams(o).toString(),
    },
    Date: { toDateTime: d => DateTime.fromJSDate(d), format: (d, f) => DateTime.fromJSDate(d).format(f) },
  };
  const added = [];
  // on prototypes, not enumerable, removed right after the expression
  N.extOn = () => { Object.entries(EXT).forEach(([cls, fns]) => { const pr = N.GLOBALS[cls].prototype; Object.entries(fns).forEach(([k, f]) => { if (own(pr, k)) return; Object.defineProperty(pr, k, { configurable: true, enumerable: false, writable: true, value(...a) { return f(cls === 'Object' || cls === 'Array' || cls === 'Date' ? this : this.valueOf(), ...a); } }); added.push([pr, k]); }); }); };
  N.extOff = () => { added.splice(0).forEach(([pr, k]) => { delete pr[k]; }); };
  N.EXT = EXT;

  /* ---------- JMESPath: fields, indexes, slices, projections, filters, multiselect, pipes and the common functions ---------- */
  N.jmespath = (data, query) => {
    const T = []; const re = /\s*(?:("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*')|(`(?:[^`\\]|\\.)*`)|(\|\||&&|==|!=|<=|>=|\[\?|\[\]|[.,:|&!<>()[\]{}*@])|(-?\d+)|([A-Za-z_]\w*))/y; let at = 0; const Q = String(query);
    while (at < Q.length) { re.lastIndex = at; const m = re.exec(Q); if (!m) { if (!Q.slice(at).trim()) break; fail('The JMESPath query is not valid', `Near “${Q.slice(at, at + 20)}”`); } at = re.lastIndex; T.push(m[1] ? { k: 'id', v: JSON.parse(m[1]) } : m[2] ? { k: 'lit', v: m[2].slice(1, -1).replace(/\\'/g, "'") } : m[3] ? { k: 'lit', v: (() => { const s = m[3].slice(1, -1).replace(/\\`/g, '`'); try { return JSON.parse(s); } catch (e) { return s; } })() } : m[4] ? { k: m[4] } : m[5] ? { k: 'num', v: +m[5] } : { k: 'id', v: m[6] }); }
    let i = 0; const peek = () => (T[i] || {}).k; const eat = k => { if (peek() !== k) fail('The JMESPath query is not valid', `“${k}” is missing.`); return T[i++]; };
    const truthy = v => !(v === null || v === undefined || v === false || v === '' || (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length)); const nul = v => (v === undefined ? null : v);
    const FN = { length: v => (isObj(v) ? Object.keys(v).length : (v || '').length), keys: o => Object.keys(o || {}), values: o => Object.values(o || {}), sum: a => a.reduce((x, y) => x + y, 0), avg: a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null), max: a => (a.length ? a.reduce((x, y) => (y > x ? y : x)) : null), min: a => (a.length ? a.reduce((x, y) => (y < x ? y : x)) : null), sort: a => a.slice().sort((x, y) => (x > y ? 1 : x < y ? -1 : 0)), reverse: a => (typeof a === 'string' ? [...a].reverse().join('') : a.slice().reverse()), join: (s, a) => a.join(s), contains: (a, x) => (a || []).includes(x), starts_with: (a, x) => String(a).startsWith(x), ends_with: (a, x) => String(a).endsWith(x), to_string: v => (typeof v === 'string' ? v : JSON.stringify(v)), to_number: v => { const n = Number(v); return isNaN(n) ? null : n; }, to_array: v => (Array.isArray(v) ? v : [v]), type: v => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v), not_null: (...a) => nul(a.find(v => v !== null && v !== undefined)), abs: Math.abs, ceil: Math.ceil, floor: Math.floor, merge: (...o) => Object.assign({}, ...o),
      sort_by: (a, f) => a.slice().sort((x, y) => { const p = f(x); const q = f(y); return p > q ? 1 : p < q ? -1 : 0; }), max_by: (a, f) => nul(a.reduce((x, y) => (x === undefined || f(y) > f(x) ? y : x), undefined)), min_by: (a, f) => nul(a.reduce((x, y) => (x === undefined || f(y) < f(x) ? y : x), undefined)), map: (f, a) => a.map(f) };
    // each parser returns a function of the current value; {p: true} marks a projection, which the rest of the path is mapped over
    const pipe = () => { let l = or(); while (peek() === '|') { i++; const a = l; const b = or(); l = v => b(a(v)); } return l; };
    const or = () => { let l = and(); while (peek() === '||') { i++; const a = l; const b = and(); l = v => { const x = a(v); return truthy(x) ? x : b(v); }; } return l; };
    const and = () => { let l = cmp(); while (peek() === '&&') { i++; const a = l; const b = cmp(); l = v => { const x = a(v); return truthy(x) ? b(v) : x; }; } return l; };
    const cmp = () => { const l = un(); const o = peek(); if (!['==', '!=', '<', '>', '<=', '>='].includes(o)) return l; i++; const r = un(); return v => { const a = nul(l(v)); const b = nul(r(v)); if (o === '==') return same(a, b); if (o === '!=') return !same(a, b); if (typeof a !== 'number' || typeof b !== 'number') return null; return o === '<' ? a < b : o === '>' ? a > b : o === '<=' ? a <= b : a >= b; }; };
    const un = () => { if (peek() === '!') { i++; const f = un(); return v => !truthy(f(v)); } return path(); };
    const path = () => {
      let steps = []; const wrap = f => { steps.push(f); }; const proj = f => { steps.push(Object.assign(f, { proj: true })); };
      const head = () => { const k = peek(); if (k === 'id') { const n = T[i++].v; if (peek() === '(') { i++; const args = []; while (peek() !== ')') { if (peek() === '&') { i++; args.push({ fn: or() }); } else args.push({ ex: or() }); if (peek() === ',') i++; } i++; const F = FN[n]; if (!F) fail(`JMESPath has no function ${n}() here`, `Available: ${Object.keys(FN).join(', ')}.`); wrap(v => nul(F(...args.map(a => (a.fn ? x => nul(a.fn(x)) : nul(a.ex(v))))))); } else wrap(v => (isObj(v) ? nul(v[n]) : null)); }
        else if (k === 'lit') { const v0 = T[i++].v; wrap(() => v0); } else if (k === '@') { i++; } else if (k === '*') { i++; proj(v => (isObj(v) ? Object.values(v) : null)); } else if (k === '(') { i++; const f = pipe(); eat(')'); wrap(f); } else if (k === '{') { i++; const l = []; while (peek() !== '}') { const n = eat('id').v; eat(':'); l.push([n, or()]); if (peek() === ',') i++; } i++; wrap(v => (v === null ? null : Object.fromEntries(l.map(([n, f]) => [n, nul(f(v))])))); } else if (k !== '[' && k !== '[?' && k !== '[]') fail('The JMESPath query is not valid', `“${k || 'end'}” is not expected here.`); };
      const brackets = () => { const k = peek(); if (k === '[]') { i++; proj(v => (Array.isArray(v) ? v.flat() : null)); return true; } if (k === '[?') { i++; const f = or(); eat(']'); proj(v => (Array.isArray(v) ? v.filter(x => truthy(f(x))) : null)); return true; } if (k !== '[') return false; i++;
        if (peek() === '*') { i++; eat(']'); proj(v => (Array.isArray(v) ? v : null)); return true; } if (peek() === 'num' || peek() === ':') { const n = [null, null, null]; let c = 0; let colon = false; while (peek() !== ']') { if (peek() === ':') { colon = true; c++; i++; } else n[c] = eat('num').v; } i++; if (!colon) { wrap(v => (Array.isArray(v) ? nul(v[n[0] < 0 ? v.length + n[0] : n[0]]) : null)); return true; } proj(v => { if (!Array.isArray(v)) return null; const st = n[2] || 1; const L = v.length; const fix = (x, d) => (x === null ? d : x < 0 ? Math.max(st < 0 ? -1 : 0, L + x) : Math.min(x, st < 0 ? L - 1 : L)); const o = []; for (let a = fix(n[0], st < 0 ? L - 1 : 0), b = fix(n[1], st < 0 ? -1 : L); st < 0 ? a > b : a < b; a += st) o.push(v[a]); return o; }); return true; }
        const l = []; while (peek() !== ']') { l.push(or()); if (peek() === ',') i++; } i++; wrap(v => (v === null ? null : l.map(f => nul(f(v))))); return true; };
      if (peek() !== '[' && peek() !== '[?' && peek() !== '[]') head(); for (;;) { if (brackets()) continue; if (peek() === '.') { i++; if (peek() === '[') { brackets(); } else head(); continue; } break; }
      const run = (l, v) => { for (let j = 0; j < l.length; j++) { v = l[j](v); if (l[j].proj) { if (!Array.isArray(v)) return null; const rest = l.slice(j + 1); if (!rest.length) return v; const flat = rest.findIndex(f => f.proj && /flat/.test(f.toString())); if (flat >= 0) { const inner = v.map(x => run(rest.slice(0, flat), x)).filter(x => x !== null && x !== undefined); return run(rest.slice(flat), inner); } return v.map(x => run(rest, x)).filter(x => x !== null && x !== undefined); } } return v; };
      const all = steps; steps = null; return v => nul(run(all, nul(v)));
    };
    const f = pipe(); if (i < T.length) fail('The JMESPath query is not valid', `“${T[i].v || T[i].k}” is not expected here.`); return f(data);
  };
})();
