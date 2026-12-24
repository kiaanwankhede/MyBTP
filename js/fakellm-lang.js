/* The practice model and other languages: the sentences that people send to try a model out ("I love programming.", "Hello, how are you?",
   "The capital of France is Paris.") in German, French, Spanish, Hindi, Italian and Japanese, and answers in one of these languages when
   the instructions ask for it ("Always answer in French.").
   The table of phrases starts in fakellm-kb.js, fakellm-ask.js adds most of the sentences and the rules for translations.
   - F.inLang(text, language, prompt): an English answer in another language; what is not known stays English, with a note about it
   - F.foreign(text): a typical question in one of these languages as { lang, ask }: "Wie geht es dir?" is { German, "How are you?" }
   Loads after fakellm-verse.js. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.PHRASES || !FakeLLM.SAYS) return;
  const F = FakeLLM; const L6 = ['de', 'fr', 'es', 'hi', 'it', 'ja'];

  /* ---------- whole sentences: keys (lower case, no commas) ~ German ~ French ~ Spanish ~ Hindi ~ Italian ~ Japanese ---------- */
  const ROWS = `
i love programming|i love coding|i love to code|i love to program ~ Ich liebe das Programmieren. ~ J'adore la programmation. ~ Me encanta programar. ~ मुझे प्रोग्रामिंग बहुत पसंद है। ~ Adoro programmare. ~ 私はプログラミングが大好きです。
i like programming|i like coding|i enjoy programming ~ Ich programmiere gern. ~ J'aime programmer. ~ Me gusta programar. ~ मुझे प्रोग्रामिंग पसंद है। ~ Mi piace programmare. ~ 私はプログラミングが好きです。
hello world ~ Hallo Welt! ~ Bonjour le monde ! ~ ¡Hola, mundo! ~ नमस्ते दुनिया! ~ Ciao, mondo! ~ こんにちは、世界！
i am fine|i'm fine|i am fine thank you|i am fine thanks|i'm fine thank you|i'm fine thanks ~ Mir geht es gut, danke. ~ Je vais bien, merci. ~ Estoy bien, gracias. ~ मैं ठीक हूँ, धन्यवाद। ~ Sto bene, grazie. ~ 元気です、ありがとうございます。
the quick brown fox jumps over the lazy dog ~ Der schnelle braune Fuchs springt über den faulen Hund. ~ Le rapide renard brun saute par-dessus le chien paresseux. ~ El rápido zorro marrón salta sobre el perro perezoso. ~ तेज़ भूरी लोमड़ी आलसी कुत्ते के ऊपर से कूदती है। ~ La veloce volpe marrone salta sopra il cane pigro. ~ 素早い茶色の狐がのろまな犬を飛び越えます。
what is the weather like today|how is the weather today|what's the weather like today|how is the weather ~ Wie ist das Wetter heute? ~ Quel temps fait-il aujourd'hui ? ~ ¿Qué tiempo hace hoy? ~ आज मौसम कैसा है? ~ Che tempo fa oggi? ~ 今日の天気はどうですか？
the weather is beautiful today|the weather is great today|the weather is lovely today|today the weather is nice ~ Das Wetter ist heute schön. ~ Il fait beau aujourd'hui. ~ Hoy hace buen tiempo. ~ आज मौसम अच्छा है। ~ Oggi fa bel tempo. ~ 今日は天気がいいです。
it is a beautiful day|what a beautiful day|today is a beautiful day ~ Heute ist ein schöner Tag. ~ C'est une belle journée. ~ Hoy es un día precioso. ~ आज का दिन बहुत सुंदर है। ~ Oggi è una bella giornata. ~ 今日は素晴らしい日です。
it is raining|it's raining ~ Es regnet. ~ Il pleut. ~ Está lloviendo. ~ बारिश हो रही है। ~ Sta piovendo. ~ 雨が降っています。
where is the library ~ Wo ist die Bibliothek? ~ Où est la bibliothèque ? ~ ¿Dónde está la biblioteca? ~ पुस्तकालय कहाँ है? ~ Dov'è la biblioteca? ~ 図書館はどこですか？
where is the train station|where is the station ~ Wo ist der Bahnhof? ~ Où est la gare ? ~ ¿Dónde está la estación de tren? ~ रेलवे स्टेशन कहाँ है? ~ Dov'è la stazione? ~ 駅はどこですか？
where is the bathroom|where is the toilet ~ Wo ist die Toilette? ~ Où sont les toilettes ? ~ ¿Dónde está el baño? ~ शौचालय कहाँ है? ~ Dov'è il bagno? ~ トイレはどこですか？
i would like a coffee|i would like a cup of coffee|i'd like a coffee|a coffee please|i would like to order a coffee ~ Ich hätte gern einen Kaffee. ~ Je voudrais un café. ~ Quisiera un café. ~ मुझे एक कॉफ़ी चाहिए। ~ Vorrei un caffè. ~ コーヒーを一杯お願いします。
i am a student|i'm a student ~ Ich studiere. ~ Je fais des études. ~ Soy estudiante. ~ मैं पढ़ाई कर रहा हूँ। ~ Studio all'università. ~ 私は学生です。
i am a developer|i am a software developer|i am a programmer|i'm a developer ~ Ich arbeite in der Softwareentwicklung. ~ Je travaille dans le développement de logiciels. ~ Trabajo en el desarrollo de software. ~ मैं एक सॉफ़्टवेयर डेवलपर हूँ। ~ Lavoro nello sviluppo di software. ~ 私はソフトウェア開発者です。
the book is on the table ~ Das Buch liegt auf dem Tisch. ~ Le livre est sur la table. ~ El libro está sobre la mesa. ~ किताब मेज़ पर है। ~ Il libro è sul tavolo. ~ 本はテーブルの上にあります。
the cat is on the table ~ Die Katze ist auf dem Tisch. ~ Le chat est sur la table. ~ El gato está sobre la mesa. ~ बिल्ली मेज़ पर है। ~ Il gatto è sul tavolo. ~ 猫はテーブルの上にいます。
the cat sat on the mat|the cat is sitting on the mat ~ Die Katze saß auf der Matte. ~ Le chat était assis sur le tapis. ~ El gato estaba sentado en la alfombra. ~ बिल्ली चटाई पर बैठी थी। ~ Il gatto era seduto sul tappeto. ~ 猫がマットの上に座っていました。
life is beautiful ~ Das Leben ist schön. ~ La vie est belle. ~ La vida es bella. ~ ज़िंदगी ख़ूबसूरत है। ~ La vita è bella. ~ 人生は美しい。
time is money ~ Zeit ist Geld. ~ Le temps, c'est de l'argent. ~ El tiempo es oro. ~ समय ही धन है। ~ Il tempo è denaro. ~ 時は金なり。
knowledge is power ~ Wissen ist Macht. ~ Le savoir, c'est le pouvoir. ~ El conocimiento es poder. ~ ज्ञान ही शक्ति है। ~ Sapere è potere. ~ 知識は力なり。
practice makes perfect ~ Übung macht den Meister. ~ C'est en forgeant qu'on devient forgeron. ~ La práctica hace al maestro. ~ अभ्यास से ही निपुणता आती है। ~ La pratica rende perfetti. ~ 習うより慣れよ。
better late than never ~ Besser spät als nie. ~ Mieux vaut tard que jamais. ~ Más vale tarde que nunca. ~ देर आए दुरुस्त आए। ~ Meglio tardi che mai. ~ 遅くてもしないよりはまし。
to be or not to be that is the question ~ Sein oder Nichtsein, das ist hier die Frage. ~ Être ou ne pas être, telle est la question. ~ Ser o no ser, esa es la cuestión. ~ होना या न होना, यही सवाल है। ~ Essere o non essere, questo è il problema. ~ 生きるべきか死ぬべきか、それが問題だ。
good night ~ Gute Nacht! ~ Bonne nuit ! ~ ¡Buenas noches! ~ शुभ रात्रि! ~ Buonanotte! ~ おやすみなさい！
good morning everyone|good morning everybody|good morning all ~ Guten Morgen zusammen! ~ Bonjour à tous ! ~ ¡Buenos días a todos! ~ आप सभी को सुप्रभात! ~ Buongiorno a tutti! ~ 皆さん、おはようございます！
i am happy|i'm happy ~ Ich bin glücklich. ~ Je suis de bonne humeur. ~ Estoy feliz. ~ मैं ख़ुश हूँ। ~ Sono felice. ~ 私は幸せです。
i am tired|i'm tired ~ Ich bin müde. ~ J'ai sommeil. ~ Tengo sueño. ~ मुझे थकान महसूस हो रही है। ~ Ho sonno. ~ 疲れました。
i do not know|i don't know ~ Ich weiß es nicht. ~ Je ne sais pas. ~ No lo sé. ~ मुझे नहीं पता। ~ Non lo so. ~ わかりません。
this is important ~ Das ist wichtig. ~ C'est important. ~ Esto es importante. ~ यह महत्वपूर्ण है। ~ È importante. ~ これは重要です。
the sky is blue ~ Der Himmel ist blau. ~ Le ciel est bleu. ~ El cielo es azul. ~ आसमान नीला है। ~ Il cielo è blu. ~ 空は青いです。
the food is delicious|the food was delicious ~ Das Essen ist köstlich. ~ La nourriture est délicieuse. ~ La comida está deliciosa. ~ खाना स्वादिष्ट है। ~ Il cibo è delizioso. ~ 料理はとてもおいしいです。
artificial intelligence is changing the world|ai is changing the world ~ Künstliche Intelligenz verändert die Welt. ~ L'intelligence artificielle change le monde. ~ La inteligencia artificial está cambiando el mundo. ~ कृत्रिम बुद्धिमत्ता दुनिया को बदल रही है। ~ L'intelligenza artificiale sta cambiando il mondo. ~ 人工知能は世界を変えています。
the customer is satisfied|the customer is happy ~ Der Kunde ist zufrieden. ~ Le client est satisfait. ~ El cliente está satisfecho. ~ ग्राहक संतुष्ट है। ~ Il cliente è soddisfatto. ~ お客様は満足しています。
the meeting is tomorrow|our meeting is tomorrow ~ Das Meeting ist morgen. ~ La réunion est demain. ~ La reunión es mañana. ~ बैठक कल है। ~ La riunione è domani. ~ 会議は明日です。
the meeting is cancelled|the meeting is canceled|the meeting has been cancelled|the meeting has been canceled|the meeting was cancelled ~ Das Meeting wurde abgesagt. ~ La réunion a été annulée. ~ La reunión ha sido cancelada. ~ बैठक रद्द कर दी गई है। ~ La riunione è stata annullata. ~ 会議は中止になりました。
please confirm the appointment|please confirm your appointment ~ Bitte bestätigen Sie den Termin. ~ Veuillez confirmer le rendez-vous. ~ Por favor, confirme la cita. ~ कृपया अपॉइंटमेंट की पुष्टि करें। ~ Si prega di confermare l'appuntamento. ~ 予約をご確認ください。
i would like to book a room|i would like to book a hotel room|i want to book a room ~ Ich möchte ein Zimmer buchen. ~ Je voudrais réserver une chambre. ~ Quisiera reservar una habitación. ~ मुझे एक कमरा बुक करना है। ~ Vorrei prenotare una camera. ~ 部屋を予約したいです。
the system is not available|the system is down|the system is currently not available ~ Das System ist nicht verfügbar. ~ Le système n'est pas disponible. ~ El sistema no está disponible. ~ सिस्टम उपलब्ध नहीं है। ~ Il sistema non è disponibile. ~ システムは利用できません。
what time does the train leave|when does the train leave ~ Wann fährt der Zug ab? ~ À quelle heure part le train ? ~ ¿A qué hora sale el tren? ~ ट्रेन कितने बजे निकलती है? ~ A che ora parte il treno? ~ 電車は何時に出発しますか？
can i have the bill please|the bill please|could i have the bill please ~ Die Rechnung, bitte. ~ L'addition, s'il vous plaît. ~ La cuenta, por favor. ~ बिल दीजिए, कृपया। ~ Il conto, per favore. ~ お会計をお願いします。
i need a doctor ~ Ich brauche ärztliche Hilfe. ~ J'ai besoin d'un médecin. ~ Necesito un médico. ~ मुझे डॉक्टर की ज़रूरत है। ~ Ho bisogno di un medico. ~ 医者が必要です。
what do you recommend ~ Was empfehlen Sie? ~ Que recommandez-vous ? ~ ¿Qué me recomienda? ~ आप क्या सुझाव देंगे? ~ Che cosa consiglia? ~ おすすめは何ですか？
how old are you ~ Wie alt sind Sie? ~ Quel âge avez-vous ? ~ ¿Cuántos años tiene? ~ आपकी उम्र क्या है? ~ Quanti anni ha? ~ おいくつですか？
where do you live ~ Wo wohnen Sie? ~ Où habitez-vous ? ~ ¿Dónde vive usted? ~ आप कहाँ रहते हैं? ~ Dove abita? ~ どこに住んでいますか？
let's go|let us go ~ Los geht's! ~ Allons-y ! ~ ¡Vamos! ~ चलो चलते हैं! ~ Andiamo! ~ 行きましょう！
i love my family ~ Ich liebe meine Familie. ~ J'aime ma famille. ~ Amo a mi familia. ~ मुझे अपने परिवार से प्यार है। ~ Amo la mia famiglia. ~ 私は家族を愛しています。
i love reading|i love to read ~ Ich lese sehr gern. ~ J'adore lire. ~ Me encanta leer. ~ मुझे पढ़ना बहुत पसंद है। ~ Adoro leggere. ~ 私は読書が大好きです。
i love cooking|i love to cook ~ Ich koche sehr gern. ~ J'adore cuisiner. ~ Me encanta cocinar. ~ मुझे खाना बनाना बहुत पसंद है। ~ Adoro cucinare. ~ 私は料理が大好きです。
i love traveling|i love travelling|i love to travel ~ Ich reise sehr gern. ~ J'adore voyager. ~ Me encanta viajar. ~ मुझे यात्रा करना बहुत पसंद है। ~ Adoro viaggiare. ~ 私は旅行が大好きです。
i love learning|i love to learn|i love learning new things ~ Ich lerne sehr gern Neues. ~ J'adore apprendre de nouvelles choses. ~ Me encanta aprender cosas nuevas. ~ मुझे नई चीज़ें सीखना बहुत पसंद है। ~ Adoro imparare cose nuove. ~ 私は新しいことを学ぶのが大好きです。`.trim().split('\n').map(l => l.split(/\s*~\s*/));
  ROWS.forEach(([keys, ...v]) => keys.split('|').forEach(k => { if (!F.PHRASES[k]) F.PHRASES[k] = Object.fromEntries(L6.map((l, i) => [l, v[i]])); }));

  /* ---------- "I love music", "The capital of France is Paris", "I live in Berlin" ---------- */
  // what somebody loves or likes; * behind a word means more than one of it
  const THINGS = Object.fromEntries(`
music ~ Musik ~ la musique ~ la música ~ संगीत ~ la musica ~ 音楽
coffee ~ Kaffee ~ le café ~ el café ~ कॉफ़ी ~ il caffè ~ コーヒー
tea ~ Tee ~ le thé ~ el té ~ चाय ~ il tè ~ お茶
cats ~ Katzen ~ les chats ~ los gatos* ~ बिल्लियाँ* ~ i gatti* ~ 猫
dogs ~ Hunde ~ les chiens ~ los perros* ~ कुत्ते* ~ i cani* ~ 犬
books ~ Bücher ~ les livres ~ los libros* ~ किताबें* ~ i libri* ~ 本
pizza ~ Pizza ~ la pizza ~ la pizza ~ पिज़्ज़ा ~ la pizza ~ ピザ
chocolate ~ Schokolade ~ le chocolat ~ el chocolate ~ चॉकलेट ~ il cioccolato ~ チョコレート
ice cream ~ Eis ~ la glace ~ el helado ~ आइसक्रीम ~ il gelato ~ アイスクリーム
football|soccer ~ Fußball ~ le football ~ el fútbol ~ फ़ुटबॉल ~ il calcio ~ サッカー
math|maths|mathematics ~ Mathematik ~ les mathématiques ~ las matemáticas* ~ गणित ~ la matematica ~ 数学
nature ~ die Natur ~ la nature ~ la naturaleza ~ प्रकृति ~ la natura ~ 自然
art ~ Kunst ~ l'art ~ el arte ~ कला ~ l'arte ~ 芸術
technology ~ Technik ~ la technologie ~ la tecnología ~ तकनीक ~ la tecnologia ~ テクノロジー
ai|artificial intelligence ~ künstliche Intelligenz ~ l'intelligence artificielle ~ la inteligencia artificial ~ कृत्रिम बुद्धिमत्ता ~ l'intelligenza artificiale ~ 人工知能
summer ~ den Sommer ~ l'été ~ el verano ~ गर्मी का मौसम ~ l'estate ~ 夏
winter ~ den Winter ~ l'hiver ~ el invierno ~ सर्दी का मौसम ~ l'inverno ~ 冬
my job|my work ~ meine Arbeit ~ mon travail ~ mi trabajo ~ मेरा काम ~ il mio lavoro ~ 自分の仕事
this song ~ dieses Lied ~ cette chanson ~ esta canción ~ यह गाना ~ questa canzone ~ この歌
this city ~ diese Stadt ~ cette ville ~ esta ciudad ~ यह शहर ~ questa città ~ この街
this book ~ dieses Buch ~ ce livre ~ este libro ~ यह किताब ~ questo libro ~ この本
this product ~ dieses Produkt ~ ce produit ~ este producto ~ यह उत्पाद ~ questo prodotto ~ この製品`.trim().split('\n').flatMap(l => { const [k, ...v] = l.split(/\s*~\s*/); return k.split('|').map(x => [x, v]); }));
  const NAMED = /^(?:python|java|javascript|typescript|abap|sap|sap btp|sap hana|sap joule|joule|linux|langchain|kubernetes)$/;
  // countries as they follow "the capital of": with their article where a language needs one
  const LANDS = Object.fromEntries(`
France ~ von Frankreich ~ de la France ~ de Francia ~ फ़्रांस ~ della Francia ~ フランス
Germany ~ von Deutschland ~ de l'Allemagne ~ de Alemania ~ जर्मनी ~ della Germania ~ ドイツ
Italy ~ von Italien ~ de l'Italie ~ de Italia ~ इटली ~ dell'Italia ~ イタリア
Spain ~ von Spanien ~ de l'Espagne ~ de España ~ स्पेन ~ della Spagna ~ スペイン
Japan ~ von Japan ~ du Japon ~ de Japón ~ जापान ~ del Giappone ~ 日本
India ~ von Indien ~ de l'Inde ~ de la India ~ भारत ~ dell'India ~ インド
Australia ~ von Australien ~ de l'Australie ~ de Australia ~ ऑस्ट्रेलिया ~ dell'Australia ~ オーストラリア
Canada ~ von Kanada ~ du Canada ~ de Canadá ~ कनाडा ~ del Canada ~ カナダ
China ~ von China ~ de la Chine ~ de China ~ चीन ~ della Cina ~ 中国
Brazil ~ von Brasilien ~ du Brésil ~ de Brasil ~ ब्राज़ील ~ del Brasile ~ ブラジル
United States|USA|US|United States of America ~ der USA ~ des États-Unis ~ de los Estados Unidos ~ अमेरिका ~ degli Stati Uniti ~ アメリカ合衆国
United Kingdom|UK ~ des Vereinigten Königreichs ~ du Royaume-Uni ~ del Reino Unido ~ यूनाइटेड किंगडम ~ del Regno Unito ~ イギリス
England ~ von England ~ de l'Angleterre ~ de Inglaterra ~ इंग्लैंड ~ dell'Inghilterra ~ イングランド
Austria ~ von Österreich ~ de l'Autriche ~ de Austria ~ ऑस्ट्रिया ~ dell'Austria ~ オーストリア
Switzerland ~ der Schweiz ~ de la Suisse ~ de Suiza ~ स्विट्ज़रलैंड ~ della Svizzera ~ スイス
Portugal ~ von Portugal ~ du Portugal ~ de Portugal ~ पुर्तगाल ~ del Portogallo ~ ポルトガル
Netherlands ~ der Niederlande ~ des Pays-Bas ~ de los Países Bajos ~ नीदरलैंड ~ dei Paesi Bassi ~ オランダ`.trim().split('\n').flatMap(l => { const [k, ...v] = l.split(/\s*~\s*/); return k.split('|').map(x => [x.toLowerCase(), v]); }));
  const TOWNS = Object.fromEntries(`
Paris ~ Paris ~ Paris ~ París ~ पेरिस ~ Parigi ~ パリ
Berlin ~ Berlin ~ Berlin ~ Berlín ~ बर्लिन ~ Berlino ~ ベルリン
Rome ~ Rom ~ Rome ~ Roma ~ रोम ~ Roma ~ ローマ
Madrid ~ Madrid ~ Madrid ~ Madrid ~ मैड्रिड ~ Madrid ~ マドリード
Tokyo ~ Tokio ~ Tokyo ~ Tokio ~ टोक्यो ~ Tokyo ~ 東京
New Delhi ~ Neu-Delhi ~ New Delhi ~ Nueva Delhi ~ नई दिल्ली ~ Nuova Delhi ~ ニューデリー
Canberra ~ Canberra ~ Canberra ~ Canberra ~ कैनबरा ~ Canberra ~ キャンベラ
Ottawa ~ Ottawa ~ Ottawa ~ Ottawa ~ ओटावा ~ Ottawa ~ オタワ
Beijing ~ Peking ~ Pékin ~ Pekín ~ बीजिंग ~ Pechino ~ 北京
Brasília|Brasilia ~ Brasília ~ Brasilia ~ Brasilia ~ ब्रासीलिया ~ Brasilia ~ ブラジリア
Washington, D.C.|Washington ~ Washington, D.C. ~ Washington, D.C. ~ Washington D. C. ~ वाशिंगटन डी.सी. ~ Washington ~ ワシントンD.C.
London ~ London ~ Londres ~ Londres ~ लंदन ~ Londra ~ ロンドン
Vienna ~ Wien ~ Vienne ~ Viena ~ वियना ~ Vienna ~ ウィーン
Bern ~ Bern ~ Berne ~ Berna ~ बर्न ~ Berna ~ ベルン
Lisbon ~ Lissabon ~ Lisbonne ~ Lisboa ~ लिस्बन ~ Lisbona ~ リスボン
Amsterdam ~ Amsterdam ~ Amsterdam ~ Ámsterdam ~ एम्स्टर्डम ~ Amsterdam ~ アムステルダム
Munich ~ München ~ Munich ~ Múnich ~ म्यूनिख ~ Monaco di Baviera ~ ミュンヘン
Milan ~ Mailand ~ Milan ~ Milán ~ मिलान ~ Milano ~ ミラノ
Mumbai ~ Mumbai ~ Mumbai ~ Bombay ~ मुंबई ~ Mumbai ~ ムンバイ
Pune ~ Pune ~ Pune ~ Pune ~ पुणे ~ Pune ~ プネー
New York ~ New York ~ New York ~ Nueva York ~ न्यूयॉर्क ~ New York ~ ニューヨーク`.trim().split('\n').flatMap(l => { const [k, ...v] = l.split(/\s*~\s*/); return k.split('|').map(x => [x.toLowerCase(), v]); }));
  const TONGUES = { german: ['Deutsch', "l'allemand", 'alemán', 'जर्मन', 'il tedesco', 'ドイツ語'], french: ['Französisch', 'le français', 'francés', 'फ़्रेंच', 'il francese', 'フランス語'], spanish: ['Spanisch', "l'espagnol", 'español', 'स्पेनिश', 'lo spagnolo', 'スペイン語'], italian: ['Italienisch', "l'italien", 'italiano', 'इतालवी', "l'italiano", 'イタリア語'], hindi: ['Hindi', "l'hindi", 'hindi', 'हिंदी', "l'hindi", 'ヒンディー語'], japanese: ['Japanisch', 'le japonais', 'japonés', 'जापानी', 'il giapponese', '日本語'], english: ['Englisch', "l'anglais", 'inglés', 'अंग्रेज़ी', "l'inglese", '英語'] };
  const town = (name, i, raw) => (TOWNS[name] ? TOWNS[name][i] : raw); const last = (x, n) => x.slice(-n);
  const like = (m, l, i, x) => {
    const own = NAMED.test(m[2]) ? last(x, m[2].length) : ''; const t = own ? [own, own, own, own, own, own] : THINGS[m[2]]; if (!t) return ''; const love = m[1] === 'love' || /really/.test(m[1]); const many = /\*$/.test(t[i]), o = t[i].replace('*', '');
    return { de: `Ich ${love ? 'liebe' : 'mag'} ${o}.`, fr: `J'${love ? 'adore' : 'aime'} ${o}.`, es: `Me ${love ? 'encanta' : 'gusta'}${many ? 'n' : ''} ${o}.`, hi: `मुझे ${o}${love ? ' बहुत' : ''} पसंद ${many ? 'हैं' : 'है'}।`, it: love ? `Adoro ${o}.` : `Mi ${many ? 'piacciono' : 'piace'} ${o}.`, ja: `私は${o}が${love ? '大好き' : '好き'}です。` }[l];
  };
  F.SAYS.push(
    [/^i (love|like|really like|really love|enjoy) (?:the )?([a-z][a-z ]{1,28})$/, like],
    [/^the capital(?: city)? of (?:the )?([a-z][a-z .]{2,26}) is ([\p{L} .]{3,20})$/u, (m, l, i, x) => { const c = LANDS[m[1].trim()]; if (!c) return ''; const t = town(m[2].trim(), i, last(x, m[2].length)); return { de: `Die Hauptstadt ${c[i]} ist ${t}.`, fr: `La capitale ${c[i]} est ${t}.`, es: `La capital ${c[i]} es ${t}.`, hi: `${c[i]} की राजधानी ${t} है।`, it: `La capitale ${c[i]} è ${t}.`, ja: `${c[i]}の首都は${t}です。` }[l]; }],
    [/^what(?: i|')s the capital(?: city)? of (?:the )?([a-z][a-z .]{2,26})$/, (m, l, i) => { const c = LANDS[m[1].trim()]; return c && { de: `Was ist die Hauptstadt ${c[i]}?`, fr: `Quelle est la capitale ${c[i]} ?`, es: `¿Cuál es la capital ${c[i]}?`, hi: `${c[i]} की राजधानी क्या है?`, it: `Qual è la capitale ${c[i]}?`, ja: `${c[i]}の首都はどこですか？` }[l]; }],
    [/^i live in ([\p{L} .]{3,20})$/u, (m, l, i, x) => { const t = town(m[1], i, last(x, m[1].length)); return { de: `Ich wohne in ${t}.`, fr: `J'habite à ${t}.`, es: `Vivo en ${t}.`, hi: `मेरा घर ${t} में है।`, it: `Vivo a ${t}.`, ja: `私は${t}に住んでいます。` }[l]; }],
    [/^i work (?:at|for) ([\p{L}\d .&-]{2,28})$/u, (m, l, i, x) => { const t = last(x, m[1].length); if (/^(?:a|an|the|my|our)\b/.test(m[1])) return ''; return { de: `Ich arbeite bei ${t}.`, fr: `Je travaille chez ${t}.`, es: `Trabajo en ${t}.`, hi: `मेरी नौकरी ${t} में है।`, it: `Lavoro per ${t}.`, ja: `私は${t}で働いています。` }[l]; }],
    [/^([\p{L}'’-]{2,20}) (work(?:s|ed)|live(?:s|d)) (at|in|for) ([\p{L}\d .&-]{2,28})$/u, (m, l, i, x) => {
      if (/^(?:it|he|she|they|we|you|who|nobody|everybody|this|that)$/.test(m[1]) || /^(?:a|an|the|my|our|his|her)\b/.test(m[4])) return ''; const up = s => s.replace(/^./, c => c.toUpperCase()); const a = up(x.slice(0, m[1].length)), was = /d$/.test(m[2]); const place = up(town(m[4], i, last(x, m[4].length)));
      return /^work/.test(m[2]) ? { de: was ? `${a} hat bei ${place} gearbeitet.` : `${a} arbeitet bei ${place}.`, fr: was ? `${a} a travaillé chez ${place}.` : `${a} travaille chez ${place}.`, es: `${a} ${was ? 'trabajó' : 'trabaja'} en ${place}.`, hi: was ? `${a} ने ${place} में काम किया।` : `${a} की नौकरी ${place} में है।`, it: was ? `${a} ha lavorato presso ${place}.` : `${a} lavora presso ${place}.`, ja: `${a}は${place}で働いてい${was ? 'ました' : 'ます'}。` }[l]
        : m[3] === 'in' ? { de: was ? `${a} hat in ${place} gelebt.` : `${a} lebt in ${place}.`, fr: `${a} ${was ? 'a vécu' : 'vit'} à ${place}.`, es: `${a} ${was ? 'vivió' : 'vive'} en ${place}.`, hi: `${a} का घर ${place} में ${was ? 'था' : 'है'}।`, it: `${a} ${was ? 'ha vissuto' : 'vive'} a ${place}.`, ja: `${a}は${place}に住んでい${was ? 'ました' : 'ます'}。` }[l] : ''; }],
    [/^i (?:want to|would like to|'d like to) learn (german|french|spanish|italian|hindi|japanese|english|python|java|abap)$/, (m, l, i, x) => { const t = TONGUES[m[1]] ? TONGUES[m[1]][i] : last(x, m[1].length); return { de: `Ich möchte ${t} lernen.`, fr: `Je voudrais apprendre ${t}.`, es: `Quiero aprender ${t}.`, hi: `मुझे ${t} सीखनी है।`, it: `Vorrei imparare ${t}.`, ja: `私は${t}を学びたいです。` }[l]; }]);

  /* ---------- answers in the language that the instructions ask for ---------- */
  const TALK = {
    fine: ['Mir geht es gut, danke! Womit kann ich helfen?', 'Je vais bien, merci ! Comment puis-je vous aider ?', '¡Estoy bien, gracias! ¿En qué puedo ayudarle?', 'मैं ठीक हूँ, धन्यवाद! आपको किस चीज़ में मदद चाहिए?', 'Sto bene, grazie! Come posso aiutarla?', '元気です、ありがとうございます！何かお手伝いできることはありますか？'],
    hello: ['Hallo! Womit kann ich helfen?', 'Bonjour ! Comment puis-je vous aider ?', '¡Hola! ¿En qué puedo ayudarle?', 'नमस्ते! आपको किस चीज़ में मदद चाहिए?', 'Ciao! Come posso aiutarla?', 'こんにちは！ご用件は何でしょうか？'],
    who: ['Ich bin ein KI-Assistent. Ich beantworte Fragen, schreibe Texte und helfe beim Programmieren.', 'Je suis un assistant fondé sur une IA. Je réponds aux questions, j\'écris des textes et j\'aide à programmer.', 'Soy un asistente de inteligencia artificial. Respondo preguntas, escribo textos y ayudo a programar.', 'मैं एक एआई सहायक हूँ। मैं सवालों के जवाब देने, लेख लिखने और प्रोग्रामिंग में मदद के लिए हूँ।', 'Sono un assistente basato sull\'intelligenza artificiale. Rispondo alle domande, scrivo testi e aiuto a programmare.', '私はAIアシスタントです。質問に答えたり、文章を書いたり、プログラミングを手伝ったりします。'],
    help: ['Gern! Wobei brauchen Sie Hilfe?', 'Avec plaisir ! De quoi avez-vous besoin ?', '¡Con gusto! ¿Qué necesita?', 'ज़रूर! आपको किस चीज़ में मदद चाहिए?', 'Volentieri! Di che cosa ha bisogno?', 'もちろんです！何をお手伝いしましょうか？'],
    named: ['Hallo, {n}! Womit kann ich helfen?', 'Bonjour {n} ! Comment puis-je vous aider ?', '¡Hola, {n}! ¿En qué puedo ayudarle?', 'नमस्ते {n}! आपको किस चीज़ में मदद चाहिए?', 'Ciao {n}! Come posso aiutarla?', 'こんにちは、{n}さん！ご用件は何でしょうか？'],
    thanks: ['Gern geschehen!', 'Avec plaisir !', '¡De nada!', 'आपका स्वागत है!', 'Prego!', 'どういたしまして！'],
    note: ['Dieses Übungsmodell kennt nur einige Sätze auf Deutsch. Hier ist die Antwort auf Englisch:', "Ce modèle d'entraînement ne connaît que quelques phrases en français. Voici la réponse en anglais :", 'Este modelo de práctica solo conoce algunas frases en español. Aquí está la respuesta en inglés:', 'यह अभ्यास मॉडल हिंदी के केवल कुछ वाक्य जानता है। उत्तर अंग्रेज़ी में यह है:', 'Questo modello di esercitazione conosce solo alcune frasi in italiano. Ecco la risposta in inglese:', 'この練習用モデルが知っている日本語の文は少しだけです。英語の答えは次のとおりです。']
  };
  // single words: German, French, Spanish, Hindi, Italian, Japanese (F.wordAsk, F.byExample)
  const MORE = `cheese|Käse|Fromage|Queso|पनीर|Formaggio|チーズ
bread|Brot|Pain|Pan|ब्रेड|Pane|パン
milk|Milch|Lait|Leche|दूध|Latte|牛乳
coffee|Kaffee|Café|Café|कॉफ़ी|Caffè|コーヒー
tea|Tee|Thé|Té|चाय|Tè|お茶
fish|Fisch|Poisson|Pescado|मछली|Pesce|魚
meat|Fleisch|Viande|Carne|मांस|Carne|肉
egg|Ei|Œuf|Huevo|अंडा|Uovo|卵
sugar|Zucker|Sucre|Azúcar|चीनी|Zucchero|砂糖
salt|Salz|Sel|Sal|नमक|Sale|塩
sun|Sonne|Soleil|Sol|सूरज|Sole|太陽
moon|Mond|Lune|Luna|चाँद|Luna|月
rain|Regen|Pluie|Lluvia|बारिश|Pioggia|雨
snow|Schnee|Neige|Nieve|बर्फ़|Neve|雪
tree|Baum|Arbre|Árbol|पेड़|Albero|木
flower|Blume|Fleur|Flor|फूल|Fiore|花
sea|Meer|Mer|Mar|समुद्र|Mare|海
mountain|Berg|Montagne|Montaña|पहाड़|Montagna|山
city|Stadt|Ville|Ciudad|शहर|Città|都市
street|Straße|Rue|Calle|सड़क|Strada|通り
school|Schule|École|Escuela|स्कूल|Scuola|学校
train|Zug|Train|Tren|ट्रेन|Treno|電車
door|Tür|Porte|Puerta|दरवाज़ा|Porta|ドア
table|Tisch|Table|Mesa|मेज़|Tavolo|テーブル
chair|Stuhl|Chaise|Silla|कुर्सी|Sedia|椅子
bird|Vogel|Oiseau|Pájaro|पक्षी|Uccello|鳥
horse|Pferd|Cheval|Caballo|घोड़ा|Cavallo|馬
child|Kind|Enfant|Niño|बच्चा|Bambino|子供
woman|Frau|Femme|Mujer|औरत|Donna|女性
man|Mann|Homme|Hombre|आदमी|Uomo|男性
mother|Mutter|Mère|Madre|माँ|Madre|母
father|Vater|Père|Padre|पिता|Padre|父
heart|Herz|Cœur|Corazón|दिल|Cuore|心
love|Liebe|Amour|Amor|प्यार|Amore|愛
time|Zeit|Temps|Tiempo|समय|Tempo|時間
day|Tag|Jour|Día|दिन|Giorno|日
night|Nacht|Nuit|Noche|रात|Notte|夜
work|Arbeit|Travail|Trabajo|काम|Lavoro|仕事
money|Geld|Argent|Dinero|पैसा|Denaro|お金
computer|Computer|Ordinateur|Computadora|कंप्यूटर|Computer|コンピューター
red|Rot|Rouge|Rojo|लाल|Rosso|赤
blue|Blau|Bleu|Azul|नीला|Blu|青
green|Grün|Vert|Verde|हरा|Verde|緑
yes|Ja|Oui|Sí|हाँ|Sì|はい
no|Nein|Non|No|नहीं|No|いいえ
please|Bitte|S'il vous plaît|Por favor|कृपया|Per favore|お願いします
sorry|Entschuldigung|Désolé|Perdón|माफ़ कीजिए|Scusa|ごめんなさい
sea otter|Seeotter|Loutre de mer|Nutria marina|समुद्री ऊदबिलाव|Lontra marina|ラッコ
peppermint|Pfefferminze|Menthe poivrée|Menta|पुदीना|Menta piperita|ペパーミント
hi|Hallo|Salut|Hola|नमस्ते|Ciao|やあ
hello world|Hallo Welt|Bonjour le monde|Hola mundo|नमस्ते दुनिया|Ciao mondo|こんにちは世界`;
  MORE.split('\n').forEach(l => { const [k, ...v] = l.split('|'); if (!F.WORDS[k]) F.WORDS[k] = v; });
  F.inLang = (text, name, prompt) => {
    const code = F.LANG2[String(name || '').toLowerCase()], i = L6.indexOf(code); const t = String(text || ''), q = String(prompt || '').trim().toLowerCase().replace(/[?.!\s]+$/, '').replace(/,/g, ''); if (/^english$/i.test(name || '')) return t;
    if (i < 0) return `*This practice model knows no ${name}, so here is the answer in English:*\n\n${t}`;
    const kind = /^(?:hi|hello|hey)?\s*(?:how are you|how(?: a|')re you doing|how is it going|how's it going)/.test(q) ? 'fine' : /^(?:hi|hello|hey|good morning|good evening)(?: there)?$/.test(q) ? 'hello' : /^(?:who are you|introduce yourself|what are you)$/.test(q) ? 'who' : /^(?:thanks|thank you|thank you very much)$/.test(q) ? 'thanks' : /^(?:can|could) you help me$/.test(q) ? 'help' : ''; if (kind) return TALK[kind][i];
    const who = (F.toldBy ? F.toldBy([{ role: 'user', content: String(prompt || '') }]) : []).find(x => x.kind === 'name'); if (who && /^(?:Hello|Nice to meet you)\b/.test(t)) return TALK.named[i].replace('{n}', who.value.split(/\s+/)[0]);
    if (/^[-\d\s.,+*/×÷=()^*]+$/.test(t.replace(/\*\*/g, ''))) return t; // a sum looks the same everywhere
    const plain = t.replace(/\*\*|`/g, '').trim(); const one = F.translateText(`Translate into ${name} only, nothing else.`, plain); return one && !/^(?:I know (?:only )?everyday|This text|I left)/.test(one) && !/is not among them|are not among/.test(one) ? one : `${TALK.note[i]}\n\n${t}`;
  };

  /* ---------- questions in these languages ---------- */
  const NAMES = ['German', 'French', 'Spanish', 'Hindi', 'Italian', 'Japanese']; const flat = s => String(s).normalize('NFC').toLowerCase().replace(/[’`´]/g, "'").replace(/[?!.¿¡。！？।]+/g, ' ').replace(/\s*,\s*/g, ' ').replace(/\s+/g, ' ').trim();
  const landIn = (x, i) => { const n = flat(x), low = s => flat(s).replace(/^von /, ''); const k = Object.keys(LANDS).find(y => flat(LANDS[y][i]) === n || (i === 0 && (n === low(LANDS[y][0]) || n === `${low(LANDS[y][0])}s`))); return k ? k.replace(/(^|\s)(\w)/g, (y, a, b) => a + b.toUpperCase()).replace(/^(?:Usa|Us|Uk)$/, y => y.toUpperCase()) : ''; };
  // [language, form of the question, the same in English; a function gets the match]
  const capital = (m, i) => { const c = landIn(m[1], i); return c ? `What is the capital of ${c}?` : ''; }, what = (m, i, text) => { if (/^(?:dein name|ton nom|tu nombre|il tuo nome|आपका नाम|お名前)$/.test(m[1])) return 'What is your name?'; const at = text.toLowerCase().lastIndexOf(m[1]); return `What is ${at >= 0 ? text.slice(at, at + m[1].length) : m[1]}?`; };
  const ASKS = [
    [0, /^(?:was|wie heißt|wie heisst|wie lautet|nenne?(?: mir)?|welche stadt)(?: ist)? die hauptstadt (.+)$/, capital], [0, /^(?:(?:hallo|hi|guten tag) )?wie geht(?: e|')?s(?: dir| ihnen)?(?: heute)?$/, 'How are you?'], [0, /^(?:hallo|guten (?:tag|morgen|abend)|servus|moin|grüß gott)$/, 'Hello'], [0, /^(?:wer bist du|wer sind sie|wie heißt du|stell dich vor)$/, 'Who are you?'], [0, /^(?:danke|vielen dank|danke schön|dankeschön)$/, 'Thank you'], [0, /^(?:kannst du|können sie) mir (?:bitte )?helfen$/, 'Can you help me?'], [0, /^(?:erzähle?(?: mir)?|kennst du) (?:bitte )?einen witz$/, 'Tell me a joke'], [0, /^(?:was (?:ist|sind|bedeutet)|erkläre?(?: mir)?(?: bitte)?) (?:eine? |der |die |das )?(.+)$/, what],
    [1, /^(?:quelle est|dis-moi) la capitale (.+)$/, capital], [1, /^(?:(?:bonjour|salut) )?(?:comment (?:allez-vous|vas-tu|ça va|tu vas)|ça va)(?: aujourd'hui)?$/, 'How are you?'], [1, /^(?:bonjour|salut|bonsoir|coucou)$/, 'Hello'], [1, /^(?:qui es-tu|qui êtes-vous|tu es qui|présente-toi)$/, 'Who are you?'], [1, /^merci(?: beaucoup)?$/, 'Thank you'], [1, /^(?:peux-tu|pouvez-vous|tu peux) m'aider$/, 'Can you help me?'], [1, /^raconte(?:z)?(?:-moi)? une blague$/, 'Tell me a joke'], [1, /^(?:qu'est-ce que(?: c'est que)?|qu'est-ce qu'|c'est quoi|explique(?:-moi)?) ?(?:une? |le |la |les |l')?(.+)$/, what],
    [2, /^(?:cuál es|cual es|dime) la capital (.+)$/, capital], [2, /^(?:hola )?(?:cómo (?:estás|está usted|está|te va)|qué tal)(?: hoy)?$/, 'How are you?'], [2, /^(?:hola|buenos días|buenas (?:tardes|noches))$/, 'Hello'], [2, /^(?:quién eres|quién es usted|preséntate)$/, 'Who are you?'], [2, /^(?:muchas )?gracias$/, 'Thank you'], [2, /^(?:puedes|puede|me puedes|me puede) ayudar(?:me)?$/, 'Can you help me?'], [2, /^cuénta(?:me)? un chiste$/, 'Tell me a joke'], [2, /^(?:qué (?:es|son|significa)|que es|explícame) (?:una? |el |la |los |las )?(.+)$/, what],
    [3, /^(.+) की राजधानी (?:क्या|कौन सी|कहाँ) है$/, capital], [3, /^(?:नमस्ते )?(?:आप|तुम) कैसे (?:हैं|हो)$/, 'How are you?'], [3, /^(?:नमस्ते|नमस्कार|हैलो)$/, 'Hello'], [3, /^(?:आप|तुम) कौन (?:हैं|हो)$/, 'Who are you?'], [3, /^(?:बहुत )?(?:धन्यवाद|शुक्रिया)$/, 'Thank you'], [3, /^क्या (?:आप|तुम) मेरी (?:मदद|सहायता) कर सकते (?:हैं|हो)$/, 'Can you help me?'], [3, /^(?:मुझे )?(?:एक |कोई )?चुटकुला सुना(?:ओ|इए|एँ)$/, 'Tell me a joke'], [3, /^(.+) क्या (?:है|हैं|होता है)$/, what],
    [4, /^(?:qual è|qual e'|qual e|dimmi) la capitale (.+)$/, capital], [4, /^(?:ciao )?come (?:stai|sta|va)(?: oggi)?$/, 'How are you?'], [4, /^(?:ciao|buongiorno|buonasera|salve)$/, 'Hello'], [4, /^(?:chi sei|chi è lei|presentati)$/, 'Who are you?'], [4, /^(?:molte )?grazie(?: mille)?$/, 'Thank you'], [4, /^(?:mi )?(?:puoi|può) aiutar(?:e|mi)$/, 'Can you help me?'], [4, /^raccontami una barzelletta$/, 'Tell me a joke'], [4, /^(?:che cos'è|cos'è|che cosa (?:è|sono)|cosa (?:è|sono|significa)|spiegami) (?:una? |un'|il |lo |la |l'|i |gli |le )?(.+)$/, what],
    [5, /^(.+)の首都は(?:どこ|何|なに)(?:ですか)?$/, capital], [5, /^(?:こんにちは ?、? ?)?(?:お元気|調子はどう)ですか$/, 'How are you?'], [5, /^(?:こんにちは|やあ|おはようございます|こんばんは)$/, 'Hello'], [5, /^(?:あなたは)?(?:誰|だれ)ですか$/, 'Who are you?'], [5, /^ありがとう(?:ございます)?$/, 'Thank you'], [5, /^(?:手伝って|助けて)(?:くれますか|もらえますか|ください)$/, 'Can you help me?'], [5, /^(?:ジョーク|冗談)を(?:一つ)?(?:言って|教えて)(?:ください)?$/, 'Tell me a joke'], [5, /^(.+?)(?:とは|って)(?:何|なん)(?:ですか)?$/, what]];
  F.foreign = text => { const t = flat(text); if (!t || t.length > 120) return null; for (const [i, re, to] of ASKS) { const m = re.exec(t); const ask = m ? (typeof to === 'function' ? to(m, i, String(text)) : to) : ''; if (ask) return { lang: NAMES[i], ask }; } return null; };
})();
