// La barra dei giorni nella dieta.
// Bug corretto il 2026-12-09: i bottoni mostravano i MENU (che portano il nome
// del giorno che avevano nel piano della PT), ma il tocco portava al giorno di
// CALENDARIO e il bottone acceso seguiva il menu assegnato. Toccando "Mar" si
// finiva su un altro giorno con un altro menu.
const REPO = require('path').resolve(__dirname, '..');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };

const nuovo = () => { const h = H(REPO);
  h.run('profile=getProfile();cur=new Date("2026-12-08T12:00:00");key="fede:2026-12-08";data=norm({day:"Giorno 2"});goals={sched:WEEK_PRESETS.clessidra5.sched};window.__dietSection="today";');
  return h; };

{ const h = nuovo();
  T('l’8 dicembre 2026 e’ un martedì', h.run('cur.getDay()') === 2);

  const html = h.run('nutriHTML()');
  const bottoni = [...html.matchAll(/data-diet-day="(\d)"[^>]*>([^<]{1,4})</g)].map(m => [m[1], m[2]]);
  T('sette bottoni', bottoni.length === 7, JSON.stringify(bottoni));
  T('ordine lunedì → domenica', JSON.stringify(bottoni.map(b => b[0])) === JSON.stringify(['1','2','3','4','5','6','0']), JSON.stringify(bottoni.map(b => b[0])));
  T('ogni bottone porta il nome del SUO giorno di calendario',
    JSON.stringify(bottoni.map(b => b[1])) === JSON.stringify(['Lun','Mar','Mer','Gio','Ven','Sab','Dom']), JSON.stringify(bottoni.map(b => b[1])));

  // Il bottone acceso e' il giorno di oggi, non il menu che gli e' stato dato.
  const acceso = (html.match(/<button class="on" data-diet-day="(\d)"/) || [])[1];
  T('martedì: e’ acceso martedì', acceso === '2', 'acceso=' + acceso);
  const menuDiOggi = h.run('dietMenuForWeekday(2).n');
  T('e il menu di oggi NON e’ quello di lunedì (altrimenti il test non prova nulla)', menuDiOggi !== 'Lunedì', menuDiOggi);
  T('dice da quale giorno viene il menu', html.indexOf('menù di ' + menuDiOggi.toLowerCase()) > -1);
}

{ // Ogni giorno della settimana accende se stesso, qualunque menu gli tocchi.
  const giorni = [['2026-12-07', 1, 'Lun'], ['2026-12-08', 2, 'Mar'], ['2026-12-09', 3, 'Mer'],
                  ['2026-12-10', 4, 'Gio'], ['2026-12-11', 5, 'Ven'], ['2026-12-12', 6, 'Sab'], ['2026-12-13', 0, 'Dom']];
  giorni.forEach(c => {
    const h = H(REPO);
    h.run('profile=getProfile();cur=new Date("' + c[0] + 'T12:00:00");key="fede:' + c[0] + '";data=norm({day:"Giorno 2"});goals={sched:WEEK_PRESETS.clessidra5.sched};window.__dietSection="today";');
    const html = h.run('nutriHTML()');
    const acceso = (html.match(/<button class="on" data-diet-day="(\d)"/) || [])[1];
    T(c[0] + ': si accende il giorno giusto (' + c[2] + ')', acceso === String(c[1]), 'acceso=' + acceso);
  });
}

{ // La settimana: sette giorni veri, non sette menu, e le spunte della loro data.
  const h = nuovo();
  h.run('window.__dietSection="week";');
  const html = h.run('nutriHTML()');
  const nomi = [...html.matchAll(/<b>(Lunedì|Martedì|Mercoledì|Giovedì|Venerdì|Sabato|Domenica)<\/b>/g)].map(m => m[1]);
  T('settimana: sette giorni in ordine di calendario',
    JSON.stringify(nomi) === JSON.stringify(['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica']), JSON.stringify(nomi));
  const apri = [...html.matchAll(/data-diet-day="(\d)">Apri giornata/g)].map(m => m[1]);
  T('settimana: "Apri giornata" punta al giorno di calendario',
    JSON.stringify(apri) === JSON.stringify(['1','2','3','4','5','6','0']), JSON.stringify(apri));

  // La data calcolata per ogni giorno deve cadere nella settimana di 'cur'.
  [1,2,3,4,5,6,0].forEach(w => {
    T('la data del giorno ' + w + ' ha il giorno della settimana giusto', h.run('dietDateOfWeekday(cur,' + w + ').getDay()') === w);
  });
  T('lunedì della settimana dell’8 dicembre e’ il 7', h.run('dietDateOfWeekday(cur,1).getDate()') === 7);
  T('domenica della stessa settimana e’ il 13', h.run('dietDateOfWeekday(cur,0).getDate()') === 13);
}

{ // Allergeni: giorni veri con il menu che gli tocca davvero.
  const h = nuovo();
  h.run('window.__dietSection="allergens";');
  const html = h.run('nutriHTML()');
  const nomi = [...html.matchAll(/<b>(Lunedì|Martedì|Mercoledì|Giovedì|Venerdì|Sabato|Domenica)<\/b>/g)].map(m => m[1]);
  T('allergeni: sette giorni di calendario', nomi.length === 7 && nomi[0] === 'Lunedì' && nomi[6] === 'Domenica', JSON.stringify(nomi));
  const atteso = h.run('DIET_ALLERGENS[dietMenuForWeekday(1).k]');
  T('allergeni di lunedì = quelli del menu assegnato a lunedì', html.indexOf(atteso) > -1);
}

console.log(fail ? '\n' + fail + ' FAIL' : '\nall pass');
process.exit(fail ? 1 : 0);
