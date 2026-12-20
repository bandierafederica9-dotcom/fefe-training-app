// L'avviso "sali di peso" e l'elenco degli esercizi su cui l'app non può dire niente.
// Due regole: l'avviso non compare a tempo ma sui numeri, e non ripete se stesso.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };

// Machine Hip Thrust, Giorno 2, indice 0: 4 x 5-8. Chiuderlo a 8 su tutte e quattro
// le serie allo stesso carico, per tre sedute, è la condizione di "pronta".
const sedute = (h, righe) => righe.forEach(function (r) {
  const sets = {};
  for (let s = 1; s <= 4; s++) sets['Giorno 2|giorno-2__machine-hip-thrust|' + s] = { kg: String(r.kg), r: String(r.reps) };
  h.run('localStorage.setItem("fede:' + r.d + '",JSON.stringify(' + JSON.stringify({ day: 'Giorno 2', sets: sets }) + '))');
});

const nuovo = () => { const h = H(REPO);
  h.run('profile=getProfile();cur=new Date("2026-02-02T12:00:00");key="fede:2026-02-02";data=norm({day:"Giorno 2"});'
      + 'goals={sched:WEEK_PRESETS.clessidra5.sched};');
  return h; };

/* ---- senza dati non compare ---- */
{ const h = nuovo();
  T('nessun dato, nessun avviso', h.run('progressPopupHTML()') === '');
  T('e nessun elenco', h.run('progressNoLoadHTML()') === '');
}

/* ---- due sedute non bastano ---- */
{ const h = nuovo();
  sedute(h, [{ d: '2026-01-12', kg: 60, reps: 8 }, { d: '2026-01-19', kg: 60, reps: 8 }]);
  T('con due sedute non si pronuncia', h.run('progressPopupHTML()') === '');
}

/* ---- tre sedute chiuse in cima al range: l'avviso parte ---- */
{ const h = nuovo();
  sedute(h, [{ d: '2026-01-12', kg: 60, reps: 8 }, { d: '2026-01-19', kg: 60, reps: 8 }, { d: '2026-01-26', kg: 60, reps: 8 }]);
  const d = JSON.parse(h.run('JSON.stringify(progressPopupData())') || 'null');
  T('riconosce che è pronta', !!d && d.pronte.length >= 1, JSON.stringify(d && d.pronte));
  T('nomina l’esercizio giusto', !!d && d.pronte.some(function (x) { return x.nome === 'Machine Hip Thrust'; }));
  T('propone 62,5 kg da 60', !!d && d.pronte[0].next === 62.5, String(d && d.pronte[0].next));
  const html = h.run('progressPopupHTML()');
  T('l’avviso compare', /pop-wrap/.test(html));
  T('conta le sedute fatte', /Hai chiuso 3 sedute/.test(html), html.slice(0, 200));
  T('mostra il carico nuovo', /60 → <b>62,5 kg<\/b>/.test(html), html);
  T('ha il tasto per accettare', /data-popok="/.test(html));
  T('e quello per rimandare', /data-poplater="1"/.test(html));
  T('è dentro la seduta, non solo in Home', /pop-wrap/.test(h.run('workoutHTML()')));

  // "Ok, ci provo": non lo ripete
  const sig = h.run('progressPopupSignature(progressionCandidates().filter(function(x){return x.pronta;}))');
  h.run('progressPopupMark(' + JSON.stringify(sig) + ')');
  T('accettato una volta, non torna', h.run('progressPopupHTML()') === '');
  T('la firma è salvata sotto la sua chiave', h.run('String(localStorage.getItem(PROGRESS_POPUP_KEY))') === sig);

  // appena sali, tace: il carico nuovo non è ancora stabile, non c'è niente da dire
  sedute(h, [{ d: '2026-02-02', kg: 62.5, reps: 8 }]);
  T('subito dopo l’aumento non insiste', h.run('progressPopupHTML()') === '');
  // ma quando il carico nuovo si assesta e chiudi di nuovo il range, torna
  sedute(h, [{ d: '2026-02-09', kg: 62.5, reps: 8 }, { d: '2026-02-16', kg: 62.5, reps: 8 }]);
  const html2 = h.run('progressPopupHTML()');
  T('al giro dopo torna, col carico nuovo', /62,5 → <b>65 kg<\/b>/.test(html2), html2.slice(0, 300));
  T('e la firma è diversa da quella accettata', !new RegExp('data-popok="' + sig.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"').test(html2));
}

/* ---- "più tardi" vale per la sessione, non per sempre ---- */
{ const h = nuovo();
  sedute(h, [{ d: '2026-01-12', kg: 60, reps: 8 }, { d: '2026-01-19', kg: 60, reps: 8 }, { d: '2026-01-26', kg: 60, reps: 8 }]);
  T('prima c’è', h.run('progressPopupHTML()') !== '');
  h.run('__progressPopupOff=true');
  T('dopo "più tardi" sparisce', h.run('progressPopupHTML()') === '');
  T('ma non scrive niente', h.run('String(localStorage.getItem(PROGRESS_POPUP_KEY))') === 'null');
}

/* ---- chi sta in fondo al range non viene disturbata ---- */
{ const h = nuovo();
  sedute(h, [{ d: '2026-01-12', kg: 60, reps: 5 }, { d: '2026-01-19', kg: 60, reps: 6 }, { d: '2026-01-26', kg: 60, reps: 6 }]);
  T('se non chiudi il range, nessun avviso', h.run('progressPopupHTML()') === '');
}

/* ---- gli esercizi senza carico scritto ---- */
{ const h = nuovo();
  ['2026-01-12', '2026-01-19'].forEach(function (d) {
    const sets = {};
    for (let s = 1; s <= 4; s++) sets['Giorno 2|giorno-2__machine-hip-thrust|' + s] = { kg: '', r: '8' };
    h.run('localStorage.setItem("fede:' + d + '",JSON.stringify(' + JSON.stringify({ day: 'Giorno 2', sets: sets }) + '))');
  });
  const lista = JSON.parse(h.run('JSON.stringify(progressNoLoadList())'));
  T('elenca l’esercizio fatto senza kg', lista.some(function (x) { return x.nome === 'Machine Hip Thrust'; }), JSON.stringify(lista));
  T('dice quante volte', (lista.filter(function (x) { return x.nome === 'Machine Hip Thrust'; })[0] || {}).sedute === 2);
  const html = h.run('progressNoLoadHTML()');
  T('spiega il perché, non dice solo che manca', /non hai scritto i kg/.test(html), html.slice(0, 220));
  T('non si confonde con l’avviso', h.run('progressPopupHTML()') === '');
}

/* ---- un esercizio con i kg non finisce fra quelli senza ---- */
{ const h = nuovo();
  sedute(h, [{ d: '2026-01-12', kg: 60, reps: 8 }, { d: '2026-01-19', kg: 60, reps: 8 }]);
  const lista = JSON.parse(h.run('JSON.stringify(progressNoLoadList())'));
  T('chi ha i carichi resta fuori', !lista.some(function (x) { return x.nome === 'Machine Hip Thrust'; }), JSON.stringify(lista));
}

console.log(fail ? '\nFAIL ' + fail : '\nOK');
process.exit(fail ? 1 : 0);
