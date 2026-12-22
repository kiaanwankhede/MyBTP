/* MCP servers that a client starts as a local process (transport stdio): two of the public reference servers.
   MCPIO.open(sp, command, args) → { rpc(message) → answer or null, log: [lines of stderr] }, or an error like Node.js reports it.
   The filesystem server works on the files of the dev space, inside the folders that its command line allows. */
(function () {
  'use strict';
  const BAS = window.BAS; if (!BAS) return; const FS = BAS.fs;
  const LEGACY = ['2025-11-25', '2025-06-18', '2025-03-26'];
  const str = (description, more) => Object.assign({ type: 'string', description }, more); const obj = (properties, required) => ({ type: 'object', properties, required: required || Object.keys(properties) });
  const text = (t, more) => Object.assign({ content: [{ type: 'text', text: t }] }, more); const bad = t => text(t, { isError: true });

  /* ---------- @modelcontextprotocol/server-filesystem ---------- */
  function files(sp, dirs) {
    const allowed = dirs.map(d => FS.resolve(BAS.HOME, d)); allowed.forEach(d => { if (!FS.isDir(sp, d)) FS.mkdir(sp, d); });
    const at = p => { const x = FS.resolve(allowed[0], String(p || '')); if (!allowed.some(d => x === d || x.startsWith(d + '/'))) throw new Error(`Access denied: ${x} is outside of the allowed folders ${allowed.join(', ')}`); return x; };
    const file = p => { const x = at(p); if (!FS.isFile(sp, x)) throw new Error(`ENOENT: no such file or directory, open '${x}'`); return x; }; const changed = () => { save(); if (BAS.refreshTree) BAS.refreshTree(sp); };
    const T = [
      ['read_text_file', 'Read Text File', 'Returns the text of a file. head or tail limits the answer to the first or the last lines.', obj({ path: str('Path of the file'), head: { type: 'number', description: 'Only the first N lines' }, tail: { type: 'number', description: 'Only the last N lines' } }, ['path']), a => { const l = String(sp.fs[file(a.path)]).split('\n'); return text((a.head ? l.slice(0, a.head) : a.tail ? l.slice(-a.tail) : l).join('\n')); }],
      ['write_file', 'Write File', 'Creates a file or replaces its text.', obj({ path: str('Path of the file'), content: str('New text of the file') }), a => { const x = at(a.path); FS.write(sp, x, String(a.content)); changed(); return text(`Saved ${x}`); }],
      ['create_directory', 'Create Directory', 'Creates a folder with all folders above it.', obj({ path: str('Path of the folder') }), a => { const x = at(a.path); FS.mkdir(sp, x); changed(); return text(`Created ${x}`); }],
      ['list_directory', 'List Directory', 'Lists the files and folders of one folder.', obj({ path: str('Path of the folder') }), a => { const x = at(a.path); if (!FS.isDir(sp, x)) throw new Error(`ENOENT: no such file or directory, scandir '${x}'`); return text(FS.list(sp, x).map(([n, k]) => `[${k === 'dir' ? 'DIR' : 'FILE'}] ${n}`).join('\n') || '(empty)'); }],
      ['move_file', 'Move File', 'Moves or renames a file or folder.', obj({ source: str('Path now'), destination: str('New path') }), a => { const x = at(a.source); const y = at(a.destination); if (!FS.isFile(sp, x) && !FS.isDir(sp, x)) throw new Error(`ENOENT: no such file or directory, rename '${x}'`); FS.mv(sp, x, y); changed(); return text(`Moved ${x} to ${y}`); }],
      ['search_files', 'Search Files', 'Finds files by a part of their name, in the folder and below it.', obj({ path: str('Folder where the search starts'), pattern: str('Part of the file name') }), a => { const x = at(a.path); return text(Object.keys(sp.fs).filter(f => f.startsWith(x + '/') && f.split('/').pop().toLowerCase().includes(String(a.pattern).replace(/\*/g, '').toLowerCase())).join('\n') || 'No matches found'); }],
      ['get_file_info', 'Get File Info', 'Returns type and size of a file or folder.', obj({ path: str('Path of the file or folder') }), a => { const x = at(a.path); const f = FS.isFile(sp, x); if (!f && !FS.isDir(sp, x)) throw new Error(`ENOENT: no such file or directory, stat '${x}'`); return text(`path: ${x}\nisDirectory: ${!f}\nisFile: ${f}\nsize: ${f ? new Blob([sp.fs[x]]).size : 4096}`); }],
      ['list_allowed_directories', 'List Allowed Directories', 'Lists the folders that this server may use.', obj({}), () => text(`Allowed directories:\n${allowed.join('\n')}`)],
    ];
    return { info: { name: 'secure-filesystem-server', version: '0.2.0' }, log: ['Secure MCP Filesystem Server running on stdio', `Allowed directories: ${allowed.join(', ')}`], tools: T };
  }

  /* ---------- @modelcontextprotocol/server-everything ---------- */
  const CITY = { 'New York': [33, 'Cloudy', 82], Chicago: [36, 'Light rain / drizzle', 82], 'Los Angeles': [73, 'Sunny / Clear', 48] };
  const DOCS = { 'features.md': '# Features\n\nThis server has a sample of every feature of the Model Context Protocol: tools, prompts and resources. Use it to try out a client.\n', 'instructions.md': '# How to use this server\n\nCall `echo` first. Then try `get-structured-content`: its answer has text and structured content.\n' };
  const everything = () => ({
    info: { name: 'mcp-servers/everything', title: 'Everything Reference Server', version: '2.0.0' }, log: ['Starting default (STDIO) server...'],
    tools: [
      ['echo', 'Echo Tool', 'Sends the message back.', obj({ message: str('Message to echo') }), a => text(`Echo: ${a.message}`)],
      ['get-sum', 'Get Sum Tool', 'Adds two numbers.', obj({ a: { type: 'number', description: 'First number' }, b: { type: 'number', description: 'Second number' } }), a => text(`The sum of ${a.a} and ${a.b} is ${a.a + a.b}.`)],
      ['get-structured-content', 'Get Structured Content Tool', 'Returns the weather of a city as text and as structured content.', obj({ location: str('City', { enum: Object.keys(CITY) }) }), a => { const [temperature, conditions, humidity] = CITY[a.location]; const o = { temperature, conditions, humidity }; return text(JSON.stringify(o), { structuredContent: o }); }, obj({ temperature: { type: 'number' }, conditions: { type: 'string' }, humidity: { type: 'number' } })],
      ['get-env', 'Print Environment Tool', 'Returns the environment variables of the server process.', obj({}), (a, env) => text(JSON.stringify(Object.assign({ HOME: BAS.HOME, NODE_VERSION: '22.17.0', PATH: '/usr/local/bin:/usr/bin' }, env), null, 2))],
    ],
    prompts: [
      { name: 'simple-prompt', title: 'Simple Prompt', description: 'A prompt with no arguments', get: () => 'This is a simple prompt without arguments.' },
      { name: 'args-prompt', title: 'Arguments Prompt', description: 'A prompt with two arguments, one required and one optional', arguments: [{ name: 'city', description: 'Name of the city', required: true }, { name: 'state', description: 'Name of the state', required: false }], get: a => `What's the weather in ${a.city}${a.state ? ', ' + a.state : ''}?` },
    ],
    resources: Object.keys(DOCS).map(n => ({ uri: 'demo://resource/static/document/' + n, name: n, description: 'Static document of the server', mimeType: 'text/markdown' })),
    templates: [{ uriTemplate: 'demo://resource/dynamic/text/{resourceId}', name: 'Dynamic Text Resource', description: 'Plain text made from the number', mimeType: 'text/plain' }],
    read: uri => { const d = /static\/document\/(.+)$/.exec(uri); if (d && DOCS[d[1]]) return ['text/markdown', DOCS[d[1]]]; const m = /^demo:\/\/resource\/dynamic\/text\/(\d+)$/.exec(uri); return m ? ['text/plain', `Resource ${m[1]}: this is a text resource created at ${new Date().toLocaleTimeString('en-US')}`] : null; },
  });

  /* ---------- one server process ---------- */
  const MCPIO = window.MCPIO = {};
  MCPIO.open = (sp, command, args = [], env = {}) => {
    const line = [command, ...args].join(' '); if (!/^(npx|node|python3?|uvx?|docker)$/.test(command)) throw new Error(`spawn ${command} ENOENT`);
    const S = /server-filesystem/.test(line) ? files(sp, args.slice(args.findIndex(a => /server-filesystem/.test(a)) + 1).concat('/tmp').slice(0, Math.max(1, args.length - args.findIndex(a => /server-filesystem/.test(a)) - 1))) : /server-everything/.test(line) ? everything() : null;
    if (!S) throw new Error('MCP error -32000: Connection closed'); // the process ended without an answer
    const caps = Object.assign({ tools: {} }, S.prompts ? { prompts: {} } : {}, S.resources ? { resources: {} } : {});
    const rpc = m => {
      const P = m.params || {}; const ok = result => ({ jsonrpc: '2.0', id: m.id, result }); const er = (code, message) => ({ jsonrpc: '2.0', id: m.id, error: { code, message } }); if (/^notifications\//.test(m.method)) return null;
      if (m.method === 'initialize') return ok({ protocolVersion: LEGACY.includes(P.protocolVersion) ? P.protocolVersion : LEGACY[0], capabilities: caps, serverInfo: S.info }); if (m.method === 'ping') return ok({});
      if (m.method === 'tools/list') return ok({ tools: S.tools.map(([name, title, description, inputSchema, , outputSchema]) => Object.assign({ name, title, description, inputSchema }, outputSchema ? { outputSchema } : {})) });
      if (m.method === 'tools/call') { const t = S.tools.find(x => x[0] === P.name); if (!t) return er(-32602, `MCP error -32602: Tool ${P.name} not found`); const e = LP.ev.schemaErr(t[3], P.arguments || {}, 'arguments'); if (e) return ok(bad(`MCP error -32602: Input validation error: ${e}`)); try { return ok(t[4](P.arguments || {}, env)); } catch (x) { return ok(bad(x.message)); } }
      if (S.prompts && m.method === 'prompts/list') return ok({ prompts: S.prompts.map(p => { const o = Object.assign({}, p); delete o.get; return o; }) });
      if (S.prompts && m.method === 'prompts/get') { const p = S.prompts.find(x => x.name === P.name); if (!p) return er(-32602, `Prompt ${P.name} not found`); const miss = (p.arguments || []).find(x => x.required && !(P.arguments || {})[x.name]); return miss ? er(-32602, `Missing required argument: ${miss.name}`) : ok({ messages: [{ role: 'user', content: { type: 'text', text: p.get(P.arguments || {}) } }] }); }
      if (S.resources && m.method === 'resources/list') return ok({ resources: S.resources }); if (S.resources && m.method === 'resources/templates/list') return ok({ resourceTemplates: S.templates });
      if (S.resources && m.method === 'resources/read') { const r = S.read(P.uri); return r ? ok({ contents: [{ uri: P.uri, mimeType: r[0], text: r[1] }] }) : er(-32002, `Resource ${P.uri} not found`); }
      return er(-32601, 'Method not found');
    };
    return { rpc, log: S.log };
  };
})();
