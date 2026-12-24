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
    { id: 'desk', kind: 'image', about: /\b(?:desk|bottles?|headphones?|chair|power strip|objects?|cubicle|office)\b/, names: ['sceneDetection.jpg', 'objectDetection.jpg'], h: ['fcbe3de'], w: 1920, ht: 1080, short: 'A blue water bottle, a power strip and black headphones on a desk in an office cubicle.', desc: DESK,
      qa: [[/\b(how many|count|number of)\b.*\bbottles?\b|\bbottles?\b.*\b(colou?r|count|how many)\b/, 'There is **1 bottle** in the image: a **blue** metal water bottle with a silver (stainless steel) cap.'],
        [/\b(objects?|items?|things|detect|list|identify)\b/, 'Objects in the image:\n\n| Object | Count | Colour |\n|---|---|---|\n| Water bottle | 1 | Blue, silver cap |\n| Power strip (one switch, two sockets) | 1 | Black, orange switch light |\n| Over-ear headphones | 1 | Black |\n| Mouse pad | 1 | Dark grey |\n| Office chair (partly visible) | 1 | Beige |'],
        [/\b(safety|risk|hazard|danger|unsafe)/, 'The main risk is the **water bottle standing close to the switched-on power strip**: if it tips over, liquid could reach the sockets. The headphones on the desk edge and the chair are only minor snag points. Move the bottle away from the power strip.'],
        [/\b(brand|logo|sponsor)/, 'No brand name is readable. The headphones carry a small logo on the headband that is too small to read; there are no sponsorships or posters.'],
        [/\b(where|place|setting|location)\b/, 'It is an office cubicle: fabric partition walls, a desk with a power strip, headphones and a water bottle.']] },
    { id: 'graph', kind: 'image', about: /\b(?:graph|index|line|trend|crash|curve|peak|market)\b/, names: ['graph.jpg'], h: ['45f92d6b'], w: 1281, ht: 774, short: 'A line chart of a stock index rising from about 12,000 in 2011 to nearly 40,000 in 2024.',
      desc: 'This is a **line chart of a stock market index from 2011 to mid-2024**, drawn on a logarithmic scale (gridlines at 15,000 to 40,000). The values match the **Dow Jones Industrial Average**.\n\n- 2011: about 11,000 to 12,000\n- Early 2018: about 26,000 after a steady climb\n- March 2020: a sharp drop to about 18,500 (the COVID-19 crash)\n- End of 2021: recovered to about 36,000\n- 2022: falls back to about 29,000\n- 2024: a new high near 40,000\n\nOverall the index more than tripled in 13 years.',
      qa: [[/\b(lowest|minimum|crash|drop|fell)\b/, 'The sharpest drop is in **March 2020**, when the index fell from about 29,500 to about 18,500 within a few weeks (the COVID-19 crash). It recovered by the end of 2020.'],
        [/\b(highest|maximum|peak|record)\b/, 'The highest values are at the right end, in **2024**, just under **40,000**.'],
        [/\b(trend|overall)\b/, 'The trend is clearly upward: from about 12,000 in 2011 to about 39,000 in 2024, with dips in 2015/16, 2018, 2020 and 2022.']] },
    { id: 'math', kind: 'image', about: /\b(?:equation|solve|solution|formula|x)\b/, names: ['math.jpg'], h: ['3b0b98d5'], w: 339, ht: 55, short: 'The equation (2x − 10)/2 = 3(x − 1).',
      desc: 'The image shows the equation **(2x − 10)/2 = 3(x − 1)**.',
      qa: [[/\b(solve|find|value|x\b|answer|calculate)/, 'The image asks to solve **(2x − 10)/2 = 3(x − 1)**.\n\n1. Simplify the left side: (2x − 10)/2 = x − 5\n2. Expand the right side: 3(x − 1) = 3x − 3\n3. So x − 5 = 3x − 3\n4. Subtract x and add 3: −2 = 2x\n5. Divide by 2: **x = −1**\n\nCheck: (2·(−1) − 10)/2 = −6 and 3(−1 − 1) = −6. ✓']] },
    { id: 'ocr', kind: 'image', about: /\b(?:handwrit\w+|note|text|letter)\b/, names: ['handwrittenText.png'], h: ['b7c0de30'], w: 1108, ht: 792, short: 'A handwritten note in blue ink that begins "Dear User,".',
      desc: 'A short note handwritten in blue ink on white paper. It reads:\n\n' + OCR.split('\n').map(l => '> ' + l).join('\n'),
      qa: [[/\b(extract|text|read|transcrib|ocr|written|say)\b/, OCR], [/\b(sign|who wrote|author|from)\b/, 'The note is signed **"The Robot"**.']] },
    { id: 'call', kind: 'audio', about: /\b(?:call(?:er)?|customer|order|pallet|transcri\w+|speaker)\b/, names: ['support-call.mp3', 'support-call.wav'], h: ['fa073dd4'], dur: 11.5, short: 'A customer call about a late delivery and a damaged pallet.',
      desc: `A voice message of about 12 seconds in **English**, spoken calmly by one woman. She says:\n\n> ${CALL}\n\nThe caller reports a late delivery (order 4711) and a damaged pallet of printer paper and asks for a replacement and a call back today.`,
      qa: [[/\b(friendly conversation|reply naturally|respond)\b/, 'Hi Maria, thanks for letting us know, and I am sorry that order 4711 came two days late with a damaged pallet. I will arrange a replacement pallet of printer paper right away and call you back today with the delivery date.'],
        [/\b(language)\b/, 'The language is **English** (US accent), one speaker.'],
        [/\b(what was said|transcri|word|exact)/, CALL],
        [/\b(tone|sentiment|mood|emotion|angry)/, 'The tone is calm and polite but clearly dissatisfied: the caller complains about a late, partly damaged delivery and asks for quick action. Sentiment: **negative**.'],
        [/\b(summar|about|gist)/, 'Maria Lopez from Acme Logistics says order 4711 arrived two days late with one damaged pallet of printer paper; she wants a replacement and a call back today.']] },
    { id: 'conveyor', kind: 'video', about: /\b(?:conveyor|cartons?|box(?:es)?|belt|light|dock)\b/, names: ['conveyor-dock3.mp4'], h: ['951a9331'], dur: 8, w: 640, ht: 360, short: 'Cartons moving on an outbound conveyor at dock 3; a red warning light comes on after 5 seconds.',
      desc: 'An 8-second clip of the **outbound conveyor at dock 3** (caption "DOCK 3 08:15" at the top, "Outbound conveyor" at the bottom). Three brown cartons move from left to right along a dark belt at a steady pace. At about **0:05 a red warning light** in the top-right corner switches on and stays on until the end. No people are visible.',
      qa: [[/\b(how many|count)\b.*\b(box|carton|package|parcel)/, 'Three cartons are on the belt at the same time; as they leave on the right, new ones enter on the left.'],
        [/\b(warning|light|alarm|red|when)\b/, 'A red warning light in the top-right corner turns on at about **0:05** and stays on until the clip ends at 0:08.'],
        [/\b(time|clock|o.?clock)\b/, 'The caption shows **08:15** at dock 3.']] },
    { id: 'shelf', kind: 'image', about: /\b(?:shel(?:f|ves)|box(?:es)?|cereals?|products?|stores?|supermarket|boards?|oats?|corn|choco\w*|bran|honey|rice)\b/, names: ['cereal-shelf.png'], h: [], w: 640, ht: 420, short: 'A supermarket shelf with 18 cereal boxes of six products on three boards.',
      desc: 'The picture shows a **supermarket shelf with cereal boxes**. On each of the three boards stand six boxes side by side, 18 in all. There are six products, and each appears three times: **Oat Crunch, Corn Flakes, Choco Puffs, Bran Plus, Honey Rings** and **Rice Pops**. Every box has its own colour and the product name in white letters. I see no prices and no brand names.',
      qa: [[/\bingredients?\b|\bgrains?\b|\bgroup\b|\bcategor|\bsort\b/, 'Grouped by the grain that the names point to:\n\n| Main ingredient | Products |\n|---|---|\n| Oats | Oat Crunch |\n| Corn | Corn Flakes |\n| Bran (mostly wheat) | Bran Plus |\n| Rice | Rice Pops |\n| Not clear from the box | Choco Puffs (chocolate), Honey Rings (honey) |\n\nChoco Puffs and Honey Rings only name a flavour. The boxes show no list of ingredients, so check the packaging before you rely on this.'],
        [/\beye[- ]level\b|\bchild(?:ren)?\b|\bkids?\b|\bplacement\b|\bstrateg|\bmarketing\b|\bwhy (?:might|would|does|do|is|are)\b/, 'Products at eye level sell best, because people see them first. For a cereal with chocolate the important eyes are those of a **child**: the child sees the colourful box, asks for it, and the parents often buy it. That is why sweet cereals usually stand on the lower or middle boards, and plain ones with bran or oats higher up.\n\nIn this picture I cannot see such a plan: Choco Puffs stands once on each of the three boards.'],
        [/\bdesign\b|\bcolou?rs?\b|\bpackag|\blook like\b|\blayout\b/, 'All boxes have the same simple design: one strong colour and the product name in bold white letters in the middle.\n\n| Product | Colour of the box |\n|---|---|\n| Oat Crunch | orange brown |\n| Corn Flakes | yellow |\n| Choco Puffs | dark brown |\n| Bran Plus | olive green |\n| Honey Rings | orange |\n| Rice Pops | blue |\n\nThe colours fit the taste: brown for chocolate, yellow for corn, green for the healthy one. White on yellow is hard to read, so Corn Flakes needs a darker colour or a dark font. A picture of the cereal and a claim such as "whole grain" are missing.'],
        [/\bhow many\b|\bcount\b|\bnumber of\b/, 'I count **18 boxes**: three boards with six boxes each. They belong to **6 products**, and each product appears three times.'],
        [/\bhealth|\bsugar|\bnutrition|\bcalor/, 'The boxes show no nutrition facts, so I can only go by the names: **Bran Plus** and **Oat Crunch** usually have more fibre and less sugar, **Choco Puffs** and **Honey Rings** sound sweet. Read the table on the packaging to be sure.'],
        [/\bprices?\b|\bcosts?\b|\bbrands?\b|\blogos?\b|\bmanufacturer/, 'I see neither prices nor a brand or a logo. The boxes carry only the names of the products.'],
        [/\bempty\b|\bout of stock\b|\bmissing\b|\brestock|\bgaps?\b|\border\b/, 'No gap is visible: all 18 places on the three boards are filled, so nothing has to be restocked.'],
        [/\bwhere\b|\bposition\b|\bboards?\b|\btop\b|\bbottom\b|\bmiddle\b/, 'From left to right:\n\n- Top board: Oat Crunch, Corn Flakes, Choco Puffs, Bran Plus, Honey Rings, Rice Pops\n- Middle board: Choco Puffs, Bran Plus, Honey Rings, Rice Pops, Oat Crunch, Corn Flakes\n- Bottom board: Honey Rings, Rice Pops, Oat Crunch, Corn Flakes, Choco Puffs, Bran Plus'],
        [/\bproducts?\b|\bcereals?\b|\bitems?\b|\bobjects?\b|\blist\b|\bidentify\b|\bnames?\b/, 'I see six kinds of breakfast cereal on this shelf:\n\n- Oat Crunch\n- Corn Flakes\n- Choco Puffs\n- Bran Plus\n- Honey Rings\n- Rice Pops\n\nEach one appears three times, once on every board: 18 boxes in all.']] },
  ];
  // the picture of the shelf, drawn here: a sample for the image tutorial and its "Show me" demo
  FakeLLM.shelf = () => new Promise(res => {
    const c = document.createElement('canvas'); c.width = 640; c.height = 420; const g = c.getContext('2d');
    g.fillStyle = '#e9e4da'; g.fillRect(0, 0, 640, 420); g.fillStyle = '#8a6a48'; [130, 270, 410].forEach(y => g.fillRect(0, y, 640, 10));
    const box = [['Oat Crunch', '#c8862a'], ['Corn Flakes', '#e3b92b'], ['Choco Puffs', '#6b3e26'], ['Bran Plus', '#7a8f3a'], ['Honey Rings', '#d9822b'], ['Rice Pops', '#3a7bc8']];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const [n, col] = box[(i + r * 2) % 6]; const x = 12 + i * 104, y = 20 + r * 140; g.fillStyle = col; g.fillRect(x, y, 92, 108); g.fillStyle = '#fff'; g.font = 'bold 13px sans-serif'; g.fillText(n, x + 6, y + 56); }
    c.toBlob(b => res(new File([b], 'cereal-shelf.png', { type: 'image/png' })), 'image/png');
  });
  window.PR_SHELF = async () => { const f = await FakeLLM.shelf(); const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; document.body.appendChild(a); a.click(); a.replaceWith(''); setTimeout(() => URL.revokeObjectURL(a.href), 5000); if (typeof toast === 'function') toast(`Downloaded ${f.name}`); };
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
    return `I received ${x.kind === 'image' ? 'an image' : x.kind === 'audio' ? 'an audio clip' : x.kind === 'video' ? 'a video' : 'a file'}${x.name ? ` (**${x.name}**)` : ''}: ${facts}.\n\n*MyBTP's practice model recognises only the sample media (SAP's tutorial images, MyBTP's cereal-shelf.png, support-call.mp3 and conveyor-dock3.mp4); for other files it can only read the header. A real multimodal model such as gpt-5.4 or gemini-3.5-flash would describe the content.*`;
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
  // a follow-up question about media of an earlier message; '' when the question is about something else.
  // seen: files of the messages that are sent again as context; lost: files of older messages, which the model no longer gets
  const PIC = /\b(?:image|picture|photo|screenshot|diagram|chart|scan|drawing|audio|recording|clip|video)\b|\bdo you see\b|\bwhat else\b|\bvisible\b/;
  const refers = (x, p) => !/\b(?:models?|generate|draw|sap|btp|launchpad)\b/.test(p) && (PIC.test(p) || !!x.known && (x.known.about.test(p) || (p.length < 120 && /\b(?:it|they|them|these|those|this|that)\b/.test(p) && x.known.qa.some(([re]) => re.test(p)))));
  FakeLLM.mediaAgain = (question, model, { seen, lost, size } = {}) => {
    const p = String(question || '').toLowerCase(); const of = fs => (fs || []).map(identify).filter(x => x.kind !== 'pdf' && x.kind !== 'file' && refers(x, p)).pop(); if (!p) return '';
    const x = of(seen); if (x) return FakeLLM.media([{ name: x.name, type: x.mime, data: x.b64, url: x.url }], question, model); const y = of(lost); if (!y) return '';
    const word = { image: 'picture', audio: 'recording', video: 'video' }[y.kind];
    return `I cannot see your ${word} any more. The message with ${y.name ? `**${y.name}**` : `the ${word}`} is not part of this request: **Context History** is set to ${size}, so only the ${size === 1 ? 'newest message goes' : `${size} newest messages go`} to the model.\n\nAttach the ${word} again, or open the settings next to the model name and raise the **Context History**. Every message then costs more tokens, because the ${word} is sent again each time.`;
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
