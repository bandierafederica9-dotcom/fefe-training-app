// Il coach a regole: aritmetica sui dati, nessuna chiamata, niente che cambia da solo.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };
const J = JSON.stringify;

const seed = (h, giorni) => {
  const ids = JSON.parse(h.run('JSON.stringify(PLAN["Giorno 1"].ex.map(function(e){return e[4];}))'));
  giorni.forEach(([d, kg, reps]) => {
    const sets = {};
    ids.forEach((id, i) => { for (let s = 1; s <= 3; s++) sets['Giorno 1|' + id + '|' + s] = { kg: String(i === 1 ? kg : 20 + i), r: String(i === 1 ? reps : 10) }; });
    h.run('localStorage.setItem("fede:' + d + '",' + J(J({ day: 'Giorno 1', sets })) + ')');
  });
  h.run('cur=new Date("2026-01-21T12:00:00");key="fede:2026-01-21";data=norm({day:"Giorno 1"});');
};
const OTTO = ['2026-01-02', '2026-01-05', '2026-01-07', '2026-01-09', '2026-01-12', '2026-01-14', '2026-01-16', '2026-01-19'];

(async () => {
  // ---------- 1) Il cancello ----------
  {
    const h = H(REPO);
    seed(h, OTTO.slice(0, 5).map(d => [d, 40, 8]));
    const n = JSON.parse(h.run('JSON.stringify(coachNotices())'));
    T('con cinque sedute il coach parla', n.ready === true, J({ v: n.valide }));
    T('ma dice che il quadro e\' ancora parziale', n.parziale === true && n.valide === 5, J({ p: n.parziale, v: n.valide }));
    T('e a schermo dice cosa entra a otto', /giornate saltate e frequenza/.test(h.run('coachNoticesHTML()')));
    T('niente avvisi su giornate saltate finche\' il quadro e\' parziale',
      n.items.filter(x => x.kind === 'saltato').length === 0, J(n.items.map(x => x.kind)));
  }

  // ---------- 1bis) Una sola seduta: dice quello che puo', non quello che manca ----------
  {
    const h = H(REPO);
    seed(h, OTTO.slice(0, 1).map(d => [d, 40, 8]));
    const n = JSON.parse(h.run('JSON.stringify(coachNotices())'));
    T('con una seduta sola non ha niente da confrontare', n.ready === false && n.items.length === 0);
    const card = h.run('coachNoticesHTML()');
    T('ma la card elenca cosa sa fare adesso', /Cosa posso fare adesso/.test(card));
    T('e non dice piu\' che il coach e\' spento', !/Il coach si accende/.test(card));
    const prog = h.run('coachProgressionOverview().text');
    T('e la progressione esce comunque, da una seduta sola', /kg/.test(prog), prog.replace(/<[^>]*>/g, ' ').slice(0, 80));
    T('dicendo su cosa si appoggia', /una sola seduta registrata/.test(prog));
    const sk = JSON.parse(h.run('JSON.stringify(coachSkillsNow())'));
    T('cosa sa fare non e\' una promessa: conta i dati veri', sk.sedute === 1 && sk.items.length >= 3, J(sk.items.length));
    T('e tiene fuori quello che richiede piu\' storia',
      !sk.items.join(' ').match(/frequenza/), J(sk.items));
  }

  // ---------- 1quater) Il passo di un esercizio: quello che i dati permettono ----------
  {
    const h = H(REPO);
    // Lat Pulldown presa larga: range 6-8. Sotto il range, dentro, al limite alto.
    const passo = (reps, quante, kg) => {
      const id = h.run('PLAN["Giorno 1"].ex[1][4]');
      OTTO.slice(0, quante).forEach(d => {
        const sets = {}; for (let z = 1; z <= 3; z++) sets['Giorno 1|' + id + '|' + z] = { kg: String(kg), r: String(reps) };
        h.run('localStorage.setItem("fede:' + d + '",' + J(J({ day: 'Giorno 1', sets })) + ')');
      });
      h.run('cur=new Date("2026-01-21T12:00:00");key="fede:2026-01-21";data=norm({day:"Giorno 1"});');
      return JSON.parse(h.run('JSON.stringify(coachNextStep(coachValidSessions(recentRecords(120)),' + J(id) + '))'));
    };
    const dentro = passo(7, 1, 40);
    T('da una seduta sola esce gia\' un passo', !!dentro && dentro.sedute === 1, J(dentro));
    T('dentro il range tiene il carico e aggiunge una ripetizione',
      dentro.kind === 'reps' && dentro.kg === 40 && dentro.next === 8, J(dentro));

    const alto = (() => { const hh = H(REPO); const id = hh.run('PLAN["Giorno 1"].ex[1][4]');
      const sets = {}; for (let z = 1; z <= 3; z++) sets['Giorno 1|' + id + '|' + z] = { kg: '40', r: '8' };
      hh.run('localStorage.setItem("fede:2026-01-02",' + J(J({ day: 'Giorno 1', sets })) + ')');
      hh.run('cur=new Date("2026-01-21T12:00:00");key="fede:2026-01-21";data=norm({day:"Giorno 1"});');
      return JSON.parse(hh.run('JSON.stringify(coachNextStep(coachValidSessions(recentRecords(120)),' + J(id) + '))')); })();
    T('al limite alto del range dice di salire di carico',
      alto.kind === 'carico' && alto.next === 42.5 && !alto.fermo, J(alto));

    const fermo = (() => { const hh = H(REPO); const id = hh.run('PLAN["Giorno 1"].ex[1][4]');
      ['2026-01-02', '2026-01-05', '2026-01-07'].forEach(d => { const sets = {};
        for (let z = 1; z <= 3; z++) sets['Giorno 1|' + id + '|' + z] = { kg: '40', r: '7' };
        hh.run('localStorage.setItem("fede:' + d + '",' + J(J({ day: 'Giorno 1', sets })) + ')'); });
      hh.run('cur=new Date("2026-01-21T12:00:00");key="fede:2026-01-21";data=norm({day:"Giorno 1"});');
      return JSON.parse(hh.run('JSON.stringify(coachNextStep(coachValidSessions(recentRecords(120)),' + J(id) + '))')); })();
    T('tre sedute allo stesso carico battono il range: si sale comunque',
      fermo.kind === 'carico' && fermo.fermo === true, J(fermo));
    T('e il passo resta quello giusto per quel peso', fermo.next === 42.5, String(fermo.next));
  }

  // ---------- 1ter) Il range di ripetizioni e' quello dopo la x ----------
  {
    const h = H(REPO);
    const r = t => JSON.parse(h.run('JSON.stringify(coachRepRange(["x",' + J(t) + ']))'));
    T('"2-3 x 8-12" sono 8-12 ripetizioni, non 2-3 serie', J(r('2-3 x 8-12 \u00b7 RIR 1-2 \u00b7 75-90 sec')) === J({ min: 8, max: 12 }));
    T('"4 x 4-6" sono 4-6', J(r('4 x 4-6 \u00b7 RIR 1-2 \u00b7 180 sec')) === J({ min: 4, max: 6 }));
    T('i secondi di recupero non sono ripetizioni', J(r('3 x 12-20 \u00b7 RIR 1-2 \u00b7 60 sec')) === J({ min: 12, max: 20 }));
    T('un esercizio a tempo non ha un range di ripetizioni', r('4-5 x 5-20 sec \u00b7 tecnica') === null);
    T('e una serie secca nemmeno', r('3 x 8') === null);
  }

  // ---------- 2) I tre filtri ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const base = h.run('coachValidSessions(recentRecords(120)).length');
    T('otto sedute pulite sono otto', base === 8, String(base));

    // giornata vuota
    h.run('localStorage.setItem("fede:2026-01-20",' + J(J({ day: 'Giorno 2', sets: {} })) + ')');
    T('una giornata vuota non conta', h.run('coachValidSessions(recentRecords(120)).length') === base);

    // seduta doppia: esercizi di due giornate nello stesso record
    h.run('localStorage.setItem("fede:2026-01-18",' + J(J({ day: 'Giorno 2',
      sets: { 'Giorno 1|giorno-1__pull-up|1': { kg: '0', r: '5' }, 'Giorno 2|giorno-2__machine-hip-thrust|1': { kg: '40', r: '8' } } })) + ')');
    T('una seduta con esercizi di due giornate non conta', h.run('coachValidSessions(recentRecords(120)).length') === base);

    // valori impossibili: la serie viene scartata, non la seduta
    h.run('localStorage.setItem("fede:2026-01-17",' + J(J({ day: 'Giorno 1',
      sets: { 'Giorno 1|giorno-1__pull-up|1': { kg: '5', r: '55' }, 'Giorno 1|giorno-1__face-pull|1': { kg: '12', r: '10' } } })) + ')');
    const v = JSON.parse(h.run('JSON.stringify(coachValidSessions(recentRecords(120)).filter(function(s){return s.key==="2026-01-17";}))'));
    T('una serie impossibile viene scartata ma la seduta resta', v.length === 1 && v[0].serie === 1 && v[0].scartate === 1, J(v[0] || {}));
    T('55 ripetizioni sono impossibili, 10 no', v[0].scartate === 1);
  }

  // ---------- 3) Lo stallo ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const n = JSON.parse(h.run('JSON.stringify(coachNotices())'));
    const stalli = n.items.filter(x => x.kind === 'stallo');
    T('tre sedute identiche fanno uno stallo', stalli.length > 0);
    T('lo stallo dice il peso e le ripetizioni', /40 kg × 8-8-8/.test(stalli[0].text), stalli[0].text);
    T('e da quali date viene', /gen/.test(stalli[0].why), stalli[0].why);
    T('mai più di tre stalli insieme', stalli.length <= 3, String(stalli.length));
    T('il tapis non va in stallo di carico: è a tempo', !/Tapis/.test(J(n.items)));

    // cambiando il carico lo stallo sparisce
    const h2 = H(REPO);
    seed(h2, OTTO.map((d, i) => [d, i >= 6 ? 42.5 : 40, 8]));
    T('se il carico cambia, niente stallo',
      !JSON.parse(h2.run('JSON.stringify(coachNotices())')).items.some(x => x.kind === 'stallo' && /Lat Pulldown/.test(x.text)));
  }

  // ---------- 4) Quanti avvisi ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const n = JSON.parse(h.run('JSON.stringify(coachNotices())'));
    T('al massimo cinque avvisi a schermo', n.items.length <= 5, n.items.length + ' su ' + n.totale);
    T('più di due giornate saltate diventano un avviso solo',
      n.items.filter(x => x.kind === 'saltato').length <= 1, J(n.items.filter(x => x.kind === 'saltato').map(x => x.text)));
    T('gli avvisi sono ordinati per urgenza', n.items.every((x, i) => i === 0 || n.items[i - 1].urgenza <= x.urgenza));
  }

  // ---------- 5) Il suggerimento di carico ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    h.run('data=norm({day:"Giorno 1"});exIdx=1;');
    T('a serie non chiuse non suggerisce niente', h.run('coachLoadHint("Giorno 1",1,dayPlan("Giorno 1").ex[1])') === '');
    // chiudo tutte le serie dell'esercizio
    h.run('(function(){const e=dayPlan("Giorno 1").ex[1];for(var s=1;s<=e[2];s++)data.done[setKey("Giorno 1",1,e,s)]=true;})();');
    const hint = h.run('coachLoadHint("Giorno 1",1,dayPlan("Giorno 1").ex[1])');
    T('a serie chiuse suggerisce il carico successivo', /42.5 kg/.test(hint), hint.replace(/<[^>]*>/g, ' ').trim());
    T('e dice da quali tre sedute viene', (hint.match(/gen/g) || []).length === 3);
    T('non è rosso: usa l\'accento come il resto', !/red|#f00|var\(--err\)/.test(hint));
    T('sulle macchine pesanti il passo è 5 kg', h.run('coachLoadStep("Hip Abduction Seated",110)') === 5);
    T('altrove è 2,5 kg', h.run('coachLoadStep("Lat Pulldown",40)') === 2.5);
    T('su un esercizio a tempo non suggerisce carichi',
      h.run('coachLoadHint("Giorno 1",6,dayPlan("Giorno 1").ex[6])') === '');
  }

  // ---------- 6) Il bollino ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const prima = h.run('coachUnreadCount()');
    T('il bollino conta gli avvisi non letti', prima > 0, String(prima));
    h.run('var n=coachNotices();coachMarkSeen(n.items.map(function(x){return x.id;}));');
    T('letti una volta, si spegne', h.run('coachUnreadCount()') === 0);
    T('e non si riaccende da solo', h.run('coachUnreadCount()') === 0);
    T('la chiave è solo la lista dei letti, nessun dato di allenamento',
      !/\d{4}-\d{2}-\d{2}/.test(h.store['fede:coachseen'] || ''), h.store['fede:coachseen']);
  }

  // ---------- 7) Non cambia niente da solo ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const prima = J(h.store);
    h.run('coachNotices();coachNoticesHTML();coachUnreadCount();coachLoadHint("Giorno 1",1,dayPlan("Giorno 1").ex[1]);');
    T('leggere il coach non scrive niente', J(h.store) === prima);
    T('il piano non viene toccato', h.run('JSON.stringify(PLAN["Giorno 1"].ex.length)') === '7');
    T('e lo dice a schermo', /non cambio niente da solo/.test(h.run('coachNoticesHTML()')));
  }

  // ---------- 8) Risponde a chi chiede un consiglio ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const consiglio = h.run('coachAdviceReply().text');
    T('a "che consigli mi dai" risponde coi suoi numeri', /kg/.test(consiglio) && /42,5|42\.5/.test(consiglio), consiglio.replace(/<[^>]*>/g, ' ').slice(0, 90));
    T('e dice da dove viene', /tre sedute/.test(consiglio), consiglio.replace(/<[^>]*>/g, ' ').slice(0, 120));
    T('e ripete che non cambia niente da solo', /non cambio niente da solo/.test(consiglio));

    const prog = h.run('coachProgressionOverview().text');
    T('la progressione risponde anche senza un esercizio in contesto', /kg/.test(prog) && /Lat Pulldown/.test(prog));
    T('e spiega la regola, non solo il numero', /limite alto del range/.test(prog));

    const r1 = await h.run('coachHandleMessage("Any recomendation?")');
    T('la domanda in inglese arriva alla risposta giusta', /kg/.test(r1.text), r1.text.replace(/<[^>]*>/g, ' ').slice(0, 80));
    const r2 = await h.run('coachHandleMessage("Progressione")');
    T('"Progressione" da sola non cade piu\' sull\'aiuto generico', /kg/.test(r2.text) && !/Posso aiutarti con/.test(r2.text), r2.text.replace(/<[^>]*>/g, ' ').slice(0, 80));
    const r3 = await h.run('coachHandleMessage("che consigli mi dai")');
    T('e lo stesso in italiano', /kg/.test(r3.text));
  }

  // ---------- 8bis) "Come sono andata oggi" ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const vuoto = h.run('coachTodayReply().text');
    T('senza serie segnate oggi non inventa un resoconto', /non hai ancora segnato/.test(vuoto), vuoto.replace(/<[^>]*>/g, '').slice(0, 70));
    h.run('(function(){const e=dayPlan("Giorno 1").ex[1];for(var s=1;s<=3;s++)data.sets[setKey("Giorno 1",1,e,s)]={kg:"40",r:"8"};})();');
    const pieno = h.run('coachTodayReply().text');
    T('con le serie di oggi dice serie e volume', /3\/20/.test(pieno) && /960 kg/.test(pieno), pieno.replace(/<[^>]*>/g, ' ').slice(0, 90));
    T('e quante ne mancano', /mancano 17/.test(pieno));
    T('e confronta con l\'ultima volta che hai fatto la stessa giornata', /ultima volta/.test(pieno), pieno.replace(/<[^>]*>/g, ' ').slice(0, 160));
    T('e dice cos\'e\' il volume, per non farlo leggere come un voto', /non a dare un voto/.test(pieno));
    const r = await h.run('coachHandleMessage("Come sono andata oggi")');
    T('"Come sono andata oggi" arriva al resoconto, non all\'aiuto generico',
      /960 kg/.test(r.text) && !/Non ho capito/.test(r.text), r.text.replace(/<[^>]*>/g, ' ').slice(0, 80));
    const r2 = await h.run('coachHandleMessage("how did i do today?")');
    T('e lo stesso in inglese', /960 kg/.test(r2.text), r2.text.replace(/<[^>]*>/g, ' ').slice(0, 60));
  }

  // ---------- 9) Con pochi dati risponde, e dice su quanti dati ----------
  {
    const h = H(REPO);
    seed(h, OTTO.slice(0, 4).map(d => [d, 40, 8]));
    const c = h.run('coachAdviceReply().text');
    T('con quattro sedute un consiglio esce', /kg/.test(c), c.replace(/<[^>]*>/g, ' ').slice(0, 90));
    T('e dice su quante sedute sta leggendo', /Sto leggendo 4 sedute/.test(c), c.replace(/<[^>]*>/g, ' ').slice(-140));
    T('e cosa si completa a otto', /si completa a 8/.test(c));
  }

  // ---------- 9bis-skills) "Cosa sai fare" arriva all'elenco, non al generico ----------
  {
    const h = H(REPO);
    seed(h, OTTO.slice(0, 3).map(d => [d, 40, 8]));
    for (const q of ['cosa sai fare', 'cosa mi puoi suggerire', 'what can you do', 'a cosa servi']) {
      h.run('coachPending=null;');
      const r = await h.run('coachHandleMessage(' + J(q) + ')');
      T('"' + q + '" porta all\'elenco di cosa sa fare',
        /Adesso posso|Right now I can/.test(r.text) && !/Questa non la so/.test(r.text),
        (r.text || '').replace(/<[^>]*>/g, ' ').slice(0, 70));
    }
  }

  // ---------- 9pre) Niente storico: non promette numeri che non ha ----------
  {
    const h = H(REPO);
    h.run('cur=new Date("2026-01-21T12:00:00");key="fede:2026-01-21";data=norm({day:"Giorno 1"});');
    const c = h.run('coachAdviceReply().text'), prog = h.run('coachProgressionOverview().text');
    T('senza sedute non inventa un carico', !/\d+ kg \u2192/.test(c), c.replace(/<[^>]*>/g, ' ').slice(0, 90));
    T('ma dice cosa fare per averne', /Appena ne salvi una|salvi una/.test(c), c.replace(/<[^>]*>/g, ' ').slice(0, 120));
    T('e la progressione spiega la regola invece di tacere', /limite alto del range/.test(prog));
    T('tecnica e modifiche al piano le offre comunque',
      /tecnica/.test(h.run('coachHelp()')) && /sostituisci/.test(h.run('coachHelp()')));
  }

  // ---------- 9ter) Le domande vere finiscono nella risposta giusta ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 40, 8]));
    const chiedi = async q => { h.run('coachPending=null;'); const r = await h.run('coachHandleMessage(' + J(q) + ')'); return (r && r.text || '').replace(/<[^>]*>/g, ' '); };

    const casi = [
      ['Quanto devo riposare tra le serie', /recupero va da \d+ a \d+ secondi|secondi di recupero/, 'recupero'],
      ['Quante proteine devo mangiare oggi', /g di proteine.*target della PT/, 'nutrizione'],
      ['Cosa mangio prima di allenarmi', /non distingue pre e post/, 'pasti intorno alla seduta'],
      ['Mi fa male la spalla', /non sono la persona giusta/, 'dolore'],
      ['Sono stanca, mi alleno lo stesso?', /riduci, non salti/, 'stanchezza'],
      ['Devo fare cardio', /cardio ce l’hai già|non c’è cardio/, 'cardio'],
      ['Quante volte a settimana devo allenarmi', /calendario prevede/, 'frequenza'],
      ['Ho saltato due settimane, ricomincio da capo?', /ultima seduta registrata/, 'ripartenza'],
      ['Perché non vedo risultati', /diffida di chi te lo promette/, 'risultati'],
      ['Cosa posso fare a casa senza attrezzi', /senza attrezzi|Casa/, 'casa'],
      ['Quanto dura la seduta', /circa\s+\d+\s+minuti/, 'durata'],
      ['Che differenza c’è tra hip thrust e glute bridge', /Hip Thrust[\s\S]*Glute Bridge/, 'confronto'],
      ['Mi aiuti a dormire meglio', /non la posso rispondere dai tuoi dati/, 'fuori perimetro'],
      ['Posso bere caffè prima', /non la posso rispondere dai tuoi dati/, 'caffeina fuori perimetro'],
    ];
    for (const [q, re, nome] of casi) { const t = await chiedi(q); T('“' + q + '” → ' + nome, re.test(t), t.slice(0, 80)); }

    // niente promesse e niente prescrizioni inventate
    const nutr = await chiedi('Quante proteine devo mangiare oggi');
    T('la nutrizione cita il piano e i target, non numeri propri', /Non invento numeri miei/.test(nutr));
    const ris = await chiedi('Quanto ci metto a vedere i risultati');
    T('sui risultati non promette tempi', !/settiman[ae] (vedrai|avrai)/.test(ris) && /non so dirti quando/i.test(ris));
    const male = await chiedi('Mi fa male il ginocchio');
    T('sul dolore non diagnostica e offre la cosa che sa fare', /fermati/.test(male) && /sostituis/.test(male));

    // quando davvero non sa: tre proposte, non un muro
    const boh = await chiedi('qwerty asdf');
    T('se non capisce propone tre cose che sa fare', /non la so/.test(boh) && (boh.match(/data-mini=/g) || []).length === 0, boh.slice(0, 60));
    const bohHtml = (await h.run('coachHandleMessage("qwerty asdf")')).text;
    T('e sono pulsanti, non una frase da leggere', (bohHtml.match(/data-mini="/g) || []).length === 3, String((bohHtml.match(/data-mini="/g) || []).length));
    const bohTema = (await h.run('coachHandleMessage("boh qualcosa sulle proteine e le calorie")')).text;
    T('le proposte seguono le parole della domanda', /protein/i.test(bohTema), bohTema.replace(/<[^>]*>/g, ' ').slice(0, 90));

    // leggere non scrive
    const prima = J(h.store);
    await chiedi('Quante proteine devo mangiare oggi'); await chiedi('Devo fare cardio');
    T('rispondere non scrive niente sul telefono', J(h.store) === prima);
  }

  // ---------- 9quater) Un numero non credibile viene detto, non usato ----------
  {
    const h = H(REPO);
    seed(h, OTTO.map(d => [d, 12.5, 8]));
    // una virgola persa: 12,5 diventato 125 nell'ultima seduta
    const id = 'Giorno 1|' + JSON.parse(h.run('JSON.stringify(PLAN["Giorno 1"].ex[1][4])')) + '|1';
    const rec = JSON.parse(h.run('localStorage.getItem("fede:2026-01-19")'));
    rec.sets[id] = { kg: '125', r: '8' };
    h.run('localStorage.setItem("fede:2026-01-19",' + J(JSON.stringify(rec)) + ')');

    const sess = h.run('coachValidSessions(recentRecords(120))');
    T('il valore tipico dell’esercizio e’ la mediana', h.run('coachMedianKg(coachValidSessions(recentRecords(120)),"giorno-1__lat-pulldown-presa-larga")') === 12.5,
      String(h.run('coachMedianKg(coachValidSessions(recentRecords(120)),"giorno-1__lat-pulldown-presa-larga")')));
    T('125 contro 12,5 e’ fuori scala', h.run('coachKgSuspect(125,12.5)') === true);
    T('ma 15 contro 12,5 no: non voglio falsi allarmi', h.run('coachKgSuspect(15,12.5)') === false);
    T('e sopra i 200 kg resta sospetto comunque', h.run('coachKgSuspect(250,80)') === true);
    T('senza storico non si inventa un giudizio', h.run('coachKgSuspect(40,0)') === false);

    const n = JSON.parse(h.run('JSON.stringify(coachNotices())'));
    const sosp = n.items.filter(x => x.kind === 'sospetto');
    T('il coach lo segnala', sosp.length === 1, J(n.items.map(x => x.kind)));
    T('dice il valore e quello solito', /125 kg/.test(sosp[0].text) && /12,5 kg/.test(sosp[0].why), sosp[0].why);
    T('e spiega la causa piu’ probabile', /virgola persa/.test(sosp[0].why));
    T('sta in cima a tutto, perche’ falsa il resto', n.items[0].kind === 'sospetto');
    T('e dichiara che lo esclude dai conti', /lo escludo dai conti/.test(sosp[0].why));

    // e davvero non lo usa
    const runs = JSON.parse(h.run('JSON.stringify(coachExerciseRuns(coachValidSessions(recentRecords(120)),"giorno-1__lat-pulldown-presa-larga"))'));
    T('il valore fuori scala non entra nei carichi letti',
      runs.every(r => r.topKg !== 125), J(runs.map(r => r.topKg)));
    T('e non genera un falso suggerimento di carico',
      !/127,5|130 kg/.test(h.run('coachProgressionOverview().text')), h.run('coachProgressionOverview().text').replace(/<[^>]*>/g, ' ').slice(0, 90));
  }

  // ---------- 9bis) La sfera resta attaccata allo schermo ----------
  {
    const css = require('fs').readFileSync(REPO + '/assets/css/app.css', 'utf8');
    const blocchi = css.match(/\.minicoach-fab[^{]*\{[^}]*\}/g) || [];
    const posizioni = blocchi.map(b => (b.match(/position:\s*([a-z]+)/) || [])[1]).filter(Boolean);
    T('la sfera del coach e\' dichiarata fixed', posizioni.indexOf('fixed') > -1, posizioni.join(','));
    T('e nessuna regola successiva la stacca dallo schermo',
      posizioni.every(x => x === 'fixed'), posizioni.join(','));
  }

  // ---------- 10) Niente chiamate esterne ----------
  {
    const src = require('fs').readFileSync(REPO + '/index.html', 'utf8');
    const i = src.indexOf('const COACH_MIN_SESSIONS'), j = src.indexOf('function coachHTML()');
    const blocco = src.slice(i, j);
    T('il coach non fa nessuna chiamata di rete', !/fetch\(|XMLHttpRequest|api\.|https?:\/\//.test(blocco));
  }

  /* I giorni della settimana devono venire dalla settimana vera, non da una
     tabella fissa: con clessidra5 lunedi' e' Giorno 2 e sabato e' Giorno 5. */
  {
    const h9 = H(REPO);
    h9.run('goals={sched:WEEK_PRESETS.clessidra5.sched};');
    const giorno = w => h9.run('coachResolveDay(' + JSON.stringify('sostituisci Hip Thrust ' + w) + ')');
    [['lunedì', 'Giorno 2'], ['martedi', 'Giorno 1'], ['mercoledì', 'Giorno 4'],
     ['venerdì', 'Giorno 3'], ['sabato', 'Giorno 5']].forEach(c => {
      T('clessidra5: ' + c[0] + ' -> ' + c[1], giorno(c[0]) === c[1], giorno(c[0]));
    });
    T('giovedì e domenica sono riposo: nessun giorno indovinato', giorno('giovedì') === null && giorno('domenica') === null);
    T('"giorno 4" resta esplicito', giorno('giorno 4') === 'Giorno 4');
    h9.run('goals={sched:WEEK_PRESETS.clessidra4.sched};');
    T('un altro schema sposta il giorno: mercoledì diventa riposo', giorno('mercoledì') === null);
    T('clessidra4: giovedì -> Giorno 4', giorno('giovedì') === 'Giorno 4');
    T('nessuna settimana impostata: non inventa un giorno', (function () {
      const h10 = H(REPO); h10.run('goals={};');
      return h10.run('coachResolveDay("sostituisci Hip Thrust lunedì")') === null;
    })());
  }

  console.log(fail ? '\n' + fail + ' FAIL' : '\nall pass');
  process.exit(fail ? 1 : 0);
})();
