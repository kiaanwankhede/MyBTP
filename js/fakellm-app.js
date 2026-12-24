/* Practice model, answers for applications: replies to customer mails that use the facts of the mail (name, order, date,
   problem), the same replies in German, Spanish, French and Hindi (output translation, or a customer who writes in that
   language), labels and empty fields in structured output, tool choice, and the answer after a tool result.
   Loads after fakellm-pe.js, which calls F.serviceReply before the general rules. */
'use strict';
(function () {
  const F = FakeLLM;

  /* ---------- what a customer message is about ---------- */
  const KIND = [
    ['damage', /\b(?:broken|damaged|cracked|defect\w*|scratched|smashed|torn)\b/i],
    ['billing', /\b(?:charged|overcharged|wrong charge|invoiced?|refund|billed|billing|payment|credit card)\b/i],
    ['late', /\b(?:not (?:yet )?arrived|not arrived yet|hasn[’']t arrived|never arrived|still not (?:here|there|been delivered)|not (?:yet )?received|haven[’']t received|has(?: not|n[’']t) come|still waiting|delayed?|where is my (?:order|parcel|package|delivery)|should have (?:been here|arrived|come)|not been delivered|when (?:it|they) will be delivered)\b/i],
    ['access', /\b(?:log ?in|sign in|password|locked)\b/i]];
  const LABEL = { damage: /damag|broken|defect|quality|return/i, billing: /bill|payment|invoice|refund|financ|charge/i, late: /deliver|shipping|shipment|late|logistic|delay/i, access: /access|login|account|password|auth/i };
  F.issueOf = t => (KIND.find(([, re]) => re.test(String(t || ''))) || [''])[0];
  // the enum value that fits a text: by its topic, or the "other" label when no topic fits; undefined = no idea
  F.enumFor = (en, t) => {
    const hit = KIND.filter(([, re]) => re.test(t)).map(([k]) => en.find(v => LABEL[k].test(String(v)))).find(v => v !== undefined); if (hit !== undefined) return hit;
    if (/\b(?:ship|deliver)(?:s|ed|ing)?\b/i.test(t)) { const d = en.find(v => LABEL.late.test(String(v)) && !/late|delay/i.test(String(v))); if (d !== undefined) return d; }
    return en.find(v => /^(?:other|general|misc|question|inquiry|enquiry|none)/i.test(String(v)));
  };

  /* ---------- replies: every sentence exists in five languages, so a reply can be translated as a whole ---------- */
  const MON = { en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
    de: ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'],
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    fr: ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'],
    hi: ['जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून', 'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर'] };
  const day = (dt, l) => { const mon = MON[l][dt.m]; return l === 'en' ? `${mon} ${dt.d}` : l === 'de' ? `${dt.d}. ${mon}` : l === 'es' ? `${dt.d} de ${mon}` : `${dt.d} ${mon}`; };
  // the order as the reply names it: number and date when the customer gave them
  const REF = { en: o => `order${o.no ? ` ${o.no}` : ''}${o.dt ? ` from ${day(o.dt, 'en')}` : ''}`, de: o => `Bestellung${o.no ? ` ${o.no}` : ''}${o.dt ? ` vom ${day(o.dt, 'de')}` : ''}`,
    es: o => `pedido${o.no ? ` ${o.no}` : ''}${o.dt ? ` del ${day(o.dt, 'es')}` : ''}`, fr: o => `commande${o.no ? ` ${o.no}` : ''}${o.dt ? ` du ${day(o.dt, 'fr')}` : ''}`, hi: o => `${o.dt ? `${day(o.dt, 'hi')} का ` : ''}ऑर्डर${o.no ? ` ${o.no}` : ''}` };
  const REF_RE = 'order(?: (?<no>[A-Z0-9-]*\\d[A-Z0-9-]*))?(?: from (?<mon>[A-Z][a-z]+) (?<d>\\d{1,2}))?';
  const refOf = g => ({ no: g.no || '', dt: g.mon ? { m: MON.en.indexOf(g.mon), d: +g.d } : null });
  const S = {
    dear: { re: /^Dear (?<n>.+),$/, en: x => `Dear ${x.n},`, de: x => `Guten Tag ${x.n},`, es: x => `Hola, ${x.n}:`, fr: x => `Bonjour ${x.n},`, hi: x => `नमस्ते ${x.n},` },
    dearX: { re: /^Dear customer,$/, en: () => 'Dear customer,', de: () => 'Sehr geehrte Kundin, sehr geehrter Kunde,', es: () => 'Estimado cliente:', fr: () => 'Chère cliente, cher client,', hi: () => 'प्रिय ग्राहक,' },
    thanks: { re: /^Thank you for your message\.$/, en: () => 'Thank you for your message.', de: () => 'Vielen Dank für Ihre Nachricht.', es: () => 'Gracias por su mensaje.', fr: () => 'Merci pour votre message.', hi: () => 'आपके संदेश के लिए धन्यवाद।' },
    late: { re: new RegExp(`^We are sorry that your ${REF_RE} has not arrived yet\\.$`), en: x => `We are sorry that your ${REF.en(x.o)} has not arrived yet.`, de: x => `Es tut uns leid, dass Ihre ${REF.de(x.o)} noch nicht angekommen ist.`, es: x => `Lamentamos que su ${REF.es(x.o)} todavía no haya llegado.`, fr: x => `Nous sommes désolés que votre ${REF.fr(x.o)} ne soit pas encore arrivée.`, hi: x => `हमें खेद है कि आपका ${REF.hi(x.o)} अभी तक नहीं पहुँचा है।` },
    damage: { re: new RegExp(`^We are sorry that your ${REF_RE} arrived damaged\\.$`), en: x => `We are sorry that your ${REF.en(x.o)} arrived damaged.`, de: x => `Es tut uns leid, dass Ihre ${REF.de(x.o)} beschädigt angekommen ist.`, es: x => `Lamentamos que su ${REF.es(x.o)} haya llegado dañado.`, fr: x => `Nous sommes désolés que votre ${REF.fr(x.o)} soit arrivée endommagée.`, hi: x => `हमें खेद है कि आपका ${REF.hi(x.o)} टूटा हुआ पहुँचा।` },
    billing: { re: /^We are sorry about the wrong charge on your account\.$/, en: () => 'We are sorry about the wrong charge on your account.', de: () => 'Es tut uns leid, dass Ihr Konto falsch belastet wurde.', es: () => 'Lamentamos el cargo incorrecto en su cuenta.', fr: () => 'Nous sommes désolés pour le débit erroné sur votre compte.', hi: () => 'आपके खाते पर ग़लत शुल्क के लिए हमें खेद है।' },
    access: { re: /^We are sorry that you cannot sign in\.$/, en: () => 'We are sorry that you cannot sign in.', de: () => 'Es tut uns leid, dass Sie sich nicht anmelden können.', es: () => 'Lamentamos que no pueda iniciar sesión.', fr: () => 'Nous sommes désolés que vous ne puissiez pas vous connecter.', hi: () => 'हमें खेद है कि आप साइन इन नहीं कर पा रहे हैं।' },
    doLate: { re: /^We are checking the delivery with the carrier and will send you the tracking link and a new delivery date within 24 hours\.$/, en: () => 'We are checking the delivery with the carrier and will send you the tracking link and a new delivery date within 24 hours.', de: () => 'Wir prüfen die Lieferung mit dem Versanddienst und senden Ihnen innerhalb von 24 Stunden den Link zur Sendungsverfolgung und einen neuen Liefertermin.', es: () => 'Estamos revisando la entrega con el transportista y le enviaremos el enlace de seguimiento y una nueva fecha de entrega en un plazo de 24 horas.', fr: () => 'Nous vérifions la livraison avec le transporteur et vous enverrons le lien de suivi et une nouvelle date de livraison sous 24 heures.', hi: () => 'हम कूरियर के साथ डिलीवरी की जाँच कर रहे हैं और 24 घंटे के भीतर आपको ट्रैकिंग लिंक और नई डिलीवरी तारीख़ भेजेंगे।' },
    doDamage: { re: /^We will send you a replacement free of charge within three working days\.$/, en: () => 'We will send you a replacement free of charge within three working days.', de: () => 'Wir senden Ihnen innerhalb von drei Werktagen kostenlos Ersatz.', es: () => 'Le enviaremos un reemplazo sin coste en un plazo de tres días laborables.', fr: () => 'Nous vous enverrons gratuitement un remplacement sous trois jours ouvrables.', hi: () => 'हम तीन कार्य दिवसों के भीतर आपको मुफ़्त में बदला हुआ सामान भेजेंगे।' },
    doBilling: { re: /^Our billing team is checking the payment and will refund the wrong amount within five working days\.$/, en: () => 'Our billing team is checking the payment and will refund the wrong amount within five working days.', de: () => 'Unsere Buchhaltung prüft die Zahlung und erstattet den falschen Betrag innerhalb von fünf Werktagen.', es: () => 'Nuestro equipo de facturación está revisando el pago y le reembolsará el importe incorrecto en un plazo de cinco días laborables.', fr: () => 'Notre service de facturation vérifie le paiement et remboursera le montant erroné sous cinq jours ouvrables.', hi: () => 'हमारी बिलिंग टीम भुगतान की जाँच कर रही है और पाँच कार्य दिवसों के भीतर ग़लत राशि वापस कर देगी।' },
    askBilling: { re: /^Our billing team is checking the payment and will write to you within two working days\.$/, en: () => 'Our billing team is checking the payment and will write to you within two working days.', de: () => 'Unsere Buchhaltung prüft die Zahlung und schreibt Ihnen innerhalb von zwei Werktagen.', es: () => 'Nuestro equipo de facturación está revisando el pago y le escribirá en un plazo de dos días laborables.', fr: () => 'Notre service de facturation vérifie le paiement et vous écrira sous deux jours ouvrables.', hi: () => 'हमारी बिलिंग टीम भुगतान की जाँच कर रही है और दो कार्य दिवसों के भीतर आपको लिखेगी।' },
    doAccess: { re: /^Please reset your password with the "Forgot password" link on the sign-in page, and write to us again if that does not help\.$/, en: () => 'Please reset your password with the "Forgot password" link on the sign-in page, and write to us again if that does not help.', de: () => 'Bitte setzen Sie Ihr Passwort über den Link „Passwort vergessen“ auf der Anmeldeseite zurück und schreiben Sie uns erneut, wenn das nicht hilft.', es: () => 'Restablezca su contraseña con el enlace «¿Ha olvidado su contraseña?» de la página de inicio de sesión y vuelva a escribirnos si no funciona.', fr: () => 'Veuillez réinitialiser votre mot de passe avec le lien « Mot de passe oublié » de la page de connexion et nous récrire si cela ne suffit pas.', hi: () => 'कृपया साइन-इन पेज पर “पासवर्ड भूल गए” लिंक से पासवर्ड रीसेट करें और इससे मदद न मिले तो हमें फिर लिखें।' },
    doOther: { re: /^We are looking into your request and will get back to you within 24 hours\.$/, en: () => 'We are looking into your request and will get back to you within 24 hours.', de: () => 'Wir prüfen Ihr Anliegen und melden uns innerhalb von 24 Stunden bei Ihnen.', es: () => 'Estamos revisando su solicitud y le responderemos en un plazo de 24 horas.', fr: () => 'Nous examinons votre demande et reviendrons vers vous sous 24 heures.', hi: () => 'हम आपके अनुरोध की जाँच कर रहे हैं और 24 घंटे के भीतर आपको उत्तर देंगे।' },
    doCopy: { re: /^We will send a copy of the invoice to your email address within one working day\.$/, en: () => 'We will send a copy of the invoice to your email address within one working day.', de: () => 'Wir senden Ihnen innerhalb eines Werktags eine Kopie der Rechnung an Ihre E-Mail-Adresse.', es: () => 'Le enviaremos una copia de la factura a su correo electrónico en un plazo de un día laborable.', fr: () => 'Nous vous enverrons une copie de la facture à votre adresse e-mail sous un jour ouvré.', hi: () => 'हम एक कार्य दिवस के भीतर इनवॉइस की एक प्रति आपके ईमेल पते पर भेज देंगे।' },
    doAddress: { re: /^Please reply with the new delivery address by tomorrow, and we will change it before the parcel leaves our warehouse\.$/, en: () => 'Please reply with the new delivery address by tomorrow, and we will change it before the parcel leaves our warehouse.', de: () => 'Bitte nennen Sie uns bis morgen die neue Lieferadresse, dann ändern wir sie, bevor das Paket unser Lager verlässt.', es: () => 'Indíquenos la nueva dirección de entrega antes de mañana y la cambiaremos antes de que el paquete salga de nuestro almacén.', fr: () => 'Veuillez nous indiquer la nouvelle adresse de livraison d’ici demain, et nous la modifierons avant que le colis ne quitte notre entrepôt.', hi: () => 'कृपया कल तक नया डिलीवरी पता भेजें, और पार्सल के गोदाम से निकलने से पहले हम उसे बदल देंगे।' },
    look: { re: /^We will look into this and get back to you as soon as possible\.$/, en: () => 'We will look into this and get back to you as soon as possible.', de: () => 'Wir kümmern uns darum und melden uns so bald wie möglich bei Ihnen.', es: () => 'Lo revisaremos y le responderemos lo antes posible.', fr: () => 'Nous allons nous en occuper et reviendrons vers vous dès que possible.', hi: () => 'हम इसे देखेंगे और जल्द से जल्द आपको उत्तर देंगे।' },
    mail: { re: /^We will send the next update to (?<m>\S+)\.$/, en: x => `We will send the next update to ${x.m}.`, de: x => `Die nächste Nachricht senden wir an ${x.m}.`, es: x => `Enviaremos la próxima actualización a ${x.m}.`, fr: x => `Nous enverrons la prochaine mise à jour à ${x.m}.`, hi: x => `अगली सूचना हम ${x.m} पर भेजेंगे।` },
    bye: { re: /^Kind regards,$/, en: () => 'Kind regards,', de: () => 'Mit freundlichen Grüßen', es: () => 'Atentamente,', fr: () => 'Cordialement,', hi: () => 'सादर,' },
    team: { re: /^Your support team$/, en: () => 'Your support team', de: () => 'Ihr Support-Team', es: () => 'Su equipo de soporte', fr: () => 'Votre équipe de support', hi: () => 'आपकी सहायता टीम' } };
  // tickets of an IT help desk: what is wrong, and what happens next
  const fixed = (en, de, es, fr, hi) => ({ re: new RegExp(`^${en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), en: () => en, de: () => de, es: () => es, fr: () => fr, hi: () => hi });
  Object.assign(S, {
    noise: fixed('We are sorry that your laptop is so loud.', 'Es tut uns leid, dass Ihr Laptop so laut ist.', 'Lamentamos que su portátil haga tanto ruido.', 'Nous sommes désolés que votre ordinateur portable soit si bruyant.', 'हमें खेद है कि आपका लैपटॉप इतनी आवाज़ कर रहा है।'),
    doNoise: fixed('Please keep the air vents free and restart it; if it is still loud tomorrow, bring it to the help desk and we will replace the fan.', 'Bitte halten Sie die Lüftungsschlitze frei und starten Sie ihn neu; ist er morgen noch laut, bringen Sie ihn zum Helpdesk, und wir tauschen den Lüfter.', 'Mantenga libres las rejillas de ventilación y reinícielo; si mañana sigue haciendo ruido, llévelo a la mesa de ayuda y cambiaremos el ventilador.', 'Veuillez dégager les grilles d’aération et le redémarrer ; s’il est encore bruyant demain, apportez-le au service d’assistance et nous remplacerons le ventilateur.', 'कृपया हवा के छेद खुले रखें और उसे फिर से चालू करें; अगर कल भी आवाज़ आए, तो उसे हेल्पडेस्क पर ले आएँ और हम पंखा बदल देंगे।'),
    printer: fixed('We are sorry that the printer does not work properly.', 'Es tut uns leid, dass der Drucker nicht richtig funktioniert.', 'Lamentamos que la impresora no funcione bien.', 'Nous sommes désolés que l’imprimante ne fonctionne pas correctement.', 'हमें खेद है कि प्रिंटर ठीक से काम नहीं कर रहा है।'),
    doPrinter: fixed('A technician will check the printer today; until then, please use another printer on your floor.', 'Ein Techniker prüft den Drucker heute; bitte nutzen Sie bis dahin einen anderen Drucker auf Ihrer Etage.', 'Un técnico revisará la impresora hoy; hasta entonces, utilice otra impresora de su planta.', 'Un technicien vérifiera l’imprimante aujourd’hui ; d’ici là, veuillez utiliser une autre imprimante de votre étage.', 'एक तकनीशियन आज प्रिंटर की जाँच करेगा; तब तक कृपया अपनी मंज़िल का कोई दूसरा प्रिंटर इस्तेमाल करें।'),
    network: fixed('We are sorry that your connection does not work.', 'Es tut uns leid, dass Ihre Verbindung nicht funktioniert.', 'Lamentamos que su conexión no funcione.', 'Nous sommes désolés que votre connexion ne fonctionne pas.', 'हमें खेद है कि आपका कनेक्शन काम नहीं कर रहा है।'),
    doNetwork: fixed('Please restart the VPN client and sign in again; if that does not help, reply with the error message and we will call you today.', 'Bitte starten Sie den VPN-Client neu und melden Sie sich wieder an; hilft das nicht, schicken Sie uns die Fehlermeldung, und wir rufen Sie heute an.', 'Reinicie el cliente VPN e inicie sesión de nuevo; si no funciona, envíenos el mensaje de error y le llamaremos hoy.', 'Veuillez redémarrer le client VPN et vous reconnecter ; si cela ne suffit pas, envoyez-nous le message d’erreur et nous vous appellerons aujourd’hui.', 'कृपया VPN क्लाइंट फिर से चालू करके दोबारा साइन इन करें; इससे मदद न मिले तो हमें त्रुटि संदेश भेजें और हम आज ही आपको फ़ोन करेंगे।'),
    device: fixed('We are sorry that your device is broken.', 'Es tut uns leid, dass Ihr Gerät defekt ist.', 'Lamentamos que su dispositivo esté averiado.', 'Nous sommes désolés que votre appareil soit en panne.', 'हमें खेद है कि आपका डिवाइस ख़राब हो गया है।'),
    doDevice: fixed('Please bring it to the help desk; you will get a replacement device on the same day.', 'Bitte bringen Sie es zum Helpdesk; Sie erhalten noch am selben Tag ein Ersatzgerät.', 'Llévelo a la mesa de ayuda; recibirá un dispositivo de reemplazo el mismo día.', 'Veuillez l’apporter au service d’assistance ; vous recevrez un appareil de remplacement le jour même.', 'कृपया उसे हेल्पडेस्क पर ले आएँ; आपको उसी दिन बदले में दूसरा डिवाइस मिलेगा।') });
  const DESK = /\b(?:help ?desk|service desk|IT (?:support|team|department|service))\b/i;
  const ITK = [['noise', /\b(?:fan|noisy|noise|loud|overheat\w*)\b/i, 'doNoise'], ['printer', /\bprint(?:er|ers|s|ing)?\b/i, 'doPrinter'], ['network', /\b(?:vpn|wi-?fi|wlan|network|internet)\b/i, 'doNetwork'], ['device', /\b(?:broken|cracked|defect\w*|smashed)\b/i, 'doDevice']];
  const say = (k, l, x) => (S[k][l] || S[k].en)(x || {});

  // name, email, order number and order date in a customer message (masked values stay as they are)
  const WHO = { sys: /\b(?:customer (?:service|support|care)|support agent|service agent|support team|help ?desk agent)\b/i,
    ask: /\b(?:draft|write|compose|prepare|create|give|send)s?\b[^.\n]{0,50}\b(?:reply|replies|answer|response)\b|\b(?:reply|replies|respond|answer)s?\b[^.\n]{0,40}\b(?:customers?|clients?|senders?|mails?|e-?mails?|messages?|tickets?)\b/i,
    not: /\b(?:sentiment|classif\w+|categor\w+|summar\w+|extract|translate|json|label|urgency)\b/i };
  F.caseOf = text => {
    const t = String(text || ''); const mon = MON.en.join('|');
    const n = (t.match(/\bMASKED_PERSON(?:_\d+)?\b/) || [])[0] || F.person(t) || (t.match(/\b(?:[Rr]egards|[Tt]hanks|[Tt]hank you|[Ss]incerely|[Gg]rüßen),?\s+([A-Z][a-z]+(?: [A-Z][a-zäöüß'-]+){1,2})\b/) || t.match(/[.!?]\s+(?!(?:Thank|Kind|Best|Many|Yours|Warm) )([A-Z][a-zäöüß'-]+ [A-Z][a-zäöüß'-]+)\s*$/) || [])[1];
    const d1 = t.match(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${mon})\\b`)); const d2 = t.match(new RegExp(`\\b(${mon})\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b`));
    const dt = d1 ? { d: +d1[1], m: MON.en.indexOf(d1[2]) } : d2 ? { d: +d2[2], m: MON.en.indexOf(d2[1]) } : null;
    // two requests that are no complaint: a copy of an invoice, another delivery address
    const k = F.issueOf(t); const ask = /\b(?:copy|duplicate|resend|send (?:me|us)|again)\b[^.\n]{0,40}\b(?:invoice|receipt|bill)\b/i.test(t) && !/\b(?:wrong|twice|incorrect|overcharged|too (?:much|high))\b/i.test(t) ? 'copy' : !k && /\b(?:change|update|correct|different|new|another)\b[^.\n]{0,40}\b(?<!e-?mail )address\b/i.test(t) ? 'address' : '';
    return { n, m: (t.match(/\bMASKED_EMAIL(?:_\d+)?\b/) || t.match(/\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/) || [])[0], o: { no: F.orderNo(t) || '', dt }, k: ask || k };
  };
  F.orderNo = t => (String(t || '').match(/\b(?:sales order|order|bestellung|purchase order|PO)\s*(?:number|no\.?|nr\.?)?\s*(?:is\s+|ist\s+)?[#:]?\s*([A-Z]{0,4}-?\d{4,10})\b/i) || [])[1];
  // a reply to a colleague: "Hi Omar, … Could you please reset the password …? Thanks, Priya"
  F.mateReply = raw => {
    const back = F.mailBack ? F.mailBack(raw) : ''; if (back) return back;
    const at = String(raw || '').search(/(?:^|\n|:\s*|["“])\s*(?:hi|hello|hey|good (?:morning|afternoon)|dear)\s+\p{Lu}[\p{Ll}'’-]+\s*,/iu); if (at < 0) return ''; const mail = raw.slice(at).replace(/^[\s:"“]+|[\s"”]+$/g, ''); if (/\b(?:refund|parcel|package|my order|order (?:number|no)|deliver\w*|money back|customer number|invoice|warranty)\b/i.test(mail)) return '';
    const to = /^\S+(?:\s(?:morning|afternoon))?\s+(\p{Lu}[\p{Ll}'’-]+)\s*,\s*/iu.exec(mail); const end = /(?:^|[\n.!?])\s*(?:(?:kind|best|warm|many)(?:est)? (?:regards|wishes|greetings|thanks)|regards|cheers|thanks(?: a lot| in advance)?|thank you(?: in advance)?|best|see you)\s*[,!.]?\s*\n?\s*(\p{Lu}[\p{Ll}'’-]+)(?:\s+\p{Lu}[\p{L}'’-]+)?\s*$/iu.exec(mail); if (!to || !end || /^(?:Support|Sir|Madam|Customer)$/i.test(to[1])) return '';
    const body = mail.slice(to[0].length, end.index + 1).trim(); const ss = F.sentencesOf(body); const swap = x => x.replace(/\b(?:me|us|my|our|mine|ours|I|we)\b/g, w => ({ me: 'you', us: 'you', my: 'your', our: 'your', mine: 'yours', ours: 'yours', I: 'you', we: 'you' }[w])); const will = [], open = [];
    ss.forEach(s => { const m = /(?:^|\b)(?:(?:could|can|would|will) you (?:please |kindly |also )*|please (?:also )?)((?!(?:please|note|be aware|find|see)\b)[a-z]+\b[^?]*?)[\s.!?]*$/i.exec(s); if (m) will.push(swap(m[1].replace(/^let (?:me|us) know (?:when|whether|if|what)\b/i, x => x.replace(/^let/i, 'let')))); else if (/\?\s*$/.test(s)) open.push(s); });
    return `Hi ${end[1]},\n\nThanks for your mail.${will.length ? ` I will ${will.join(', and I will ')}. I will tell you when it is done.` : open.length ? '' : ' I have read it and will come back to you if I have questions.'}${open.length ? `\n\n${will.length ? 'About your question' : 'Here are my answers'}${open.length > 1 && will.length ? 's' : ''}:\n\n${open.map(q => `- ${q} [your answer]`).join('\n')}` : ''}\n\nBest regards,\n${/^(?:team|all|everybody|everyone|colleagues|there|together|folks)$/i.test(to[1]) ? '[Your name]' : to[1]}`;
  };
  // a reply to the customer, or '' when nothing asks for one
  F.serviceReply = (text, sys) => {
    const s = String(sys || ''); const raw = String(text || ''); const instr = `${s}\n${raw.split('\n')[0].slice(0, 200)}`;
    if (WHO.not.test(instr) || !(WHO.ask.test(instr) || WHO.sys.test(s))) return '';
    if (!s.trim() && !/\b(?:customer|client|service|support|desk|german|french|spanish|hindi)\b/i.test(raw.split('\n')[0])) { const mate = F.mateReply(raw); if (mate) return mate; }
    const O = window.LP && LP.orch; const src = O && O.detect ? O.detect(raw) : 'en-US'; const en = O && O.toEnglish && !/^en/.test(src) ? O.toEnglish(raw, src) : raw;
    const c = F.caseOf(en); const it = DESK.test(instr) && (!c.k || (c.k === 'damage' && !/\b(?:order|parcel|deliver\w*|arrived)\b/i.test(en))) ? ITK.find(([, re]) => re.test(en)) : null; if (!c.k && !it && !WHO.ask.test(instr)) return '';
    // "Write a short reply to Anna Schmidt about …" names the customer, too
    if (!c.n) c.n = (en.match(/\b(?:reply|repl(?:y|ies)|answer|respond|response|write|letter|mail)\b[^.\n]{0,20}?\bto\s+((?!The\b|This\b|Customer\b|Our\b|My\b|A\b)\p{Lu}[\p{L}'’-]+(?:\s+\p{Lu}[\p{L}'’-]+){0,2})/u) || [])[1];
    const want = (instr.match(/\b(?:answer|reply|respond|write)\w*\b[^.\n]{0,40}\bin (english|german|spanish|french|hindi)\b/i) || [])[1];
    const l = want ? { english: 'en', german: 'de', spanish: 'es', french: 'fr', hindi: 'hi' }[want.toLowerCase()] : MON[src.slice(0, 2)] ? src.slice(0, 2) : 'en';
    const noRefund = /\b(?:never|do not|don't)\b[^.\n]{0,20}\bpromise\b[^.\n]{0,20}\brefund/i.test(instr);
    const ref = it ? it[0] : c.k === 'late' || c.k === 'damage' ? c.k : c.k === 'billing' || c.k === 'access' ? c.k : 'thanks';
    // a prompt without a system message that doesn't ask for a next step or a solution gets a friendly, but vague promise
    const vague = !s.trim() && !/\b(?:next step|deadline|by when|when (?:it|they) will|what happens|solution|solve|resolv\w+|offer|replacement|refund|action|date)\b/i.test(raw.split('\n')[0].replace(/\b(?:issue|problem|complaint|mail|message|ticket)\s*:[\s\S]*$/i, ''));
    const act = vague ? 'look' : it ? it[2] : c.k === 'late' ? 'doLate' : c.k === 'damage' ? 'doDamage' : c.k === 'billing' ? (noRefund ? 'askBilling' : 'doBilling') : c.k === 'access' ? 'doAccess' : c.k === 'copy' ? 'doCopy' : c.k === 'address' ? 'doAddress' : 'doOther';
    const short = /\b(?:one|two|three|[1-3])(?:\s+(?:or|to)\s+(?:two|three|four|[2-4]))?\s+(?:short\s+)?sentences?\b/i.test(instr);
    const body = [ref === 'thanks' ? '' : 'thanks', ref, act].filter(Boolean).filter((k, i, a) => !(short && /\bone (?:short )?sentence\b/i.test(instr)) || i === a.length - 1).map(k => say(k, l, c));
    if (c.m && !short && (/e-?mail address/i.test(instr) || /\b(?:send|write|reply|answer)\b[^.\n]{0,40}\bto\s+(?:MASKED_EMAIL|[\w.+-]+@)/i.test(en))) body.push(say('mail', l, c));
    if (short) return body.join(' ');
    const sign = (instr.match(/\b[Ss]ign (?:as|with)\s+(?:the name\s+)?([A-Z][\w'-]+(?: [A-Z][\w'-]+){0,2})/) || [])[1];
    return [c.n ? say('dear', l, c) : say('dearX', l), body.join(' '), `${say('bye', l)}\n${sign || say('team', l)}`].join('\n\n');
  };
  // whole replies in the other languages: output translation, or "translate this" in a prompt
  const baseTranslate = F.translate.bind(F);
  F.translate = (text, lang) => {
    const l = String(lang || '').slice(0, 2); const done = baseTranslate(text, lang); if (done || l === 'en' || !MON[l]) return done;
    let hit = 0;
    const one = s => { const t = s.trim(); for (const k of ['dearX', ...Object.keys(S).filter(x => x !== 'dearX')]) { const m = t.match(S[k].re); if (m) { hit++; const g = m.groups || {}; return S[k][l](Object.assign({ o: refOf(g) }, g)); } } return s; };
    const out = String(text || '').split('\n').map(line => line.trim() ? line.split(/(?<=[.!?])\s+/).map(one).join(' ') : line).join('\n');
    return hit ? out : null;
  };

  /* ---------- structured output: topic labels, order numbers, empty fields and short summaries ---------- */
  const NULLABLE = s => (Array.isArray(s && s.type) && s.type.includes('null')) || !!(s && (s.anyOf || []).some(x => x.type === 'null'));
  /* pydantic, zod and other libraries write a class inside a class as a reference ($ref to $defs). Here every reference is replaced by the class,
     and "one of these or null" becomes a type that may be null. A class that contains itself ends after two rounds */
  F.flatSchema = (s, defs, seen = []) => {
    if (Array.isArray(s)) return s.map(x => F.flatSchema(x, defs, seen)); if (!s || typeof s !== 'object') return s; const d = defs || Object.assign({}, s.definitions, s.$defs); const { $defs, definitions, ...own } = s;
    if (typeof own.$ref === 'string') { const { $ref, ...rest } = own; const name = $ref.split('/').pop(); if (!d[name] || seen.filter(x => x === name).length > 1) return { type: 'null' }; return Object.assign(F.flatSchema(d[name], d, seen.concat(name)), rest); }
    if (Array.isArray(own.allOf) && own.allOf.length === 1) { const { allOf, ...rest } = own; return Object.assign({}, F.flatSchema(allOf[0], d, seen), rest); }
    if (Array.isArray(own.anyOf)) { const { anyOf, ...rest } = own; const one = F.flatSchema(anyOf.find(x => x.type !== 'null') || anyOf[0], d, seen); return Object.assign({}, one, rest, anyOf.some(x => x.type === 'null') && one.type && !one.enum ? { type: [].concat(one.type, 'null') } : {}); }
    if (own.properties) own.properties = Object.fromEntries(Object.entries(own.properties).map(([k, v]) => [k, F.flatSchema(v, d, seen)])); if (own.items) { own.items = F.flatSchema(own.items, d, seen); if (own.items.type === 'null') own.maxItems = 0; } return own;
  };
  // the things and people that a text lists, for a list of objects: "2 laptops at 900 EUR and 3 monitors", "Anna Weber (34) and Ben Fischer, 28"
  const ROWS = [
    [/\b(\d{1,5})\s*(?:x|×|pcs\.?|pieces? of|units? of|boxes of)?\s*((?!(?:EUR|USD|GBP|INR|days?|hours?|weeks?|months?|years?|percent|and|or|of|at|to|am|pm|(?:jan|febr)(?:uary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|(?:sept?|octo?|nov|dec)(?:(?:em)?ber)?)\b)[A-Za-z][\w-]+(?:\s(?!(?:at|for|and|or|to|by|with|from|on|in|per|each|costs?)\b)[A-Za-z][\w-]+){0,2})(?:\s*(?:at|for|costs?|@|:|,)?\s*(?:EUR|USD|GBP|INR|[€$£₹])?\s*(\d+(?:[.,]\d+)?)\s*(?:EUR|USD|GBP|INR|[€$£₹]|each)?(?=\s*(?:each|[,;.\n]|and\b|$)))?/gi,
      { 'name|product|item|article|title|material|product_?name|item_?name': 2, 'quantity|qty|count|number|pieces|units|amount': 1, '(?:unit_?)?price|cost': 3 }],
    [/\b([A-Z][a-zà-ÿ]+(?:\s[A-Z][a-zà-ÿ]+){1,2})(?:\s*\(|\s*,?\s*(?:is|aged|age)?\s*)(\d{1,3})\b/g, { 'name|full_?name|person|employee': 1, age: 2 }]];
  F.rowsFor = (item, text) => {
    const keys = Object.keys((item || {}).properties || {}); let best = null; if (!keys.length) return null;
    ROWS.forEach(([re, map]) => { const at = keys.map(k => [k, (Object.entries(map).find(([q]) => new RegExp(`^(?:${q})$`, 'i').test(k)) || [])[1]]).filter(x => x[1]); if (at.length < 2) return; const rows = [...String(text).matchAll(re)].map(m => Object.fromEntries(at.map(([k, g]) => { const num = /number|integer/.test([].concat(item.properties[k].type)); const v = m[g] === undefined ? null : m[g].trim(); return [k, v === null ? null : num ? +v.replace(',', '.') : v]; }))); if (rows.length && (!best || at.length * rows.length > best.n)) best = { n: at.length * rows.length, rows }; });
    return best && best.rows;
  };
  const baseSchema = F.fromSchema.bind(F);
  // sys is separate, so label names listed in the instructions don't count as words of the message
  F.fromSchema = function (schema, prompt, sys) {
    if (schema && /"\$ref"/.test(JSON.stringify(schema))) schema = F.flatSchema(schema); const all = sys ? `${prompt}\n${sys}` : String(prompt || ''); if (typeof BFCL !== 'undefined' && schema && BFCL.fromSchema(schema, all)) return baseSchema(schema, all);
    const text = String(prompt || '').trim() ? String(prompt) : all; const out = baseSchema(schema, text);
    const fix = (s, v) => {
      if (!s || !s.properties || !v || typeof v !== 'object' || Array.isArray(v)) return v;
      Object.entries(s.properties).forEach(([k, ps]) => {
        if (ps && ps.properties) { v[k] = fix(ps, v[k]); return; }
        if (ps && ps.maxItems === 0) { v[k] = []; return; }
        if (ps && ps.items && ps.items.properties) { const rows = F.rowsFor(ps.items, text); const one = (Array.isArray(v[k]) && v[k][0]) || {}; v[k] = rows ? rows.map(r => Object.assign({}, one, r)) : Array.isArray(v[k]) ? v[k].map(x => fix(ps.items, x)) : v[k]; return; }
        const en = ps && (ps.enum || ((ps.anyOf || []).find(x => x.enum) || {}).enum);
        if (en) { if (/category|type|topic|label|queue|department|team|reason|issue/i.test(k)) { const e = F.enumFor(en, text); if (e !== undefined) v[k] = e; } return; }
        if (/^(?:order_?(?:number|no|nr|id)?|sales_?order(?:_?(?:number|id))?)$/i.test(k)) { const o = F.orderNo(text) || (sys && F.orderNo(sys)); const ty = [].concat(ps.type || 'string').find(y => y !== 'null'); v[k] = o ? (/number|integer/.test(ty) ? +o.replace(/\D/g, '') : o) : NULLABLE(ps) ? null : /number|integer/.test(ty) ? 0 : 'N/A'; return; }
        if (/summary/i.test(k) && typeof v[k] === 'string' && text.length > 60) { v[k] = F.oneSentence(text); return; }
        if (/^sample /.test(String(v[k])) && NULLABLE(ps)) v[k] = null;
      });
      return v;
    };
    return fix(schema, out);
  };

  // "strict": true on OpenAI models: every object lists all its keys in required and forbids others, or the model refuses the request
  F.strictErr = (kind, name, schema, mdl) => {
    const m = typeof model === 'function' && mdl ? model(mdl) : null; if (!schema || !m || !/OpenAI/i.test(m.provider || '')) return '';
    const walk = (s, ctx) => {
      if (!s || typeof s !== 'object') return ''; const at = `Invalid schema for ${kind} '${name}': In context=(${ctx.map(c => `'${c}'`).join(', ')}${ctx.length === 1 ? ',' : ''}), `;
      if (s.properties) {
        if (s.additionalProperties !== false) return `${at}'additionalProperties' is required to be supplied and to be false.`;
        const miss = Object.keys(s.properties).find(k => !(Array.isArray(s.required) ? s.required : []).includes(k)); if (miss) return `${at}'required' is required to be supplied and to be an array including every key in properties. Missing '${miss}'.`;
        for (const [k, v] of Object.entries(s.properties)) { const e = walk(v, ctx.concat('properties', k)); if (e) return e; }
      }
      return s.items ? walk(s.items, ctx.concat('items')) : '';
    };
    return walk(schema, []);
  };
  F.strictErrs = (tools, rf, mdl) => (tools || []).map(t => (t || {}).function || {}).filter(f => f.strict === true).map(f => F.strictErr('function', f.name, f.parameters, mdl)).find(Boolean) || (rf && rf.strict === true ? F.strictErr('response_format', rf.name, rf.schema, mdl) : '') || '';

  /* ---------- tools ---------- */
  // thanks and greetings need no tool
  F.smallTalk = t => /^\s*(?:thanks|thank you|thx|great|perfect|ok(?:ay)?|hi|hello|hey|good (?:morning|evening|night)|bye|goodbye)\b[^?\d]{0,60}$/i.test(t) && !/\b(?:get|create|book|show|check|find|list|request|cancel|update|send|order|what|how|which|when|where|please)\b/i.test(t);
  const WRITE = /^(?:create|add|book|submit|request|post|open|raise|file|register|cancel|delete|remove|update|change|approve|reject|send|schedule|reserve)[_-]/i;
  F.writes = name => WRITE.test(String(name || ''));
  // more points for a tool that writes when the user asks for an action, and for a reading tool when the user asks a question
  F.toolIntent = (name, t) => {
    const acts = /\b(?:book|create|submit|apply for|file|raise|open|request|cancel|delete|remove|update|change|approve|reject|send|schedule|reserve|add|post|register)\b/i.test(t); const asks = /\b(?:how many|how much|what|which|when|where|who|is there|do i have|does .{1,40} have|left|remaining|balance|status)\b/i.test(t);
    return WRITE.test(name) ? (acts && !/^\s*(?:how many|how much|what|which|when|where|who)\b/i.test(t) ? 2 : -99) : asks && !acts ? 1 : 0;
  };
  // the answer when the results of the tools are back
  F.toolAnswer = (prompt, done) => {
    if (done.length !== 1) return ''; const q = String(prompt || '').trim().replace(/[?.!\s]+$/, ''); let v = done[0].r;
    try { v = JSON.parse(v); } catch (e) { /* plain text */ }
    const num = typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d+(?:\.\d+)?\s*$/.test(v) ? +v : v && typeof v === 'object' && !Array.isArray(v) ? Object.entries(v).filter(([k, x]) => typeof x === 'number' && !/id$/i.test(k)).map(x => x[1]).pop() : undefined;
    let m; const Cap = s => s.charAt(0).toUpperCase() + s.slice(1);
    if (num !== undefined) {
      if ((m = q.match(/^how many (.+?) (?:does|do|did) (.+?) (?:still )?have(?: (left|available|remaining|in stock))?$/i))) return `${Cap(m[2])} has ${num} ${m[1]}${m[3] ? ` ${m[3]}` : ''}.`;
      if ((m = q.match(/^how many (.+?) (?:are|is) (.+)$/i))) return `There ${num === 1 ? 'is' : 'are'} ${num} ${m[1]} ${m[2]}.`;
    }
    const ok = v && typeof v === 'object' && !Array.isArray(v) ? v : null; const only = ok && Object.keys(ok).length === 1 ? Object.values(ok)[0] : v;
    const place = /\b(?:weather|temperature|forecast)\b/i.test(q) && (/\b(?:in|at|for) ([A-Z][\w .'-]*?)(?: (?:today|now|right now|tomorrow))?$/.exec(q) || [])[1];
    if (place && ok) {
      const get = re => (Object.entries(ok).find(([k]) => re.test(k)) || [])[1]; const t = get(/^temp/i); const how = get(/cond|descr|weather|sky|forecast|summary|outlook/i);
      if (t !== undefined || typeof how === 'string') return `In ${place} it is ${[t === undefined ? '' : typeof t === 'number' ? `${t} °${/^f/i.test(String(ok.unit || ok.units || '')) ? 'F' : 'C'}` : t, typeof how === 'string' ? how.toLowerCase() : ''].filter(Boolean).join(' and ')}.`;
    }
    if (typeof only === 'string' && only.trim() && only.length < 60 && !/\n/.test(only)) {
      const val = only.trim().replace(/\.$/, ''); if (place) return /\s/.test(val) && /\b(?:is|are|it)\b/i.test(val) ? Cap(/[!?]$/.test(val) ? val : `${val}.`) : `The weather in ${place} is ${val}.`;
      if ((m = q.match(/^what(?:'s| is| are| was| were) (the .+)$/i))) return `${Cap(m[1])} is ${val}.`;
    }
    if (ok && (ok.request_id || ok.id) && WRITE.test(done[0].n)) return `Done: ${done[0].n.replace(/^[a-z]+[_-]/i, '').replace(/[_-]+/g, ' ')} ${ok.request_id || ok.id} is created${ok.status ? ` with status ${ok.status}` : ''}.`;
    return '';
  };

  /* ---------- the last words ---------- */
  // "End every answer with: Questions? Call 0800 …" in the instructions: the words after the colon or in quotes close each answer.
  // Without quotes they reach to the end of the line, or to the next sentence that tells the model what to do
  F.closing = sys => {
    // 'Always say "thanks for asking!" at the end of the answer.'
    const say = /\b(?:say|add|write|append|put)\s+["“]([^"”\n]{2,120})["”]\s+(?:at|to) the (?:very )?end\b/i.exec(String(sys || '')); if (say) return say[1].trim();
    const m = /\b(?:end|close|finish|conclude) (?:(?:every|each|all|the|your|any) (?:answers?|reply|replies|responses?|messages?|texts?) )?with(?: (?:the|this|these) (?:sentences?|lines?|words?|text|phrase))?\s*(?::\s*(["'\u201c]?)|(["\u201c]))([^\n]+)/i.exec(String(sys || '')); if (!m) return '';
    if (m[1] || m[2]) return m[3].split(m[1] === "'" ? /'(?=[\s.,;]|$)/ : /["\u201d]/)[0].trim();
    const out = []; for (const x of m[3].split(/(?<=[.!?])\s+/)) { if (out.length && /^(?:answer|use|do|don't|if|when|never|always|keep|write|reply|be|say|return|only|give|start|end|the (?:answer|context))\b/i.test(x)) break; out.push(x); } return out.join(' ').trim();
  };
  F.closed = (text, sys) => { const e = F.closing(sys); return !e || !text || /^\s*[{[]/.test(text) || String(text).includes(e) ? text : `${String(text).trim()} ${e}`; };
  // "Answer in two sentences": an article with a heading and key points is cut to as many sentences as the prompt allows
  const COUNT = { a: 1, one: 1, two: 2, three: 3, four: 4, five: 5 };
  F.fit = (text, ask) => {
    const m = /\b(?:in|with|use|using|at most|no more than|up to|max(?:imum)?(?: of)?|exactly)\s+(one|a single|two|three|four|five|[1-5])\s+(?:(?:short|simple|brief|full|clear)\s+)?sentences?\b/i.exec(String(ask || '')); if (!m || !(/^#{1,3} /.test(text) || F.FACTS.some(x => x[1] === text)) || /```/.test(text)) return text;
    const n = COUNT[m[1].toLowerCase().split(' ')[0]] || +m[1]; const lines = text.split('\n').filter(x => x.trim() && !/^#/.test(x)).map(x => x.replace(/^\s*(?:[-*]|\d+\.)\s+/, '').replace(/\*\*/g, '').trim().replace(/([^.!?:])$/, '$1.'));
    const l = lines.join(' ').match(/(?:[^.!?]|[.!?](?=\S))+[.!?]+(?=\s|$)/g); if (!l) return text;
    // the heading goes, so the long name moves into the first sentence: "SAP Business Technology Platform (SAP BTP) is …"
    const h = /^#{1,3}\s+(.+?)\s+\(([^)]+)\)\s*$/m.exec(text); if (h) { const [, a, b] = h; const first = b.split(/[\s-]+/).map(w => w[0]).join('').toUpperCase(); if (/[A-Z]{2}/.test(b) && l[0].startsWith(`${b} `)) l[0] = `${a} (${b})${l[0].slice(b.length)}`; else if (first === a.toUpperCase() && l[0].startsWith(`${a} `)) l[0] = `${b} (${a})${l[0].slice(a.length)}`; }
    return l.slice(0, n).map(x => x.trim()).join(' ');
  };
  // "… translates English to pirate": the instruction of SAP's LangChain sample
  const PIRATE = { hello: 'ahoy', hi: 'ahoy', hey: 'ahoy', yes: 'aye', my: 'me', you: 'ye', your: 'yer', friend: 'matey', friends: 'mateys', is: 'be', are: 'be', am: 'be', the: 'th\'', of: 'o\'', and: 'an\'', to: 't\'', money: 'doubloons', stop: 'avast', food: 'grub', drink: 'grog', boss: 'cap\'n', team: 'crew' };
  F.pirate = text => {
    const t = String(text || '').trim(); if (/^(?:hi|hello|hey)[.!]*$/i.test(t)) return 'Ahoy!'; const out = t.replace(/\bI (love|like|need|want)\b/g, (x, v) => `I be ${v.replace(/e$/, '')}in'`).replace(/\b(\w{3,})ing\b/g, "$1in'").replace(/[A-Za-z]+(?!')/g, w => PIRATE[w.toLowerCase()] || w);
    return `Arr, ${/^I\b/.test(out) ? out : out.charAt(0).toLowerCase() + out.slice(1)}`.replace(/\.$/, '!');
  };
  const reply1 = F.reply.bind(F);
  F.reply = function (prompt, opt = {}) { const r = reply1(prompt, opt); if (r && /\btranslat\w*\b[^.]*\bpirate\b/i.test(opt.system || '')) return Object.assign(r, { text: F.pirate(prompt) }); return r && r.text ? Object.assign(r, { text: F.closed(F.fit(r.text, `${opt.system || ''}\n${prompt}`), opt.system) }) : r; };
})();
