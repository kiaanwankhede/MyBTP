/* Images, audio and video for MyBTP's practice model. A real multimodal model looks at the pixels or listens to the sound;
   MyBTP's rule-based model recognises the sample media of SAP's tutorials and of MyBTP (by URL, file name or content hash)
   and answers questions about them. Any other file is described from its header only (type, size, pixels, duration). */
'use strict';
(function () {
  const SAP_IMG = 'https://raw.githubusercontent.com/SAP-samples/ai-core-samples/main/09_BusinessAIWeek/images/';
  const fnv = s => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(16); };
  const DESK = 'The photo shows the corner of an office desk in a cubicle with maroon fabric partition walls. In the middle stands a tall **blue metal water bottle** with a silver cap. Behind it, on the left, is a black **power strip** with an orange switch that is on and one plug in it. In front lies a pair of black **over-ear headphones** on a dark mouse pad, and a beige office chair is partly visible on the right.';
  const OCR = 'Dear User,\nHandwrytten uses robotic handwriting machines that use an actual pen to write your message. The results are virtually indistinguishable from actual handwriting.\nTry it today!\nThe Robot';
  const CALL = 'Hello, this is Maria Lopez from Acme Logistics. Our order 4711 arrived two days late, and one pallet of printer paper was damaged. Please send a replacement and call me back today.';
  const M = [
    { id: 'desk', kind: 'image', names: ['sceneDetection.jpg', 'objectDetection.jpg'], h: ['fcbe3de'], w: 1920, ht: 1080, short: 'A blue water bottle, a power strip and black headphones on a desk in an office cubicle.', desc: DESK,
      qa: [[/\b(how many|count|number of)\b.*\bbottles?\b|\bbottles?\b.*\b(colou?r|count|how many)\b/, 'There is **1 bottle** in the image: a **blue** metal water bottle with a silver (stainless steel) cap.'],
        [/\b(objects?|items?|things|detect|list|identify)\b/, 'Objects in the image:\n\n| Object | Count | Colour |\n|---|---|---|\n| Water bottle | 1 | Blue, silver cap |\n| Power strip (one switch, two sockets) | 1 | Black, orange switch light |\n| Over-ear headphones | 1 | Black |\n| Mouse pad | 1 | Dark grey |\n| Office chair (partly visible) | 1 | Beige |'],
        [/\b(safety|risk|hazard|danger|unsafe)/, 'The main risk is the **water bottle standing close to the switched-on power strip**: if it tips over, liquid could reach the sockets. The headphones on the desk edge and the chair are only minor snag points. Move the bottle away from the power strip.'],
        [/\b(brand|logo|sponsor)/, 'No brand name is readable. The headphones carry a small logo on the headband that is too small to read; there are no sponsorships or posters.'],
        [/\b(where|place|setting|location)\b/, 'It is an office cubicle: fabric partition walls, a desk with a power strip, headphones and a water bottle.']] },
    { id: 'graph', kind: 'image', names: ['graph.jpg'], h: ['45f92d6b'], w: 1281, ht: 774, short: 'A line chart of a stock index rising from about 12,000 in 2011 to nearly 40,000 in 2024.',
      desc: 'This is a **line chart of a stock market index from 2011 to mid-2024**, drawn on a logarithmic scale (gridlines at 15,000 to 40,000). The values match the **Dow Jones Industrial Average**.\n\n- 2011: about 11,000 to 12,000\n- Early 2018: about 26,000 after a steady climb\n- March 2020: a sharp drop to about 18,500 (the COVID-19 crash)\n- End of 2021: recovered to about 36,000\n- 2022: falls back to about 29,000\n- 2024: a new high near 40,000\n\nOverall the index more than tripled in 13 years.',
      qa: [[/\b(lowest|minimum|crash|drop|fell)\b/, 'The sharpest drop is in **March 2020**, when the index fell from about 29,500 to about 18,500 within a few weeks (the COVID-19 crash). It recovered by the end of 2020.'],
        [/\b(highest|maximum|peak|record)\b/, 'The highest values are at the right end, in **2024**, just under **40,000**.'],
        [/\b(trend|overall)\b/, 'The trend is clearly upward: from about 12,000 in 2011 to about 39,000 in 2024, with dips in 2015/16, 2018, 2020 and 2022.']] },
    { id: 'math', kind: 'image', names: ['math.jpg'], h: ['3b0b98d5'], w: 339, ht: 55, short: 'The equation (2x − 10)/2 = 3(x − 1).',
      desc: 'The image shows the equation **(2x − 10)/2 = 3(x − 1)**.',
      qa: [[/\b(solve|find|value|x\b|answer|calculate)/, 'The image asks to solve **(2x − 10)/2 = 3(x − 1)**.\n\n1. Simplify the left side: (2x − 10)/2 = x − 5\n2. Expand the right side: 3(x − 1) = 3x − 3\n3. So x − 5 = 3x − 3\n4. Subtract x and add 3: −2 = 2x\n5. Divide by 2: **x = −1**\n\nCheck: (2·(−1) − 10)/2 = −6 and 3(−1 − 1) = −6. ✓']] },
    { id: 'ocr', kind: 'image', names: ['handwrittenText.png'], h: ['b7c0de30'], w: 1108, ht: 792, short: 'A handwritten note in blue ink that begins "Dear User,".',
      desc: 'A short note handwritten in blue ink on white paper. It reads:\n\n' + OCR.split('\n').map(l => '> ' + l).join('\n'),
      qa: [[/\b(extract|text|read|transcrib|ocr|written|say)\b/, OCR], [/\b(sign|who wrote|author|from)\b/, 'The note is signed **"The Robot"**.']] },
    { id: 'call', kind: 'audio', names: ['support-call.mp3', 'support-call.wav'], h: ['fa073dd4'], dur: 11.5, short: 'A customer call about a late delivery and a damaged pallet.',
      desc: `A voice message of about 12 seconds in **English**, spoken calmly by one woman. She says:\n\n> ${CALL}\n\nThe caller reports a late delivery (order 4711) and a damaged pallet of printer paper and asks for a replacement and a call back today.`,
      qa: [[/\b(friendly conversation|reply naturally|respond)\b/, 'Hi Maria, thanks for letting us know, and I am sorry that order 4711 came two days late with a damaged pallet. I will arrange a replacement pallet of printer paper right away and call you back today with the delivery date.'],
        [/\b(language)\b/, 'The language is **English** (US accent), one speaker.'],
        [/\b(what was said|transcri|word|exact)/, CALL],
        [/\b(tone|sentiment|mood|emotion|angry)/, 'The tone is calm and polite but clearly dissatisfied: the caller complains about a late, partly damaged delivery and asks for quick action. Sentiment: **negative**.'],
        [/\b(summar|about|gist)/, 'Maria Lopez from Acme Logistics says order 4711 arrived two days late with one damaged pallet of printer paper; she wants a replacement and a call back today.']] },
    { id: 'conveyor', kind: 'video', names: ['conveyor-dock3.mp4'], h: ['951a9331'], dur: 8, w: 640, ht: 360, short: 'Cartons moving on an outbound conveyor at dock 3; a red warning light comes on after 5 seconds.',
      desc: 'An 8-second clip of the **outbound conveyor at dock 3** (caption "DOCK 3 08:15" at the top, "Outbound conveyor" at the bottom). Three brown cartons move from left to right along a dark belt at a steady pace. At about **0:05 a red warning light** in the top-right corner switches on and stays on until the end. No people are visible.',
      qa: [[/\b(how many|count)\b.*\b(box|carton|package|parcel)/, 'Three cartons are on the belt at the same time; as they leave on the right, new ones enter on the left.'],
        [/\b(warning|light|alarm|red|when)\b/, 'A red warning light in the top-right corner turns on at about **0:05** and stays on until the clip ends at 0:08.'],
        [/\b(time|clock|o.?clock)\b/, 'The caption shows **08:15** at dock 3.']] },
  ];
  // header facts of a file that is not a known sample
  const b64bytes = (b, n) => { try { const s = atob(b.slice(0, Math.ceil(n / 3) * 4 + 8)); return Array.from(s, c => c.charCodeAt(0)); } catch (e) { return []; } };
  function header(mime, b64) {
    const u = b64bytes(b64 || '', 4096); const size = Math.floor((b64 || '').length * 3 / 4);
    if (u[0] === 0x89 && u[1] === 0x50) return { fmt: 'PNG', w: (u[16] << 24 | u[17] << 16 | u[18] << 8 | u[19]) >>> 0, ht: (u[20] << 24 | u[21] << 16 | u[22] << 8 | u[23]) >>> 0, size };
    if (u[0] === 0xff && u[1] === 0xd8) { for (let i = 2; i < u.length - 9;) { if (u[i] !== 0xff) { i++; continue; } const m = u[i + 1]; if (m >= 0xc0 && m <= 0xc3) return { fmt: 'JPEG', ht: u[i + 5] << 8 | u[i + 6], w: u[i + 7] << 8 | u[i + 8], size }; i += 2 + (u[i + 2] << 8 | u[i + 3]); } return { fmt: 'JPEG', size }; }
    if (u[0] === 0x47 && u[1] === 0x49) return { fmt: 'GIF', w: u[6] | u[7] << 8, ht: u[8] | u[9] << 8, size };
    if (String.fromCharCode(...u.slice(0, 4)) === 'RIFF' && String.fromCharCode(...u.slice(8, 12)) === 'WAVE') { const rate = u[24] | u[25] << 8 | u[26] << 16; const br = u[28] | u[29] << 8 | u[30] << 16 | u[31] << 24; return { fmt: 'WAV', rate, dur: br ? size / br : 0, size }; }
    if (String.fromCharCode(...u.slice(0, 3)) === 'ID3' || (u[0] === 0xff && (u[1] & 0xe0) === 0xe0)) return { fmt: 'MP3', size };
    if (String.fromCharCode(...u.slice(4, 8)) === 'ftyp') return { fmt: /quicktime|mov/.test(mime) ? 'MOV' : 'MP4', size };
    if (String.fromCharCode(...u.slice(0, 4)) === '%PDF') return { fmt: 'PDF', size };
    return { fmt: (mime || 'binary').split('/').pop().toUpperCase(), size };
  }
  // f: { name, type, url } (url: http(s) or data URL) or { type, data } (base64)
  function split(f) {
    let mime = f.type || f.mime_type || '', b64 = f.data || '', url = f.url || '';
    const dm = /^data:([^;,]*)(?:;[^,]*)?,(.*)$/s.exec(url); if (dm) { mime = mime || dm[1]; b64 = dm[2]; url = ''; }
    const name = f.name || (url ? decodeURIComponent(url.split('?')[0].split('/').pop()) : '');
    return { mime, b64, url, name };
  }
  function identify(f) {
    const x = split(f); const h = x.b64 ? fnv(x.b64) : '';
    const known = M.find(m => (h && m.h.includes(h)) || (x.name && m.names.some(n => n.toLowerCase() === x.name.toLowerCase())));
    return Object.assign(x, { known, kind: known ? known.kind : /^image\//.test(x.mime) ? 'image' : /^audio\//.test(x.mime) ? 'audio' : /^video\//.test(x.mime) ? 'video' : /pdf/.test(x.mime) ? 'pdf' : (/\.(png|jpe?g|gif|webp)$/i.test(x.name) ? 'image' : /\.(mp3|wav|m4a|ogg)$/i.test(x.name) ? 'audio' : /\.(mp4|mov|avi|webm)$/i.test(x.name) ? 'video' : 'file') });
  }
  const KB = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  function answerOne(x, q) {
    const k = x.known; const p = q.toLowerCase();
    if (k) {
      const hit = k.qa.find(([re]) => re.test(p)); if (hit) return hit[1];
      if (/\b(one line|one sentence|short|briefly|caption)\b/.test(p)) return k.short;
      return k.desc;
    }
    if (x.url && !x.b64) return `I could not open the ${x.kind} at ${x.url}. *MyBTP's practice model reads only the sample media of SAP's tutorials and of MyBTP; it does not download other URLs.*`;
    const hd = header(x.mime, x.b64);
    const facts = [hd.fmt, hd.w ? `${hd.w} × ${hd.ht} pixels` : '', hd.dur ? `about ${hd.dur.toFixed(1)} seconds` : '', hd.rate ? `${hd.rate} Hz` : '', hd.size ? KB(hd.size) : ''].filter(Boolean).join(', ');
    return `I received ${x.kind === 'image' ? 'an image' : x.kind === 'audio' ? 'an audio clip' : x.kind === 'video' ? 'a video' : 'a file'}${x.name ? ` (**${x.name}**)` : ''}: ${facts}.\n\n*MyBTP's practice model recognises only the sample media (SAP's tutorial images, MyBTP's support-call.mp3 and conveyor-dock3.mp4); for other files it can only read the header. A real multimodal model such as gpt-5.4 or gemini-3.5-flash would describe the content.*`;
  }
  // for names that are not in the model library
  const IMG_MODELS = /gpt-4o|gpt-4\.1|gpt-[5-9]|gemini|claude|anthropic|mistral-(?:medium|small)|o3|o4|llama-4|nova-pro|nova-lite/i;
  const AV_MODELS = /gemini|gpt-4o-audio|gpt-realtime/i;
  FakeLLM.MEDIA = M; FakeLLM.SAP_IMG = SAP_IMG; FakeLLM.mediaHash = fnv;
  FakeLLM.mediaOf = f => identify(f);
  // answer a question about attached media; null when there is nothing to look at
  FakeLLM.media = (files, question, model) => {
    const xs = (files || []).map(identify).filter(x => x.kind !== 'pdf' && x.kind !== 'file'); if (!xs.length) return null;
    const mn = String(model || '').replace(/[@:].*$/, ''); const md = typeof ALL_MODELS !== 'undefined' ? ALL_MODELS.find(x => x.id === mn || x.key === model) : null;
    const can = k => md ? md.inputs.includes(k) : (k === 'Image' ? IMG_MODELS : AV_MODELS).test(mn);
    if (mn && xs.some(x => x.kind === 'image') && !can('Image')) return `The model ${mn} accepts text only. Pick a model with image input (for example gpt-5.4 or gemini-3.5-flash).`;
    const av = xs.find(x => x.kind === 'audio' || x.kind === 'video'); if (mn && av && !can(av.kind === 'audio' ? 'Audio' : 'Video')) return `The model ${mn} does not accept ${av.kind} input. Use a Gemini model (for example gemini-3.5-flash) for audio and video.`;
    const q = String(question || '').trim() || 'Describe this.';
    if (xs.length === 1) return answerOne(xs[0], q);
    return xs.map((x, i) => `**${x.kind === 'image' ? 'Image' : x.kind === 'audio' ? 'Audio' : 'Video'} ${i + 1}${x.name ? ` (${x.name})` : ''}:** ${answerOne(x, q)}`).join('\n\n');
  };
  // media parts of a chat message: OpenAI image_url / input_audio / file, Gemini inline_data / file_data, Anthropic image
  FakeLLM.mediaParts = content => {
    const out = []; (Array.isArray(content) ? content : []).forEach(c => {
      if (!c || typeof c !== 'object') return;
      if (c.type === 'image_url' && c.image_url) out.push({ url: typeof c.image_url === 'string' ? c.image_url : c.image_url.url });
      else if (c.type === 'input_audio' && c.input_audio) out.push({ type: 'audio/' + (c.input_audio.format || 'wav'), data: c.input_audio.data });
      else if (c.type === 'file' && c.file && c.file.file_data) out.push({ name: c.file.filename, url: /^data:/.test(c.file.file_data) ? c.file.file_data : 'data:application/octet-stream;base64,' + c.file.file_data });
      else if (c.inline_data || c.inlineData) { const d = c.inline_data || c.inlineData; out.push({ type: d.mime_type || d.mimeType, data: d.data }); }
      else if (c.file_data || c.fileData) { const d = c.file_data || c.fileData; out.push({ type: d.mime_type || d.mimeType, url: d.file_uri || d.fileUri }); }
      else if (c.type === 'image' && c.source) out.push(c.source.type === 'base64' ? { type: c.source.media_type, data: c.source.data } : { url: c.source.url });
    }); return out;
  };
})();
