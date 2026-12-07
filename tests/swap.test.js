// Sostituzione di un esercizio per la sola seduta di oggi.
// Il piano salvato non deve mai cambiare: la sostituzione vive nel record
// della giornata, quindi domani la scheda torna da sola com'era.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };

const nuovo = () => { const h = H(REPO);
  h.run('profile=getProfile();cur=new Date("2026-01-20T12:00:00");key="fede:2026-01-20";data=norm({day:"Giorno 2"});goals={sched:WEEK_PRESETS.clessidra5.sched};');
  return h; };

{ const h = nuovo();
  const nome0 = h.run('dayPlan("Giorno 2").ex[0][0]');
  T('parte dal piano normale', nome0 === 'Machine Hip Thrust', nome0);

  T('la sostituzione viene accettata', h.run('setExSwap("Giorno 2",0,"Glute Bridge")') === true);
  T('la scheda di oggi mostra il sostituto', h.run('dayPlan("Giorno 2").ex[0][0]') === 'Glute Bridge', h.run('dayPlan("Giorno 2").ex[0][0]'));
  T('il piano salvato NON cambia', h.run('dayPlanRaw("Giorno 2").ex[0][0]') === 'Machine Hip Thrust');
  T('nessun piano personale viene creato', h.run('String(localStorage.getItem("fede:userPlan"))') === 'null');
  T('ricorda l’originale', h.run('exSwapOriginal("Giorno 2",0)') === 'Machine Hip Thrust');

  // L'id del sostituto deve essere suo: i carichi non si mescolano.
  const idNuovo = h.run('exerciseId("Giorno 2",0,dayPlan("Giorno 2").ex[0])');
  T('il sostituto ha un id diverso dall’originale', idNuovo !== 'giorno-2__machine-hip-thrust', idNuovo);

  T('gli altri esercizi restano intatti', h.run('dayPlan("Giorno 2").ex[1][0]') === h.run('dayPlanRaw("Giorno 2").ex[1][0]'));
  T('il numero di esercizi non cambia', h.run('dayPlan("Giorno 2").ex.length') === h.run('dayPlanRaw("Giorno 2").ex.length'));

  T('si torna indietro', h.run('setExSwap("Giorno 2",0,null)') === true && h.run('dayPlan("Giorno 2").ex[0][0]') === 'Machine Hip Thrust');
  T('tornando indietro il record resta pulito', h.run('JSON.stringify(data.exSwap||null)') === 'null');
}

{ // Un altro giorno non viene toccato, e nemmeno la stessa giornata in un'altra data.
  const h = nuovo();
  h.run('setExSwap("Giorno 2",0,"Glute Bridge");');
  T('un altro giorno non e’ toccato', h.run('dayPlan("Giorno 1").ex[0][0]') === h.run('dayPlanRaw("Giorno 1").ex[0][0]'));
  h.run('data=norm({day:"Giorno 2"});'); // nuova giornata, record nuovo
  T('domani la scheda e’ tornata com’era', h.run('dayPlan("Giorno 2").ex[0][0]') === 'Machine Hip Thrust');
}

{ // Un esercizio sconosciuto non rompe nulla.
  const h = nuovo();
  h.run('setExSwap("Giorno 2",0,"Esercizio Inventato XYZ");');
  T('un nome sconosciuto diventa comunque una riga valida', h.run('dayPlan("Giorno 2").ex[0][0]') === 'Esercizio Inventato XYZ');
  T('ha serie e id', h.run('dayPlan("Giorno 2").ex[0][2]') > 0 && /^giorno-2__/.test(h.run('exerciseId("Giorno 2",0,dayPlan("Giorno 2").ex[0])')));
  T('un indice inesistente non fa danni', h.run('setExSwap("Giorno 2",99,"Glute Bridge")') === false);
}

{ // Le proposte mostrate sotto "Esercizio saltato".
  const h = nuovo();
  const html = h.run('swapChoicesHTML("Giorno 2",0,dayPlanRaw("Giorno 2").ex[0])');
  T('propone delle alternative', /data-swapto="/.test(html), html.slice(0, 80));
  T('non propone l’esercizio stesso', html.indexOf('data-swapto="Machine Hip Thrust"') < 0);
  T('dice che vale solo per oggi', /solo per oggi|just for today/.test(html));
  const quante = (html.match(/data-swapto="/g) || []).length;
  T('al massimo tre proposte', quante > 0 && quante <= 3, String(quante));
}

{ // Le alternative devono essere dello stesso distretto: prima proponeva Nuoto
  // al posto di un Pull-up, perche' ordinava solo per "non e' gia' in giornata".
  const h = nuovo();
  const nomi = (day, i) => JSON.parse(h.run('JSON.stringify(swapCandidates(' + JSON.stringify(day) +
    ',dayPlanBase(' + JSON.stringify(day) + ').ex[' + i + ']).map(function(x){return x[0];}))'));
  const g1 = nomi('Giorno 1', 0), g2 = nomi('Giorno 2', 0);
  T('Pull-up -> lavoro di schiena, non Nuoto', g1.length > 0 && g1.indexOf('Nuoto') < 0 && /Pulldown|Row/.test(g1[0]), JSON.stringify(g1));
  T('Machine Hip Thrust -> lavoro di glutei', g2.length > 0 && g2.every(n => /Glute|Thrust|Bridge|Abduction|RDL|Stacco|Iperestensioni/.test(n)), JSON.stringify(g2));
  const tutti = [['Giorno 1', 0], ['Giorno 2', 0], ['Giorno 4', 1], ['Giorno 5', 0]]
    .reduce((a, c) => a.concat(nomi(c[0], c[1])), []);
  T('mai cardio o lavoro a tempo fra le proposte', !tutti.some(n => /Nuoto|Tapis|Vacuum|L-Sit|Frog|Plank/.test(n)), JSON.stringify(tutti));
  T('mai l\u2019esercizio stesso', nomi('Giorno 2', 0).indexOf('Machine Hip Thrust') < 0);
}

console.log(fail ? '\n' + fail + ' FAIL' : '\nall pass');
process.exit(fail ? 1 : 0);
