/* Small remarks in a chat, for the practice model: "Interesting", "Wait", "Let me try", "What now?", "That is not what I meant".
   They hold no task, and the rules for tasks would ask for one. F.remark(raw, opt) gives the answer to such a message, or ''.
   With late = true it answers the ones for which another rule may know more; js/fakellm-direct.js asks for them after a weak answer.
   F.afterRemark(raw) gives the request behind a remark ("Interesting. Is there a mistake in it?"), or ''.
   Only for a message in the middle of a chat: the first one belongs to the small talk of js/fakellm-talk.js. Own words. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined') return;
  const F = FakeLLM;
  const textOf = m => (m && typeof m.content === 'string' ? m.content : m && Array.isArray(m.content) ? m.content.map(x => (x && x.text) || '').join('\n') : '');
  const norm = raw => String(raw || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ').replace(/[.!?,;:…"“”()]+/g, ' ').replace(/\s+-\s+/g, ' ').replace(/\s+/g, ' ').trim();
  const list = l => l.map(x => `- "${x}"`).join('\n');

  /* ---------- what fits next ---------- */
  const JOULE = ['What does it cost?', 'Is it safe?', 'What are its limits?', 'Which roles do I need?'];
  const AREAS = ['And in finance?', 'And in purchasing?', 'And in HR?'];
  // up to three questions that go on with the chat and have an answer here
  const ideas = c => {
    const used = norm(c.users.join('\n')), fresh = l => l.filter(x => !used.includes(norm(x).replace(/^and /, ''))).slice(0, 3);
    if (c.prog && c.prog.written) return fresh(['How do I run it?', 'What does it cost?', 'What can go wrong?', 'Add error handling', 'Write a test for it']);
    if (c.prog) return fresh([...(c.prog.lang === 'python' ? ['What does it print?'] : []), 'Improve it', 'Write a test for it', 'How do I run it?']);
    if (/^\*\*Subject:/m.test(c.last)) return fresh(['Shorter', 'More formal', 'What is missing?']);
    if (/^joule$/i.test(c.topic)) return fresh([...(/^What people ask Joule in/.test(c.last) ? AREAS.slice(0, 1) : []), ...JOULE]);
    return fresh(F.goOn(c.hist).asks);
  };
  // a sentence with these questions, or the sentence for a chat without a known topic
  const on = (c, lead, alone) => { const l = ideas(c); return l.length ? `${lead}\n\n${list(l)}` : alone; };

  /* ---------- the remarks ---------- */
  const IT = '(?:it|this|that|them|these|the answer|your answer)';
  const VERY = '(?:(?:very|really|so|quite|pretty|too|super|rather|a bit|a little) )*';
  const NOT = "(?:do not|don't|dont|did not|didn't|cannot|can not|can't|could not|couldn't)";
  const GOOD = '(?:good|great|nice|cool|fine|helpful|useful|clear|perfect|awesome|amazing|excellent|impressive|fantastic|wonderful|brilliant|smart|clever|interesting|neat)';
  const re = (...l) => new RegExp(`^(?:${l.join('|')})$`);

  const NEXT = 'What would you like to do next?';
  const STEPS = /^\s*1\.\s/m;
  // [pattern of the message in small letters without punctuation, answer, late]
  const ROWS = [
    // the person needs time
    [re('(?:please )?wait(?: (?:a|one|just a) (?:minute|moment|second|sec|bit|little))?', '(?:just |only )?(?:a|one) (?:moment|minute|second|sec)', 'moment', 'hold on', 'hang on', 'give me (?:a|one) (?:moment|minute|second|sec)', '(?:give|leave) me (?:some )?time(?: to (?:think|read)(?: about it)?)?', "(?:let me|i(?:'ll| will| have to| need to| must)) (?:first )?(?:think|read|think about it|read it|read that|look at it|have a look|check)(?: first| over| again| carefully)?", 'let me see', 'h+m+', 'm+h*m+', "(?:i(?:'ll| will) be )?(?:right )?back (?:soon|later|in a (?:minute|moment|bit))", "(?:i(?:'ll| will) )?be right back", 'brb', '(?:maybe )?later', "(?:not now|i(?:'ll| will) (?:read|check|do|look at|think about) (?:it|this|that) later)"),
      () => 'Take your time. Write when you are ready.'],
    // the person goes and tries it
    [re("(?:i(?:'ll| will| am going to|'m going to)|let me|let us|let's) (?:now |just |first )?(?:try|test|run|do|use|check|give it a try)(?: (?:it|this|that|them|it out|this out|that out|out))?(?: (?:now|later|tomorrow|today|right away|at once|first|myself|on my own|at home|at work))*"),
      c => (c.prog ? 'Good luck! If it stops with an error, copy the whole message here, and I look for the cause. When it runs, "Write a test for it" is a good next step.' : 'Good luck! If something looks different on your screen, write what you did and what you see there.')],
    // goodbye for today
    [re("(?:that(?: is|'s| was)|this(?: is| was)) (?:all|it|everything)(?: for (?:now|today))?", 'that will be all', 'nothing (?:else|more)', '(?:i have )?no (?:more|further|other) questions?', "i(?: am|'m) (?:done|finished)(?: for (?:now|today))?", "(?:i(?: have| need|'ve got)? (?:to|must)|i must|gotta) (?:go|leave|stop)(?: now| home)?", 'time to go(?: home)?', "it(?: is|'s) (?:getting )?(?:very |so )?late(?: here)?", 'enough(?: for (?:now|today))?', "let(?: us|'s) stop(?: here)?", "(?:let(?: us|'s) )?call it a day"),
      () => 'All right, then have a nice day! When something comes up, just write.'],
    [re('(?:i|we) need a (?:break|pause|coffee)', "(?:let(?: us|'s)|time to|i will|i'll) (?:take|make|have) a (?:break|pause)", 'coffee break', 'break'),
      (c, again) => again('I am tired')],
    // thanks in other words
    [re('many thanks', 'much appreciated', 'i (?:really )?appreciate (?:it|that|this|your help)', 'thx', 'ty', 'tysm', 'cheers', 'thank you for .{3,40}', 'thanks for .{3,40}'),
      () => "You're welcome! Let me know if you need anything else."],
    [re('no (?:problem|worries)', "you(?: are|'re) welcome", "(?:it|that)(?: is|'s) (?:fine|ok|okay|alright|all right|enough)", 'all good', 'all clear', 'ok(?:ay)? (?:ok|okay|fine|good)', 'very well', 'clear'),
      () => `Good. ${NEXT}`],
    // something new for the person
    [re(`${VERY}(?:interesting|fascinating|exciting|informative)`, `(?:that|this|it)(?: is|'s| was) ${VERY}(?:interesting|fascinating|exciting|informative|new to me|news to me)`, 'good to know', 'a+h+a*', 'o+h+', "i (?:did not|didn't) know (?:that|this)", 'who knew', '(?:i have )?never heard of (?:it|that|this)', '(?:i )?learned something(?: new)?(?: today)?', 'new to me', `(?:sounds|looks) ${VERY}interesting`),
      c => on(c, 'There is more to find out, for example:', 'What else would you like to know?')],
    [re('i (?:already )?(?:know|knew)(?: (?:it|this|that|all that|all this))?(?: already)?', "(?:that|this)(?: is|'s) (?:nothing new|not new|old news|obvious|clear)(?: to me)?", 'nothing new', 'obviously'),
      c => on(c, 'Good, then we can go further, for example:', 'Good. What would you like to know instead?')],
    // praise and agreement
    [re(`(?:i )?(?:like|love) ${IT}`, `${VERY}${GOOD}(?: (?:idea|explanation|example|examples|stuff|help|work|point|to hear|to see))?`, `(?:that|this|it)(?: is|'s| was) ${VERY}${GOOD}(?: (?:idea|explanation|example|point|explained|to hear|to see))?`, '(?:that|this|it) (?:helps|helped)(?: me)?(?: (?:a lot|very much|so much))?', 'well explained', '(?:very |really |so )?well done', 'you (?:helped me|saved me|saved my day)(?: a lot)?', `(?:my|our) \\w+ (?:will|would) (?:like|love) ${IT}`, '(?:not|never) bad', 'fantastic', 'impressive', '(?:a )?masterpiece'),
      () => 'Thank you! What shall we do next?'],
    [re('true', 'so true', 'exactly', 'agreed', 'i agree(?: with (?:you|that))?', 'absolutely', 'indeed', 'definitely', 'precisely', 'right', 'correct', "(?:that|this)(?: is|'s) (?:right|true|correct|so)", "you(?: are|'re) right", '(?:a )?(?:good|fair) (?:point|question)', 'fair enough', 'makes sense', `(?:works|looks|sounds|seems) ${VERY}(?:${GOOD}|ok|okay|right|reasonable|easy|simple)`, `(?:it|this|that) (?:looks|sounds|seems) ${VERY}(?:${GOOD}|ok|okay|right|reasonable|easy|simple)`),
      c => (c.open ? '' : `Good. ${NEXT}`)],
    // doubt
    [re("i (?:disagree|do not agree|don't agree|do not think so|don't think so)", `i doubt ${IT}`, "i(?: am|'m) not (?:so |really |quite )?(?:sure|convinced)(?: about (?:it|this|that))?", 'i have (?:my |some )?doubts', "i (?:can't|cannot|can not|don't|do not) believe (?:it|this|that)", "(?:that|this) (?:can't|cannot|can not) be(?: (?:right|true|correct))?", 'really', 'oh really', 'seriously', 'for real', 'no way', 'are you serious', "you(?: are|'re) (?:kidding|joking)(?: me)?", 'unbelievable', 'incredible', 'is (?:that|this|it) (?:really |actually )?(?:so|true|right|correct)'),
      (c, again) => (c.pasted ? `My rules read the program line by line, and they can miss something. Two ways to check it:\n\n- **Let it run:** ${/^python$/.test(c.prog.lang) ? 'ask "What does it print?". For a small Python program I really work it out, step by step.' : 'try it yourself with small values whose result you know.'}\n- **Ask about one line:** "What does line 2 do?"` : again('Are you sure?'))],
    [re("(?:is (?:it|that|this) |(?:it|that|this)(?: is|'s| was) )?(?:really )?(?:so|that|this) (?:easy|simple)", '(?:it|that|this) was easy', 'easy', 'simple'),
      c => (c.prog ? 'The idea, yes. What real work adds to a program like this: checks of the input, a clear message when something goes wrong, and a test. "Improve it" shows it.' : on(c, 'The idea is simple, the work is in the details. For example:', `Yes, the idea is simple. ${NEXT}`))],
    // the answer did not fit
    [re("(?:that|this|it)(?: is|'s| was)? not (?:what|the thing|the one) i (?:asked|meant|wanted|need|needed|was looking for)(?: for)?", 'not what i (?:asked|meant|wanted|need|needed)(?: for)?', `i (?:asked|meant|wanted) something (?:else|different)`, "you (?:misunderstood(?: me| my question)?|got me wrong|(?:did not|didn't|do not|don't) (?:understand|get)(?: (?:me|it|my question))?)", '(?:a )?(?:bad|wrong|terrible|poor|useless|strange|weird) answer', `(?:that|this|it)(?: is|'s| was) ${VERY}(?:useless|not (?:helpful|useful|good|enough|an answer|the answer))`, 'not (?:helpful|useful|good|enough)', "(?:that|this|it) (?:does not|doesn't|did not|didn't) (?:help|answer (?:my|the) question)(?: me)?(?: (?:much|at all|either))?", 'useless'),
      // after steps or an error message the rules for trouble know the usual reasons
      c => (STEPS.test(c.last) && /\bhelp/.test(c.q) ? '' : `Then let us repair it. What was wrong?\n\n- **Another question:** ask it again and name the thing, for example the product or the function, instead of "it".\n- **Too long or too difficult:** "Shorter" or "In simple words"\n- **Too general:** tell me your case in one sentence.\n- **${c.prog ? 'A mistake in the program:** copy the error message, or write which result you expected.' : 'A wrong fact:** write what is right, and I go on from there.'}`)],
    // the wrong size
    [re(`(?:(?:that|this|it)(?: is|'s| was) )?(?:much |far |way |a bit |a little )?too (?:long|detailed|much|much text|many words|wordy)`, 'tl ?dr', '(?:so )?much text', 'too much (?:text|information|to read)'),
      (c, again) => again('Shorter')],
    [re(`(?:(?:that|this|it)(?: is|'s| was) )?(?:much |far |way |a bit |a little )?too (?:short|little|brief|general|vague|superficial)`, '(?:can|could|would) you (?:please )?(?:go (?:a bit |a little )?deeper|be more (?:precise|specific|concrete|detailed)|elaborate(?: on (?:it|this|that))?|give (?:me )?more details?|say more(?: about (?:it|this|that))?|explain (?:it |this |that )?in more detail|tell me more)', '(?:go|dig) (?:a bit |a little )?deeper(?: into (?:it|this|that))?', '(?:please )?be more (?:precise|specific|concrete|detailed)', '(?:(?:give|show) me )?(?:in )?(?:some )?more details?(?: please)?', 'more detailed', '(?:please )?elaborate(?: on (?:it|this|that))?', 'expand on (?:it|this|that)', 'i want (?:to know more|more details)', "what else(?: (?:is there|can you (?:say|tell me)|should i know|do you know)(?: about (?:it|this|that))?)?", '(?:is there )?anything else(?: (?:i should know|to know|important))?', 'tell me everything', 'tell me more', 'more please', 'more'),
      (c, again) => (c.prog ? `About which part? For example:\n\n${list([`What does line ${Math.min(3, Math.max(1, c.prog.code.split('\n').length))} do?`, 'What happens if the input is empty?', 'What can go wrong?'])}` : again('Tell me more'))],
    // too hard
    [re(`(?:(?:that|this|it)(?: is|'s| was| sounds| looks| seems) |sounds |looks )?${VERY}(?:complicated|difficult|hard|technical|abstract|confusing|unclear)(?: for me| to me| to understand)?`, `i ${NOT} (?:understand|get|follow)(?: (?:it|this|that|you|a word|anything|everything|your answer|the answer|the code|the program))?(?: at all)?`, "(?:(?:it|that|this)(?: is|'s) )?not (?:so |very )?clear(?: to me)?", "i(?: am|'m) (?:a |an )?(?:absolute |complete |total )?(?:beginner|newbie|no expert|not an? (?:expert|developer|programmer)|new to (?:programming|coding|python|javascript))", 'huh', 'explain (?:it|that|this) (?:again|better)'),
      (c, again) => simpler(c, again)],
    // another subject
    [re('(?:(?:i|we) (?:still )?(?:have|got) )?(?:an?|one|some|a few|more|next|new|quick|last|another)(?: (?:more|last|other|new|quick|short|small|different))? (?:questions?|things?)(?: (?:for you|please|about (?:it|this|that)))?', '(?:can|may|could) i ask (?:you )?(?:something(?: else)?|a(?:nother| new| quick| different)? question|one more (?:question|thing))', '(?:let me|i want to|i would like to) ask (?:you )?(?:something(?: else)?|a(?:nother| new| different)? question|one more (?:question|thing))', 'question'),
      () => 'Of course. What would you like to know?'],
    [re("(?:let(?: us|'s)|can we|i want to|i would like to|we should) (?:change|switch) (?:the )?(?:topic|subject)", "(?:let(?: us|'s)|can we|i want to) (?:talk|speak|chat) about (?:something|another thing|another topic)(?: (?:else|different|new))?", '(?:an?other|new|next|different|other) (?:topic|subject|task)'),
      () => 'Of course. What is it about?'],
    [re("(?:(?:let(?: us|'s) |can we )?(?:do|try|discuss) )?(?:something|anything) (?:completely |totally |entirely )?(?:else|different|new)"),
      (c, again) => (/\b(?:ideas?|names?|gifts?|presents?|titles?|slogans?|headlines?|jokes?|riddles?|facts?|stor(?:y|ies)|poems?|recipes?|quiz|dish|movies?|books?|suggest\w*|recommend\w*|topics?|hobb(?:y|ies))\b/i.test(c.users[c.users.length - 1] || '') ? again(STEPS.test(c.last) ? 'More ideas' : 'Another one') : 'Of course. What is it about?')],
    [re("(?:(?:let(?: us|'s)|can we|please|i want to) )?(?:start|begin) (?:over|again|from scratch|from the beginning|anew)", 'reset(?: (?:it|the chat|everything))?', '(?:a )?new (?:chat|conversation)', '(?:please )?(?:clear|empty|delete) (?:the|this|our) (?:chat|conversation|history)'),
      () => 'All right, from the beginning. What is it about?\n\nThe earlier messages still go along with every request. In the chat of SAP AI Launchpad the button **Clear chat history** empties it.'],
    // on we go
    [re("(?:(?:can|shall|should|could|may) we|let(?: us|'s)) (?:go on|continue|proceed|move on|carry on)", 'move on', 'proceed'),
      (c, again) => (STEPS.test(c.last) && /^## /.test(c.last) ? again('Go on') : on(c, 'With pleasure, for example with one of these:', 'With pleasure. What is next?'))],
    [re('(?:and |so |but |ok |okay )?(?:what|now what|what now|then what|and now|what next|what comes next|what is next|what\'s next)', '(?:and |so |but )?what (?:do|should|can|shall|must) (?:i|we) do (?:now|next|then|with (?:it|this|that))'),
      c => {
        if (c.prog) return `The usual next steps with a program:\n\n1. **Run it**${c.prog.written ? '' : ' with small values'}: "How do I run it?"\n2. **Look for weak points:** "${c.prog.written ? 'What can go wrong?' : 'Improve it'}"\n3. **Keep it working:** "Write a test for it"`;
        return STEPS.test(c.last) && /^## /.test(c.last) ? '' : on(c, 'What fits next, for example:', '');
      }],
    // the chat itself
    [re('(?:hello |hey |hi )?are you (?:still )?(?:there|here|awake|alive|online|listening)', '(?:is )?(?:anybody|anyone|somebody|someone) (?:there|here|home)'),
      () => 'Yes, I am here. What can I do for you?'],
    [re('(?:ha){2,}h?', '(?:he){2,}', 'lo+l', 'lmao', 'rofl', `(?:(?:that|this|it)(?: is|'s| was) )?${VERY}funny`, 'you are funny'),
      () => 'Glad that you have fun. What shall we do next?'],
    [re(`(?:(?:that|this|it|you)(?: is|'s| was| are|'re| were) )?${VERY}(?:quick|fast)`, 'wow (?:that was )?(?:quick|fast)'),
      () => 'This practice model works with rules, so it does not have to think. A real language model writes piece by piece and needs some seconds for an answer of this length.'],
    [re('o+ps', 'ups', 'whoops', 'my bad', '(?:a )?typo', '(?:sorry )?wrong (?:chat|window|button|key)', 'that was a (?:mistake|typo)', '(?:please )?ignore (?:my last|the last|that) message'),
      () => 'No problem. What did you want to write?'],
    [re('(?:pretty )?please', 'please help(?: me)?(?: with (?:it|this|that))?', '(?:can|could) you (?:please )?help(?: me)?(?: with (?:it|this|that))?'),
      c => on(c, 'With pleasure. What should I do? For example:', 'With pleasure. What should I do?')],
    [re('(?:can|could) you (?:please )?(?:repeat|say) (?:it|this|that)(?: again)?', '(?:please )?(?:repeat|say) (?:it|this|that)(?: (?:again|once more))?', 'once more', 'one more time', 'come again', 'pardon'),
      (c, again) => again('Say it again')],
    [re('(?:i have )?no (?:idea|clue)', "i (?:do not|don't|dont) know(?: yet)?", 'not sure(?: yet)?'),
      () => 'That is fine. Say in one sentence what you want to reach in the end, for example "a chatbot that answers from our travel policy", and I name the first step.', true],
    [re('boring', "(?:that|this|it)(?: is|'s) (?:so |very )?boring", 'whatever', "i (?:do not|don't) care", 'who cares', 'meh', 'yawn'),
      () => 'Then let us do something else:\n\n- "Quiz me on SAP BTP"\n- "Tell me a fun fact"\n- or a task from your own work: a mail, a table, a program'],
    // what the model itself thinks; "What do you recommend?" may ask for one of the ideas in the last answer
    [re('(?:and |so )?what do you think(?: (?:about|of) (?:it|this|that))?', '(?:and )?what(?: is|\'s) your (?:opinion|view)(?: (?:on|about|of) (?:it|this|that))?', '(?:and )?what would you (?:do|change|take|choose|recommend|suggest)', 'do you like (?:it|this|that)', 'any thoughts', 'your opinion'),
      (c, again) => (c.prog ? again('Review it') : view(c))],
    [re('(?:and )?what do you (?:recommend|suggest)', 'any (?:recommendations?|suggestions?|ideas)'),
      (c, again) => (c.prog ? again('Review it') : view(c)), true],
    [re('so what'), (c, again) => (c.prog || !c.topic ? '' : again(`What are the benefits of ${c.topic}?`))],
    [re('(?:and )?why (?:is (?:it|this|that) (?:important|interesting|useful)|does (?:it|this|that) matter|should i care)'),
      (c, again) => (c.prog || !c.topic ? '' : again(`What are the benefits of ${c.topic}?`)), true],
  ];

  // the last answer in simple words; when that says the same again, the person has to name the place
  const simpler = (c, again) => {
    const x = again('In simple words'), bare = s => norm(s.replace(/[*#|_-]+/g, ' ')); const a = bare(c.last), b = bare(x), same = !x || F.weakAnswer(x) || a.includes(b.slice(0, 120)) || b.includes(a.slice(0, 120));
    if (c.prog) return `${same || /^I see the program, but/.test(x) ? '' : `${x}\n\n`}Which part shall I explain? For example:\n\n${list([`What does line ${Math.min(3, c.prog.code.split('\n').length)} do?`, ...(c.prog.lang === 'python' ? ['What does it print?'] : []), 'How does it work?'])}`;
    return same ? `Which part is it? Copy the sentence or name the word, for example "What is a ${/^joule$/i.test(c.topic) ? 'skill' : 'role collection'}?", and I explain it in other words.` : x;
  };

  // both sides of the topic instead of an opinion
  const view = c => {
    const s = c.topic && F.sideTopic && F.sideTopic(c.topic); if (!s || !s.sides.includes('good') || !s.sides.includes('bad')) return ''; const name = F.goOn(c.hist).name || c.topic;
    return `A language model has no opinion of its own, but it can show both sides:\n\n${list([`What are the benefits of ${name}?`, `What are the limits of ${name}?`])}\n\nWhat decides is your case: which task, how often, and with which systems.`;
  };

  /* ---------- "Another one" after a fun fact, a name or a recipe ---------- */
  const ANOTHER = re('(?:(?:yes|and|ok|okay|please|tell me|give me|show me|do you have|i want|a|an) )*(?:another|one more|other|more|next|different|new)(?: (?:one|ones|facts?|fun facts?|names?|ideas?|suggestions?|recipes?|dish|dishes))?', '(?:yes )?(?:something|anything) (?:else|different)', 'yes'), PLEASE = / please$/;
  const another = c => {
    const chat = c.hist.filter(m => m.role === 'assistant').map(textOf).join('\n'), fresh = l => l.filter(x => !chat.includes(x));
    if (/\n\nDo you want another one, or something to do\?/.test(c.last)) { const f = fresh(F.funFacts)[0]; return f ? `${f}\n\nDo you want another one, or something to do? Try "Quiz me on SAP BTP".` : 'Those were all my fun facts. Shall we do something else? Try "Quiz me on generative AI" or "Tell me a joke".'; }
    if (/^yes/.test(c.q)) return ''; const asked = [...c.users].reverse().find(x => /\bnames?\b|\bcall (?:my|our|it)\b/i.test(x) && x.length < 200);
    if (asked && F.names && (/^\*\*[^*\n]+\*\*\n\nMore ideas: |^1\. \*\*[^*\n]+\*\*\n2\. \*\*/.test(c.last) || /^More names:/.test(c.last))) {
      const l = F.names(asked.replace(/\b(?:an?|one|\d+|some|two|three|five) ((?:[\w-]+ )?)names?\b/i, '10 $1names').replace(/^what (?:should|shall|could|can|do) (?:i|we) (?:call|name) (.+?)\??$/i, 'Suggest 10 names for $1')), names = fresh([...l.matchAll(/^\d+\. \*\*(.+?)\*\*/gm)].map(m => m[1])).slice(0, 5);
      return names.length ? `More names:\n\n${names.map(x => `- **${x}**`).join('\n')}\n\nTell me one word that must be in it, and I build names around it.` : 'Those were all my names. Tell me what is special about it, for example the place, the product or a word that you like, and I start again.';
    }
    const W = F.world, was = W && W.recipes && W.recipes.find(r => c.last.startsWith(`**${r.name}**`));
    if (was) { const left = W.recipes.filter(r => !chat.includes(`**${r.name}**`)), words = norm(c.users.join(' ')).split(' ').filter(x => x.length > 3), next = left.find(r => words.some(w => norm(`${r.name} ${r.needs.join(' ')}`).split(' ').includes(w))) || left[0]; return next ? W.recipeText(next) : 'Those were all my recipes. Tell me what is in your kitchen, and I look which one fits best.'; }
    return '';
  };

  /* ---------- the entrance ---------- */
  const AHEAD = /^(?:ok|okay|oh|ah|aha|h+m+|well|so|yes|yeah|wow|alright|all right|good|great|cool|nice|and|but|no|hey|please|thanks|thank you|sorry) (?=\S)/, BEHIND = / (?:please|thanks|thank you|then|now|actually|haha|lol|too|very much|a lot|for now|by the way|man|claude)$/;
  // the message as it stands, then without small words in front of it and behind it
  const forms = q => { const l = [q], cut = (x, r) => x.replace(r, ''); for (const x of [cut(q, AHEAD), cut(q, BEHIND), cut(cut(q, AHEAD), BEHIND), cut(cut(q, AHEAD), AHEAD)]) if (x && !l.includes(x)) l.push(x); return l; };
  const chatOf = opt => {
    const hist = (opt.history || []).filter(m => m && /^(?:user|assistant)$/.test(m.role) && textOf(m)), said = hist.filter(m => m.role === 'assistant').map(textOf), last = said[said.length - 1] || ''; if (!last) return null;
    const prog = F.programKit ? F.programKit.last(hist) : null, users = hist.filter(m => m.role === 'user').map(textOf);
    // a program counts as the subject only while the last answers speak about it
    const near = !!prog && (hist.length - prog.at < 8 || /```/.test(last) || !hist.slice(prog.at + 1).some(m => m.role === 'user' && (textOf(m).length > 200 || F.ownSubject(textOf(m), prog)))), pasted = near && (prog.all[prog.at] || {}).role === 'user';
    // "What can Joule do in HR?" is a question about Joule, not about HR
    // a program that the chat has written itself (js/fakellm-sdk-follow.js)
    const made = !near && F.sdk && F.sdk.program ? F.sdk.program(hist) : null;
    const topic = near || made ? '' : /\bjoule\b/i.test(users[users.length - 1] || '') ? 'Joule' : F.chatTopic(hist);
    return { hist, last, users, prog: near ? prog : made, pasted, topic, open: /\?\s*$/.test(last.trim()) || /^\s*(?:\*\*)?[A-D](?:\*\*)?[).:]\s/m.test(last) };
  };
  // while a rule asks for "Shorter" or "Tell me more" itself, these words are no remark
  let asking = false;
  F.remark = (raw, opt = {}, late = false) => {
    const q = norm(raw); if (asking || !q || q.length > 70 || /\n|```/.test(raw) || !(opt.history || []).length) return '';
    // "Is it correct?", "More details" and "Another version" can be for the text of the chat (js/fakellm-textchat.js)
    if (F.aboutText && F.aboutText(raw, opt)) return '';
    if (!late && ANOTHER.test(q.replace(PLEASE, ''))) { const x = chatOf(opt), more = x && another(Object.assign(x, { q })); if (more) return more; }
    let row, form; for (form of forms(q)) { row = ROWS.find(r => !!r[2] === late && r[0].test(form)); if (row) break; } if (!row) return '';
    // a chat with examples ("Great product!" gives "positive") wants a label and no small talk
    const c = chatOf(opt); if (!c || (c.last.length < 25 && !/[.!?]$/.test(c.last.trim()))) return '';
    const again = x => { asking = true; try { const r = F.reply(x, opt); return r && r.text ? r.text : ''; } finally { asking = false; } };
    return row[1](Object.assign(c, { q: form }), again) || '';
  };

  // is this message only a remark? Then it does not change what the chat is about
  F.isRemark = raw => { const q = norm(raw); return !!q && q.length < 71 && !/\n|```/.test(raw) && forms(q).some(x => ROWS.some(r => r[0].test(x))); };

  /* ---------- the chat without its remarks ---------- */
  // How the answers above begin that only say something and hold no content (keep in step with ROWS). Also the ones of js/fakellm-pe.js and js/fakellm-follow.js.
  const SAID = new RegExp(`^(?:${[
    'Take your time\\. Write when', 'Good luck! If ', 'All right, then have a nice day!', "You're welcome!", 'Goodbye, and have a good day!', 'Good\\. What (?:comes next|would you like to (?:do next|know instead)|should I do next)\\?', 'Good, then we can go further',
    'There is more to find out, for example:', 'What else would you like to know\\?', 'Thank you! What shall we do next\\?', 'My rules read the program line by line, and they can miss', 'The idea, yes\\. ', 'The idea is simple, the work is', 'Yes, the idea is simple\\.',
    'Then let us repair it\\. What was wrong\\?', 'Which part shall I explain\\?', 'Which part is it\\? Copy the sentence', 'About which part\\? ', 'With pleasure(?:\\.|, for example)', 'The usual next steps with a program:', 'What fits next, for example:', 'Yes, I am here\\.',
    'Glad that you have fun\\.', 'This practice model works with rules, so it does not have to think\\.', 'No problem\\. What did you want', 'That is fine\\. Say in one sentence', 'Then let us do something else:', 'A language model has no opinion of its own, but', 'That sounds like a long day\\.',
  ].join('|')})`);
  // the next wish looks at the last answer that says something: "Interesting" and its answer do not stand between
  F.withoutRemarks = hist => {
    const out = []; (hist || []).forEach(m => { const before = out[out.length - 1]; if (m && m.role === 'assistant' && before && before.role === 'user' && (SAID.test(textOf(m).trim()) || (F.changeTalk && F.changeTalk(textOf(before), textOf(m).trim())))) out.pop(); else out.push(m); });
    return out.length ? out : hist;
  };

  /* ---------- "The first one", "2" or "Yes" after a list of questions ---------- */
  const PICK = /^(?:(?:ok|okay|yes|and|so|then|please|take|show me) )*(?:(?:the |number |no |question |option )*(first|second|third|fourth|last|1st|2nd|3rd|4th|[1-6])(?: (?:one|question|option|point))?|yes|sure|gladly|of course)(?: please)?$/;
  const PLACE = { first: 0, second: 1, third: 2, fourth: 3, last: -1, '1st': 0, '2nd': 1, '3rd': 2, '4th': 3 };
  // points with a name, "- **The call fails:** wrong key (401) … "Add error handling" catches it."; the quoted words are what the person can ask next
  const pointsOf = text => [...text.matchAll(/^(?:[-*]|\d+\.) \*\*(?!")([^*\n]{2,90})\*\*[:,]? (\S.*)$/gm)].map(x => ({ name: x[1].replace(/[:.,]$/, ''), wish: (/"((?:Add|Make|Use|Write|Show|Improve|Try|Say|How|What|Which|Why|Can|Where) [^"\n]{3,90})"/.exec(x[2]) || [])[1] || '' }));
  const at = m => (m[1] in PLACE ? PLACE[m[1]] : m[1] - 1);
  // "The second one" after such points means the point, never the entries of a list in the program
  F.picksPoint = (raw, hist) => { const m = PICK.exec(norm(raw)), l = hist || []; if (!m || !m[1] || !l.length) return false; const last = textOf(l[l.length - 1]); return pointsOf(last).length > 1 || /^\*\*What is different\*\*$/m.test(last); };
  // "Yes", "Do it" after an answer that offers something: Say "Add a check for it", and I write it into the program.
  const AGREE = /^(?:(?:ok|okay|yes|yep|sure|please|and|so|then|now|good|great|perfect|cool|nice|sounds good|good idea|of course|i agree) )*(?:yes|yep|sure|gladly|of course|do (?:it|that|this|so)|please do(?: (?:it|that|so))?|go ahead|go for it|make it so|let us do (?:it|that)|lets do (?:it|that)|(?:add|write|show|apply|include) (?:it|that|this)(?: (?:in|into) (?:it|the program))?|i want that|i would like that)(?: please| now| for me)*$/;
  const REVIEWED = /\*\*What (?:I would change|is good already|only you can decide)\*\*|^This can go wrong:|What could still come:/m;
  const offered = (said, text) => { if (!AGREE.test(said) || REVIEWED.test(text) || /\?\s*$/.test(text)) return ''; const l = [...text.matchAll(/(?:^|[.!?:)]\s+|\n)Say "([^"\n]{3,90})"/g)]; return l.length ? l[0][1] : ''; };

  F.pickedFrom = (answer, raw) => {
    const said = norm(raw), m = PICK.exec(said), text = String(answer || ''), points = pointsOf(text), wish = offered(said, text); if (wish) return wish;
    if (points.length > 1) { const x = m ? m[1] && points.slice(at(m))[0] : points.find(y => norm(y.name) === said); if (x) return x.wish; }
    if (!m) return '';
    // a list of questions, or numbered steps that each end with the question to ask: 1. **Run it**: "How do I run it?"
    const steps = [...text.matchAll(/^\d+\. .*"([^"\n]{2,120})"[.\s]*$/gm)].map(x => x[1]), numbered = (text.match(/^\s*\d+\.\s/gm) || []).length;
    const l = numbered ? (steps.length === numbered ? steps : []) : [...text.matchAll(/^- "([^"\n]{2,120})"[.\s]*$/gm)].map(x => x[1]);
    return (m[1] ? l.slice(at(m))[0] : l[0]) || '';
  };

  // the list of questions that go on with a chat, or '' (for "Go on" in js/fakellm-follow.js)
  F.goFurther = hist => { const c = chatOf({ history: hist }), l = c ? ideas(c) : []; return l.length ? list(l) : ''; };

  /* ---------- a request behind a remark ---------- */
  const FIRST = new RegExp(`^(?:${VERY}interesting|good to know|a+h+a*|oh|h+m+|wow|nice|cool|great|perfect|fine|good|super|awesome|excellent|fantastic|wonderful|impressive|ok(?:ay)?|alright|all right|got it|i see|i understand|understood|(?:that )?makes sense|sounds good|not bad|thanks(?: a lot)?|thank you(?: very much| so much)?|many thanks|that helps|that was helpful|(?:good|great|nice) (?:answer|explanation|job|work|idea|point|example)|haha\\w*|i did not know that|that(?: is|'s) (?:good|great|nice|cool|helpful|interesting)|i like it|no problem)(?:\\s*[.!,;:…]+\\s*|\\s+[-–]\\s+|\\s+(?=(?:but|and|now)\\b))`, 'i');
  const REQUEST = /^(?:(?:and|but|so|now|then|please|also|next)[\s,]+)*(?:can|could|would|will|is|are|does|do|did|has|have|should|shall|may|must|what|which|who|whose|why|how|when|where|explain|show|give|tell|write|add|make|remove|change|rename|convert|translate|rewrite|replace|use|put|create|describe|list|compare|shorter|longer|simpler|in|as|with|without|for|from|another|more|one more|only|just|summari[sz]e|fix|improve|optimi[sz]e|sort|return|print|draw|let|i (?:want|need|would|also)|we (?:want|need))\b/i;
  F.afterRemark = raw => {
    let s = String(raw || '').trim(); if (s.length > 240 || /\n|```/.test(s)) return ''; const whole = s;
    for (let i = 0; i < 3; i++) { const m = FIRST.exec(s); if (!m || !s.slice(m[0].length).trim()) break; s = s.slice(m[0].length).trim(); }
    if (s === whole || !REQUEST.test(s)) return ''; s = s.replace(/^(?:but|so)[\s,]+/i, ''); return s[0].toUpperCase() + s.slice(1);
  };
})();
