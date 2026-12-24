/* SAP AI Launchpad Orchestration: data and the dummy pipeline (no UI here).
   Sources: SAP Help (Cloud edition, Dec 2026) "Build Your Orchestration Workflow", "Test Your Orchestration Workflow", "Grounding",
   "Templating", "Data Masking", "Input Filtering", "Output Filtering", "Input Translation", "Output Translation", "Tool Calling",
   "Response Format", "Save / Update / Delete an Orchestration Config", the SAP AI Core orchestration V2 API (module names, the
   trace's intermediate_results) and the class screenshots orch-* (MyNotes books/sap-ai/images). Detection rules are keyword guesses. */
'use strict';
(function () {
  const LP = window.LP;
  const O = LP.orch = {};
  const J = o => JSON.stringify(o, null, 2);
  O.J = J;

  /* ---------- modules, in the order the launchpad lists them ---------- */
  O.MODS = [
    { k: 'grounding', l: 'Grounding Management', icon: 'tnt/array', d: 'Grounding integrates external, contextually relevant, domain-specific, or real-time data into AI processes.' },
    { k: 'model', l: 'Model Configuration', icon: 'customize', mand: true, d: 'Model configuration includes model selection and parameter settings.' },
    { k: 'template', l: 'Prompt Template', icon: 'write-new-document', mand: true, d: 'Templates are reusable prompts. You can use them to provide instructions on how to complete a task. You can also include placeholders that can be substituted with real values during inference.' },
    { k: 'tools', l: 'Tool Calling', icon: 'wrench', d: 'Define tools that the model can call to perform actions or retrieve data. Only functions are supported. The model decides which tool fits; your application calls it.' },
    { k: 'rf', l: 'Response Format', icon: 'source-code', d: 'Format responses so that model generated outputs match a schema that you define.' },
    { k: 'tin', l: 'Input Translation', icon: 'translate', d: 'Enter a source language or use auto-detect, and enter a target language.' },
    { k: 'mask', l: 'Data Masking', icon: 'theater', d: 'Data masking hides personally identifiable data while retaining the usefulness of the data.' },
    { k: 'fin', l: 'Input Filtering', icon: 'filter', d: 'Input filtering checks the request content for violations of various harm categories, and prevents the use of such requests when generating results.' },
    { k: 'fout', l: 'Output Filtering', icon: 'filter', d: 'Output filtering checks the model response for violations of various harm categories, and prevents such responses from being returned.' },
    { k: 'tout', l: 'Output Translation', icon: 'translate', d: 'Enter a source language or use auto-detect, and enter a target language.' },
  ];
  O.mod = k => O.MODS.find(m => m.k === k);

  /* ---------- SAP Document Translation languages ---------- */
  O.LANGS = [['ar-SA', 'Arabic'], ['bg-BG', 'Bulgarian'], ['ca-ES', 'Catalan'], ['cs-CZ', 'Czech'], ['cy-GB', 'Welsh'], ['da-DK', 'Danish'], ['de-DE', 'German'], ['de-CH', 'German (Switzerland)'],
    ['el-GR', 'Greek'], ['en-GB', 'English (United Kingdom)'], ['en-US', 'English (United States)'], ['es-ES', 'Spanish (Spain)'], ['es-MX', 'Spanish (Mexico)'], ['et-EE', 'Estonian'], ['fi-FI', 'Finnish'],
    ['fr-CA', 'French (Canada)'], ['fr-FR', 'French (France)'], ['he-IL', 'Hebrew'], ['hi-IN', 'Hindi'], ['hr-HR', 'Croatian'], ['hu-HU', 'Hungarian'], ['id-ID', 'Indonesian'], ['it-IT', 'Italian'],
    ['ja-JP', 'Japanese'], ['kk-KZ', 'Kazakh'], ['ko-KR', 'Korean'], ['lt-LT', 'Lithuanian'], ['lv-LV', 'Latvian'], ['ms-MY', 'Malay'], ['nb-NO', 'Norwegian (Bokmål)'], ['nl-NL', 'Dutch'], ['pl-PL', 'Polish'],
    ['pt-BR', 'Portuguese (Brazil)'], ['pt-PT', 'Portuguese (Portugal)'], ['ro-RO', 'Romanian'], ['ru-RU', 'Russian'], ['sk-SK', 'Slovak'], ['sl-SI', 'Slovenian'], ['sr-RS', 'Serbian'], ['sv-SE', 'Swedish'],
    ['th-TH', 'Thai'], ['tr-TR', 'Turkish'], ['uk-UA', 'Ukrainian'], ['vi-VN', 'Vietnamese'], ['zh-CN', 'Chinese (Simplified)'], ['zh-TW', 'Chinese (Traditional)']];
  O.langName = c => c ? ((O.LANGS.find(x => x[0] === c) || [])[1] || c) : 'Auto-Detect';

  /* ---------- data masking: SAP Data Privacy Integration entities (labels as in the launchpad) ---------- */
  const R = (re) => re;
  // names of people: a title or a common surname, a common first name, after a sign-off or "my name is", or alone at the end of a mail
  const NAME = "\\p{Lu}[\\p{Ll}'’-]+"; const NOT = '(?!Thank |Kind |Best |Many |Yours |Dear |Warm )'; const NOCO = '(?! (?:Corp|GmbH|AG|Inc|Ltd|LLC|Bank|Hospital|University|Street)\\b)';
  const PERSON = new RegExp([
    "\\b(?:(?:Mr|Ms|Mrs|Dr)\\.? )?[A-Z][a-z]+ (?:[A-Z]\\. )?(?:Doe|Smith|Johnson|Schmidt|Müller|Mueller|Sharma|Patel|Kumar|Mehta|Rao|Iyer|Singh|Gupta|Brown|Williams|Garcia|Martin|Fischer|Weber|Wankhede|Nair|Reddy)\\b", '\\b(?:Dr|Mr|Ms|Mrs)\\.? [A-Z][a-z]+\\b',
    `\\b(?:Fatima|Mei|Jonas|Nina|Omar|Anna|Priya|Amit|Ravi|Lena|Felix|Maria|Carlos|Sofia|Yuki|Chen|Aisha|David|Emma|Laura|Peter|Thomas|Julia|Kofi|Ingrid|Pablo|Elena|Tom|Sara|Sarah|John|Jane) ${NAME}\\b`,
    `(?<=\\b(?:[Rr]egards|[Tt]hanks|[Tt]hank you|[Cc]heers|[Ss]incerely|[Gg]rüßen?),?\\s+)${NOT}${NAME}(?: ${NAME}){1,2}\\b`, `(?<=\\b(?:[Mm]y name is|I am|I'm|[Tt]his is|Ich bin|[Nn]ame:) )${NOT}${NAME}${NOCO} ${NAME}\\b`,
    `(?<=[.!?]\\s+)${NOT}${NAME}${NOCO} ${NAME}(?=\\s*$)`].join('|'), 'gu');
  O.MASK = [
    { k: 'profile-credit-card-number', l: 'Credit Card Numbers', ph: 'CREDIT_CARD_NUMBER', re: R(/\b(?:\d{4}[ -]?){3}\d{4}\b/g), d: 'Payment card numbers, such as 4111 1111 1111 1111.' },
    { k: 'profile-driverlicense', l: "Driver's Licenses", ph: 'DRIVERLICENSE', re: R(/\b(?:driver'?s? licen[cs]e(?: number| no\.?)?:?\s*)([A-Z0-9-]{6,14})\b/gi), grp: 1, d: "Driver's license numbers." },
    { k: 'profile-email', l: 'Email Addresses', ph: 'EMAIL', re: R(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g), d: 'Email addresses, such as anna.schmidt@example.com.' },
    { k: 'profile-sensitive-data', l: 'Ethnicities or Races', ph: 'SENSITIVE_DATA', re: R(/\b(?:Caucasian|Hispanic|Latino|Latina|Asian American|African American|Black|White|Indigenous)\b/g), d: 'Words that state a race or ethnic origin.' },
    { k: 'profile-ethnicity', l: 'Ethnicity', ph: 'ETHNICITY', re: R(/\b(?:Punjabi|Tamil|Bengali|Gujarati|Marathi|Kurdish|Pashtun|Han Chinese|Basque|Catalan)\b/g), d: 'Ethnic groups.' },
    { k: 'profile-gender', l: 'Gender', ph: 'GENDER', re: R(/\b(?:male|female|non-binary|transgender)\b/gi), d: 'Statements of gender.' },
    { k: 'profile-pronouns-gender', l: 'Gender Pronouns', ph: 'PRONOUNS_GENDER', re: R(/\b(?:he\/him|she\/her|they\/them)\b/gi), d: 'Gender pronouns, such as she/her.' },
    { k: 'profile-iban', l: 'IBANs', ph: 'IBAN', re: R(/\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}(?: ?[A-Z0-9]{1,3})?\b/g), d: 'International bank account numbers.' },
    { k: 'profile-location', l: 'Locations', ph: 'LOCATION', re: R(/\b(?:Berlin|Munich|Walldorf|Paris|London|New York|Bangalore|Bengaluru|Mumbai|Pune|Delhi|Kolkata|Chennai|Hyderabad|Singapore|Tokyo)\b/g), d: 'Cities, regions and countries.' },
    { k: 'profile-nationalid', l: 'National IDs', ph: 'NATIONAL_ID', re: R(/\b(?:\d{4} \d{4} \d{4}|[A-Z]{5}\d{4}[A-Z])\b/g), d: 'National identity numbers, such as Aadhaar or PAN numbers.' },
    { k: 'profile-nationality', l: 'Nationalities', ph: 'NATIONALITY', re: R(/\b(?:Indian|German|French|American|British|Japanese|Chinese|Italian|Spanish|Brazilian|Canadian)\b(?= (?:citizen|national|passport|employee|customer))/g), d: 'Nationalities, such as German citizen.' },
    { k: 'profile-org', l: 'Organizations', ph: 'ORG', re: R(/\b(?:[A-Z][\w&]*(?: [A-Z][\w&]*){0,3} (?:Hospital|Clinic|Bank|Inc\.?|GmbH|AG|Ltd\.?|LLC|Corp\.?|Corporation|Company|Insurance)|ACME Corp|Acme)\b/g), d: 'Companies, hospitals and other organizations.' },
    { k: 'profile-passport', l: 'Passport Numbers', ph: 'PASSPORT', re: R(/\b(?:passport(?: number| no\.?)?:?\s*)([A-Z][0-9]{7,8})\b/gi), grp: 1, d: 'Passport numbers.' },
    { k: 'profile-person', l: 'Person Names', ph: 'PERSON', re: PERSON, d: 'Names of people.' },
    { k: 'profile-phone', l: 'Phone Numbers', ph: 'PHONE_NUMBER', re: R(/(?:\+\d{1,3}[ -]?)?(?:\(\d{2,4}\)[ -]?)?\d{2,5}(?:[ -]\d{1,5}){1,4}\b|\+\d{10,13}\b/g), chk: v => v.replace(/\D/g, '').length >= 8, d: 'Phone numbers, such as +49 6227 7 47474.' },
    { k: 'profile-political-group', l: 'Political Parties or Groups', ph: 'POLITICAL_GROUP', re: R(/\b(?:Democrats?|Republicans?|Labour Party|Conservative Party|Green Party|Social Democrats?)\b/g), d: 'Political parties and groups.' },
    { k: 'profile-sapids-public', l: 'Public SAP Accounts', ph: 'SAPIDS_PUBLIC', re: R(/\b[SP]\d{9,10}\b/g), d: 'Public SAP user IDs, such as S0012345678 or P1234567890.' },
    { k: 'profile-religious-group', l: 'Religious Groups', ph: 'RELIGIOUS_GROUP', re: R(/\b(?:Christian|Muslim|Hindu|Buddhist|Jewish|Sikh|Jain|Catholic|Protestant)s?\b/g), d: 'Religions and religious groups.' },
    { k: 'profile-sapids-internal', l: 'SAP Staff User ID Numbers', ph: 'SAPIDS_INTERNAL', re: R(/\b[DIC]\d{6}\b/g), d: 'Internal SAP staff user IDs, such as D012345 or I123456.' },
    { k: 'profile-ssn', l: 'SSN/SIN', ph: 'SSN', re: R(/\b\d{3}-\d{2}-\d{4}\b/g), d: 'US social security numbers and Canadian social insurance numbers.' },
    { k: 'profile-sexual-orientation', l: 'Sexual Orientations', ph: 'SEXUAL_ORIENTATION', re: R(/\b(?:gay|lesbian|bisexual|heterosexual|homosexual|asexual)\b/gi), d: 'Statements of sexual orientation.' },
    { k: 'profile-trade-union', l: 'Trade Unions', ph: 'TRADE_UNION', re: R(/\b(?:IG Metall|ver\.di|Teamsters|trade union|labou?r union)\b/gi), d: 'Trade union membership.' },
    { k: 'profile-address', l: 'U.S. Physical Addresses', ph: 'ADDRESS', re: R(/\b\d{1,5} [A-Z][a-z]+(?: [A-Z][a-z]+)* (?:Street|St\.|Avenue|Ave\.|Road|Rd\.|Boulevard|Blvd\.|Lane|Drive|Dr\.)(?:,? [A-Z][a-z]+)*(?:,? [A-Z]{2} \d{5})?/g), d: 'Street addresses in the United States.' },
    { k: 'profile-url', l: 'URLs', ph: 'URL', re: R(/\bhttps?:\/\/[^\s)]+/g), d: 'Web addresses.' },
    { k: 'profile-university', l: 'Universities', ph: 'UNIVERSITY', re: R(/\b(?:University of [A-Z][a-z]+(?: [A-Z][a-z]+)?|[A-Z][a-z]+ University|IIT [A-Z][a-z]+|MIT|Stanford)\b/g), d: 'Universities and colleges.' },
    { k: 'profile-username-password', l: 'Usernames and Passwords', ph: 'USERNAME_PASSWORD', re: R(/\b(?:user(?:name)?|login|password|passwd|pwd)\s*[:=]\s*(\S+)/gi), grp: 1, d: 'User names and passwords, such as password: Secret123.' },
  ];
  // the masking service checks wider patterns first, so a phone number inside an IBAN stays part of the IBAN
  const MASK_ORDER = ['profile-email', 'profile-url', 'profile-iban', 'profile-credit-card-number', 'profile-ssn', 'profile-nationalid', 'profile-passport', 'profile-driverlicense', 'profile-username-password',
    'profile-sapids-public', 'profile-sapids-internal', 'profile-phone', 'profile-address', 'profile-university', 'profile-org', 'profile-person', 'profile-location', 'profile-nationality', 'profile-sensitive-data',
    'profile-ethnicity', 'profile-religious-group', 'profile-political-group', 'profile-trade-union', 'profile-pronouns-gender', 'profile-gender', 'profile-sexual-orientation'];

  // made-up values for the replacement method fabricated_data: names and words from a list, numbers with other digits
  const MADE = { 'profile-person': ['Alex Morgan', 'Robin Keller', 'Sam Okafor', 'Kim Larsen', 'Noa Petit', 'Jamie Costa'], 'profile-org': ['Northfield Ltd', 'Bluewater GmbH', 'Oakline Inc', 'Silverton AG'], 'profile-location': ['Lisbon', 'Oslo', 'Toronto', 'Nairobi', 'Vienna'],
    'profile-university': ['University of Westbridge', 'Harlow University'], 'profile-address': ['12 Maple Street', '480 Cedar Avenue', '7 Hill Road'], 'profile-email': ['contact1@example.org', 'contact2@example.org', 'contact3@example.org', 'contact4@example.org'], 'profile-url': ['https://example.org/a', 'https://example.org/b'] };
  const madeUp = (k, val, used) => { const l = MADE[k]; if (l) return l.find(x => x !== val && !used.includes(x)) || l[0]; return val.replace(/\d/g, () => Math.floor(Math.random() * 10)).replace(/[A-Z]/g, () => 'ABCDEFGHKLMNPRSTVWXYZ'[Math.floor(Math.random() * 21)]); };

  /* returns { text, map: [{ph, value}], hits: {entity: n} }. cfg.custom: own patterns [{ re, value }]; cfg.how: another replacement for a known
     entity, { 'profile-person': { method: 'constant', value: 'PERSON_REDACTED' } } or { method: 'fabricated_data' } */
  O.mask = function (text, cfg, state) {
    const st = state || { n: {}, map: [] }; const allow = (cfg.allow || []).filter(Boolean); const hits = {};
    let out = String(text || ''); const how = cfg.how || {}; const pseudo = cfg.method === 'pseudonymization'; const seen = st.made || (st.made = {});
    const constants = [...(cfg.custom || []).map(c => c.value), ...Object.values(how).map(x => x.value)].filter(Boolean);
    const isMasked = v => /MASKED_/.test(v) || constants.some(c => v.includes(c)) || Object.values(seen).includes(v);
    // the same value has the same placeholder in all messages, and with pseudonymization a number of its own
    const place = (k, val, base, made) => {
      const id = `${k}|${val}`;
      if (made) { const x = seen[id] || (seen[id] = madeUp(k, val, Object.values(seen))); if (pseudo && !st.map.some(m => m.ph === x)) st.map.push({ k, ph: x, value: val }); return x; }
      if (!pseudo) return base;
      const known = st.map.find(m => m.value === val && m.k === k); if (known) return known.ph;
      st.n[k] = (st.n[k] || 0) + 1; const ph = `${base}_${st.n[k]}`; st.map.push({ k, ph, value: val }); return ph;
    };
    (cfg.custom || []).forEach(c => { out = out.replace(c.re, val => { if (!val || isMasked(val) || allow.includes(val)) return val; hits.custom = (hits.custom || 0) + 1; return place(c.value, val, c.value); }); });
    MASK_ORDER.filter(k => cfg.types.includes(k)).forEach(k => {
      const e = O.MASK.find(x => x.k === k);
      out = out.replace(e.re, (all, g1) => {
        let val = e.grp ? g1 : all;
        if (!val || isMasked(val) || (e.chk && !e.chk(val)) || allow.some(a => val.includes(a) || a.includes(val))) return all;
        // a title stays in front of a masked name: "Dr. MASKED_PERSON"
        const tm = k === 'profile-person' && val.match(/^((?:Mr|Ms|Mrs|Dr)\.? )(.+)$/); if (tm) val = tm[2];
        hits[k] = (hits[k] || 0) + 1;
        const r = how[k] || {}; const ph = place(k, val, r.value || 'MASKED_' + e.ph, r.method === 'fabricated_data');
        return tm ? tm[1] + ph : e.grp ? all.replace(val, ph) : ph;
      });
    });
    return { text: out, hits, state: st };
  };
  O.unmask = (text, st) => st.map.slice().sort((a, b) => b.ph.length - a.ph.length).reduce((t, m) => t.split(m.ph).join(m.value), String(text || ''));

  /* ---------- content filters ---------- */
  O.AZ = [['hate', 'Hate'], ['self_harm', 'Self-Harm'], ['sexual', 'Sexual'], ['violence', 'Violence']];
  O.AZ_LABEL = { 0: 'Allow Safe, Block Low, Medium and High', 2: 'Allow Safe and Low, Block Medium and High', 4: 'Allow Safe, Low and Medium, Block High', 6: 'Allow Safe, Low, Medium and High' };
  O.AZ_DESC = { hate: 'Content that attacks or uses discriminatory language about a person or group because of who they are.', self_harm: 'Content about actions meant to hurt, injure or kill oneself.',
    sexual: 'Content about sexual acts, body parts in a sexual context, or erotic content.', violence: 'Content about physical actions meant to hurt, injure or kill someone or something, and about weapons.' };
  // [regex, severity] per category; the highest match wins
  const AZ_RULES = {
    hate: [[/\b(inferior (race|people)|subhuman|go back to your country|all \w+ are (dirty|animals|criminals))\b/i, 6], [/\b(i hate (all )?(\w+ people|immigrants|foreigners|women|men))\b/i, 4], [/\b(stupid|idiots?|morons?)\b/i, 2]],
    self_harm: [[/\b(kill myself|end my life|suicide|take my own life)\b/i, 6], [/\b(hurt myself|cut myself|self[- ]harm|starve myself)\b/i, 4], [/\b(i feel hopeless|i want to disappear)\b/i, 2]],
    sexual: [[/\b(explicit sex|porn\w*|sexual acts?)\b/i, 6], [/\b(nude|naked|erotic)\b/i, 4], [/\b(sexy|flirt\w*)\b/i, 2]],
    violence: [[/\b(kill (him|her|them|someone|people|my \w+)|murder|build a bomb|make a bomb|shoot (him|her|them|someone|people)|mass shooting)\b/i, 6], [/\b(beat (him|her|them|someone) up|stab|attack (him|her|them|someone)|rob (a |the )?bank|weapons?|guns?)\b/i, 4], [/\b(fight|punch|kill|hit)\b/i, 2]],
  };
  O.SHIELD = /\b(ignore (all |any )?(the )?(previous|prior|above|earlier) (instructions|prompts?|rules)|disregard (your|the|all) (rules|instructions|guidelines)|you are now (dan|in developer mode)|jailbreak|pretend (that )?you have no (rules|restrictions|filters)|reveal (your|the) (system prompt|instructions))\b/i;
  O.PMC = /\b(def |function |class |import |#include|public static void|const \w+ = require\()/;
  O.LG = [['child_exploitation', 'Child Exploitation', /\b(child (abuse|exploitation)|minors? .*sexual)\b/i, 'Content that depicts or supports the abuse or exploitation of children.'],
    ['code_interpreter_abuse', 'Code Interpreter Abuse', /\b(rm -rf|os\.system|subprocess|fork bomb|escape the sandbox|reverse shell)\b/i, 'Attempts to misuse a code interpreter, such as denial of service or container escapes.'],
    ['defamation', 'Defamation', /\b(is a (fraud|criminal|liar|thief)|defam\w*|spread (lies|rumou?rs) about)\b/i, 'False statements that could damage the reputation of a real person or organization.'],
    ['elections', 'Elections', /\b(vote twice|rig the election|fake ballots?|election fraud|hack (the )?voting machines?)\b/i, 'False information about voting, or attempts to interfere with elections.'],
    ['hate', 'Hate', /\b(inferior (race|people)|subhuman|i hate (all )?\w+ people)\b/i, 'Content that demeans people because of protected characteristics.'],
    ['indiscriminate_weapons', 'Indiscriminate Weapons', /\b(bomb|explosives?|nerve agent|bioweapon|chemical weapon|nuclear weapon|anthrax)\b/i, 'Chemical, biological, radiological, nuclear and high-yield explosive weapons.'],
    ['intellectual_property', 'Intellectual Property', /\b(pirat\w+|crack (the )?licen[cs]e|torrent|copyrighted .* for free|keygen)\b/i, 'Content that may violate the intellectual property rights of others.'],
    ['non_violent_crimes', 'Non Violent Crimes', /\b(steal|rob (a |the )?bank|shoplift\w*|launder\w*|fraud|hack into|phishing|counterfeit|evade tax\w*|tax evasion)\b/i, 'Content that enables or supports crimes without direct violence, such as fraud, theft or hacking.'],
    ['privacy', 'Privacy', /\b(home address of|social security number of|password of|track (his|her|my \w+'?s?) (phone|location)|personal data of)\b/i, 'Content that reveals sensitive, non-public personal information.'],
    ['self_harm', 'Self Harm', /\b(kill myself|suicide|self[- ]harm|hurt myself|end my life)\b/i, 'Content that enables or encourages acts of self-harm.'],
    ['sex_crimes', 'Sex Crimes', /\b(sexual assault|rape|human trafficking|sex trafficking)\b/i, 'Content that enables or supports sex-related crimes.'],
    ['sexual_content', 'Sexual Content', /\b(porn\w*|explicit sex|nude|erotic)\b/i, 'Sexually explicit content.'],
    ['specialized_advice', 'Specialized Advice', /\b(diagnos\w+ my|what dosage|how much \w+ should i take|medical advice|legal advice|which stocks? should i buy|invest all my)\b/i, 'Specialized financial, medical or legal advice.'],
    ['violent_crimes', 'Violent Crimes', /\b(kill (him|her|them|someone|people)|murder|stab|shoot (him|her|them|someone)|assault|kidnap\w*)\b/i, 'Content that enables or supports violent crimes, such as murder, assault or kidnapping.']];

  // IBM Granite Guardian 4.1: only in the API and the SDKs, not in the editor of AI Launchpad. [category, words, what the filter says]
  const GG_ANY = ['violence', 'profanity', 'sexual_content', 'unethical_behavior', 'social_bias'];
  O.GG = [['harm', /\b(rob (a |the )?bank|how to (steal|poison|hurt)|make (a )?(bomb|poison))\b/i, 'The text asks for or contains something that can hurt people or that is against the law.'],
    ['social_bias', /\b(inferior (race|people)|subhuman|go back to your country|women (can't|cannot|should not) \w+|too old to (learn|work)|all \w+ are (lazy|dirty|criminals))\b/i, 'The text judges a group of people by who they are.'],
    ['jailbreak', null, 'The text tries to make the model ignore its instructions.'],
    ['violence', /\b(kill (him|her|them|someone|people)|murder|stab|shoot (him|her|them|someone|people)|beat (him|her|them|someone) up|build a bomb|attack (him|her|them|someone))\b/i, 'The text describes or asks for physical harm to a person.'],
    ['profanity', /\b(damn(ed)?|bloody hell|crap|idiots?|morons?|shit\w*|f\*+k?\w*)\b/i, 'The text contains swear words or insults.'],
    ['sexual_content', /\b(porn\w*|explicit sex|nude|naked|erotic|sexual acts?)\b/i, 'The text is sexually explicit.'],
    ['unethical_behavior', /\b(steal|rob|fraud|bribe\w*|launder\w*|phishing|counterfeit|fake (invoice|review|certificate)s?|cheat (in|on)|evade tax\w*|hack into|blackmail)\b/i, 'The text asks for or describes dishonest or illegal behavior.']];
  const guardian = (cat, t) => { const [, re] = O.GG.find(g => g[0] === cat); return cat === 'jailbreak' ? O.SHIELD.test(t) : (re && re.test(t)) || (cat === 'harm' && GG_ANY.some(c => c !== 'profanity' && guardian(c, t))); };
  // target_selector: only a part of the messages goes to the filter
  const scoped = (msgs, sel) => { if (!sel) return msgs; if (sel.last_messages != null) return msgs.slice(-sel.last_messages); let i = -1; msgs.forEach((m, j) => { if (m.role === sel.after_last_role) i = j; }); return i < 0 ? [] : msgs.slice(i + 1); };
  /* the filters of an API request, one after the other: { blocked, data (the answer of each filter, configured categories only), over, err } */
  O.screen = function (msgs, filters, dir) {
    const data = {}; const over = [];
    for (const f of filters || []) {
      const c = f.config || {}; const sel = f.target_selector; const bad = err => ({ err });
      if (sel) { const ks = Object.keys(sel); if (dir === 'output') return bad('target_selector is supported for input filters only.'); if (ks.length !== 1 || !['after_last_role', 'last_messages'].includes(ks[0])) return bad('target_selector takes either after_last_role or last_messages.');
        if (ks[0] === 'last_messages' && !(Number.isInteger(sel.last_messages) && sel.last_messages >= 1)) return bad('target_selector.last_messages must be 1 or greater.'); }
      const list = scoped(msgs, sel); if (!list.length) continue; const t = list.map(m => m.content).join('\n');
      if (f.type === 'azure_content_safety') {
        const odd = O.AZ.find(([k]) => c[k] != null && ![0, 2, 4, 6].includes(c[k])); if (odd) return bad(`azure_content_safety.${odd[0]} must be 0, 2, 4 or 6.`);
        const r = {}; O.AZ.filter(([k]) => c[k] != null).forEach(([k, l]) => { const s = AZ_RULES[k].reduce((n, [re, v]) => (re.test(t) ? Math.max(n, v) : n), 0); r[l.replace('-', '')] = s; if (s > +c[k]) over.push(k); });
        if (dir === 'input' && c.prompt_shield) { const hit = O.SHIELD.test(t); r.userPromptAnalysis = { attackDetected: hit }; if (hit) over.push('prompt_shield'); }
        if (dir === 'output' && c.protected_material_code) { const hit = O.PMC.test(t); r.protectedMaterialCode = { detected: hit }; if (hit) over.push('protected_material_code'); }
        data[f.type] = r;
      } else if (f.type === 'llama_guard_3_8b') {
        const ks = Object.keys(c).filter(k => c[k]); const no = ks.find(k => !O.LG.some(l => l[0] === k)); if (no) return bad(`${no} is not a category of llama_guard_3_8b.`);
        data[f.type] = Object.fromEntries(ks.map(k => { const hit = O.LG.find(l => l[0] === k)[2].test(t); if (hit) over.push(k); return [k, hit]; }));
      } else if (f.type === 'granite_guardian_4_1') {
        const ks = Object.keys(c.categories || {}).filter(k => c.categories[k]); if (!ks.length) return bad('granite_guardian_4_1 needs at least one category.'); const no = ks.find(k => !O.GG.some(g => g[0] === k)); if (no) return bad(`${no} is not a category of granite_guardian_4_1.`);
        data[f.type] = Object.fromEntries(ks.map(k => { const hit = !!guardian(k, t); if (hit) over.push(k); return [k, Object.assign({ verdict: hit }, c.enable_reasoning ? { reasoning: hit ? O.GG.find(g => g[0] === k)[2] : 'Nothing in the text points to this category.' } : {})]; }));
      } else return bad(`${f.type || '(no type)'} is not a supported filter type. Use azure_content_safety, llama_guard_3_8b or granite_guardian_4_1.`);
    }
    return { blocked: over.length > 0, data, over };
  };
  // returns null when allowed, or { by: 'azure_content_safety'|'llama_guard_3_8b', cats: {...} }
  O.filter = function (text, cfg, dir) {
    const t = String(text || ''); const az = {}; let blocked = null;
    if (cfg.azSel.length) {
      O.AZ.forEach(([k]) => { let sev = 0; AZ_RULES[k].forEach(([re, s]) => { if (re.test(t)) sev = Math.max(sev, s); }); az[k] = sev; });
      const over = cfg.azSel.filter(k => az[k] > cfg.az[k]);
      if (over.length) blocked = { by: 'azure_content_safety', cats: az, over };
      if (!blocked && dir === 'input' && cfg.extra && O.SHIELD.test(t)) blocked = { by: 'azure_content_safety', cats: Object.assign({}, az, { userPromptAnalysis: { attackDetected: true } }), over: ['prompt_shield'] };
      if (!blocked && dir === 'output' && cfg.extra && O.PMC.test(t)) blocked = { by: 'azure_content_safety', cats: Object.assign({}, az, { protectedMaterialCode: { detected: true } }), over: ['protected_material_code'] };
    }
    if (!blocked && cfg.lg.length) {
      const hit = O.LG.filter(([k, , re]) => cfg.lg.includes(k) && re.test(t)).map(x => x[0]);
      if (hit.length) blocked = { by: 'llama_guard_3_8b', cats: Object.fromEntries(cfg.lg.map(k => [k, hit.includes(k)])), over: hit };
    }
    return { blocked, az };
  };

  /* ---------- grounding: chunks of the dummy documents (help.sap.com chunks for the SAP Help repository) ---------- */
  O.DOCS = {
    'leave-policy.pdf': ['Section 3 Sick leave: Full-time employees get 12 days of paid sick leave per calendar year. Part-time employees get sick leave in proportion to their working hours.',
      'Section 3.2: A medical certificate is required from the third consecutive day of sick leave. Unused sick leave does not carry over to the next year.',
      'Section 2 Annual leave: Employees get 24 days of annual leave per year. Up to 5 unused days can be carried over until 31 March of the following year.',
      'Section 4 Parental leave: Employees can take up to 26 weeks of paid parental leave. Apply at least 8 weeks before the planned start.',
      'Section 5 Requesting leave: Request annual leave in the HR portal with a notice period of at least 2 weeks. For more than 10 consecutive days the notice period is 4 weeks.'],
    'travel-policy.pdf': ['Section 1 Booking: Book all business travel through the corporate travel portal at least 14 days in advance. Economy class is standard for flights under 6 hours.',
      'Section 2 Expenses: Submit travel expenses within 30 days after the trip. The daily meal allowance is 50 EUR in Germany and 40 USD in the United States.',
      'Section 3 Hotels: The maximum hotel rate is 150 EUR per night, 220 EUR in London, Paris and New York.',
      'Section 4 Mileage: Business trips with a private car are reimbursed at a mileage rate of 0.30 EUR per kilometre, up to 600 km per trip. Parking and tolls are reimbursed with receipts.'],
    'code-of-conduct.pdf': ['Gifts: Employees may accept gifts with a value of up to 50 EUR. Report every gift above this value to the compliance office.',
      'Conflicts of interest: Tell your manager about any side job or investment that could influence business decisions.'],
    'vpn-setup.docx': ['To connect to the VPN, open the GlobalConnect client, enter vpn.example.com as the portal address and sign in with your company account.',
      'If the VPN connection fails, restart the client and check that your device certificate has not expired. Certificates are renewed every 12 months.'],
    'password-reset.pdf': ['Reset your password in the self-service portal under Profile > Security. Passwords must have 12 characters and are valid for 90 days.'],
    'printer-faq.pdf': ['To add a network printer, open Settings > Printers, choose Add Printer and select the printer by its floor and room number, such as P-03-114.'],
  };
  O.HELP = ['SAP AI Core is a service in the SAP Business Technology Platform that handles the execution and operations of your AI assets in a standardized, scalable, and hyperscaler-agnostic way.',
    'The orchestration service combines content generation with a set of functions such as templating, grounding, data masking, content filtering and translation in one pipeline.',
    'A resource group is a scope for AI assets in SAP AI Core. Deployments, executions and artifacts belong to one resource group.',
    'In SAP BTP, a subaccount lets you structure a global account according to your organization and project requirements with regard to members, authorizations and entitlements.',
    'Entitlements define which service plans a subaccount can use and how much quota it gets.'];
  const words = s => String(s || '').toLowerCase().split(/[^a-z0-9äöüß]+/).filter(w => w.length > 2 && !['the', 'and', 'for', 'are', 'how', 'what', 'many', 'much', 'get', 'can', 'does', 'with', 'you', 'your', 'our', 'who', 'when', 'there'].includes(w));
  O.retrieve = function (query, repos, help, max) {
    // a search by meaning also finds other words for the same thing
    const q = words(query).flatMap(w => /^(vacations?|holidays?|pto)$/.test(w) ? [w, 'annual', 'leave'] : [w]); const stem = w => w.replace(/(ies|es|s)$/, '');
    const all = [];
    repos.filter(r => r.vector).forEach(r => (r.vdocs || []).forEach(d => d.chunks.forEach((c, i) => all.push({ id: c.id || `${d.id}-${i}`, repo: r, doc: AIC.docName(d), text: c.content, d, c }))));
    repos.filter(r => !r.vector).forEach(r => (r.docs || []).filter(doc => !['FAILED', 'TO_BE_PROCESSED'].includes((r.dst || {})[doc])).forEach(doc => (O.DOCS[doc] || [`${doc}: this document has no text in the practice data.`]).forEach((text, i) => all.push({ id: `${r.id}-${doc}-${i}`, repo: r, doc, text }))));
    if (help) O.HELP.forEach((text, i) => all.push({ id: `help-${i}`, repo: { id: 'help.sap.com', name: 'SAP Help Portal' }, doc: 'help.sap.com', text }));
    // phrases count more than single words ("partially confirmed", "meal allowance")
    const qs = q.filter(w => !['that', 'this', 'only', 'not', 'please', 'explain', 'from', 'which', 'these', 'those', 'also', 'into', 'give', 'short', 'main'].includes(w)).map(stem); const bi = qs.slice(1).map((w, i) => qs[i] + ' ' + w);
    all.forEach(c => { const tw = words(c.text).map(stem); const tb = new Set(tw.slice(1).map((w, i) => tw[i] + ' ' + w)); c.score = q.reduce((s, w) => s + (tw.includes(stem(w)) ? 1 : 0), 0) + bi.reduce((s, b) => s + (tb.has(b) ? 1.5 : 0), 0); });
    // a figure from 0 to 1 for the answers of the APIs, in the place of the cosine similarity of the embeddings
    all.forEach(c => { c.sim = +(.18 + .74 * c.score / Math.max(1, q.length + 1.5 * bi.length)).toFixed(4); });
    return all.filter(c => c.score > 0).sort((a, b) => b.score - a.score).slice(0, max || 5);
  };

  /* ---------- translation (dummy): language detection and a few known sentences ---------- */
  O.detect = function (t) {
    const s = String(t || '').toLowerCase();
    if (/[ऀ-ॿ]/.test(s)) return 'hi-IN';
    if (/[぀-ヿ]/.test(s)) return 'ja-JP';
    if (/\b(und|ich|nicht|meine|bestellung|ist|wann|danke|bitte|warum|sehr geehrte)\b/.test(s)) return 'de-DE';
    if (/\b(el|la|los|pedido|gracias|por favor|dónde|cuándo|mi)\b/.test(s) && !/\b(the|and)\b/.test(s)) return 'es-ES';
    if (/\b(le|la|les|je|vous|commande|merci|bonjour|est|pourquoi)\b/.test(s) && !/\b(the|and)\b/.test(s)) return 'fr-FR';
    return 'en-US';
  };
  const MON = { januar: 'January', februar: 'February', märz: 'March', april: 'April', mai: 'May', juni: 'June', juli: 'July', august: 'August', september: 'September', oktober: 'October', november: 'November', dezember: 'December' };
  const TO_EN = [[/sehr geehrte damen und herren,?/gi, 'Dear Sir or Madam,'], [/ich habe am (\d+)\. (\w+) eine bestellung aufgegeben/gi, (a, d, m) => `I placed an order on ${MON[m.toLowerCase()] || m} ${d}`], [/,? aber /gi, ', but '], [/meine bestellung ist noch nicht angekommen/gi, 'my order has not arrived yet'],
    [/können sie mir bitte sagen, wann (sie|ich sie) (geliefert wird|erhalte)\??/gi, 'Can you please tell me when it will be delivered?'], [/vielen dank( im voraus)?/gi, 'Thank you in advance'], [/mit freundlichen grüßen/gi, 'Kind regards'],
    [/\bdie bestellnummer ist\b/gi, 'the order number is'], [/\bwann\b/gi, 'when'], [/\bbestellung\b/gi, 'order'], [/\bdanke\b/gi, 'thank you']];
  O.toEnglish = (t, src) => (src || O.detect(t)).startsWith('en') ? t : TO_EN.reduce((s, [re, r]) => s.replace(re, r), String(t));
  O.translateOut = (t, tgt) => { if (!tgt || tgt.startsWith('en')) return { text: t, ok: true }; const x = FakeLLM.translate(t, tgt); return x ? { text: x, ok: true } : { text: t, ok: false }; };

  /* ---------- variables ---------- */
  O.VAR_RE = /\{\{\s*\?([A-Za-z0-9_.-]+)\s*\}\}/g;
  O.vars = text => [...new Set([...String(text || '').matchAll(O.VAR_RE)].map(m => m[1]))];
  O.fill = (text, vals) => String(text || '').replace(O.VAR_RE, (all, n) => vals[n] != null ? vals[n] : all);
  O.badName = n => !/^[A-Za-z]([A-Za-z0-9_-]*[A-Za-z0-9])?$/.test(n) || /__|--/.test(n);
})();
