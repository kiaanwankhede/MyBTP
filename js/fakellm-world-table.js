/* Small tables for the practice model: "Create a table of three fruits and their colors", "5 countries with their capitals and
   populations as a table", "the planets and their number of moons as CSV", "a table with 3 employees and their salary" (made-up
   records), "multiplication table of 7". The rows come from js/fakellm-world.js and from the lists below; the columns are the ones that
   the request names. F.world.table(raw) returns the answer as text or ''. General knowledge, rounded numbers. Loads after
   js/fakellm-world.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.world) return;
  const F = FakeLLM, W = F.world; const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const rows = text => text.trim().split('\n').map(l => l.trim().split('|').map(x => (/^-?\d+(?:\.\d+)?$/.test(x) ? +x : x)));
  // [the things, the heading of the first column, [heading, words that ask for the column][], rows, note]
  const T = [
    [/\b(?:citrus |tropical )?fruits?\b/, 'Fruit', [['Colour', /colou?rs?/], ['Taste', /tast\w*|flavou?rs?/], ['Season (Europe)', /seasons?/], ['Calories per 100 g', /calori\w*|nutri\w*|energy/], ['Rich in', /vitamins?|benefits?|rich|minerals?/]], () => rows(`
      Apple|red, green or yellow|sweet to sour|autumn|52|fibre
      Banana|yellow|sweet|all year|89|potassium
      Orange|orange|sweet and sour|winter|47|vitamin C
      Strawberry|red|sweet|early summer|32|vitamin C
      Mango|yellow and orange|very sweet|imported|60|vitamin A
      Kiwi|brown outside, green inside|sour and fresh|winter|61|vitamins C and K
      Lemon|yellow|sour|winter|29|vitamin C
      Blueberry|blue|mild and sweet|summer|57|vitamin K
      Grapes|green or dark red|sweet|autumn|69|vitamin K
      Cherry|red|sweet or sour|summer|63|vitamin C`)],
    [/\bvegetables?\b/, 'Vegetable', [['Colour', /colou?rs?/], ['Taste', /tast\w*|flavou?rs?/], ['Season (Europe)', /seasons?/], ['Calories per 100 g', /calori\w*|nutri\w*|energy/], ['Rich in', /vitamins?|benefits?|rich|minerals?/]], () => rows(`
      Carrot|orange|slightly sweet|summer to winter|41|vitamin A
      Spinach|dark green|earthy|spring and autumn|23|vitamin K and iron
      Broccoli|green|slightly bitter|summer and autumn|34|vitamin C
      Red pepper|red|sweet and fresh|summer|31|vitamin C
      Potato|yellow inside|mild|all year|77|potassium
      Cauliflower|white|mild and nutty|summer and autumn|25|vitamin C
      Eggplant|purple|mild|summer|25|fibre
      Pumpkin|orange|sweet and nutty|autumn|26|vitamin A`)],
    [/\bprogramming languages?\b|\bcoding languages?\b/, 'Language', [['Used for', /use(?:s|d)?(?: cases?)?(?: for)?|purposes?|applications?|areas?/], ['First version', /years?|created|released?|appear\w*|age|born/], ['Made by', /creators?|inventors?|authors?|who|made by/], ['Files end in', /(?:file )?(?:extensions?|endings?)/], ['Typing', /typ(?:ing|ed)|type systems?/]], () => rows(`
      Python|data, AI and scripts|1991|Guido van Rossum|.py|dynamic
      JavaScript|web pages, servers with Node.js|1995|Brendan Eich|.js|dynamic
      Java|business applications, Android|1995|James Gosling|.java|static
      ABAP|SAP S/4HANA and its extensions|1983|SAP|.abap|static
      SQL|questions to a database|1974|Donald Chamberlin and Raymond Boyce|.sql|static
      TypeScript|large JavaScript programs|2012|Anders Hejlsberg|.ts|static
      C#|business applications, games with Unity|2000|Anders Hejlsberg|.cs|static
      C++|games, operating systems, devices|1985|Bjarne Stroustrup|.cpp|static
      Go|cloud services, command line tools|2009|Robert Griesemer, Rob Pike and Ken Thompson|.go|static
      Rust|fast and safe system software|2015|Graydon Hoare|.rs|static`)],
    [/\bplanets?\b/, 'Planet', [['Moons', /moons?|satellites?/], ['Diameter in km', /diameters?|sizes?|big|large/], ['Distance to the sun in million km', /distances?|far/], ['One year in Earth days', /years?|orbit\w*/], ['Known for', /known for|facts?|descriptions?|features?|about|special/]], () => rows(`
      Mercury|0|4879|58|88|the smallest planet, closest to the sun
      Venus|0|12104|108|225|the hottest planet
      Earth|1|12756|150|365|our home
      Mars|2|6792|228|687|red dust and the highest volcano
      Jupiter|about 100|142984|779|4333|the largest planet
      Saturn|more than 270|120536|1434|10759|its rings
      Uranus|about 29|51118|2871|30687|rolls on its side
      Neptune|16|49528|4495|60190|the strongest winds`), 'New small moons of the large planets are found every few years, so check these numbers before you print them.'],
    [/\bcontinents?\b/, 'Continent', [['Area in million km²', /areas?|sizes?|big|large/], ['Million people', /populations?|people|inhabitants?/], ['Largest country by area', /countr(?:y|ies)/]], () => rows(`
      Asia|44.6|4850|Russia (most of it), then China
      Africa|30.4|1560|Algeria
      North America|24.7|620|Canada
      South America|17.8|440|Brazil
      Antarctica|14.2|0|none
      Europe|10.2|745|Russia (its western part), then Ukraine
      Australia and Oceania|8.5|47|Australia`), 'The numbers are rounded.'],
    [/\boceans?\b/, 'Ocean', [['Area in million km²', /areas?|sizes?|big|large/], ['Deepest point in m', /deep\w*|depths?/]], () => rows(`
      Pacific|165|10935
      Atlantic|85|8376
      Indian|70|7192
      Southern|22|7434
      Arctic|14|5550`), 'The numbers are rounded, and maps draw the borders between the oceans in different ways.'],
    [/\bmountains?\b|\bpeaks?\b/, 'Mountain', [['Height in m', /heights?|high|elevations?|metres?|meters?/], ['Where', /countr(?:y|ies)|where|locations?|continents?/]], () => rows(`
      Mount Everest|8849|Nepal and China
      K2|8611|Pakistan and China
      Kangchenjunga|8586|Nepal and India
      Aconcagua|6961|Argentina
      Denali|6190|United States
      Kilimanjaro|5895|Tanzania
      Mount Elbrus|5642|Russia
      Mont Blanc|4806|France and Italy
      Mount Fuji|3776|Japan
      Zugspitze|2962|Germany and Austria`)],
    [/\brivers?\b/, 'River', [['Length in km', /lengths?|long/], ['Flows into', /sea|mouth|flows?|ends?/], ['Continent', /continents?|where|countr(?:y|ies)|locations?/]], () => rows(`
      Nile|6650|Mediterranean Sea|Africa
      Amazon|6400|Atlantic|South America
      Yangtze|6300|East China Sea|Asia
      Mississippi with Missouri|6275|Gulf of Mexico|North America
      Volga|3530|Caspian Sea|Europe
      Danube|2850|Black Sea|Europe
      Ganges|2525|Bay of Bengal|Asia
      Rhine|1230|North Sea|Europe`), 'Lengths differ by source, because nobody agrees where a river begins.'],
    [/\b(?:chemical )?elements?\b/, 'Element', [['Symbol', /symbols?/], ['Atomic number', /(?:atomic )?numbers?/], ['At room temperature', /states?|gas|solid|room/], ['Found in', /uses?|used|found|where/]], () => rows(`
      Hydrogen|H|1|gas|water and stars
      Helium|He|2|gas|balloons
      Carbon|C|6|solid|everything alive, diamonds
      Nitrogen|N|7|gas|78 % of the air
      Oxygen|O|8|gas|21 % of the air
      Sodium|Na|11|solid|salt
      Iron|Fe|26|solid|steel and blood
      Copper|Cu|29|solid|cables
      Silver|Ag|47|solid|cutlery and jewellery
      Gold|Au|79|solid|jewellery and plugs`)],
    [/\b(?:team )?sports?\b/, 'Sport', [['Players in a team', /players?|teams?|people/], ['Length of a match', /lengths?|duration|long|minutes?|time/], ['You need', /equipment|need|balls?/]], () => rows(`
      Football|11|2 × 45 minutes|a ball and two goals
      Basketball|5|4 × 10 or 12 minutes|a ball and two baskets
      Volleyball|6|best of five sets|a ball and a net
      Cricket|11|a few hours to five days|bat, ball and wickets
      Handball|7|2 × 30 minutes|a ball and two goals
      Ice hockey|6|3 × 20 minutes|sticks and a puck
      Rugby union|15|2 × 40 minutes|an oval ball
      Baseball|9|nine innings|bat, ball and gloves`)],
    [/\b(?:sap )?(?:erp )?modules?\b/, 'Module', [['What it covers', /what|do|does|cover\w*|purposes?|descriptions?|meanings?|functions?|used?/], ['Typical document', /documents?|examples?|data/], ['Known transaction', /transactions?|t-?codes?/]], () => rows(`
      FI Financial Accounting|the books of the company: ledger, customers, suppliers, assets|journal entry|FB50
      CO Controlling|costs and results inside the company|cost center report|KSB1
      SD Sales and Distribution|from the quotation to the invoice|sales order|VA01
      MM Materials Management|purchasing and stocks|purchase order|ME21N
      PP Production Planning|what is made when, and from which parts|production order|CO01
      QM Quality Management|inspections and complaints|inspection lot|QA32
      PM Plant Maintenance|repairs and maintenance of machines|maintenance order|IW31
      HCM Human Capital Management|people, organization, time and pay|infotype record|PA30
      PS Project System|projects with budget and dates|work breakdown structure|CJ20N
      EWM Extended Warehouse Management|the inside of a large warehouse|warehouse task|/SCWM/MON`)],
    [/\b(?:sap )?(?:btp|ai) services?\b|\bservices? (?:of|in|on) (?:sap )?btp\b/, 'Service', [['What it is for', /what|do|does|cover\w*|purposes?|descriptions?|for|used?/], ['You work with it in', /where|tools?|work/]], () => rows(`
      SAP AI Core|runs models and pipelines and gives access to generative AI|API and SDKs
      SAP AI Launchpad|the screens for SAP AI Core: chat, prompts, orchestration, evaluations|browser
      SAP HANA Cloud|database with a vector engine for RAG|Database Explorer
      SAP Document AI|reads fields from invoices and other documents|browser and API
      Joule Studio|builds skills and agents for Joule|SAP Build
      SAP Build|apps, processes and work zones with little code|browser
      SAP Business Application Studio|development environment for CAP and SAP Fiori|browser
      SAP Integration Suite|connects systems: flows, APIs, events, MCP servers|browser
      Cloud Foundry runtime|runs your own applications|cf command line`)],
    [/\bseasons?\b/, 'Season', [['Months in the north', /months?|when/], ['Weather', /weather|temperatures?/], ['Typical', /activit\w*|typical|things/]], () => rows(`
      Spring|March to May|mild, with showers|flowers and spring cleaning
      Summer|June to August|warm to hot|swimming and holidays
      Autumn|September to November|cooler, windy|harvest and falling leaves
      Winter|December to February|cold|snow and warm soup`)],
  ];
  const LANGS = ['German', 'French', 'Spanish', 'Hindi', 'Italian', 'Japanese'];
  const DAYS = { German: 'Montag Dienstag Mittwoch Donnerstag Freitag Samstag Sonntag', French: 'lundi mardi mercredi jeudi vendredi samedi dimanche', Spanish: 'lunes martes miércoles jueves viernes sábado domingo', Hindi: 'सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार', Italian: 'lunedì martedì mercoledì giovedì venerdì sabato domenica', Japanese: '月曜日 火曜日 水曜日 木曜日 金曜日 土曜日 日曜日' };
  const MONTHS = { German: 'Januar Februar März April Mai Juni Juli August September Oktober November Dezember', French: 'janvier février mars avril mai juin juillet août septembre octobre novembre décembre', Spanish: 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre', Hindi: 'जनवरी फ़रवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर', Italian: 'gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre', Japanese: '1月 2月 3月 4月 5月 6月 7月 8月 9月 10月 11月 12月' };
  const COUNT = { German: 'eins zwei drei vier fünf sechs sieben acht neun zehn', French: 'un deux trois quatre cinq six sept huit neuf dix', Spanish: 'uno dos tres cuatro cinco seis siete ocho nueve diez', Hindi: 'एक दो तीन चार पाँच छह सात आठ नौ दस', Italian: 'uno due tre quattro cinque sei sette otto nove dieci', Japanese: '一 二 三 四 五 六 七 八 九 十' };
  const EN = { day: 'Monday Tuesday Wednesday Thursday Friday Saturday Sunday', month: 'January February March April May June July August September October November December', count: 'one two three four five six seven eight nine ten' };
  const roman = n => { let v = n, s = ''; [[1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'], [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']].forEach(([a, r]) => { while (v >= a) { s += r; v -= a; } }); return s; };
  const SOUNDS = { dog: 'woof', cat: 'meow', cow: 'moo', horse: 'neigh', sheep: 'baa', duck: 'quack', lion: 'roar', owl: 'hoot', pig: 'oink', frog: 'ribbit' }, YEARS = { dog: '10 to 13', cat: '12 to 18', cow: 'about 20', horse: '25 to 30', sheep: '10 to 12', duck: '5 to 10', lion: '10 to 14', owl: '5 to 20', pig: '15 to 20', frog: '4 to 15' }, FOOD = { dog: 'meat and more', cat: 'meat', cow: 'grass', horse: 'grass and hay', sheep: 'grass', duck: 'plants and insects', lion: 'meat', owl: 'mice', pig: 'nearly everything', frog: 'insects' };
  const n2 = v => (typeof v === 'number' && Math.abs(v) >= 10000 ? v.toLocaleString('en-US') : String(v));
  // the pieces that a request names in the rest of its text, in the order of the text
  const order = (cols, rest) => cols.map((c, i) => ({ c, i, at: rest.search(new RegExp(`\\b(?:${c[1].source})\\b`, 'i')) })).filter(x => x.at >= 0).sort((a, b) => a.at - b.at);
  const tongues = rest => LANGS.filter(l => new RegExp(`\\b${l}\\b`, 'i').test(rest));
  const pick = (body, n) => {
    const p = body.toLowerCase(); let m;
    if (/^(?:the )?(?:seven )?(?:days|weekdays)\b(?: of the week)?/.test(p)) { const l = tongues(body); return { head: ['Day', ...(l.length ? l : ['No.'])], rows: EN.day.split(' ').map((d, i) => [d, ...(l.length ? l.map(x => DAYS[x].split(' ')[i]) : [i + 1])]) }; }
    if (/^(?:the )?(?:twelve |12 )?months?\b/.test(p)) { const l = tongues(body); const days = [31, '28 or 29', 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]; const season = ['Winter', 'Winter', 'Spring', 'Spring', 'Spring', 'Summer', 'Summer', 'Summer', 'Autumn', 'Autumn', 'Autumn', 'Winter']; const cs = [...(/\bdays?\b/.test(p) || (!l.length && !/\bseasons?\b/.test(p)) ? [['Days', days]] : []), ...(/\bseasons?\b/.test(p) ? [['Season in the north', season]] : []), ...l.map(x => [x, MONTHS[x].split(' ')])]; return { head: ['Month', ...cs.map(c => c[0])], rows: EN.month.split(' ').map((d, i) => [d, ...cs.map(c => c[1][i])]) }; }
    if ((m = /^(?:the )?(?:natural |whole )?numbers?\s+(?:from )?(\d+)\s*(?:to|-|–|through)\s*(\d+)\b/.exec(p)) || (m = /^(?:the )?(?:first|numbers?)\s+()(\d+)\s*(?:numbers|natural numbers|integers)?\b/.exec(p))) {
      const a = +(m[1] || 1), b = +m[2]; if (b < a || b - a > 30) return null; const cols = [['Square', /squares?|squared/, x => x * x], ['Cube', /cubes?|cubed/, x => x ** 3], ['Square root', /(?:square )?roots?/, x => +Math.sqrt(x).toFixed(3)], ['Double', /doubles?|doubled|twice/, x => 2 * x], ['Half', /halves|half/, x => x / 2], ['Roman', /romans?/, roman], ['Binary', /binar\w*/, x => x.toString(2)], ['Factorial', /factorials?/, x => (x > 15 ? '…' : Array.from({ length: x }, (_, i) => i + 1).reduce((s, y) => s * y, 1))], ['Odd or even', /odd|even/, x => (x % 2 ? 'odd' : 'even')]];
      let cs = order(cols, /\bsquare roots?\b/.test(p) && !/\bsquares\b/.test(p) ? p.replace(/\bsquare roots?\b/, 'roots') : p).map(x => x.c); const l = b <= 10 ? tongues(body) : []; l.forEach(x => cs.push([x, null, i => COUNT[x].split(' ')[i - 1]])); if (/\bwords?\b|\benglish\b/.test(p) && b <= 10) cs = [['English', null, i => EN.count.split(' ')[i - 1]], ...cs]; if (!cs.length) return null; return { head: ['Number', ...cs.map(c => c[0])], rows: Array.from({ length: b - a + 1 }, (_, i) => [a + i, ...cs.map(c => c[2](a + i))]) }; }
    if (/^(?:(?:farm|wild|different|common|famous|popular|typical) )*animals?\b/.test(p)) { const farm = /^farm/.test(p); const names = farm ? ['cow', 'horse', 'sheep', 'pig', 'duck'] : Object.keys(SOUNDS); const cols = [['Sound', /sounds?|noises?/, x => SOUNDS[x]], ['Young one', /bab(?:y|ies)|young|offspring|children/, x => W.young(x)], ['Group', /groups?|herds?/, x => W.herd(x)], ['Lives for (years)', /life ?spans?|live|lives|ages?|years?|old/, x => YEARS[x]], ['Eats', /food|eats?|diets?/, x => FOOD[x]]]; let cs = order(cols, p).map(x => x.c); if (!cs.length) cs = cols.slice(0, 2); return { head: ['Animal', ...cs.map(c => c[0])], rows: names.slice(0, n || 5).map(x => [cap(x), ...cs.map(c => c[2](x))]) }; }
    if ((m = /^(?:(?:the )?(largest|biggest|smallest|most populous|most populated|different|random|famous|big|large)\s+)?(?:(european|asian|african|south american|north american)\s+)?(?:countries|nations)\b(?:\s+(?:in|of|from)\s+(?:the\s+)?(europe|asia|africa|south america|north america|world|eu|european union))?/.exec(p))) {
      const area = m[2] || (m[3] && !/world/.test(m[3]) ? m[3] : ''); const big = /large|big|popul/.test(m[1] || '') && !/different|random/.test(m[1] || ''), few = /small/.test(m[1] || ''); let l = area ? W.items(`countries in ${{ european: 'europe', asian: 'asia', african: 'africa', 'south american': 'south america', 'north american': 'north america', eu: 'europe', 'european union': 'europe' }[area] || area}`) || [] : big || few ? W.allCountries.slice().sort((a, b) => b.people - a.people).map(c => c.name) : ['Germany', 'India', 'France', 'Japan', 'Brazil', 'Kenya', 'Canada', 'Australia', 'Italy', 'Vietnam', 'Mexico', 'Spain', 'Egypt', 'Norway', 'Argentina']; if (few) l = l.slice().reverse();
      const cs0 = [['Capital', /capitals?(?: cit(?:y|ies))?/, c => c.capital], ['People', /populations?|people|inhabitants?/, c => (c.people >= 1000 ? `${(c.people / 1000).toFixed(2)} billion` : `${c.people} million`)], ['Currency', /currenc(?:y|ies)|money/, c => c.money], ['Language', /languages?|spoken/, c => c.tongue.replace(/, next.*/, '')], ['Continent', /continents?/, c => c.continent], ['Largest city', /(?:largest|biggest) cit(?:y|ies)/, c => c.cities[0]]]; const rest = p.slice(m[0].length); let cs = order(cs0, rest).map(x => x.c); if (!cs.length && big) cs = [cs0[1]]; if (!cs.length) cs = [cs0[0], cs0[4]]; const found = l.map(x => W.allCountries.find(c => c.name === x)).filter(Boolean).slice(0, n || 5); return found.length ? { head: ['Country', ...cs.map(c => c[0])], rows: found.map(c => [c.name, ...cs.map(f => f[2](c))]), note: cs.some(c => c[0] === 'People') ? 'Rounded estimates for 2026.' : '' } : null; }
    if ((m = /^(?:(?:the )?(?:largest|biggest|big|large|famous|major|different)\s+)?(?:(european|asian|african|indian|german|american|french|italian|spanish)\s+)?cities\b(?:\s+(?:in|of)\s+(?:the\s+)?([a-z ]+?)(?=\s+(?:and|with|including|showing|along)\b|,|$))?/.exec(p))) {
      const where = { european: 'Europe', asian: 'Asia', african: 'Africa', indian: 'India', german: 'Germany', american: 'United States', french: 'France', italian: 'Italy', spanish: 'Spain' }[m[1]] || m[2] || ''; const l = where ? W.items(`cities in ${where}`) : ['Tokyo', 'New York', 'Mumbai', 'Berlin', 'Paris', 'London', 'Rome', 'Istanbul', 'Sydney', 'Madrid']; if (!l) return null; const known = l.map(x => ({ x, c: W.allCities.find(c => c.name === x), land: W.allCountries.find(c => c.cities.includes(x) || c.capital === x) })); const rest = p.slice(m[0].length);
      const cs0 = [['Country', /countr(?:y|ies)/, r => (r.c ? r.c.land : r.land ? r.land.name : '')], ['People', /populations?|people|inhabitants?/, r => { const v = W.peopleOf(r.x); return v ? `${v} million` : ''; }], ['Worth seeing', /sights?|attractions?|landmarks?|see|famous for|known for|monuments?/, r => (r.c ? r.c.see.slice(0, 2).join(', ') : '')]]; let cs = order(cs0, rest).map(x => x.c); if (!cs.length) cs = [cs0[where ? 1 : 0]]; const full = known.filter(r => cs.every(c => c[2](r))); if (full.length < Math.min(2, n || 2)) return null; return { head: ['City', ...cs.map(c => c[0])], rows: full.slice(0, n || 5).map(r => [r.x, ...cs.map(c => c[2](r))]), note: cs.some(c => c[0] === 'People') ? 'Rounded numbers for the city itself, without its suburbs.' : '' }; }
    if (/^(?:(?:good|famous|popular|classic|best|great|\w+)\s+){0,2}(?:movies|films)\b/.test(p)) { const g = { comedies: 'comedy', animated: 'animation', 'science fiction': 'science fiction', 'sci-fi': 'science fiction' }[(/\b(sci-fi|science fiction|animated)\b/.exec(p) || [])[1]] || (/\b(comedy|drama|action|crime|thriller|romance|animation)\b/.exec(p) || [])[1]; const l = W.films.filter(f => !g || f.genre === g); const cs0 = [['Year', /years?|released?|when/, f => f.year], ['Director', /direct\w*/, f => f.director], ['Rating', /ratings?|scores?|imdb/, f => f.rating], ['Genre', /genres?|kinds?/, f => f.genre], ['Minutes', /lengths?|duration|minutes?|runtime|long/, f => f.minutes], ['Actors', /actors?|cast|stars?/, f => f.actors.slice(0, 2).join(', ')]]; let cs = order(cs0, p).map(x => x.c); if (!cs.length) cs = cs0.slice(0, 2); return l.length ? { head: ['Film', ...cs.map(c => c[0])], rows: l.slice(0, n || 5).map(f => [f.title, ...cs.map(c => c[2](f))]) } : null; }
    if (/^(?:(?:good|famous|popular|classic|best|great)\s+){0,2}(?:books|novels)\b/.test(p) && W.books) { const cs0 = [['Author', /authors?|writers?|who/, b => b.author], ['Year', /years?|published|when/, b => b.year], ['Kind', /genres?|kinds?/, b => b.genre]]; let cs = order(cs0, p).map(x => x.c); if (!cs.length) cs = cs0.slice(0, 2); return { head: ['Book', ...cs.map(c => c[0])], rows: W.books.slice(0, n || 5).map(b => [b.title, ...cs.map(c => c[2](b))]) }; }
    const t = T.find(x => new RegExp(`^(?:(?:the|different|common|popular|famous|highest|longest|largest|biggest|healthy|typical|first|important|major|main|most|used|well-known|all|four|seven|eight|sap|core|classic)\\s+)*(?:${x[0].source})`, 'i').test(p)); if (!t) return null; const all = t[3](); const at = order(t[2], p.replace(t[0], ' ')).map(x => x.i); const cs = at.length ? at : [0, 1].filter(i => t[2][i]); const whole = /^(?:Planet|Continent|Ocean|Season)$/.test(t[1]); return { head: [t[1], ...cs.map(i => t[2][i][0])], rows: all.slice(0, n || (whole ? 99 : 5)).map(r => [r[0], ...cs.map(i => r[i + 1])]), note: t[4] };
  };
  // cats and dogs are the usual pair for a first comparison
  const PETS = [['Company', 'decides for itself when it wants some', 'lives in a group and looks for its person'], ['Every day', 'food, play and a clean litter tray', 'food, play and two or three walks'], ['Training', 'learns what pays off', 'learns commands gladly'], ['Alone at home', 'half a day is fine', 'a few hours at most'], ['Senses', 'sees better in the dark', 'smells better'], ['Lives for', '12 to 18 years', '10 to 13 years'], ['Costs', 'lower', 'higher, the larger the dog']];
  const RECORD = /^(?:(?:made-up|sample|fictional|random|fake|imaginary|example|dummy)\s+)*(employees|customers|products|orders|invoices|tickets|users|suppliers|students|people|persons|projects)\b/;
  W.table = raw => {
    const q = String(raw || '').trim().replace(/\s+/g, ' ').replace(/[?.!\s]+$/, '').replace(/^(?:please|can you|could you|would you|hey|hi)[,\s]+/i, ''); if (!q || q.length > 260 || /\n/.test(String(raw).trim()) || /\b(?:sql|database|hana|cds|entity|abap|cap|html|latex|excel|code|python|javascript|create table)\b/i.test(q) && !/\blanguages?\b/i.test(q)) return ''; let m;
    if ((m = /^(?:(?:create|write|give|show|make|print|generate|say)\s+(?:me\s+)?)?(?:an?\s+|the\s+)?(?:table\s+(?:with|of)\s+(?:the\s+)?)?(?:multiplication|times)\s+tables?\s+(?:of|for)\s+(\d{1,3})\b/i.exec(q)) || (m = /^(?:(?:create|write|give|show|make|print)\s+(?:me\s+)?)?(?:the\s+)?(\d{1,3})\s+times\s+table\b/i.exec(q))) { const k = +m[1]; const upto = Math.min(20, +(/\b(?:to|until|through)\s+(\d{1,2})\b/i.exec(q) || [])[1] || 10); return Array.from({ length: upto }, (_, i) => `${k} × ${i + 1} = ${k * (i + 1)}`).join('\n'); }
    const kind = '(tables?|csv(?: file)?|json(?: list| array)?)'; const verb = '(?:create|make|give|show|generate|write|draw|build|produce|return|print|prepare|i need|i want|list)';
    m = new RegExp(`^${verb}\\s+(?:me\\s+|us\\s+)?(?:an?\\s+|the\\s+)?(?:(?:simple|small|short|markdown|nice|little|comparison|formatted|two-column|three-column|\\d{1,2}[- ]row|\\d{1,2}[- ]column)\\s+)*${kind}\\s+(?:of|with|for|showing|listing|that (?:shows|lists|contains)|which (?:shows|lists|contains)|containing|about|comparing)\\s+(.+)$`, 'i').exec(q) || /^(table)\s+(?:of|with)\s+(.+)$/i.exec(q); let fmt = m ? m[1] : '', body = m ? m[2] : '';
    if (!m && (m = new RegExp(`^(?:${verb}|name|compare|tell)\\s+(?:me\\s+)?(.+?),?\\s+(?:as|in|into|using)\\s+(?:an?\\s+)?(?:(?:simple|small|markdown|nice)\\s+)*${kind}(?:\\s+format)?$`, 'i').exec(q))) { fmt = m[2]; body = m[1]; } if (!m) return ''; if (/json/i.test(fmt) && !/^\s*(?:\w+\s+){0,3}(?:fruits?|vegetables?|planets?|countries|cities|animals?|continents?|months?|days)\b/i.test(body)) return '';
    const pets = /\b(?:cats?\b.*\bdogs?|dogs?\b.*\bcats?)\b/i.test(body) && body.split(/\s+/).length < 7; let g; const c = /^(?:the\s+)?(?:first\s+|top\s+)?(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|twelve|some|a few|several)\s+(?=\S)/i.exec(body); const n = c ? W.num(c[1]) || 0 : 0; const thing = (c && !/^(?:the\s+)?first\s+\d+\s+(?:numbers|natural|integers)/i.test(body) ? body.slice(c[0].length) : body).trim();
    // "with columns Name and Age"
    const free = /^(?:the\s+)?(?:following\s+)?columns?\s*(?:named|called)?\s*:?\s+(.+)$/i.exec(thing); if (free && F.sampleRows) { const keys = free[1].split(/,|\band\b/i).map(x => x.trim().toLowerCase().replace(/[^a-z\d]+/g, '_').replace(/^_|_$/g, '')).filter(Boolean).slice(0, 6); const l = keys.length > 1 ? F.sampleRows(keys, 'employee', 3) : []; if (l.length && !l.some(r => keys.some(k => r[k] === null || r[k] === undefined || new RegExp(`^${k.replace(/_/g, ' ')} \\d+$`, 'i').test(String(r[k]))))) return `| ${keys.map(k => cap(k.replace(/_/g, ' '))).join(' | ')} |\n|${keys.map(() => '---|').join('')}\n${l.map(r => `| ${keys.map(k => n2(r[k])).join(' | ')} |`).join('\n')}\n\nThe records are made up. Send me your own data and I will put it into the table.`; }
    const rec = RECORD.exec(thing.toLowerCase()); if (pets) g = { head: ['', 'Cat', 'Dog'], rows: PETS }; else if (rec && F.sampleRows) {
      const e = { people: 'employee', persons: 'employee', students: 'student' }[rec[1]] || rec[1].replace(/ies$/, 'y').replace(/s$/, ''); const rest = thing.slice(rec[0].length).replace(/^\s*(?:,|with|and|including|showing|along with)?\s*(?:their|its|the|columns?|the columns?|names?,)?\s*/i, ''); if (/^(?:in|on|at|for|from|by|about|to|of|as|using|via|that|who|which)\b/i.test(rest)) return ''; const ks = rest.split(/,|\band\b/i).map(x => x.replace(/^\s*(?:their|its|the|an?|with)\s+/i, '').trim().toLowerCase().replace(/[^a-z\d]+/g, '_').replace(/^_|_$/g, '')).filter(Boolean).slice(0, 6); if (!ks.length || ks.some(k => k.length > 24)) return ''; const sing = k => (/(?:ss|us|status)$/.test(k) ? k : k.replace(/ies$/, 'y').replace(/([^s])s$/, '$1')); const keys = [...new Set((/^(?:order|invoice|ticket)$/.test(e) || ks.some(k => /name|title/.test(k)) ? [] : ['name']).concat(ks.map(sing)))]; const l = F.sampleRows(keys, e, Math.min(12, n || 3)); if (l.some(r => keys.some(k => r[k] === null || r[k] === undefined || new RegExp(`^${k.replace(/_/g, ' ')} \\d+$`, 'i').test(String(r[k]))))) return ''; g = { head: keys.map(k => cap(k.replace(/_/g, ' '))), rows: l.map(r => keys.map(k => r[k])), note: 'The records are made up.' };
    } else g = pick(thing, n); if (!g || g.rows.length < 2) return '';
    if (/json/i.test(fmt)) return `\`\`\`json\n${JSON.stringify(g.rows.map(r => Object.fromEntries(g.head.map((k, i) => [k.toLowerCase().replace(/[^a-z\d]+/g, '_').replace(/^_|_$/g, ''), r[i]]))), null, 2)}\n\`\`\``;
    if (/csv/i.test(fmt)) { const f = v => (/[",]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v)); return `\`\`\`csv\n${[g.head, ...g.rows].map(r => r.map(f).join(',')).join('\n')}\n\`\`\`${g.note ? `\n\n${g.note}` : ''}`; }
    return `| ${g.head.join(' | ')} |\n|${g.head.map(() => '---|').join('')}\n${g.rows.map(r => `| ${r.map(n2).join(' | ')} |`).join('\n')}${g.note ? `\n\n${g.note}` : ''}`;
  };
})();
