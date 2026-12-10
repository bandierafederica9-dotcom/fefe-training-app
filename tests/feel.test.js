// Feedback di fine seduta (le faccine) e il riepilogo che ne nasce in Progressi.
// Due cose vanno garantite: il tocco si salva nel record del giorno, e il
// riepilogo non inventa niente quando i dati sono pochi.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };

const nuovo = () => { const h = H(REPO);
  h.run('profile=getProfile();cur=new Date("2026-01-20T12:00:00");key="fede:2026-01-20";data=norm({day:"Giorno 2"});goals={sched:WEEK_PRESETS.clessidra5.sched};');
  return h; };

/* ---- la scala ---- */
{ const h = nuovo();
  T('cinque faccine', h.run('FEEL_SCALE.length') === 5);
  T('valori 1..5 in ordine', h.run('FEEL_SCALE.map(x=>x.v).join(",")') === '1,2,3,4,5');
  T('ogni faccina ha emoji e due lingue', h.run('FEEL_SCALE.every(x=>x.e&&x.it&&x.en)') === true);
  T('sei motivi', h.run('FEEL_REASONS.length') === 6);
  T('i motivi hanno chiavi uniche', h.run('new Set(FEEL_REASONS.map(x=>x.k)).size') === 6);
}

/* ---- il tocco ---- */
{ const h = nuovo();
  T('all’inizio nessun feedback', h.run('String(feelOf(data))') === 'null');
  T('il tocco viene accettato', h.run('setFeel(2)') === true);
  T('si salva nel record', h.run('data.feel.v') === 2);
  T('registra quando', h.run('typeof data.feel.at') === 'string' && h.run('data.feel.at.length') > 10);
  T('feelOf lo rilegge', h.run('feelOf(data).v') === 2);
  T('non crea chiavi globali', h.run('String(localStorage.getItem("fede:feel"))') === 'null');

  T('ritoccare la stessa faccina la toglie', h.run('setFeel(2)') === true && h.run('String(data.feel)') === 'undefined');
  h.run('setFeel(5)');
  T('un’altra faccina sostituisce', h.run('data.feel.v') === 5);
  T('sopra il 3 nessun motivo', h.run('JSON.stringify(data.feel.why)') === '[]');
}

/* ---- i motivi, solo quando è andata male ---- */
{ const h = nuovo();
  h.run('setFeel(1)');
  T('il motivo si aggiunge', h.run('toggleFeelReason("stanca")') === true && h.run('data.feel.why.join(",")') === 'stanca');
  h.run('toggleFeelReason("ciclo")');
  T('più motivi insieme', h.run('data.feel.why.length') === 2);
  T('ritoccarlo lo toglie', h.run('toggleFeelReason("stanca")') === true && h.run('data.feel.why.join(",")') === 'ciclo');
  h.run('setFeel(4)');
  T('passando a una faccina alta i motivi si azzerano', h.run('JSON.stringify(data.feel.why)') === '[]');
}

/* ---- la card nella seduta ---- */
{ const h = nuovo();
  const vuota = h.run('feelCardHTML()');
  T('la card c’è', /feel-card/.test(vuota));
  T('cinque bottoni', (vuota.match(/data-feel="/g) || []).length === 5);
  T('senza tocco niente motivi', !/data-feelwhy/.test(vuota));
  h.run('setFeel(1)');
  const bassa = h.run('feelCardHTML()');
  T('sotto il 3 appaiono i motivi', (bassa.match(/data-feelwhy/g) || []).length === 6);
  T('mostra la percentuale di serie chiuse', /0\/\d+ serie \(0%\)/.test(bassa), bassa.match(/\d+\/\d+ serie[^<]*/) || '');
  h.run('setFeel(4)');
  T('sopra il 3 i motivi spariscono', !/data-feelwhy/.test(h.run('feelCardHTML()')));
  T('la card è nella schermata della seduta', /feel-card/.test(h.run('workoutHTML()')));
}

/* ---- il riepilogo in Progressi ---- */
const conStorico = (righe) => { const h = nuovo();
  h.run('(function(){var ks=[];for(var i=0;i<localStorage.length;i++)ks.push(localStorage.key(i));ks.forEach(function(k){if(/^fede:\\d{4}-/.test(k))localStorage.removeItem(k);});})()');
  righe.forEach(function (r) {
    h.run('localStorage.setItem("fede:' + r.d + '",JSON.stringify(' + JSON.stringify({ day: r.day, feel: { v: r.v, at: r.d + 'T18:00:00.000Z', why: r.why || [] } }) + '))');
  });
  return h; };

{ const h = conStorico([]);
  T('senza nessun feedback il riepilogo non compare', h.run('feelReportHTML()') === '');
  T('e il report è vuoto', h.run('feelReport(recentRecords(400)).n') === 0);
}

{ const h = conStorico([{ d: '2026-01-05', day: 'Giorno 2', v: 2 }, { d: '2026-01-07', day: 'Giorno 4', v: 4 }]);
  const html = h.run('feelReportHTML()');
  T('con due sedute dice che sono poche', /<b>2<\/b>/.test(html) && !/feel-avg/.test(html), html.slice(0, 160));
  T('non mostra ancora una media', !/feel-avg/.test(html));
}

{ const h = conStorico([
    { d: '2026-01-05', day: 'Giorno 4', v: 1, why: ['stanca'] },
    { d: '2026-01-07', day: 'Giorno 4', v: 2, why: ['stanca', 'tempo'] },
    { d: '2026-01-09', day: 'Giorno 1', v: 4 },
    { d: '2026-01-12', day: 'Giorno 1', v: 5 },
    { d: '2026-01-14', day: 'Giorno 2', v: 3 }
  ]);
  const rep = h.run('JSON.stringify(feelReport(recentRecords(400)))');
  const r = JSON.parse(rep);
  T('conta tutte le sedute segnate', r.n === 5, rep);
  T('la media è giusta', r.avg === 3, String(r.avg));
  T('media per Giorno 4', r.byDay['Giorno 4'].avg === 1.5, String(r.byDay['Giorno 4'] && r.byDay['Giorno 4'].avg));
  T('media per Giorno 1', r.byDay['Giorno 1'].avg === 4.5);
  T('conta le volte per giornata', r.byDay['Giorno 4'].n === 2 && r.byDay['Giorno 2'].n === 1);
  T('somma i motivi', r.reasons.stanca === 2 && r.reasons.tempo === 1);

  const html = h.run('feelReportHTML()');
  T('mostra la media', /feel-avg/.test(html) && /<b>3<\/b>/.test(html));
  T('mostra le giornate', /feel-days/.test(html));
  T('la giornata peggiore viene prima', html.indexOf('Giorno 4') < html.indexOf('Giorno 1'));
  T('le giornate con una sola seduta restano fuori', !/feel-day"><span>Giorno 2/.test(html));
  T('segnala la giornata che pesa', /Giorno 4.{0,80}pesa/.test(html.replace(/<[^>]+>/g, '')), html.replace(/<[^>]+>/g, '').slice(0, 300));
  T('mostra i motivi più frequenti', /Ero stanca · 2/.test(html), html);
  T('dichiara che conta solo le sedute segnate', /Niente stime/.test(html));
  T('niente confronto di completamento se non c’è differenza', !/pigrizia/.test(html));
}

/* ---- il riepilogo è agganciato alla schermata Progressi ---- */
{ const src = require('fs').readFileSync(REPO + '/index.html', 'utf8');
  const t = src.slice(src.indexOf('function trendHTML()'), src.indexOf('function asymmetryReport'));
  T('trendHTML chiama il riepilogo', /h\+=feelReportHTML\(\);/.test(t));
}

/* ---- un record senza feedback non va contato ---- */
{ const h = nuovo();
  h.run('(function(){var ks=[];for(var i=0;i<localStorage.length;i++)ks.push(localStorage.key(i));ks.forEach(function(k){if(/^fede:\\d{4}-/.test(k))localStorage.removeItem(k);});})()');
  h.run('localStorage.setItem("fede:2026-01-05",JSON.stringify({day:"Giorno 1"}))');
  h.run('localStorage.setItem("fede:2026-01-06",JSON.stringify({day:"Giorno 1",feel:{v:0}}))');
  h.run('localStorage.setItem("fede:2026-01-07",JSON.stringify({day:"Giorno 1",feel:{v:3,at:"x"}}))');
  T('solo i feedback veri contano', h.run('feelReport(recentRecords(400)).n') === 1);
}

console.log(fail ? '\nFAIL ' + fail : '\nOK');
process.exit(fail ? 1 : 0);
