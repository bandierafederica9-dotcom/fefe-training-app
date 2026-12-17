// Riorganizzare la settimana su com'è andata davvero: le sedute già fatte non
// tornano, i giorni passati non si toccano, e quello che resta si distribuisce
// sui giorni che restano. Senza mai cambiare goals.sched.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };

// clessidra5: lun G2, mar G1, mer G4, gio Riposo, ven G3, sab G5, dom Riposo.
// Settimana del 14 dicembre 2026 (lun) → 20 (dom).
const LUN = '2026-12-14', MAR = '2026-12-15', MER = '2026-12-16', GIO = '2026-12-17',
      VEN = '2026-12-18', SAB = '2026-12-19', DOM = '2026-12-20';
const CON_SERIE = { sets: { 'x|y|1': { kg: '40', r: '10' } }, done: { 'x|y|1': true } };

const setup = (oggi) => { const h = H(REPO);
  h.run('profile=getProfile();cur=new Date("' + oggi + 'T12:00:00");key="fede:' + oggi + '";'
      + 'data=norm({day:canonicalSchedule(WEEK_PRESETS.clessidra5.sched)[cur.getDay()]||"Riposo"});'
      + 'goals={sched:WEEK_PRESETS.clessidra5.sched};');
  return h; };

const piano = (h, giorni) => {
  h.run('agenda=[' + ['2026-12-14','2026-12-15','2026-12-16','2026-12-17','2026-12-18','2026-12-19','2026-12-20']
    .map(function (d) { const x = giorni[d];
      return '{d:new Date("' + d + 'T12:00:00"),x:' + (x ? 'norm(' + JSON.stringify(x) + ')' : 'null') + '}'; })
    .join(',') + ']');
  return JSON.parse(h.run('JSON.stringify(weekReorgPlan())')  || 'null'); };

/* ---- niente da fare ---- */
{ const h = setup(DOM);
  const p = piano(h, { [LUN]: Object.assign({ day: 'Giorno 2' }, CON_SERIE), [MAR]: Object.assign({ day: 'Giorno 1' }, CON_SERIE),
    [MER]: Object.assign({ day: 'Giorno 4' }, CON_SERIE), [VEN]: Object.assign({ day: 'Giorno 3' }, CON_SERIE),
    [SAB]: Object.assign({ day: 'Giorno 5' }, CON_SERIE) });
  T('settimana completata: niente da riorganizzare', p === null);
}

/* ---- il caso di Federica: lun e mer a riposo, oggi è giovedì ---- */
{ const h = setup(GIO);
  const p = piano(h, { [LUN]: { day: 'Giorno 2', skipped: true }, [MAR]: Object.assign({ day: 'Giorno 1' }, CON_SERIE),
    [MER]: { day: 'Giorno 4', skipped: true } });
  T('propone qualcosa', !!p);
  const dove = {}; (p.righe || []).forEach(function (r) { dove[r.key] = r.day; });
  T('non tocca i giorni passati', !dove[LUN] && !dove[MAR] && !dove[MER], JSON.stringify(dove));
  T('Giorno 1, già fatto martedì, non ricompare', Object.values(dove).indexOf('Giorno 1') < 0, JSON.stringify(dove));
  const restano = ['Giorno 2', 'Giorno 3', 'Giorno 4', 'Giorno 5'];
  const messe = Object.values(dove).filter(function (d) { return d !== 'Riposo'; });
  T('rimette in gioco le quattro sedute che mancano', messe.length + (p.fuori || []).length === restano.length,
    JSON.stringify(messe) + ' fuori:' + JSON.stringify(p.fuori));
  T('usa venerdì e sabato, che erano già allenamento', !!dove[VEN] && !!dove[SAB]);
  T('oggi (giovedì) è un riposo: lo usa solo per non perdere una seduta', !!dove[GIO] && p.usaRiposo === true, JSON.stringify(dove));
  T('non usa due riposi', !(dove[GIO] && dove[GIO] !== 'Riposo' && dove[DOM] && dove[DOM] !== 'Riposo'), JSON.stringify(dove));
  T('qualcosa resta fuori e viene detto', (p.fuori || []).length > 0, JSON.stringify(p.fuori));
  T('il primo a restare fuori è il Giorno 5, il leggero', (p.fuori || [])[0] === 'Giorno 5', JSON.stringify(p.fuori));
}

/* ---- due giorni di glutei non finiscono attaccati ---- */
{ const h = setup(GIO);
  const p = piano(h, { [LUN]: { day: 'Giorno 2', skipped: true }, [MAR]: { day: 'Giorno 1', skipped: true },
    [MER]: { day: 'Giorno 4', skipped: true } });
  const seq = (p.righe || []).filter(function (r) { return r.day !== 'Riposo'; });
  let attaccati = false;
  for (let i = 1; i < seq.length; i++) {
    const g = (d) => h.run('isGluteDay(' + JSON.stringify(d) + ')');
    if (g(seq[i].day) && g(seq[i - 1].day) && h.run('reorgDayDiff("' + seq[i - 1].key + '","' + seq[i].key + '")') === 1) attaccati = true;
  }
  T('mai due giornate di glutei in giorni consecutivi', !attaccati, seq.map(function (r) { return r.key + '=' + r.day; }).join(' '));
}

/* ---- quando restano solo due riposi, non si allena quattro giorni di fila ---- */
{ const h = setup(GIO);
  // mar G1, ven G3 e sab G5 fatti; lun G2 e mer G4 saltati. Restano solo gio e dom, due riposi.
  const p = piano(h, { [LUN]: { day: 'Giorno 2', skipped: true }, [MAR]: Object.assign({ day: 'Giorno 1' }, CON_SERIE),
    [MER]: { day: 'Giorno 4', skipped: true }, [VEN]: Object.assign({ day: 'Giorno 3' }, CON_SERIE),
    [SAB]: Object.assign({ day: 'Giorno 5' }, CON_SERIE) });
  const messe = (p.righe || []).filter(function (r) { return r.day !== 'Riposo'; }).map(function (r) { return r.day; });
  T('usa un solo riposo, non tutti e due', messe.length === 1, JSON.stringify(messe));
  T('tiene la giornata di glutei pesanti', messe[0] === 'Giorno 2', JSON.stringify(messe));
  T('e dice che l’altra resta fuori', (p.fuori || []).join() === 'Giorno 4', JSON.stringify(p.fuori));
}

/* ---- un giorno con serie registrate è intoccabile ---- */
{ const h = setup(VEN);
  const p = piano(h, { [LUN]: { day: 'Giorno 2', skipped: true }, [SAB]: Object.assign({ day: 'Giorno 5' }, CON_SERIE) });
  const dove = {}; (p.righe || []).forEach(function (r) { dove[r.key] = r.day; });
  T('non riprogramma un giorno dove hai già lavorato', !dove[SAB], JSON.stringify(dove));
  T('e non ripropone quella seduta', Object.values(dove).indexOf('Giorno 5') < 0, JSON.stringify(dove));
}

/* ---- lo schema settimanale non si tocca mai ---- */
{ const h = setup(GIO);
  piano(h, { [LUN]: { day: 'Giorno 2', skipped: true } });
  const prima = h.run('JSON.stringify(goals.sched)');
  h.run('weekReorgPlan()');
  T('weekReorgPlan non cambia goals.sched', h.run('JSON.stringify(goals.sched)') === prima);
  const src = require('fs').readFileSync(REPO + '/index.html', 'utf8');
  const f = src.slice(src.indexOf('function weekReorgPlan'), src.indexOf('function weekReorgHTML'));
  T('né weekReorgPlan né applyWeekReorg scrivono goals', !/goals\.sched\s*=|saveGoals\(/.test(f));
  T('applyWeekReorg scrive solo tramite writeDayRecord o data', !/localStorage\.(setItem|removeItem)/.test(f));
  T('non tocca una giornata con serie', /!dayHasWork\(data\)/.test(f));
}

/* ---- la scheda ---- */
{ const h = setup(GIO);
  piano(h, { [LUN]: { day: 'Giorno 2', skipped: true }, [MER]: { day: 'Giorno 4', skipped: true } });
  const html = h.run('weekReorgHTML()');
  T('la scheda compare', /data-reorg="1"/.test(html));
  T('spiega su cosa si basa', /gi\u00e0 fatto/.test(html) && /riposo/i.test(html), html.slice(0, 220));
  T('si può rifiutare', /data-reorgoff="1"/.test(html));
  h.run('__reorgOff=true');
  T('e se rifiuti sparisce', h.run('weekReorgHTML()') === '');
}

console.log(fail ? '\nFAIL ' + fail : '\nOK');
process.exit(fail ? 1 : 0);
