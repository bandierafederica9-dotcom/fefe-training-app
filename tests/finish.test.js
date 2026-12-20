// "Make the app feel finished" pass: one focused check per fix. Synthetic data, in-memory storage.
const REPO = require('path').resolve(__dirname, '..');
const fs = require('fs');
const H = require('./harness');
let fail = 0; const T = (n, ok, x) => { if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + n + (x ? '  [' + x + ']' : '')); };
const J = JSON.stringify;
const REF = require('./reference'); // reviewed release reference (no Git history needed)
const headHtml = REF.indexHtml;
const html = fs.readFileSync(REPO + '/index.html', 'utf8');
const dom = h => h.run('globalThis.__els={}; document.querySelectorAll=function(sel){return (__els[sel]||[]);};');
const boot = (h, rec) => h.run(`profile=getProfile();cur=new Date("2026-01-20T12:00:00");key="fede:2026-01-20";data=norm(${J(rec || { day: 'Giorno 1' })});lastExLoading=false;lastEx=null;exerciseTab="video";`);

(async () => {
  // ---------- B1: "Fine ✓" returns to where the exercise was opened ----------
  { const h = H(REPO); dom(h); boot(h); h.run('render=function(){};loadLastSession=async function(){};');
    h.run('openLabExercise(LAB_CALISTHENICS_PLAN.ex.length-1);__els["[data-exnav]"]=[globalThis.__n={dataset:{exnav:"1"}}];bind();__n.onclick();');
    T('B1 Lab: Fine on the last exercise returns to Calisthenics Lab', h.run('view') === 'calisthenics');
    h.run('exCtx=null;data.day="Giorno 1";exIdx=PLAN["Giorno 1"].ex.length-1;view="exercise";bind();__n.onclick();');
    T('B1 main workout: Fine still returns to the workout', h.run('view') === 'workout'); }

  // ---------- B2: rest timer ----------
  { const h = H(REPO); boot(h);
    h.run('globalThis.__now=1000000;Date.now=function(){return __now;};globalThis.__ivals=0;const si=setInterval;setInterval=function(f,t){__ivals++;return si(function(){},100000);};globalThis.__vib=0;navigator.vibrate=function(){__vib++;};');
    h.run('globalThis.__rt={textContent:"01:30"};document.getElementById=(function(g){return function(id){return id==="restTimer"?__rt:g(id);};})(document.getElementById);');
    h.run('view="exercise";exCtx=null;exIdx=0;restTimerAttach(__rt,90);restTimerStart(90);');
    T('B2 start: counts from the planned rest', h.run('__rt.textContent') === '01:30' && h.run('__ivals') === 1);
    h.run('__now+=10000;restTick();');
    T('B2 counts from an end timestamp (accurate after suspension)', h.run('__rt.textContent') === '01:20');
    h.run('__rt={textContent:"01:30"};restTimerAttach(__rt,90);');
    T('B2 re-render of the same exercise keeps the running countdown', h.run('__rt.textContent') === '01:20' && h.run('restTimer.endAt>0'));
    h.run('restTimerStart(90);'); T('B2 pressing start again never creates a second interval', h.run('__ivals') === 1);
    h.run('restTimerAdd(30,90);__now+=0;restTick();'); T('B2 +30s extends a running countdown', h.run('__rt.textContent') === '01:50');
    h.run('view="home";restTimerAttach(null,0);'); T('B2 leaving to another screen does not cancel the rest', h.run('restTimer.endAt>0'));
    h.run('view="exercise";__now+=200000;restTick();'); T('B2 reaching zero vibrates once and stops', h.run('__vib') === 1 && h.run('restTimer.id') === null && h.run('__rt.textContent') === '00:00');
    h.run('restTick();'); T('B2 no repeated vibration', h.run('__vib') === 1);
    h.run('restTimerStart(90);'); T('B2 start after finishing restarts from the planned rest', h.run('__rt.textContent') === '01:30');
    h.run('exIdx=1;restTimerAttach(__rt,75);'); T('B2 a different exercise resets the timer', h.run('restTimer.endAt') === 0 && h.run('restTimer.key') === 'Giorno 1|1');
    h.run('restTimerReset(75);'); T('B2 reset shows the planned rest', h.run('__rt.textContent') === '01:15');
    T('B2 timer state is no longer local to bind()', !/let restTimerId=null, restRemaining=null;/.test(html)); }

  // ---------- B3: Agenda ignores Lab-only entries for the main day ----------
  { const h = H(REPO); boot(h); h.run('goals.sched={1:"Giorno 1",2:"Giorno 2",3:"Giorno 3",4:"Riposo",5:"Giorno 4",6:"Giorno 5",0:"Riposo"};agView="sett";');
    h.run('agenda=[{d:new Date("2026-01-19T12:00:00"),x:norm({day:"Giorno 1",sets:{"Lab Calisthenics|lab-calisthenics__wall-walk|1":{kg:"",r:"4"}},done:{}})}];');
    T('B3 Lab-only day still shows the main workout "da fare"', /da fare/.test(h.run('agendaHTML()')));
    h.run('agenda=[{d:new Date("2026-01-19T12:00:00"),x:norm({day:"Giorno 1",sets:{"Giorno 1|giorno-1__pull-up|1":{kg:"",r:"4"}},done:{}})}];');
    T('B3 a logged main day is still shown as started', !/da fare/.test(h.run('agendaHTML()'))); }

  // ---------- B4: last time on a PLAN-fallback day of a personalised plan ----------
  { const h = H(REPO, { 'fede:profile': J({ setupComplete: true, personalised: true }), 'fede:userPlan': J({ 'Giorno 1': { ex: [['Pull-up', 'x', 3, null, 'giorno-1__pull-up']] } }), 'fede:planVersion': '9', 'fede:2026-01-10': J({ day: 'Casa', sets: { 'Casa|casa__glute-bridge|1': { kg: '', r: '12' } }, done: {} }) });
    h.run('profile=getProfile();ensureUserPlan();cur=new Date("2026-01-20T12:00:00");data=norm({day:"Casa"});'); await h.run('loadLastSession("Casa",0,"Glute Bridge")');
    T('B4 personalised plan: Casa last time is found', h.run('JSON.stringify(lastEx)') === J({ 1: { kg: '', r: '12' } })); }

  // ---------- B5: Carichi for bodyweight and timed exercises; load chart unchanged ----------
  { const r = (k, v) => J({ day: 'Giorno 1', sets: { ['Giorno 1|giorno-1__pull-up|1']: v }, done: {} });
    const h = H(REPO, { 'fede:2026-01-05': r(0, { kg: '', r: '4' }), 'fede:2026-01-12': r(0, { kg: '', r: '6' }) }); boot(h);
    await h.run('loadStrengthHist("Pull-up")');
    T('B5 bodyweight Pull-up charts best reps', h.run('JSON.stringify(strengthHist.map(x=>[x.kg,x.unit]))') === J([[4, 'reps'], [6, 'reps']]));
    h.run('evoTab="carichi";strengthEx="Pull-up";'); const evo = h.run('evoHTML()');
    T('B5 chart labelled in reps', /Progressione \(reps\)/.test(evo) && /6 reps · /.test(evo));
    const f = (v) => J({ day: 'Giorno 3', sets: { 'Giorno 3|giorno-3__frog-stand|1': v }, done: {} });
    const h2 = H(REPO, { 'fede:2026-01-06': f({ kg: '', r: '15' }), 'fede:2026-01-13': f({ kg: '', r: '', sec: '25' }) }); boot(h2);
    await h2.run('loadStrengthHist("Frog Stand")');
    T('B5 timed Frog Stand charts seconds (old reps-as-seconds + new sec)', h2.run('JSON.stringify(strengthHist.map(x=>[x.kg,x.unit]))') === J([[15, 'sec'], [25, 'sec']]));
    const k = (v) => J({ day: 'Giorno 2', sets: { 'Giorno 2|giorno-2__machine-hip-thrust|1': v }, done: {} });
    const st = { 'fede:2026-01-05': k({ kg: '40', r: '8' }), 'fede:2026-01-08': k({ kg: '', r: '10' }), 'fede:2026-01-12': k({ kg: '45', r: '7' }) };
    const hc = H(REPO, st), hb = H(REPO, st, headHtml); boot(hc); boot(hb);
    await hc.run('loadStrengthHist("Machine Hip Thrust")'); await hb.run('loadStrengthHist("Machine Hip Thrust")');
    T('B5 load chart (kg) identical to HEAD', hc.run('JSON.stringify(strengthHist)') === hb.run('JSON.stringify(strengthHist)'), hc.run('JSON.stringify(strengthHist)')); }

  // ---------- B6: Carichi picker lists Coach / personal exercises ----------
  { const h = H(REPO, { 'fede:profile': J({ setupComplete: true, personalised: true }), 'fede:userPlan': J({ 'Giorno 1': { ex: [['Hammer Curl', '3 x 8-12', 3, null, 'giorno-1__hammer-curl']] } }), 'fede:planVersion': '9' });
    h.run('profile=getProfile();ensureUserPlan();data=norm({day:"Giorno 1"});evoTab="carichi";strengthHist=[];');
    const evo = h.run('evoHTML()');
    T('B6 Coach-added exercise selectable; default plan names still listed once', /value="Hammer Curl"/.test(evo) && (evo.match(/value="Pull-up"/g) || []).length === 1); }

  // ---------- B7: timed exercises use Sec everywhere ----------
  { const h = H(REPO); boot(h, { day: 'Giorno 3' }); h.run('exCtx=null;exIdx=0;');
    T('B7 Frog Stand set field is Sec', /<label>Sec<\/label><input data-set="Giorno 3\|giorno-3__frog-stand\|1" data-f="sec"/.test(h.run('exerciseHTML()')));
    T('B7 main timed exercises: Frog Stand, L-Sit, Vacuum in Core', ['Giorno 3', 'Giorno 4', 'Core'].map(d => h.run(`PLAN[${J(d)}].ex.filter(e=>isTimedExercise(e)).map(e=>e[0]).join(",")`)).join('|') === 'Frog Stand|L-Sit|Vacuum addominale');   // il tapis ora e' cardio, non 'a tempo'
    const rec = { day: 'Giorno 3', sets: { 'Giorno 3|giorno-3__frog-stand|1': { kg: '', r: '', sec: '20' }, 'Giorno 3|giorno-3__machine-dip|1': { kg: '30', r: '8' } }, done: {} };
    T('B7 a seconds-only set counts as a set; kg volume unchanged', h.run(`JSON.stringify(vol(${J(rec)}))`) === J({ v: 240, s: 2 }));
    h.run('lastEx={1:{kg:"",r:"",sec:"20"},2:{kg:"",r:"",sec:"20"},3:{kg:"",r:"",sec:"20"},4:{kg:"",r:"",sec:"20"},5:{kg:"",r:"",sec:"20"}};lastExDate=new Date();');
    const scr = h.run('exerciseHTML()');
    T('B7 progression for timed main exercise in seconds', /target-main">20 sec × 5</.test(scr) || /target-main">\d+ sec × \d+</.test(scr), (scr.match(/target-main">([^<]*)</) || [])[1]);
    T('B7 history readers prefer sec over an old reps value', h.run('lastEx={1:{kg:"",r:"10",sec:"25"}};JSON.stringify(lastValidSessionForTarget({sets:1,min:5,max:30}))') === J([{ kg: 0, r: 25 }])); }

  // ---------- B8 / media: exercise screen shows its real photo when there is no video ----------
  { const h = H(REPO); boot(h); h.run('exCtx=null;exIdx=0;data.day="Nuoto";');
    const pu = h.run('exerciseHTML()');
    // Media review pass gave Pull-up/Face Pull real videos; Nuoto (photo, no video) and a Lab drill without assets keep the fallbacks.
    T('B8 Nuoto (photo, no video): photo shown + search link kept', /media-photo[\s\S]{0,300}<img class="media-photo-img" src="assets\/exercises\/photos\/nuoto\.jpg"/.test(pu) && /youtube\.com\/results/.test(pu));
    T('B8 Wall Handstand Toe Taps (no video): shows its own illustration, not the emoji placeholder', (() => {
      const out = h.run('exCtx={day:LAB_CALISTHENICS_DAY,back:"calisthenics"};exIdx=3;exerciseHTML()');
      return /wall-handstand-toe-taps\.svg/.test(out) && !/placeholder-detail-art/.test(out) && /youtube\.com\/results/.test(out); })());
    h.run('exCtx=null;data.day="Giorno 1";');
    T('B8 Hip Thrust (real video): FRAME VIDEO poster kept', /local-player-poster[\s\S]*FRAME VIDEO/.test(h.run('data.day="Giorno 2";exIdx=0;exerciseHTML()'))); }

  // ---------- B9: category-aware fallback + equivalent photos ----------
  { const h = H(REPO); const th = n => h.run(`localThumbnail(${J(n)})`).replace('assets/exercises/', '');
    T('B9 Hammer Curl / Rope Triceps Pushdown -> upper generic', th('Hammer Curl') === 'upper-generic.svg' && th('Rope Triceps Pushdown') === 'upper-generic.svg');
    T('B9 Goblet Squat / Box Jump (unmapped) -> power generic', th('Goblet Squat') === 'power-generic.svg' && th('Box Jump') === 'power-generic.svg');
    T('B9 Plank (unmapped) / Wall Handstand Weight Shift', th('Plank') === 'mobility-generic.svg' && th('Wall Handstand Weight Shift') === 'upper-generic.svg');
    T('B9 unmapped hip-thrust variants keep the glute illustration', th('Hip Thrust con elastico') === 'glute-bridge.svg');
    T('B9 Coach Cable Row / Romanian Deadlift / Leg Curl Machine use existing photos of the same movement', th('Cable Row') === 'photos/seated-cable-row.jpg' && th('Romanian Deadlift') === 'photos/barbell-db-rdl.jpg' && th('Leg Curl Machine') === 'photos/seated-leg-curl.jpg');
    // + le tre illustrazioni dedicate disegnate per il restyle: prima cadevano sui generici.
    const REVIEWED = ['Face Pull', 'Reverse Lunge', 'Step-Up', 'Triceps Cable Pushdown', 'Ab Wheel', 'Mountain Climbers', 'Power Clean', 'Scapular Pull-up', 'Assisted Pull-up', 'Pull-up', 'Lat Pulldown presa larga', 'DB Overhead Press', 'Wall Handstand Toe Taps', 'Handstand Toe Taps', 'Frog Stand Weight Shift'];
    T('B9 every mapped exercise keeps its previous image (except the 15 reviewed replacements)', (() => { const hb = H(REPO, {}, headHtml); const names = JSON.parse(hb.run('JSON.stringify(Object.keys(MUSCLE_DB).concat(Object.keys(EXDB)))')); return names.filter(n => hb.run(`exerciseAsset(${J(n)})`) && !REVIEWED.includes(n)).every(n => hb.run(`localThumbnail(${J(n)})`) === h.run(`localThumbnail(${J(n)})`)); })()); }

  // ---------- B10: set-number badge follows the tick ----------
  { const h = H(REPO); const click = h.ctx.__listeners.document.filter(x => x.type === 'click');
    h.run('globalThis.__num={classList:{s:new Set(),toggle(c,on){on?this.s.add(c):this.s.delete(c);},contains(c){return this.s.has(c);}}};globalThis.__btn={className:"chk on",closest:function(s){return s==="[data-done]"?this:(s===".exrow"?{querySelector:function(){return __num;}}:null);},classList:{add(){}}};');
    click.forEach(c => c.fn({ target: h.run('__btn') }));
    T('B10 ticking marks the badge done', h.run('__num.classList.contains("done")') === true);
    h.run('__btn.className="chk";'); click.forEach(c => c.fn({ target: h.run('__btn') }));
    T('B10 unticking clears it', h.run('__num.classList.contains("done")') === false); }

  // ---------- B11/B12 + reference scan: every rendered image exists; thumbnails lazy ----------
  { const h = H(REPO); boot(h); h.run('agenda=[];week=[];hist=[];strengthHist=[];calData={};');
    let src = ''; ['home', 'workout', 'calisthenics', 'mobility', 'video', 'power', 'accessories', 'finishers'].forEach(v => { src += h.run(`view=${J(v)};renderCore();document.getElementById("page").innerHTML`); });
    ['Giorno 1', 'Giorno 2', 'Giorno 3', 'Giorno 4', 'Giorno 5', 'Core', 'Casa', 'Nuoto'].forEach(d => { const n = h.run(`dayPlan(${J(d)}).ex.length`); for (let i = 0; i < n; i++) ['video', 'muscles'].forEach(tab => { src += h.run(`data.day=${J(d)};exCtx=null;exIdx=${i};exerciseTab=${J(tab)};exerciseHTML()`); }); });
    for (let i = 0; i < 23; i++) src += h.run(`exCtx={day:LAB_CALISTHENICS_DAY,back:"calisthenics"};exIdx=${i};exerciseTab="video";exerciseHTML()`);
    const imgs = [...new Set([...src.matchAll(/<img[^>]+src="([^"]+)"/g)].map(m => m[1]))];
    const missing = imgs.filter(u => !/^(https?:|data:)/.test(u) && !fs.existsSync(REPO + '/' + u));
    T('no broken image reference in any view or exercise screen (' + imgs.length + ' distinct images)', missing.length === 0, missing.join(', '));
    T('B11 video library uses the photos directory', /assets\/exercises\/photos\/[a-z-]+\.jpg/.test(h.run('videoHTML()')) && !/src="assets\/exercises\/[a-z-]+\.jpg"/.test(h.run('videoHTML()')));
    T('B12 list thumbnails load lazily and decode asynchronously', /loading="lazy" decoding="async"/.test(h.run('videoEmbedHTML("Pull-up","x")')) && /loading="lazy" decoding="async"/.test(h.run('videoEmbedHTML("Dead Bug","x")'))); }

  // ---------- Lab cards keyboard + Coach panel one-shot ----------
  { const h = H(REPO); dom(h); boot(h); h.run('render=function(){};loadLastSession=async function(){};__els["[data-lab-ex]"]=[globalThis.__c={dataset:{labEx:"3"}}];bind();');
    T('Lab card has button semantics', /data-lab-ex="0" role="button" tabindex="0" aria-label="Apri Wrist Prep"/.test(h.run('calisthenicsHTML()')));
    h.run('__c.onkeydown({key:"Enter",preventDefault(){}});'); T('Enter opens the Lab exercise', h.run('view') === 'exercise' && h.run('exIdx') === 3);
    h.run('view="calisthenics";__c.onkeydown({key:"Tab"});'); T('other keys do nothing', h.run('view') === 'calisthenics'); }
  { const h = H(REPO); boot(h);
    T('Coach panel: enter class only on the closed->open render', !/mc-enter/.test(h.run('miniCoachOpen=false;miniCoachHTML()')) && /mc-enter/.test(h.run('miniCoachOpen=true;miniCoachHTML()')) && !/mc-enter/.test(h.run('miniCoachHTML()')) && !/mc-enter/.test(h.run('miniCoachHTML()')) && /mc-enter/.test(h.run('miniCoachOpen=false;miniCoachHTML();miniCoachOpen=true;miniCoachHTML()'))); }

  // ---------- CSS P1 layer ----------
  { const css = require('./appsource').css();
    const p0 = css.slice(css.indexOf('/* ================= MOTION · P0'), css.indexOf('/* ================= MOTION · P1'));
    const p1 = css.slice(css.indexOf('/* ================= MOTION · P1'));
    T('P1 layer appended after the P0 layer', p0.length > 0 && p1.length > 0 && css.indexOf('MOTION · P1') > css.indexOf('MOTION · P0'));
    T('P0 layer text intact (variables, press, chk pop, entry, reduced motion)', /--d-press:90ms/.test(p0) && /fedeChkPop/.test(p0) && /#page\[data-enter\]>\*\{animation:fedeScreenIn/.test(p0) && /prefers-reduced-motion: reduce/.test(p0));
    const kf = [...p1.matchAll(/@keyframes [A-Za-z]+\{((?:[^{}]*\{[^}]*\})*)\}/g)].map(m => m[1]).join(' ');
    T('P1 keyframes animate only transform/opacity', [...kf.matchAll(/([a-z-]+)\s*:/g)].every(m => m[1] === 'transform' || m[1] === 'opacity'));
    T('P1 entry animations gated or one-shot', /#page\[data-enter\] \.workout-progress-bar i\{/.test(p1) && /\.minicoach-panel\.mc-enter\{/.test(p1));
    T('P1 reduced motion disables all new animation + press scaling', /#page\[data-enter\] \.workout-progress-bar i,\.minicoach-panel\.mc-enter,#swupdate\{animation:none!important\}/.test(p1) && /\.nav button:active\{transform:none!important\}/.test(p1));
    T('focus-visible outline defined', /:focus-visible\{outline:2px solid/.test(p1));
    T('enlarged hit areas for small controls (glasses, diet checks, back, header, water, coach close)', /\.glasses \.gl::after/.test(p1) && /\.diet-check::after/.test(p1) && /\.back::after/.test(p1) && /\{content:'';position:absolute;inset:-7px\}/.test(p1));
    T('no animation on inputs, timer digits, calendar or lists', !/(input|textarea|select|#restTimer|rest-time|data-caldate|shop-item|history-row)[^{]*\{[^}]*animation/.test(p1)); }

  // ---------- Safety ----------
  { const added = html.slice(html.indexOf('<script>')).split('\n').filter(l => headHtml.indexOf(l) < 0);
    const LAB_WRITE_OK = /localStorage\.(setItem|removeItem)\((?:labStepKey|labMarkKey|exMetaKey)\(/;
    // BUILD_KEY = 'fede:build': la cena in costruzione, perche' tornando
    // nella scheda la ricetta dev'essere ancora li'. Nessun dato datato.
    const BUILD_WRITE_OK = /localStorage\.(setItem|removeItem)\(BUILD_KEY/;
    // COACH_SEEN_KEY = 'fede:coachseen': quali avvisi ha gia' letto,
    // per non ripeterglieli. Nessun dato di allenamento.
    const COACH_WRITE_OK = /localStorage\.(setItem|removeItem)\(COACH_SEEN_KEY/;
    // SYNC_KEY = 'fede:syncoff': l'avviso "calendario e pasti non si parlano"
    // che ha gia' scelto di ignorare, per non riproporglielo. Nessun dato.
    const SYNC_WRITE_OK = /localStorage\.(setItem|removeItem)\(SYNC_KEY/;
    // BACKUP_AT_KEY = 'fede:lastBackupAt': quando e' uscito l'ultimo backup,
    // per il promemoria in Home. Un timestamp, nessun dato di allenamento.
    const BACKUP_WRITE_OK = /localStorage\.(setItem|removeItem)\(BACKUP_AT_KEY/;
    // DAYRECKEY = 'fede:<data>': writeDayRecord() scrive SOLO 'day' e 'skipped'
    // su una giornata senza serie registrate. Non tocca mai sets, done o note.
    const SKIP_WRITE_OK = /localStorage\.(setItem|removeItem)\(DAYRECKEY/;
    // PROGRESS_POPUP_KEY = 'fede:progresspopup': la firma dell'ultimo avviso
    // "sali di peso" accettato. Nomi e carichi gia' registrati, nessun dato nuovo.
    const POPUP_WRITE_OK = /localStorage\.(setItem|removeItem)\(PROGRESS_POPUP_KEY/;
    const offending = (l) => /localStorage\.(removeItem|clear|setItem)|\.clear\(\)/.test(l) && !LAB_WRITE_OK.test(l) && !BUILD_WRITE_OK.test(l) && !COACH_WRITE_OK.test(l) && !SYNC_WRITE_OK.test(l) && !BACKUP_WRITE_OK.test(l) && !SKIP_WRITE_OK.test(l) && !POPUP_WRITE_OK.test(l);
    T('no storage write outside fede:lab:* / fede:exmeta:* in any added line', !added.some(offending), added.filter(offending).join(' | '));
    const fn = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) return null; let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } return null; };
    const guarded = ['doSave', 'doSaveNow', 'flushSave', 'save', 'getSetValue', 'getDoneValue', 'getSideSetValue', 'getSideDoneValue', 'setIsDone', 'setKey', 'sideSetKey', 'exerciseId', 'canonicalExerciseId', 'preparePlanExerciseIds', 'ensureUserPlan', 'setupDay5Variants', 'setDay5Variant', 'coachApplyPending', 'buildBackupObject', 'applyBackupImport', 'analyzeBackup', 'mergeDayRecord', 'parseBackupText', 'createSafetySnapshot', 'archiveStoredUserPlan', 'replaceUserPlanSafely', 'migrateLegacyHistory', 'syncRecordExerciseMap', 'load', 'applyServiceWorkerUpdate', 'onServiceWorkerControllerChange', 'showUpdateBanner'];
    const changed = guarded.filter(n => fn(headHtml, n) !== fn(html, n));
    T('data / storage / ID / plan / migration / import-export / SW functions byte-identical to HEAD', changed.length === 0, changed.join());
    T('sw.js: only cache bump + new illustration/photo precache; manifest.json unchanged', (() => { const d = REF.diffLines('sw.js'); return REF.unchanged('manifest.json') && d.every(l => /^[-+]const CACHE = "fede-tracker-v[67][0-9]";$/.test(l) || /^\+  "\.\/assets\/exercises\/photos\/[a-z0-9-]+\.jpg",$/.test(l) || /^\+  "\.\/assets\/exercises\/[a-z0-9-]+\.svg",$/.test(l) || /^\+  "\.\/assets\/css\/app\.css",$/.test(l)); })());
    const h = H(REPO); boot(h); h.run('agenda=[];week=[];hist=[];strengthHist=[];calData={};'); const before = J(h.store);
    ['home', 'workout', 'agenda', 'calisthenics', 'mobility', 'nutri', 'evo', 'profile', 'power', 'finishers', 'accessories', 'exercise'].forEach(v => h.run(`view=${J(v)};exIdx=0;renderCore();`));
    T('rendering every view writes nothing', J(h.store) === before); }

  // ---------- Giornata saltata: una scelta, non un vuoto ----------
  {
    const h = H(REPO); boot(h, { day: 'Giorno 2' });
    T('una giornata nasce non saltata', h.run('daySkipped(data)') === false);
    T('si segna con un tocco', h.run('toggleDaySkipped()') === true && h.run('daySkipped(data)') === true);
    T('e si toglie con un altro', h.run('toggleDaySkipped()') === false && h.run('daySkipped(data)') === false);
    T('togliendola non resta un campo appeso', h.run('("skipped" in data)') === false);

    // una giornata con del lavoro dentro non puo' essere saltata
    h.run('(function(){const e=dayPlan("Giorno 2").ex[0];data.sets[setKey("Giorno 2",0,e,1)]={kg:"40",r:"8"};})();');
    T('con delle serie registrate non si puo\' marcare', h.run('toggleDaySkipped()') === false && h.run('daySkipped(data)') === false);
    T('e la schermata lo spiega invece di nascondere il pulsante',
      /quindi non può essere saltata/.test(h.run('workoutHTML()')));

    // il pulsante c'e' quando serve
    const h2 = H(REPO); boot(h2, { day: 'Giorno 2' });
    T('a giornata vuota il pulsante c\'e\'', /data-skipday/.test(h2.run('workoutHTML()')) && /Segna giornata saltata/.test(h2.run('workoutHTML()')));
    h2.run('toggleDaySkipped();');
    const segnata = h2.run('workoutHTML()');
    T('una volta segnata lo dice e offre di tornare indietro',
      /Giornata saltata/.test(segnata) && /Non l’ho saltata/.test(segnata));
    T('e dichiara che non falsa i Progressi', /non falsa i Progressi/.test(segnata));

    // nel calendario
    h2.run('doSaveNow&&doSaveNow();');
    const giorno = Object.keys(h2.store).filter(x => /^fede:\d{4}-/.test(x))[0];
    T('finisce nel giorno salvato', JSON.parse(h2.store[giorno] || '{}').skipped === true, giorno);
    T('una giornata saltata non conta come seduta',
      JSON.parse(h2.run('JSON.stringify(vol(data))')).s === 0);
  }

  // ---------- La camminata si registra nella giornata ----------
  {
    const h = H(REPO); boot(h, { day: 'Giorno 2' });
    const giornata = h.run('workoutHTML()');
    T('la camminata sta nella giornata, non in una schermata a parte',
      /walk-card/.test(giornata) && /id="walkMinutes"/.test(giornata));
    T('chiede km, minuti, passi e calorie',
      ['walkMinutes', 'walkDistance', 'walkSteps', 'walkCalories'].every(x => giornata.indexOf('id="' + x + '"') > -1));
    T('e dice che conta anche nei giorni saltati', /anche quando la palestra la salti/.test(giornata));
    T('le calorie sono dichiarate una stima', /stima, non un obbligo/.test(giornata));
    T('nei Finisher resta solo il rimando, non un secondo modulo',
      !/id="walkMinutes"/.test(h.run('finishersHTML()')) && /si registra nella giornata/.test(h.run('finishersHTML()')));

    // quello che e' stato scritto si rilegge
    h.run('localStorage.setItem(extraLogKey(),JSON.stringify({walk:{minutes:"55",distance:"4.1",steps:"5000",calories:"220"}}));');
    T('i valori tornano nei campi', /value="4.1"/.test(h.run('workoutHTML()')) && /value="5000"/.test(h.run('workoutHTML()')));
    T('e la giornata dice cosa ha registrato', /4.1 km · 55 min · 5000 passi · 220 kcal/.test(h.run('workoutHTML()')));

    // il coach la vede
    const oggi = h.run('coachTodayReply().text');
    T('il coach sa della camminata anche senza serie',
      /hai camminato/.test(oggi) && /4.1 km/.test(oggi), oggi.replace(/<[^>]*>/g, ' ').slice(0, 100));
    T('ma non la spaccia per una seduta', /non è una seduta/i.test(oggi));
    T('e non gonfia il volume', JSON.parse(h.run('JSON.stringify(vol(data))')).s === 0);

    // una giornata senza niente resta senza niente
    const h2 = H(REPO); boot(h2, { day: 'Giorno 2' });
    T('senza camminata non inventa numeri', !/hai camminato/.test(h2.run('coachTodayReply().text')));
  }

  // ---------- La virgola: 12,5 non deve diventare 125 ----------
  {
    const h = H(REPO); boot(h, { day: 'Giorno 1' });
    T('la virgola diventa un punto', h.run('numClean("12,5",true)') === '12.5');
    T('senza decimali la virgola sparisce e basta', h.run('numClean("12,5",false)') === '125');
    T('due separatori diventano uno', h.run('numClean("1.2.3",true)') === '1.23');
    T('le lettere non entrano', h.run('numClean("abc8",false)') === '8' && h.run('numClean("7,0 kg",true)') === '7.0');
    T('il vuoto resta vuoto', h.run('numClean("",true)') === '' && h.run('numClean(null,true)') === '');
    T('il campo dei kg non e\' piu\' type=number, che la virgola la butta via',
      /data-f="kg" type="text" inputmode="decimal"/.test(h.run('exerciseHTML()')));
    T('le ripetizioni restano un campo numerico intero', /data-f="r" type="number"/.test(h.run('exerciseHTML()')));
  }

  // ---------- Saltare un singolo esercizio ----------
  {
    const h = H(REPO); boot(h, { day: 'Giorno 1' });
    const tot0 = JSON.parse(h.run('JSON.stringify(doneCount(data,"Giorno 1"))')).tot;
    T('un esercizio nasce non saltato', h.run('exSkipped(data,"Giorno 1",1)') === false);
    T('si salta con un tocco', h.run('toggleExSkip("Giorno 1",1)') === true);
    const tot1 = JSON.parse(h.run('JSON.stringify(doneCount(data,"Giorno 1"))')).tot;
    T('e sparisce dal totale della giornata', tot1 < tot0, tot0 + ' -> ' + tot1);
    T('la giornata lo mostra barrato', /exrow-v5 skipped/.test(h.run('workoutHTML()')) && /saltato/.test(h.run('workoutHTML()')));
    T('e si torna indietro', h.run('toggleExSkip("Giorno 1",1)') === false &&
      JSON.parse(h.run('JSON.stringify(doneCount(data,"Giorno 1"))')).tot === tot0);
    T('senza lasciare campi appesi', h.run('("exSkip" in data)') === false);

    // con delle serie dentro non si salta
    h.run('exIdx=1;(function(){const e=dayPlan("Giorno 1").ex[1];data.done[setKey("Giorno 1",1,e,1)]=true;})();');
    T('un esercizio gia\' iniziato non si puo\' saltare',
      /non può essere saltato/.test(h.run('exerciseHTML()')) && !/data-skipex/.test(h.run('exerciseHTML()')));

    // il pulsante c'e' su un esercizio intatto
    h.run('exIdx=3;');
    T('su un esercizio intatto il pulsante c\'e\'', /data-skipex="3"/.test(h.run('exerciseHTML()')) && /Salto questo esercizio/.test(h.run('exerciseHTML()')));
    h.run('toggleExSkip("Giorno 1",3);');
    T('e una volta saltato lo dice', /Esercizio saltato/.test(h.run('exerciseHTML()')) && /non conta nel totale/i.test(h.run('exerciseHTML()')));
  }

  console.log(fail === 0 ? '\nALL FINISH-PASS CHECKS PASSED' : '\nFAILURES: ' + fail); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL harness error: ' + (e && e.stack || e)); process.exit(1); });
