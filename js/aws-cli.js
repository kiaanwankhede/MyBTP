/* The AWS CLI in the Business Application Studio terminal, for the buckets of SAP Object Store service keys:
   aws configure (set / get / list), aws s3 ls | cp | rm | mv, aws s3api head-object, aws sts get-caller-identity.
   Credentials come from ~/.aws/credentials and ~/.aws/config (profile default or --profile) or AWS_* variables set with
   export. A key is valid when it belongs to an Object Store service key in a subaccount (or the practice key of the
   evaluation exercises); it reaches only its own bucket (AccessDenied otherwise). Objects live in AIC.os, so files you
   upload here are what SAP AI Core, document grounding and Joule Studio see. */
'use strict';
(function () {
  if (!window.BAS) return;
  BAS.extCmd = BAS.extCmd || {};
  const HOME = '/home/user';
  const ini = t => { const o = {}; let sec = null; String(t || '').split('\n').forEach(l => { const m = /^\s*\[(.+)\]\s*$/.exec(l); if (m) { sec = m[1].replace(/^profile\s+/, ''); o[sec] = o[sec] || {}; return; } const kv = /^\s*([\w.-]+)\s*=\s*(.*)$/.exec(l); if (kv && sec) o[sec][kv[1]] = kv[2].trim(); }); return o; };
  const toIni = (o, cfg) => Object.entries(o).map(([s, kv]) => `[${cfg && s !== 'default' ? 'profile ' + s : s}]\n${Object.entries(kv).map(([k, v]) => `${k} = ${v}`).join('\n')}\n`).join('\n');
  // every Object Store key the landscape knows: access key -> { secret, bucket, region }
  function keys() {
    const m = {};
    (S.subaccounts || []).forEach(sa => (sa.insts || []).filter(i => i.svc === 'objectstore').forEach(i => (i.keys || []).forEach(k => { const j = typeof k.json === 'string' ? (() => { try { return JSON.parse(k.json); } catch (e) { return null; } })() : k.json; if (j && j.access_key_id) m[j.access_key_id] = { secret: j.secret_access_key, bucket: j.bucket, region: j.region || 'eu-central-1', who: `${sa.name}/${i.name}/${k.name}`, user: j.username }; })));
    const L = window.PR && PR.L; if (L && L.awsKey) m[L.awsKey] = m[L.awsKey] || { secret: L.awsSecret, bucket: L.bucket, region: 'eu-central-1', who: 'practice key', user: 'genai-practice' };
    return m;
  }
  BAS.awsKeys = keys;
  const env = t => (t.env = t.env || {});
  function creds(sp, t, profile) {
    const e = env(t); const pr = profile || e.AWS_PROFILE || 'default';
    const c = ini(sp.fs[HOME + '/.aws/credentials']); const g = ini(sp.fs[HOME + '/.aws/config']);
    const id = (!profile && e.AWS_ACCESS_KEY_ID) || (c[pr] || {}).aws_access_key_id; const sec = (!profile && e.AWS_SECRET_ACCESS_KEY) || (c[pr] || {}).aws_secret_access_key;
    return { id, sec, region: e.AWS_DEFAULT_REGION || e.AWS_REGION || (g[pr] || {}).region || '', profile: pr };
  }
  const s3url = u => { const m = /^s3:\/\/([^/]+)\/?(.*)$/.exec(u || ''); return m ? { bucket: m[1], key: m[2] } : null; };
  const fmtT = iso => { const d = new Date(iso || Date.now()); const p = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
  const sizeOf = v => { const s = String(v || ''); if (BAS.isBin(s)) { const b = s.slice(BAS.BIN.length); return Math.floor(b.length * 3 / 4) - (b.endsWith('==') ? 2 : b.endsWith('=') ? 1 : 0); } return new Blob([s]).size; };

  BAS.extCmd.export = (sp, t, a, io) => { a.forEach(x => { const m = /^(\w+)=([\s\S]*)$/.exec(x); if (m) env(t)[m[1]] = m[2]; }); save(); return io.fin(); };
  BAS.extCmd.unset = (sp, t, a, io) => { a.forEach(x => { delete env(t)[x]; if (t.vars) delete t.vars[x]; }); save(); return io.fin(); };

  BAS.extCmd.aws = (sp, t, a, io) => {
    const { out, errOut, fin } = io; const FS = BAS.fs;
    const flag = n => { const i = a.indexOf(n); return i >= 0 ? a[i + 1] : null; };
    const profile = flag('--profile');
    const pos = a.filter((x, i) => !x.startsWith('--') && !(i > 0 && a[i - 1].startsWith('--') && !['--recursive', '--dryrun', '--human-readable', '--summarize'].includes(a[i - 1])));
    if (!a.length || a[0] === 'help') { out('usage: aws [options] <command> <subcommand> [<subcommand> ...] [parameters]\nTo see help text, you can run:\n\n  aws help\n  aws <command> help\n  aws <command> <subcommand> help\n\nCommands in this dev space: configure, s3 (ls, cp, mv, rm), s3api head-object, sts get-caller-identity'); return fin(); }
    if (a[0] === '--version') { out('aws-cli/2.31.18 Python/3.13.7 Linux/6.8.0 exe/x86_64.ubuntu.24'); return fin(); }
    if (a[0] === 'configure') {
      const cf = HOME + '/.aws/credentials', gf = HOME + '/.aws/config'; const pr = profile || 'default';
      const c = ini(sp.fs[cf]); const g = ini(sp.fs[gf]);
      if (pos[1] === 'set') { const k = pos[2], v = pos[3]; if (!k || v == null) { errOut('usage: aws configure set <varname> <value> [--profile profile-name]'); return fin(false); }
        if (/^aws_(access_key_id|secret_access_key|session_token)$/.test(k)) { c[pr] = c[pr] || {}; c[pr][k] = v; FS.write(sp, cf, toIni(c)); } else { g[pr] = g[pr] || {}; g[pr][k.replace(/^default\./, '')] = v; FS.write(sp, gf, toIni(g, true)); }
        BAS.refreshTree && BAS.refreshTree(sp); save(); if (window.PR) PR.emit('aws-configure', { key: k }); return fin(); }
      if (pos[1] === 'get') { const k = pos[2]; const v = (c[pr] || {})[k] || (g[pr] || {})[k]; if (v == null) return fin(false); out(v); return fin(); }
      if (pos[1] === 'list') { const cr = creds(sp, t, profile); const mask = v => v ? '****************' + v.slice(-4) : '<not set>'; out(`NAME       : VALUE                    : TYPE             : LOCATION\nprofile    : ${(cr.profile + ' ').padEnd(25)}: ${profile ? 'manual' : 'None'.padEnd(16)} : ${profile ? '--profile' : 'None'}\naccess_key : ${mask(cr.id).padEnd(25)}: ${env(t).AWS_ACCESS_KEY_ID ? 'env' : 'shared-credentials-file'}\nsecret_key : ${mask(cr.sec).padEnd(25)}: ${env(t).AWS_SECRET_ACCESS_KEY ? 'env' : 'shared-credentials-file'}\nregion     : ${(cr.region || '<not set>').padEnd(25)}: config-file      : ~/.aws/config`); return fin(); }
      errOut('aws configure asks for its values interactively in a real terminal. In this dev space use:\n  aws configure set aws_access_key_id <access_key_id>\n  aws configure set aws_secret_access_key <secret_access_key>\n  aws configure set region <region>'); return fin(false);
    }
    const cr = creds(sp, t, profile); const K = keys();
    const auth = () => { if (!cr.id || !cr.sec) { errOut('Unable to locate credentials. You can configure credentials by running "aws configure".'); return null; }
      const k = K[cr.id]; if (!k) { errOut(`An error occurred (InvalidAccessKeyId) when calling the ${a[0] === 's3' ? 'ListObjectsV2' : 'GetCallerIdentity'} operation: The AWS Access Key Id you provided does not exist in our records.`); return null; }
      if (k.secret !== cr.sec) { errOut('An error occurred (SignatureDoesNotMatch): The request signature we calculated does not match the signature you provided. Check your key and signing method.'); return null; } return k; };
    if (a[0] === 'sts' && pos[1] === 'get-caller-identity') { const k = auth(); if (!k) return fin(false); out(JSON.stringify({ UserId: 'AIDA' + cr.id.slice(4, 20), Account: '842513069721', Arn: `arn:aws:iam::842513069721:user/${k.user || 'hcp-s3-user'}` }, null, 4)); return fin(); }
    const OS = window.AIC && AIC.os; if (!OS) { errOut('The object store is not available.'); return fin(false); }
    const emit = (op, b, key) => { if (window.PR) PR.emit('aws-s3', { op, bucket: b, key }); };
    const mayUse = (k, b, op) => { if (k.bucket === b) return true; errOut(`An error occurred (AccessDenied) when calling the ${op} operation: Access Denied`); return false; };
    if (a[0] === 's3api' && pos[1] === 'head-object') { const k = auth(); if (!k) return fin(false); const b = flag('--bucket'), key = flag('--key'); if (!mayUse(k, b, 'HeadObject')) return fin(false); const o = OS.get(b, key); if (!o) { errOut('An error occurred (404) when calling the HeadObject operation: Not Found'); return fin(false); } out(JSON.stringify({ AcceptRanges: 'bytes', LastModified: new Date(o.t).toUTCString(), ContentLength: o.size, ETag: `"${(o.size * 2654435761 >>> 0).toString(16).padStart(8, '0')}"`, ContentType: o.ct || 'binary/octet-stream', ServerSideEncryption: 'AES256', Metadata: {} }, null, 4)); return fin(); }
    if (a[0] !== 's3') { errOut(`aws: [ERROR]: argument command: Invalid choice, valid choices are: configure | s3 | s3api | sts`); return fin(false); }
    const sub = pos[1]; const k = auth(); if (!k) return fin(false);
    if (sub === 'ls') { const u = s3url(pos[2]);
      if (!u) { out(`${fmtT(Date.now() - 40 * 864e5)} ${k.bucket}`); emit('ls', k.bucket, ''); return fin(); }
      if (!mayUse(k, u.bucket, 'ListObjectsV2')) return fin(false);
      const rec = a.includes('--recursive'); const px = u.key; const l = OS.list(u.bucket, '').filter(o => o.key.startsWith(px));
      if (rec) { l.forEach(o => out(`${fmtT(o.t)} ${String(o.size).padStart(10)} ${o.key}`)); }
      else { const base = px && !px.endsWith('/') && !l.some(o => o.key === px) ? px + '/' : px; const dirs = new Set(); l.forEach(o => { const rest = o.key.slice(base.length); if (rest.includes('/')) dirs.add(rest.split('/')[0]); });
        [...dirs].sort().forEach(d => out(`                           PRE ${d}/`)); l.filter(o => !o.key.slice(base.length).includes('/')).forEach(o => out(`${fmtT(o.t)} ${String(o.size).padStart(10)} ${o.key.slice(base.length)}`)); }
      emit('ls', u.bucket, px);
      if (a.includes('--summarize')) out(`\nTotal Objects: ${l.length}\n   Total Size: ${l.reduce((x, o) => x + (o.size || 0), 0)}`);
      return fin(); }
    if (sub === 'cp' || sub === 'mv') { const src = pos[2], dst = pos[3]; if (!src || !dst) { errOut(`usage: aws s3 ${sub} <LocalPath> <S3Uri> or <S3Uri> <LocalPath> or <S3Uri> <S3Uri>`); return fin(false); }
      const su = s3url(src), du = s3url(dst); const rec = a.includes('--recursive');
      if (!su && du) { if (!mayUse(k, du.bucket, 'PutObject')) return fin(false); const lp = FS.resolve(t.cwd, src);
        const files = rec ? Object.keys(FS.files(sp, lp)).map(f => [f, f.slice(lp.length + 1)]) : FS.isFile(sp, lp) ? [[lp, du.key === '' || du.key.endsWith('/') ? du.key + lp.split('/').pop() : du.key]] : null;
        if (!files || !files.length) { errOut(`The user-provided path ${src} does not exist.`); return fin(false); }
        files.forEach(([f, key]) => { const full = rec ? (du.key ? du.key.replace(/\/?$/, '/') : '') + key : key; const v = sp.fs[f]; const bin = BAS.isBin ? BAS.isBin(v) : false;
          OS.put(du.bucket, full, bin ? '' : v, { size: sizeOf(v), b64: bin ? v.slice(BAS.BIN.length) : undefined, ct: /\.docx$/i.test(f) ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' : /\.pdf$/i.test(f) ? 'application/pdf' : undefined });
          out(`${sub === 'mv' ? 'move' : 'upload'}: ${rec ? src.replace(/\/$/, '') + '/' + key : src} to s3://${du.bucket}/${full}`); emit('put', du.bucket, full); if (sub === 'mv') FS.rm(sp, f); });
        BAS.refreshTree && BAS.refreshTree(sp); save(); return fin(); }
      if (su && !du) { if (!mayUse(k, su.bucket, 'GetObject')) return fin(false); const o = OS.get(su.bucket, su.key); if (!o) { errOut(`fatal error: An error occurred (404) when calling the HeadObject operation: Key "${su.key}" does not exist`); return fin(false); }
        let lp = FS.resolve(t.cwd, dst); if (FS.isDir(sp, lp) || dst.endsWith('/') || dst === '.') lp = lp.replace(/\/$/, '') + '/' + su.key.split('/').pop();
        FS.write(sp, lp, o.b64 ? (BAS.BIN + o.b64) : (o.text || '')); out(`download: s3://${su.bucket}/${su.key} to ${dst === '.' ? './' + su.key.split('/').pop() : dst}`); emit('get', su.bucket, su.key);
        if (sub === 'mv') OS.del(su.bucket, su.key); BAS.refreshTree && BAS.refreshTree(sp); save(); return fin(); }
      if (su && du) { if (!mayUse(k, su.bucket, 'CopyObject') || !mayUse(k, du.bucket, 'CopyObject')) return fin(false); const o = OS.get(su.bucket, su.key); if (!o) { errOut(`fatal error: Key "${su.key}" does not exist`); return fin(false); } OS.put(du.bucket, du.key, o.text, Object.assign({}, o)); if (sub === 'mv') OS.del(su.bucket, su.key); out(`copy: ${src} to ${dst}`); return fin(); }
      errOut('Error: Invalid argument type'); return fin(false); }
    if (sub === 'rm') { const u = s3url(pos[2]); if (!u) { errOut('usage: aws s3 rm <S3Uri>'); return fin(false); } if (!mayUse(k, u.bucket, 'DeleteObject')) return fin(false);
      const l = a.includes('--recursive') ? OS.list(u.bucket, '').filter(o => o.key.startsWith(u.key)).map(o => o.key) : [u.key];
      l.forEach(key => { OS.del(u.bucket, key); out(`delete: s3://${u.bucket}/${key}`); emit('delete', u.bucket, key); }); return fin(); }
    errOut(`aws: [ERROR]: argument subcommand: Invalid choice, valid choices are: ls | cp | mv | rm`); return fin(false);
  };
})();
