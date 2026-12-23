/* npm package @modelcontextprotocol/sdk for the Node.js programs of a dev space: the client with its transports for Streamable HTTP,
   for a server that runs as a local process (stdio) and for the older SSE. The HTTP requests use the fetch of the program (js/bas-js.js),
   so a deployed app, the MCP gateway or cds watch answers them like any other client.
   Every sub-path of the package has its own exports: client/index.js, client/streamableHttp.js, client/stdio.js, client/sse.js,
   client/auth.js and types.js. MCP servers of a dev space are CAP services (js/cap-mcp.js), so the server classes only say so. */
(function () {
  'use strict';
  const BAS = window.BAS; if (!BAS) return;
  const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
  const ErrorCode = { ConnectionClosed: -32000, RequestTimeout: -32001, ParseError: -32700, InvalidRequest: -32600, MethodNotFound: -32601, InvalidParams: -32602, InternalError: -32603 };
  class McpError extends Error { constructor(code, message, data) { super(`MCP error ${code}: ${message}`); this.name = 'McpError'; this.code = code; if (data !== undefined) this.data = data; } }
  class StreamableHTTPError extends Error { constructor(code, message) { super(`Streamable HTTP error: ${message}`); this.name = 'StreamableHTTPError'; this.code = code; } }
  class SseError extends Error { constructor(code, message) { super(`SSE error: ${message}`); this.name = 'SseError'; this.code = code; } }
  class UnauthorizedError extends Error { constructor(message) { super(message || 'Unauthorized'); this.name = 'UnauthorizedError'; } }

  const rootOf = cx => BAS.fs.projectOf(cx.sp, cx.cwd + '/x') || cx.cwd;
  // the JSON-RPC messages of an event stream
  const events = text => String(text).split(/\r?\n\r?\n/).map(b => b.split(/\r?\n/).filter(l => /^data:/.test(l)).map(l => l.slice(5).replace(/^ /, '')).join('\n')).filter(Boolean).map(d => JSON.parse(d));

  function sdkOf(cx) {
    const pause = ms => new Promise(r => cx.setTimeout(r, ms));
    // Streamable HTTP: one POST per message. The answer is JSON or an event stream, a session ID goes back with every further request
    class StreamableHTTPClientTransport {
      constructor(url, options = {}) { this.url = url instanceof URL ? url : new URL(url); this.options = options; this.sessionId = options.sessionId; this.started = false; }
      async start() { if (this.started) throw new Error('This transport has been started before. Client.connect() starts it, and a new connection needs a new transport.'); this.started = true; }
      setProtocolVersion(v) { this.version = v; }
      async headers(more) {
        const h = new Headers((this.options.requestInit || {}).headers || {}); const tokens = this.options.authProvider && await this.options.authProvider.tokens(); if (tokens && tokens.access_token) h.set('authorization', `Bearer ${tokens.access_token}`);
        if (this.sessionId) h.set('mcp-session-id', this.sessionId); if (this.version) h.set('mcp-protocol-version', this.version); Object.entries(more).forEach(([k, v]) => h.set(k, v)); return h;
      }
      async send(message) {
        if (!this.started) throw new Error('Not connected'); await pause(60); const fetch = this.options.fetch || cx.fetch;
        const res = await fetch(this.url, { method: 'POST', headers: await this.headers({ 'content-type': 'application/json', accept: 'application/json, text/event-stream' }), body: JSON.stringify(message) }); if (res.headers.get('mcp-session-id')) this.sessionId = res.headers.get('mcp-session-id');
        const text = await res.text(); if (res.status === 401 && this.options.authProvider) throw new UnauthorizedError(); if (!res.ok) throw new StreamableHTTPError(res.status, `Error POSTing to endpoint: ${text}`);
        if (message.method === 'notifications/initialized') { this.listen().catch(e => { if (this.onerror) this.onerror(e); }); return []; } if (res.status === 202 || message.id === undefined) return [];
        const type = res.headers.get('content-type') || ''; if (/text\/event-stream/.test(type)) return events(text); if (/application\/json/.test(type)) { const j = JSON.parse(text); return Array.isArray(j) ? j : [j]; } throw new StreamableHTTPError(-1, `Unexpected content type: ${type}`);
      }
      // messages that the server sends by itself come over a GET; a server without such a stream answers 405, which is no error
      async listen() { const res = await (this.options.fetch || cx.fetch)(this.url, { method: 'GET', headers: await this.headers({ accept: 'text/event-stream' }) }); if (!res.ok && res.status !== 405) throw new StreamableHTTPError(res.status, `Failed to open SSE stream: ${res.statusText}`); }
      async terminateSession() { if (!this.sessionId) return; const res = await (this.options.fetch || cx.fetch)(this.url, { method: 'DELETE', headers: await this.headers({}) }); if (!res.ok && res.status !== 405) throw new StreamableHTTPError(res.status, `Failed to terminate session: ${res.statusText}`); this.sessionId = undefined; }
      async close() { this.started = false; if (this.onclose) this.onclose(); }
    }
    // a server that the client starts itself, for example npx -y @modelcontextprotocol/server-everything (js/mcp-stdio.js)
    class StdioClientTransport {
      constructor(server) { this.server = server || {}; }
      async start() { if (this.io) throw new Error('This transport has been started before.'); await pause(300); this.io = MCPIO.open(cx.sp, this.server.command, this.server.args || [], Object.assign({}, this.server.env)); if (this.server.stderr !== 'ignore' && this.server.stderr !== 'pipe') this.io.log.forEach(l => cx.err(l)); }
      setProtocolVersion() { /* only for HTTP */ }
      async send(message) { if (!this.io) throw new Error('Not connected'); await pause(20); const r = this.io.rpc(message); return r ? [r] : []; }
      async close() { this.io = null; if (this.onclose) this.onclose(); }
    }
    class SSEClientTransport {
      constructor(url, options = {}) { this.url = url instanceof URL ? url : new URL(url); this.options = options; }
      async start() { const h = new Headers((this.options.requestInit || {}).headers || {}); h.set('accept', 'text/event-stream'); const res = await cx.fetch(this.url, { method: 'GET', headers: h }); throw new SseError(res.status, res.ok ? `Invalid content type, expected "text/event-stream"` : `Non-200 status code (${res.status})`); } // no practice server offers this older way
      async send() { throw new Error('Not connected'); }
      async close() { if (this.onclose) this.onclose(); }
    }

    class Client {
      constructor(info, options = {}) { this.info = info; this.options = options; this.id = 0; this.schemas = {}; }
      async connect(transport, options) {
        if (this.transport) throw new Error('The client is connected already. Call close() first, or use one Client for each server.'); await transport.start(); this.transport = transport;
        try {
          const r = await this.request({ method: 'initialize', params: { protocolVersion: VERSIONS[0], capabilities: this.options.capabilities || {}, clientInfo: this.info } }, null, options); if (!VERSIONS.includes(r.protocolVersion)) throw new Error(`Server's protocol version is not supported: ${r.protocolVersion}`);
          this.server = r; transport.setProtocolVersion(r.protocolVersion); await this.notification({ method: 'notifications/initialized' });
        } catch (e) { await this.close(); throw e; }
      }
      async request({ method, params }, schema, options = {}) {
        if (!this.transport) throw new Error('Not connected'); const id = this.id++; const ms = (options || {}).timeout || 60000; let timer;
        const late = new Promise((ok, no) => { timer = cx.setTimeout(() => no(new McpError(ErrorCode.RequestTimeout, 'Request timed out', { timeout: ms })), ms); });
        try { const m = (await Promise.race([this.transport.send(Object.assign({ jsonrpc: '2.0', id, method }, params ? { params } : {})), late])).find(x => x.id === id); if (!m) throw new McpError(ErrorCode.ConnectionClosed, 'Connection closed'); if (m.error) throw new McpError(m.error.code, m.error.message, m.error.data); return m.result; } finally { cx.clearTimeout(timer); }
      }
      async notification({ method, params }) { if (!this.transport) throw new Error('Not connected'); await this.transport.send(Object.assign({ jsonrpc: '2.0', method }, params ? { params } : {})); }
      getServerCapabilities() { return (this.server || {}).capabilities; }
      getServerVersion() { return (this.server || {}).serverInfo; }
      getInstructions() { return (this.server || {}).instructions; }
      async ping(options) { return this.request({ method: 'ping' }, null, options); }
      async listTools(params, options) { const r = await this.request({ method: 'tools/list', params }, null, options); (r.tools || []).forEach(t => { this.schemas[t.name] = t.outputSchema; }); return r; }
      async callTool(params, schema, options) { const r = await this.request({ method: 'tools/call', params }, schema, options); if (this.schemas[(params || {}).name] && !r.structuredContent && !r.isError) throw new McpError(ErrorCode.InvalidRequest, `Tool ${params.name} has an output schema but did not return structured content`); return r; }
      async listResources(params, options) { return this.request({ method: 'resources/list', params }, null, options); }
      async listResourceTemplates(params, options) { return this.request({ method: 'resources/templates/list', params }, null, options); }
      async readResource(params, options) { return this.request({ method: 'resources/read', params }, null, options); }
      async listPrompts(params, options) { return this.request({ method: 'prompts/list', params }, null, options); }
      async getPrompt(params, options) { return this.request({ method: 'prompts/get', params }, null, options); }
      async complete(params, options) { return this.request({ method: 'completion/complete', params }, null, options); }
      async setLoggingLevel(level, options) { return this.request({ method: 'logging/setLevel', params: { level } }, null, options); }
      setNotificationHandler() { /* the practice servers send no messages by themselves */ }
      setRequestHandler() { /* nor requests to the client */ }
      async close() { const t = this.transport; this.transport = null; if (t) await t.close(); if (this.onclose) this.onclose(); }
    }
    return { Client, StreamableHTTPClientTransport, StdioClientTransport, SSEClientTransport };
  }

  // the result schemas of types.js are accepted wherever the SDK takes them
  const schema = name => ({ name, parse: v => v, safeParse: data => ({ success: true, data }) }); const RESULTS = ['Result', 'InitializeResult', 'ListToolsResult', 'CallToolResult', 'ListResourcesResult', 'ListResourceTemplatesResult', 'ReadResourceResult', 'ListPromptsResult', 'GetPromptResult', 'Tool', 'Resource', 'Prompt'];
  const none = name => ({ [name]: class { constructor() { throw new Error(`${name}: MyBTP runs MCP servers as CAP services. Add @cap-js/mcp to a CAP project and annotate a service with @mcp.`); } } });
  const PARTS = { client: ['Client'], 'client/index.js': ['Client'], 'client/streamableHttp.js': ['StreamableHTTPClientTransport'], 'client/stdio.js': ['StdioClientTransport'], 'client/sse.js': ['SSEClientTransport'] };
  const MORE = { 'client/streamableHttp.js': { StreamableHTTPError }, 'client/sse.js': { SseError }, 'client/stdio.js': { getDefaultEnvironment: () => ({ HOME: BAS.HOME, PATH: '/usr/local/bin:/usr/bin:/bin', SHELL: '/bin/bash', USER: 'user' }) }, 'client/auth.js': { UnauthorizedError },
    'types.js': Object.assign({ McpError, ErrorCode, LATEST_PROTOCOL_VERSION: VERSIONS[0], SUPPORTED_PROTOCOL_VERSIONS: VERSIONS, JSONRPC_VERSION: '2.0' }, Object.fromEntries(RESULTS.map(n => [n + 'Schema', schema(n)]))),
    'server/mcp.js': none('McpServer'), 'server/index.js': none('Server'), server: none('Server'), 'server/stdio.js': none('StdioServerTransport'), 'server/streamableHttp.js': none('StreamableHTTPServerTransport') };
  BAS.nodeModules = BAS.nodeModules || {};
  BAS.nodeModules['@modelcontextprotocol/sdk'] = (cx, name) => {
    const part = String(name || '').split('/').slice(2).join('/'); if (!PARTS[part] && !MORE[part]) throw Object.assign(new Error(`Cannot find module '${rootOf(cx)}/node_modules/@modelcontextprotocol/sdk/dist/cjs/${part || 'index.js'}'`), { code: 'MODULE_NOT_FOUND' });
    const sdk = cx.mcpSdk = cx.mcpSdk || sdkOf(cx); return Object.assign(Object.fromEntries((PARTS[part] || []).map(n => [n, sdk[n]])), MORE[part]);
  };
})();
