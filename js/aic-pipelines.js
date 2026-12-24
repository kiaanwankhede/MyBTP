/* SAP AI Core, document grounding: the Pipelines API (/v2/lm/document-grounding/pipelines). A pipeline reads the documents of a store
   and embeds them; its data repository is the one that AI Launchpad shows under Grounding Management (js/lp-grounding.js).
   - create (also with data repository metadata or a cron expression), list, search by metadata, change the metadata, start, delete
   - the runs of a pipeline (executions) with the documents of each run, and all documents of a pipeline
   - every list takes $top, $skip and $count
   Sources: SAP Help "Data Pipelines", "Create a Pipeline with AWS S3", "Manually Restart a Document Grounding Pipeline"; the page
   "Document Grounding" of the SAP Cloud SDK for AI (Python). */
'use strict';
(function () {
  if (!window.AIC) return;
  const err = (code, message) => [code, { error: { code: String(code), message } }]; const list = x => (Array.isArray(x) ? x : x == null ? [] : [x]);
  const pipes = rg => S.ai.repos.filter(r => r.rg === rg && r.pid && !r.vector); const gr = () => (window.LP && LP.gr) || { TYPES: [] };

  /* a part of a list: $top and $skip choose it, $count=true counts all entries and not only the ones of the answer */
  AIC.page = (all, q, out) => {
    const num = k => { const v = q && q.get ? q.get(k) : null; return v == null || v === '' || !/^\d+$/.test(v) ? null : +v; };
    const top = num('$top'); const from = num('$skip') || 0; const some = all.slice(from, top == null ? undefined : from + top);
    return { count: q && q.get && q.get('$count') === 'true' ? all.length : some.length, resources: some.map(out || (x => x)) };
  };

  // where the documents are: { sharePoint: { site: { name, includePaths } } }, { s3: { includePaths } }, { sftp: { includePaths } }
  const KEY = { MSSharePoint: 'sharePoint', S3: 's3', SFTP: 'sftp' };
  const place = r => (r.store === 'MSSharePoint' ? { sharePoint: { site: { name: r.site || '', includePaths: r.paths || [] } } } : KEY[r.store] && (r.paths || []).length ? { [KEY[r.store]]: { includePaths: r.paths } } : {});
  const metaIn = m => list(m).map(x => ({ key: String(x.key), values: list(x.value).map(String) })); const metaOut = r => (r.metaKV || []).map(m => ({ key: m.key, value: m.values }));
  const metaBad = m => (list(m).some(x => !x || !x.key || !list(x.value).length) ? 'Every entry of dataRepositoryMetadata needs a key and a value (a list of texts)' : '');
  const pipeOut = r => {
    const meta = Object.assign(r.metaServer ? { destination: r.metaServer } : {}, (r.metaKV || []).length ? { dataRepositoryMetadata: metaOut(r) } : {});
    return Object.assign({ id: r.pid, type: r.store, configuration: Object.assign({ destination: r.secret }, r.cron ? { cronExpression: r.cron } : {}, place(r)) }, Object.keys(meta).length ? { metadata: meta } : {});
  };
  const runOut = x => ({ id: x.id, status: x.status, createdAt: x.start, modifiedAt: x.end || x.start });

  /* the documents of a pipeline, or of one run: that run may have removed some of them */
  function docsOf(r, run) {
    const G = LP.grounding; const now = G.docs(r);
    const out = (d, st) => { const m = k => ((d.meta || []).find(x => x[0] === k) || [])[1]; return { id: d.id, status: st, title: m('title') || d.n, absoluteUrl: m('path'), viewLocation: m('webUrl'), downloadLocation: m('webUrl'), metadataId: null, createdTimestamp: m('createdAt'), lastUpdatedTimestamp: m('lastModifiedAt') }; };
    if (!run || !run.docs) return now.map(d => out(d, d.st));
    return run.docs.map((x, i) => out(now.find(d => d.n === x.n) || { n: x.n, id: G.docId(r, x.n), meta: G.docMeta(r, x.n, i) }, x.st));
  }

  function create(rg, body) {
    const type = body.type; const cf = body.configuration || {}; const dest = cf.destination; const meta = body.metadata || {}; const T = gr().TYPES;
    if (!T.includes(type)) return err(400, `type must be one of ${T.join(', ')}`);
    const secret = name => { const s = S.ai.genericSecrets.find(x => x.name === name && x.rg === rg); return !s ? `Generic secret ${name} not found in resource group ${rg}` : !s.grounding ? `Generic secret ${name} has no label ext.ai.sap.com/document-grounding: true` : ''; };
    const site = (cf.sharePoint || {}).site || cf[KEY[type]] || {}; const paths = list(site.includePaths);
    const bad = secret(dest) || (meta.destination ? secret(meta.destination) : '') || (meta.destination && paths.length ? 'metadata.destination and includePaths cannot be used together' : '') || metaBad(meta.dataRepositoryMetadata)
      || (cf.cronExpression && !/^\S+(\s+\S+){4}$/.test(String(cf.cronExpression).trim()) ? `cronExpression needs five parts, for example "0 3 * * *": ${cf.cronExpression}` : '');
    if (bad) return err(400, bad);
    const pid = guid(); const kv = metaIn(meta.dataRepositoryMetadata);
    const r = { id: guid(), pid, name: `pipeline-${pid}-collection`, store: type, secret: dest, embed: gr().EMBED, meta: !!kv.length, site: site.name || '', paths, metaKV: kv, status: 'NEW', docs: [], dst: {}, syncs: [], rg, created: new Date().toISOString(), lastSync: null };
    if (cf.cronExpression) r.cron = String(cf.cronExpression).trim(); if (meta.destination) r.metaServer = meta.destination;
    S.ai.repos.push(r); save(); gr().start(r);
    return [201, { pipelineId: pid }];
  }

  AIC.pipelines = (method, s, rg, body, q) => {
    const all = pipes(rg); const B = body || {};
    if (!s[0]) return method === 'GET' ? [200, AIC.page(all, q, pipeOut)] : method === 'POST' ? create(rg, B) : err(405, 'Method not allowed');
    // all conditions must hold, one of the values is enough
    if (s[0] === 'search' && method === 'POST') {
      const want = list(B.dataRepositoryMetadata); const bad = metaBad(want); if (bad) return err(400, bad);
      const hit = all.filter(r => want.every(w => metaOut(r).some(m => m.key === w.key && m.value.some(v => list(w.value).map(String).includes(v)))));
      return [200, AIC.page(hit, q, r => ({ pipelineId: r.pid }))];
    }
    // starts the pipeline now instead of waiting for the next run
    if (s[0] === 'trigger' && method === 'POST') {
      const r = all.find(x => x.pid === B.pipelineId); if (!r) return err(404, `Pipeline ${B.pipelineId || ''} not found`);
      if (!['NEW', 'INPROGRESS'].includes(r.status)) { r.status = 'NEW'; save(); gr().runSync(r, null, false); }
      return [202, ''];
    }
    const r = all.find(x => x.pid === s[0]); if (!r) return err(404, `Pipeline ${s[0]} not found`);
    if (!s[1] && method === 'GET') return [200, pipeOut(r)];
    if (!s[1] && method === 'DELETE') { S.ai.repos = S.ai.repos.filter(x => x !== r); save(); return [204, '']; }
    if (!s[1] && method === 'PATCH') {
      const m = B.metadata || {}; const bad = m.dataRepositoryMetadata == null ? 'metadata.dataRepositoryMetadata is required: the new metadata of the data repository' : metaBad(m.dataRepositoryMetadata); if (bad) return err(400, bad);
      r.metaKV = metaIn(m.dataRepositoryMetadata); r.meta = !!r.metaKV.length; save(); return [204, ''];
    }
    if (method !== 'GET') return err(405, 'Method not allowed');
    if (s[1] === 'status') return [200, { lastStarted: (r.syncs[r.syncs.length - 1] || {}).start || r.created, status: r.status }];
    const doc = (l, id) => { const d = l.find(x => x.id === id); return d ? [200, d] : err(404, `Document ${id} not found`); };
    if (s[1] === 'documents') return s[2] ? doc(docsOf(r), s[2]) : [200, AIC.page(docsOf(r), q)];
    if (s[1] === 'executions') {
      if (!s[2]) return [200, AIC.page(q && q.get && q.get('lastExecution') === 'true' ? r.syncs.slice(-1) : r.syncs, q, runOut)];
      const run = r.syncs.find(x => x.id === s[2]); if (!run) return err(404, `Execution ${s[2]} not found`);
      if (!s[3]) return [200, runOut(run)];
      if (s[3] === 'documents') return s[4] ? doc(docsOf(r, run), s[4]) : [200, AIC.page(docsOf(r, run), q)];
    }
    return err(404, `No handler for GET /v2/lm/document-grounding/pipelines/${s.join('/')}`);
  };
})();
