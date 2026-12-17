// Il tasto 😴 sulla riga del Piano: segnare "non mi sono allenata" senza
// entrare nella giornata. Due cose da garantire: compare solo dove ha senso,
// e non tocca mai una giornata in cui ci sono serie registrate.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };

// 2026-01-21 e' un mercoledi'. Con clessidra5: lun G2, mar G1, mer G4, gio Riposo, ven G3, sab G5, dom Riposo.
const nuovo = () => { const h = H(REPO);
  h.run('profile=getProfile();cur=new Date("2026-01-21T12:00:00");key="fede:2026-01-21";data=norm({day:"Giorno 4"});'
      + 'goals={sched:WEEK_PRESETS.clessidra5.sched};agView="settimana";');
  return h; };

const agenda = (h, righe) => {
  h.run('agenda=[' + righe.map(function (r) {
    return '{d:new Date("' + r.d + 'T12:00:00"),x:' + (r.x === null ? 'null' : JSON.stringify(r.x)) + '}';
  }).join(',') + ']');
  return h.run('agendaHTML()');
};

/* ---- quando compare ---- */
{ const h = nuovo();
  const html = agenda(h, [
    { d: '2026-01-19', x: null },                  // lun, Giorno 2, passato, vuoto
    { d: '2026-01-21', x: { day: 'Giorno 4' } },   // mer, oggi, vuoto
    { d: '2026-01-22', x: null },                  // gio, Riposo
    { d: '2026-01-23', x: null }                   // ven, Giorno 3, futuro
  ]);
  T('c’è sul giorno passato vuoto', /data-skipdate="2026-01-19"/.test(html));
  T('c’è su oggi', /data-skipdate="2026-01-21"/.test(html));
  T('non c’è su una giornata di riposo', !/data-skipdate="2026-01-22"/.test(html));
  T('non c’è su un giorno futuro', !/data-skipdate="2026-01-23"/.test(html));
  T('porta il giorno con sé', /data-skipdate="2026-01-19" data-skipdayname="Giorno 2"/.test(html), (html.match(/data-skipdayname="[^"]*"/g) || []).join());
  T('parte da non premuto', /data-skipdate="2026-01-19"[^>]*data-skipon="0"/.test(html));
  T('ha un’etichetta leggibile', /aria-label="Segna come saltata"/.test(html));
}

/* ---- giornata con serie registrate: niente tasto ---- */
{ const h = nuovo();
  const html = agenda(h, [{ d: '2026-01-19', x: { day: 'Giorno 2', sets: { 'Giorno 2|giorno-2__machine-hip-thrust|1': { kg: '40', r: '10' } } } }]);
  T('niente tasto se ci sono serie registrate', !/data-skipdate="2026-01-19"/.test(html), html.slice(0, 200));
}

/* ---- giornata già saltata: il tasto torna indietro ---- */
{ const h = nuovo();
  const html = agenda(h, [{ d: '2026-01-19', x: { day: 'Giorno 2', skipped: true } }]);
  T('sulla saltata il tasto resta', /data-skipdate="2026-01-19"/.test(html));
  T('ed è acceso', /data-skipdate="2026-01-19"[^>]*data-skipon="1"/.test(html));
  T('con l’etichetta opposta', /aria-label="Non l’ho saltata"/.test(html), (html.match(/aria-label="[^"]*"/g) || []).join());
  T('la riga si vede come saltata', /class="agrow skipped"/.test(html));
}

/* ---- la scrittura e' una sola, stretta e dichiarata ---- */
{ const src = require('fs').readFileSync(REPO + '/index.html', 'utf8');
  const f = src.slice(src.indexOf('function writeDayRecord'), src.indexOf('/* ---- Riorganizzare la settimana'));
  const writes = f.match(/localStorage\.(setItem|removeItem|clear)\([^)]*/g) || [];
  T('scrive una sola volta, e solo su DAYRECKEY', writes.length === 1 && /setItem\(DAYRECKEY/.test(writes[0]), writes.join(' | '));
  T('non tocca una giornata con serie', /if\(rec&&dayHasWork\(rec\)\)return false/.test(f));
  T('non scrive mai sets, done o note', !/rec\.(sets|done|note)\s*=/.test(f));
  T('oggi passa ancora da save\(\)/flushSave\(\)', /save\(\);flushSave\(\)/.test(f));
  T('ricarica la settimana dopo', /loadAgenda\(\)/.test(f));
  T('la riga del Piano ignora il click sul tasto',
    /closest\('\[data-skipdate\]'\)\)return/.test(src));
  // Il tasto dentro la seduta usa [data-skipday] e chiama toggleDaySkipped():
  // il tasto del Piano NON deve portare quell'attributo, o il suo handler
  // sovrascrive il nostro e la giornata saltata diventa quella di oggi.
  const riga = src.slice(src.indexOf('(canSkip?'), src.indexOf('(canSkip?') + 400);
  T('il tasto del Piano non usa data-skipday', !/data-skipday="/.test(riga), riga.slice(0, 160));
  T('il tasto dentro la seduta resta data-skipday', (src.match(/data-skipday="1"/g) || []).length === 2);
}

/* ---- il salto resta quello di sempre: stesso campo del record ---- */
{ const h = nuovo();
  T('daySkipped legge data.skipped', h.run('daySkipped({skipped:true})') === true && h.run('daySkipped({})') === false);
  T('una giornata con serie non è saltabile', h.run('dayHasWork(norm({day:"Giorno 4",sets:{"a|b|1":{kg:"40",r:"10"}},done:{"a|b|1":true}}))') === true);
}

console.log(fail ? '\nFAIL ' + fail : '\nOK');
process.exit(fail ? 1 : 0);
