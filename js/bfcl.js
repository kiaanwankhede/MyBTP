/* Tool calling with prompt optimization (SAP's BFCL tutorials).
   - BFCL.file(): MyBTP's practice dataset in the BFCL v3 "parallel multiple" format (one JSON object per line with
     question, function and answer). It is made up for practice: SAP's tutorials use a file from the Berkeley
     Function-Calling Leaderboard that they do not ship, so this file has the same shape with ten simple tools.
   - BFCL.extract(text): the tool calls a request asks for (weather, currency, restaurant, stock, hotel, distance,
     flights, events, recipes, news), read with patterns. FakeLLM uses it:
       * a system prompt written by the optimizer (it contains BFCL.MARK) gets a JSON object keyed by tool name;
       * the base prompt "You are a helpful assistant." gets prose (no live data), as in SAP's comparison;
       * a json_schema response format built from the tools gets exactly the schema's shape. */
'use strict';
(function () {
  const S = (type, description, extra) => Object.assign({ type, description }, extra || {});
  const TOOLS = [
    { name: 'weather.forecast', description: 'Get the weather forecast for a location for a number of days.', parameters: { type: 'dict', properties: { location: S('string', 'The city, for example Tokyo.'), days: S('integer', 'Number of days to forecast.'), units: S('string', 'Temperature unit.', { enum: ['celsius', 'fahrenheit'] }) }, required: ['location', 'days'] } },
    { name: 'currency_conversion', description: 'Convert an amount of money from one currency to another.', parameters: { type: 'dict', properties: { amount: S('float', 'The amount to convert.'), from_currency: S('string', 'ISO code of the source currency, for example EUR.'), to_currency: S('string', 'ISO code of the target currency, for example USD.') }, required: ['amount', 'from_currency', 'to_currency'] } },
    { name: 'restaurant.search', description: 'Find restaurants in a city by cuisine and price range.', parameters: { type: 'dict', properties: { location: S('string', 'The city.'), cuisine: S('string', 'Type of food, for example Italian.'), price_range: S('string', 'Price range.', { enum: ['budget', 'mid-range', 'fine dining'] }) }, required: ['location', 'cuisine'] } },
    { name: 'stock.get_price', description: 'Get the current stock price of a company.', parameters: { type: 'dict', properties: { company: S('string', 'Company name, for example Apple.') }, required: ['company'] } },
    { name: 'hotel.book', description: 'Book a hotel room.', parameters: { type: 'dict', properties: { location: S('string', 'The city.'), check_in: S('string', 'Check-in date, YYYY-MM-DD.'), check_out: S('string', 'Check-out date, YYYY-MM-DD.'), guests: S('integer', 'Number of guests.'), room_type: S('string', 'Room type.', { enum: ['standard', 'deluxe', 'suite'] }) }, required: ['location', 'check_in', 'check_out', 'guests'] } },
    { name: 'maps.distance', description: 'Get the distance between two places.', parameters: { type: 'dict', properties: { origin: S('string', 'Start city.'), destination: S('string', 'End city.'), unit: S('string', 'Distance unit.', { enum: ['km', 'miles'] }) }, required: ['origin', 'destination'] } },
    { name: 'flights.search', description: 'Search flights between two cities on a date.', parameters: { type: 'dict', properties: { origin: S('string', 'Departure city.'), destination: S('string', 'Arrival city.'), date: S('string', 'Departure date, YYYY-MM-DD.') }, required: ['origin', 'destination', 'date'] } },
    { name: 'event_finder', description: 'Find events such as concerts or festivals in a city.', parameters: { type: 'dict', properties: { location: S('string', 'The city.'), event_type: S('string', 'Kind of event.', { enum: ['concert', 'festival', 'exhibition', 'theatre'] }), date: S('string', 'A date (YYYY-MM-DD) or a word such as tomorrow.') }, required: ['location', 'event_type'] } },
    { name: 'recipe_search', description: 'Search cooking recipes.', parameters: { type: 'dict', properties: { query: S('string', 'Dish or main ingredient.'), diet: S('string', 'Diet.', { enum: ['vegan', 'vegetarian', 'gluten-free'] }), max_prep_time: S('integer', 'Maximum preparation time in minutes.') }, required: ['query'] } },
    { name: 'news.headlines', description: 'Get the latest news headlines about a topic.', parameters: { type: 'dict', properties: { topic: S('string', 'The topic.'), count: S('integer', 'Number of headlines.') }, required: ['topic'] } },
  ];
  const norm = n => n.replace(/\./g, '_');
  const BY = Object.fromEntries(TOOLS.map(t => [norm(t.name), t]));
  const COUNTRY = { Tokyo: 'Japan', Paris: 'France', Lyon: 'France', Berlin: 'Germany', Munich: 'Germany', Mumbai: 'India', 'New Delhi': 'India', Bengaluru: 'India', 'New York': 'USA', Chicago: 'USA', London: 'UK', Sydney: 'Australia', Madrid: 'Spain', Rome: 'Italy', Milan: 'Italy', Toronto: 'Canada', Singapore: 'Singapore', Dubai: 'UAE', Lisbon: 'Portugal', Vienna: 'Austria', Seoul: 'South Korea', Zurich: 'Switzerland' };
  const CUR = { 'us dollars': 'USD', euro: 'EUR', euros: 'EUR', dollar: 'USD', dollars: 'USD', 'us dollars': 'USD', pound: 'GBP', pounds: 'GBP', yen: 'JPY', rupee: 'INR', rupees: 'INR', 'swiss francs': 'CHF', franc: 'CHF', francs: 'CHF' };
  const CUR_NAME = { EUR: 'euros', USD: 'dollars', GBP: 'pounds', JPY: 'yen', INR: 'rupees', CHF: 'Swiss francs' };

  /* ---------- the practice dataset (deterministic) ---------- */
  function rng(seed) { let s = seed >>> 0; return () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; s ^= s >>> 13; return (s >>> 0) / 4294967296; }; }
  const CITIES = ['Tokyo', 'Paris', 'Berlin', 'Mumbai', 'New York', 'London', 'Sydney', 'Madrid', 'Rome', 'Toronto', 'Singapore', 'Dubai', 'Lisbon', 'Vienna', 'Seoul', 'Milan', 'Zurich', 'Munich', 'Chicago', 'Bengaluru'];
  const CO = ['Apple', 'Microsoft', 'SAP', 'Tesla', 'Amazon', 'Siemens', 'Infosys', 'Toyota', 'Nvidia', 'Nestle'];
  const CUIS = ['Italian', 'Japanese', 'Indian', 'Mexican', 'Thai', 'French', 'Greek', 'Korean', 'Lebanese', 'Spanish'];
  const TOPICS = ['artificial intelligence', 'climate change', 'football', 'space travel', 'electric cars', 'cricket', 'renewable energy', 'cyber security'];
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  const day = (r, from) => { const d = new Date(Date.UTC(2026, 6, 1) + Math.floor(r() * 150) * 864e5 + (from || 0) * 864e5); return d.toISOString().slice(0, 10); };
  const FRAG = {
    'weather.forecast': r => { const c = pick(r, CITIES), n = 2 + Math.floor(r() * 6), u = r() < .7 ? 'celsius' : 'fahrenheit'; return [pick(r, [`what is the weather in ${c} for the next ${n} days in ${u}`, `check the weather in ${c} for the next ${n} days in ${u}`]), { location: [c], days: [n], units: [u] }]; },
    'currency_conversion': r => { const f = pick(r, ['EUR', 'GBP', 'USD', 'INR', 'JPY', 'CHF']); let t = pick(r, ['USD', 'EUR', 'INR', 'GBP']); if (t === f) t = f === 'USD' ? 'EUR' : 'USD'; const a = pick(r, [150, 320.75, 500, 1200, 2000, 75.5, 9800, 45000]);
      return [pick(r, [`how much is ${a} ${CUR_NAME[f]} in ${t}`, `convert ${a} ${CUR_NAME[f]} to ${t}`]), { amount: [a], from_currency: [f], to_currency: [t] }]; },
    'restaurant.search': r => { const c = pick(r, CITIES), k = pick(r, CUIS), p = pick(r, ['budget', 'mid-range', 'fine dining']); return [`find me a ${p} ${k} restaurant in ${c}`, { location: [c], cuisine: [k], price_range: [p] }]; },
    'stock.get_price': r => { const c = pick(r, CO); return [pick(r, [`what is ${c}'s current stock price`, `tell me the stock price of ${c}`]), { company: [c] }]; },
    'hotel.book': r => { const c = pick(r, CITIES), g = 1 + Math.floor(r() * 4), d1 = day(r), n = 2 + Math.floor(r() * 5), d2 = new Date(Date.parse(d1) + n * 864e5).toISOString().slice(0, 10), rt = pick(r, ['standard', 'deluxe', 'suite']);
      return [`book a hotel in ${c} for ${g} guest${g > 1 ? 's' : ''} from ${d1} to ${d2} in a ${rt} room`, { location: [c], check_in: [d1], check_out: [d2], guests: [g], room_type: [rt] }]; },
    'maps.distance': r => { const a = pick(r, CITIES); let b = pick(r, CITIES); if (b === a) b = a === 'Paris' ? 'Lyon' : 'Paris'; const u = r() < .7 ? 'km' : 'miles'; return [`what is the distance from ${a} to ${b} in ${u}`, { origin: [a], destination: [b], unit: [u] }]; },
    'flights.search': r => { const a = pick(r, CITIES); let b = pick(r, CITIES); if (b === a) b = a === 'London' ? 'Rome' : 'London'; const d = day(r); return [`search flights from ${a} to ${b} on ${d}`, { origin: [a], destination: [b], date: [d] }]; },
    'event_finder': r => { const c = pick(r, CITIES), t = pick(r, ['concert', 'festival', 'exhibition']), d = r() < .4 ? 'tomorrow' : day(r); return [`find ${t}s in ${c} ${d === 'tomorrow' ? 'tomorrow' : 'on ' + d}`, { location: [c], event_type: [t], date: [d] }]; },
    'recipe_search': r => { const q = pick(r, ['pasta', 'curry', 'salad', 'soup', 'pancakes', 'stir fry']), dt = pick(r, ['vegan', 'vegetarian', 'gluten-free']), n = pick(r, [15, 20, 30, 45]); return [`search for ${dt} ${q} recipes under ${n} minutes`, { query: [q], diet: [dt], max_prep_time: [n] }]; },
    'news.headlines': r => { const t = pick(r, TOPICS), n = pick(r, [3, 5, 10]); return [`show me the top ${n} news headlines about ${t}`, { topic: [t], count: [n] }]; },
  };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const end = s => /^(what|how)/.test(s) ? '?' : '.';
  let CACHE = null;
  function samples() {
    if (CACHE) return CACHE; const r = rng(20260729); const names = TOOLS.map(t => t.name); const out = [];
    for (let i = 0; i < 50; i++) {
      const n = 2 + (r() < .45 ? 1 : 0); const used = []; while (used.length < n) { const t = pick(r, names); if (!used.includes(t)) used.push(t); }
      const parts = used.map(t => FRAG[t](r)); const join = ['', 'Also, ', 'And '];
      const q = parts.map(([s], k) => (k ? join[Math.min(k, 2)] + s : cap(s)) + end(s)).join(' ');
      let extra = pick(r, names); while (used.includes(extra)) extra = pick(r, names);
      const fns = used.concat(extra).sort(() => r() - .5).map(nm => TOOLS.find(t => t.name === nm));
      out.push({ id: `parallel_multiple_${i}`, question: [[{ role: 'user', content: q }]], function: fns, answer: parts.map(([, a], k) => ({ [used[k]]: a })) });
    }
    return (CACHE = out);
  }

  /* ---------- reading tool calls from a request ---------- */
  const CITY = "([A-Z][A-Za-z'-]*(?: [A-Z][A-Za-z'-]*)*)";
  const STOP = '(?=[?.!,;]|\\s+(?:and|also|then)\\b|$)';
  const num = s => { const v = parseFloat(String(s).replace(/,/g, '')); return Number.isFinite(v) ? v : s; };
  const RULES = [
    ['weather_forecast', new RegExp(`[Ww]eather(?: forecast)?(?: like)? (?:in|for) ${CITY}(?: for the next (\\d+) days?)?(?: in (celsius|fahrenheit|Celsius|Fahrenheit))?`, 'g'), m => ({ location: m[1], ...(m[2] ? { days: +m[2] } : {}), ...(m[3] ? { units: m[3].toLowerCase() } : {}) })],
    ['currency_conversion', /(\d[\d,]*(?:\.\d+)?) ?(euros?|dollars?|US dollars|pounds?|yen|rupees?|Swiss francs|francs?|EUR|USD|GBP|JPY|INR|CHF)\b[^.?!]*?\b(?:in|to|into) (?:Japanese |Indian |British |Swiss |US |American )?(USD|EUR|GBP|JPY|INR|CHF|AUD|CAD|dollars|euros|pounds|rupees|yen|francs)\b/g,
      m => ({ amount: num(m[1]), from_currency: CUR[m[2].toLowerCase()] || m[2].toUpperCase(), to_currency: CUR[m[3].toLowerCase()] || m[3].toUpperCase() })],
    ['restaurant_search', new RegExp(`(?:an? |some )(budget |cheap |mid-range |fine dining |expensive )?([A-Z][a-z]+) restaurants? in ${CITY}`, 'g'), m => ({ location: m[3], cuisine: m[2], ...(m[1] ? { price_range: m[1].trim().replace(/^cheap$/, 'budget').replace(/^expensive$/, 'fine dining') } : {}) })],
    ['stock_get_price', /(?:([A-Z][\w&-]*(?: [A-Z][\w&-]*)*)'s (?:current )?(?:stock|share) price|(?:stock|share) price (?:of|for) ([A-Z][\w&-]*(?: (?!And\b|Also\b)[A-Z][\w&-]*)*))/g, m => ({ company: m[1] || m[2] })],
    ['hotel_book', new RegExp(`hotel in ${CITY} for (\\d+) (?:guests?|people|persons|adults) from (\\d{4}-\\d{2}-\\d{2}) (?:to|until) (\\d{4}-\\d{2}-\\d{2})(?: in an? (standard|deluxe|suite) room)?`, 'g'), m => ({ location: m[1], check_in: m[3], check_out: m[4], guests: +m[2], ...(m[5] ? { room_type: m[5] } : {}) })],
    ['maps_distance', new RegExp(`distance (?:from|between) ${CITY} (?:to|and) ${CITY}(?: in (km|kilometers|kilometres|miles))?`, 'g'), m => ({ origin: m[1], destination: m[2], ...(m[3] ? { unit: /^k/.test(m[3]) ? 'km' : 'miles' } : {}) })],
    ['flights_search', new RegExp(`flights? from ${CITY} to ${CITY} on (\\d{4}-\\d{2}-\\d{2})`, 'g'), m => ({ origin: m[1], destination: m[2], date: m[3] })],
    ['event_finder', new RegExp(`(concerts?|festivals?|exhibitions?|theatre shows?|events?) in ${CITY}(?: (tomorrow|today|tonight|this weekend)| on (\\d{4}-\\d{2}-\\d{2}))?`, 'g'), m => ({ location: m[2], event_type: m[1].replace(/ shows?$|s$/, '').replace(/^event$/, 'concert'), ...(m[3] || m[4] ? { date: m[3] || m[4] } : {}) })],
    ['recipe_search', /(?:[Ss]earch for|[Ff]ind(?: me)?|[Ss]how me|[Gg]ive me|[Ll]ook for) (?:some )?(vegan |vegetarian |gluten-free )?([a-z][a-z ]*?) recipes?(?: (?:under|in less than|within) (\d+) min(?:utes)?)?/g, m => ({ query: m[2], ...(m[1] ? { diet: m[1].trim() } : {}), ...(m[3] ? { max_prep_time: +m[3] } : {}) })],
    ['news_headlines', /(?:top |latest )?(\d+) (?:news )?headlines (?:about|on) ([a-zA-Z][\w .-]*?)(?=[?.!,;]|$|\s+and\b)/g, m => ({ topic: m[2], count: +m[1] })],
  ];
  // the user's request only: the optimizer's own system prompt (tool list and example) is cut off
  const userPart = t => { const s = String(t || ''); const i = s.indexOf(SYS_START); return i < 0 ? s : s.slice(0, i); };
  function extract(text) {
    const t = userPart(text); const out = {};
    const found = [];
    RULES.forEach(([name, re, f]) => { re.lastIndex = 0; const m = re.exec(t); if (m) { const v = f(m); Object.keys(v).forEach(k => { if (typeof v[k] === 'string') v[k] = v[k].trim(); }); found.push([m.index, name, v]); } });
    found.sort((a, b) => a[0] - b[0]).forEach(([, name, v]) => { out[name] = v; });
    return out;
  }
  const SYS_START = 'You are a function-calling assistant.';
  const MARK = /each key is the name of a tool/i;

  /* ---------- answers ---------- */
  // JSON the way models usually print it (json.dumps style: one line, a space after : and ,)
  const dump = v => Array.isArray(v) ? '[' + v.map(dump).join(', ') + ']' : v && typeof v === 'object' ? '{' + Object.entries(v).map(([k, x]) => JSON.stringify(k) + ': ' + dump(x)).join(', ') + '}' : JSON.stringify(v);
  const withCountry = c => (c && COUNTRY[c] && !/,/.test(c) ? `${c}, ${COUNTRY[c]}` : c);
  function asJson(calls, lists, country) {
    const o = {}; Object.entries(calls).forEach(([k, v]) => { o[k] = {}; Object.entries(v).forEach(([p, x]) => { const y = country && /location|origin|destination/.test(p) ? withCountry(x) : x; o[k][p] = lists ? [y] : y; }); });
    return o;
  }
  const LINES = {
    weather_forecast: v => `**Weather in ${v.location}${v.days ? ` (next ${v.days} days${v.units ? `, ${v.units}` : ''})` : ''}:** I don't have real-time weather data. A weather app or your national weather service has the current forecast.`,
    currency_conversion: v => `**${v.amount} ${v.from_currency} in ${v.to_currency}:** exchange rates change every day and I can't look them up. Your bank or a currency converter shows today's rate.`,
    restaurant_search: v => `**${v.price_range ? cap(v.price_range) + ' ' : ''}${v.cuisine} restaurants in ${v.location}:** look at a restaurant guide or map app and filter by cuisine and price; reviews from the last months are the most useful.`,
    stock_get_price: v => `**${v.company} stock price:** I can't see live market data. A finance website or your broker's app shows the current price.`,
    hotel_book: v => `**Hotel in ${v.location} for ${v.guests} guest${v.guests > 1 ? 's' : ''} (${v.check_in} to ${v.check_out}${v.room_type ? `, ${v.room_type} room` : ''}):** I can't make bookings. A booking site or the hotel's own website can reserve it.`,
    maps_distance: v => `**Distance from ${v.origin} to ${v.destination}:** a map service gives the exact ${v.unit || 'distance'} for road, rail or air travel.`,
    flights_search: v => `**Flights from ${v.origin} to ${v.destination} on ${v.date}:** compare airlines on a flight search site; prices change quickly, so check close to booking.`,
    event_finder: v => `**${cap(v.event_type)}s in ${v.location}${v.date ? ` (${v.date})` : ''}:** I can't see event listings. The city's event calendar or a ticket site lists what is on.`,
    recipe_search: v => `**${v.diet ? cap(v.diet) + ' ' : ''}${v.query} recipes${v.max_prep_time ? ` under ${v.max_prep_time} minutes` : ''}:** a recipe site lets you filter by diet and cooking time.`,
    news_headlines: v => `**News about ${v.topic}:** I can't fetch current headlines. A news site or app will have the latest ${v.count || ''} stories.`,
  };
  function prose(calls) {
    const ks = Object.keys(calls);
    if (ks.length === 1 && ks[0] === 'weather_forecast') { const v = calls.weather_forecast; return `I'm sorry, but I don't have access to real-time weather data, so I can't give you the forecast for ${v.location}${v.days ? ` for the next ${v.days} days` : ''}.\n\nFor an accurate forecast${v.units ? ` in ${v.units}` : ''}, check:\n- A weather app on your phone\n- The website of the national weather service\n- A search engine with "${v.location} weather"`; }
    return `Of course! I can help with ${ks.length === 2 ? 'both' : ks.length === 3 ? 'all three' : 'all'} of your requests, although I don't have access to live data or booking systems:\n\n` + ks.map(k => '- ' + LINES[k](calls[k])).join('\n') + '\n\nLet me know if you want help with anything else!';
  }
  const GENERIC = /^\s*(you are a helpful assistant\.?)?\s*$/i;
  // FakeLLM.reply: null when the request is not a tool-calling case
  function reply(raw, sys) {
    const s = String(sys || '');
    if (MARK.test(s)) { const calls = extract(raw); return dump(asJson(calls, /one-element list/i.test(s), /city and country/i.test(s))); }
    if (!GENERIC.test(s)) return null;
    const calls = extract(raw); return Object.keys(calls).length ? prose(calls) : null;
  }
  // FakeLLM.fromSchema: a JSON Schema whose properties are tools (SAP's build_tool_call_json_schema)
  function fromSchema(schema, prompt) {
    const P = (schema && schema.properties) || {}; const ks = Object.keys(P);
    if (!(schema.title === 'ToolCallResponse' || (ks.length >= 2 && ks.filter(k => BY[k]).length >= 2 && ks.every(k => (P[k] || {}).type === 'object')))) return null;
    const calls = extract(prompt); const o = {};
    Object.entries(calls).forEach(([k, v]) => { if (!P[k]) return; const props = (P[k] || {}).properties || {}; o[k] = {};
      Object.entries(v).forEach(([p, x]) => { if (Object.keys(props).length && !props[p]) return; const ty = (props[p] || {}).type; o[k][p] = ty === 'string' ? String(x) : (ty === 'number' || ty === 'integer') ? +x : x; }); });
    return o;
  }
  // the system prompt that the optimizer writes for a tool-calling dataset
  function optimizedSystem(base, tools, golden, custom) {
    const list = (tools || []).map(t => { const f = t.function || t; const ps = Object.keys(((f.parameters || {}).properties) || {}); return `- ${f.name}(${ps.join(', ')}): ${f.description || ''}`.trim(); }).join('\n');
    let ex = ''; try { ex = typeof golden === 'string' ? golden : JSON.stringify(golden); JSON.parse(ex); } catch (e) { ex = '{"weather_forecast": {"location": ["Tokyo"], "days": [3], "units": ["celsius"]}}'; }
    return `${SYS_START} ${base && !GENERIC.test(base) ? base.trim() + ' ' : ''}Read the user's request and decide which of the tools below it needs.\n\n`
      + `Respond with one JSON object and nothing else: each key is the name of a tool to call, each value is an object with that tool's arguments. Call every tool that the request asks for, each once. Use the exact tool and parameter names from the list and take every value from the request.\n`
      + (custom ? `Write a location as city and country (for example "Tokyo, Japan"), fill optional arguments when the request implies them, and give every argument value as a one-element list.\n` : `Give every argument value as a one-element list and add no arguments that the request does not give, for example:\n${ex}\n`)
      + `Do not wrap the JSON in code fences and do not explain it.\n\nTools:\n${list}`;
  }
  window.BFCL = { dump, TOOLS, samples, file: () => samples().map(s => JSON.stringify(s)).join('\n') + '\n', extract, reply, fromSchema, optimizedSystem, MARK, SYS_START, norm };
})();
