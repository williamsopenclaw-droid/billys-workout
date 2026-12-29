const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);
new vm.Script(scripts[0][1]);
let checks=0, finished=false;
// An async test that never settles lets Node exit quietly with code 0 — which
// looks like a pass. Treat not reaching the end as a failure.
process.on('exit',()=>{ if(!finished){ console.error('TESTS DID NOT FINISH after '+checks+' assertions'); process.exitCode=1; } });
// opts.realDays: keep v61's default training days (Mon/Tue/Thu/Fri). Without it the
// older schedule tests run on the Mon–Fri week they were written for.
function app(date='2026-09-20', saved=null, opts={}){
  const elements=new Map(), memory=new Map(), listeners={}, winListeners={};
  // history: back() drops the top entry and fires popstate, like Android's back
  // button; backing out of the last entry records that the app closed.
  const hist={entries:[{state:null}],closed:false,
    pushState(st){this.entries.push({state:st});},replaceState(st){this.entries[this.entries.length-1]={state:st};},
    back(){ if(this.entries.length<=1){this.closed=true;return;} this.entries.pop(); (winListeners.popstate||[]).forEach(f=>f({state:this.entries[this.entries.length-1].state})); }};
  if(saved) memory.set('caprica_workout_v2',JSON.stringify(saved));
  function el(id){
    if(!elements.has(id)) elements.set(id,{innerHTML:'',textContent:'',value:'',style:{},dataset:{},
      classList:(()=>{const c=new Set();return {add(x){c.add(x);},remove(x){c.delete(x);},toggle(x,on){(on===undefined?!c.has(x):on)?c.add(x):c.delete(x);},contains(x){return c.has(x);}};})(),
      addEventListener(){},getBoundingClientRect(){return {top:0,bottom:100};},focus(){},click(){},scrollIntoView(){}});
    return elements.get(id);
  }
  class Clock extends Date { constructor(...args){super(...(args.length?args:[date+'T08:00:00']));} static now(){return new Date(date+'T08:00:00').getTime();} }
  const ctx=vm.createContext({console,Date:Clock,
    localStorage:{getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)},
    document:{getElementById:el,querySelector:el,querySelectorAll:()=>[],createElement:()=>el('new'),
      addEventListener(t,f){(listeners[t]=listeners[t]||[]).push(f);}},
    window:{scrollY:0,innerHeight:900,scrollTo(){},addEventListener(t,f){(winListeners[t]=winListeners[t]||[]).push(f);},matchMedia:()=>({matches:false})},
    history:hist,
    navigator:{userAgent:'test',onLine:false},location:{reload(){}},
    setTimeout:()=>1,clearTimeout(){},setInterval:()=>1,clearInterval(){},
    confirm:()=>true,prompt:()=>null,Blob,URL,crypto:require('node:crypto').webcrypto,
    fetch:()=>Promise.reject(new Error('offline'))});
  vm.runInContext(scripts[0][1],ctx);
  if(!opts.realDays) vm.runInContext("GYM_DEFAULT_DAYS.splice(0,GYM_DEFAULT_DAYS.length,1,2,3,4,5);invalidateProjection();render()",ctx);
  // v65: tests written before warm-ups get none by default; pass {warmups:true} for the real default.
  if(!opts.warmups) vm.runInContext("defaultWarmups=()=>0;render()",ctx);
  return {run:s=>vm.runInContext(s,ctx),el,memory,hist,fire:t=>(listeners[t]||[]).forEach(f=>f({}))};
}
function eq(actual,expected){assert.deepEqual(actual === undefined ? undefined : JSON.parse(JSON.stringify(actual)),expected);checks++;}
function ok(value){assert.ok(value);checks++;}
// Exercise variations: actual picker, logging, reload and history isolation.
const variants = ['Pull-ups (Narrow Grip)','Pull-ups (Wide Grip)','Pull-ups (Neutral Grip)',
  'Dumbbell Row (Bent Over)','Dumbbell Row (Chest Supported)',
  'Dumbbell Reverse Crossover Lunge','Dumbbell Pullover (Upper-body squat)'];
for (const name of variants){
  const v=app('2026-10-02'), q=JSON.stringify(name);
  const group=name.includes('Lunge')?'Quads':'Back';
  v.run("openAddExercise('2026-10-02')");v.el('add-group').value=group;
  v.run('updateAddExercises()');ok(v.el('add-exercise').innerHTML.includes(name));
  v.el('add-exercise').value=name;v.run("doAddExercise('2026-10-02')");
  const idx=v.run("getPlan('2026-10-02').length-1");
  eq(v.run(`getPlan('2026-10-02')[${idx}].exercise`),name);
  eq(v.run(`getWeight('2026-10-02',${idx},${q})`),name.startsWith('Pull-ups')?'BW':'');
  v.run(`openExerciseModal('2026-10-02',${idx})`);
  ok(v.el('modal').innerHTML.includes(v.run(`PROGRESSION[${q}].cue`)));
  v.run(`onRepChange({value:'8'},'2026-10-02',${idx},0);saveState()`);
  const restored=app('2026-10-03',JSON.parse(v.memory.get('caprica_workout_v2')));
  eq(restored.run(`getPreviousStats(${q},'2026-10-03').reps[0]`),8);
  for(const other of variants.filter(n=>n!==name)){
    eq(restored.run(`getPreviousStats(${JSON.stringify(other)},'2026-10-03')`),null);
  }
  const sw=app('2026-10-02');sw.run(`swapExercise('2026-10-02',1,${q});closeModal()`);
  eq(sw.run("getPlan('2026-10-02')[1].exercise"),name);
  ok(sw.el('modal').innerHTML.includes(name));
}
const oldVariants=app('2026-10-02');
// A day logged under the pre-v61 Upper A carries its own snapshot (as pinIfNeeded saves it).
oldVariants.run("setDayType('2026-09-21','Upper A');S().dayPlans['2026-09-21']=[{muscle:'Chest',exercise:'Barbell Bench Press',sets:3},{muscle:'Back',exercise:'Pull-ups (Wide/Neutral)',sets:3},{muscle:'Back',exercise:'Dumbbell Row',sets:2}]");
oldVariants.run("onRepChange({value:'7'},'2026-09-21',1,0);onRepChange({value:'9'},'2026-09-21',2,0);saveState()");
const keptVariants=app('2026-10-03',JSON.parse(oldVariants.memory.get('caprica_workout_v2')));
eq(keptVariants.run("getPreviousStats('Pull-ups (Wide/Neutral)','2026-10-03').reps[0]"),7);
eq(keptVariants.run("getPreviousStats('Dumbbell Row','2026-10-03').reps[0]"),9);
eq(keptVariants.run("getPreviousStats('Pull-ups (Neutral Grip)','2026-10-03')"),null);
eq(keptVariants.run("getPreviousStats('Dumbbell Row (Bent Over)','2026-10-03')"),null);

// Check-ins: optional, independent start/end and mode, preserved through storage.
const ci=app('2026-10-02');
const untouchedCI=ci.memory.get('caprica_workout_v2');
const ciHTML=ci.run("renderDay('2026-10-02',true)");
ok(ciHTML.indexOf('Before workout') < ciHTML.indexOf('sheet-header'));
ok(ciHTML.indexOf('After workout') > ciHTML.indexOf('sheet-header'));
eq(ci.memory.get('caprica_workout_v2'),untouchedCI);
eq(ci.run("renderWorkoutCheckIn('2026-10-05','start')"),'');
ok(!ci.run("renderDay('2026-10-03',false)").includes('optional check-in'));
// v62: the start check-in is one tap (Strong / Normal / Weak) through checkInPick, by index.
const ciHandler=ciHTML.match(/onclick="(checkInPick\('2026-10-02','start',2,false\))"/)[1];
ci.run(ciHandler);
eq(ci.run("workoutCheckIn('2026-10-02','start').rating"),'Weak');
ci.run(ciHandler); eq(ci.run("workoutCheckIn('2026-10-02','start').rating"),'');   // tap again clears
ci.run("saveWorkoutCheckIn('2026-10-02','start','energy','Weak')");
for(const energy of ['Okay','Good','Strong']){
  ok(ci.run(`saveWorkoutCheckIn('2026-10-02','start','energy','${energy}')`));
  eq(ci.run("workoutCheckIn('2026-10-02','start').energy"),energy);
}
ci.run("saveWorkoutCheckIn('2026-10-02','start','feeling','Sick');saveWorkoutCheckIn('2026-10-02','end','energy','Okay');saveWorkoutCheckIn('2026-10-02','end','feeling','Okay')");
ci.run("saveWorkoutCheckIn('2026-10-02','end','note','Felt better after warming up')");
eq(ci.run("isPinned('2026-10-02')"),true);
eq(ci.run("hasLog('2026-10-02')"),false);
ok(ci.run("!!S().dayPlans['2026-10-02']"));
ci.run("S().checkIns.futureKey={keep:true};S().checkIns['2026-10-02'].futureDay=42;S().checkIns['2026-10-02'].start.futureField='keep';saveWorkoutCheckIn('2026-10-02','start','note','<script>test</script>')");
const ciSaved=JSON.parse(ci.memory.get('caprica_workout_v2'));
const ciReload=app('2026-10-02',ciSaved);
eq(ciReload.run("S().checkIns.futureKey"),{keep:true});
eq(ciReload.run("S().checkIns['2026-10-02'].futureDay"),42);
eq(ciReload.run("workoutCheckIn('2026-10-02','start').futureField"),'keep');
eq(ciReload.run("workoutCheckIn('2026-10-02','end')"),{energy:'Okay',feeling:'Okay',note:'Felt better after warming up'});
const ciRendered=ciReload.run("renderDay('2026-10-02',true)");
ok(ciRendered.includes('&lt;script&gt;test&lt;/script&gt;'));
ok(!ciRendered.includes('<script>test</script>'));
ok(ciRendered.includes('Earlier check-in: Energy: Strong · Feeling: Sick'));   // old answers still shown
ok(ciRendered.includes('Earlier check-in: Energy: Okay · Feeling: Okay'));
ciReload.run("saveWorkoutCheckIn('2026-10-02','start','energy','');saveWorkoutCheckIn('2026-10-02','start','feeling','');saveWorkoutCheckIn('2026-10-02','start','note','')");
eq(ciReload.run("workoutCheckIn('2026-10-02','start')"),{rating:'',energy:'',feeling:'',note:'',futureField:'keep'});
const ciBefore=ciReload.memory.get('caprica_workout_v2');
for(const args of ["'bad','start','energy','Good'","'2026-10-05','start','energy','Good'","'2026-10-02','middle','energy','Good'","'2026-10-02','start','energy','Fantastic'","'2026-10-02','start','feeling','maybe'","'2026-10-02','start','extra','bad'","'2026-10-02','start','note',null"]){
 eq(ciReload.run('saveWorkoutCheckIn('+args+')'),false);
}
eq(ciReload.memory.get('caprica_workout_v2'),ciBefore);
ciReload.run("saveWorkoutCheckIn('2026-10-02','end','note','x'.repeat(600))");
eq(ciReload.run("workoutCheckIn('2026-10-02','end').note.length"),500);
ciReload.run("switchMode('travel');setDayType('2026-10-02','Upper')");
eq(ciReload.run("workoutCheckIn('2026-10-02','start')"),{});
ciReload.run("saveWorkoutCheckIn('2026-10-02','start','energy','Weak');switchMode('gym')");
eq(ciReload.run("workoutCheckIn('2026-10-02','start').energy"),'');
ciReload.run("setDayType('2026-10-01','Rest')");
eq(ciReload.run("saveWorkoutCheckIn('2026-10-01','start','energy','Good')"),false);


// Feeling choices and compatibility with earlier sickness entries.
const feeling=app('2026-10-02');
const feelingMarkup=feeling.run("renderWorkoutCheckIn('2026-10-02','end')");
ok(feelingMarkup.includes('How did this workout go?'));
ok(!feelingMarkup.includes('Feeling sick?'));
for(const value of ['Great','Average','Poor']) ok(feelingMarkup.includes('>'+value+'</button>'));
for(const value of ['Great','Okay','Bad','Sick']){
 feeling.run("saveWorkoutCheckIn('2026-10-02','end','feeling',"+JSON.stringify(value)+")");
 const fr=app('2026-10-02',JSON.parse(feeling.memory.get('caprica_workout_v2')));
 eq(fr.run("workoutCheckIn('2026-10-02','end').feeling"),value);
}
feeling.run("S().checkIns['2026-10-02']={start:{sick:'yes',future:42},end:{sick:'no'}};saveState()");
const legacyFeeling=app('2026-10-02',JSON.parse(feeling.memory.get('caprica_workout_v2')));
ok(legacyFeeling.run("renderWorkoutCheckIn('2026-10-02','start')").includes('Earlier check-in: Feeling: Sick'));
ok(legacyFeeling.run("renderWorkoutCheckIn('2026-10-02','end')").includes('Earlier check-in: not sick'));
eq(legacyFeeling.run("checkInFeeling(workoutCheckIn('2026-10-02','end'))"),'');
legacyFeeling.run("saveWorkoutCheckIn('2026-10-02','start','feeling','');saveWorkoutCheckIn('2026-10-02','end','feeling','Great')");
const newFeeling=app('2026-10-02',JSON.parse(legacyFeeling.memory.get('caprica_workout_v2')));
eq(newFeeling.run("checkInFeeling(workoutCheckIn('2026-10-02','start'))"),'');
eq(newFeeling.run("workoutCheckIn('2026-10-02','start')"),{sick:'yes',future:42,feeling:''});
eq(newFeeling.run("checkInFeeling(workoutCheckIn('2026-10-02','end'))"),'Great');
ok(!newFeeling.run("renderWorkoutCheckIn('2026-10-02','end')").includes('not sick'));

// Read-only workout trends: exact exercise identity, recorded loads and units.
const tr=app('2026-10-02');
tr.run(`S().dayTypes={'2026-09-28':'Upper A','2026-09-30':'Upper A','2026-10-02':'Upper A'};
for(const d of Object.keys(S().dayTypes)) S().dayPlans[d]=[{exercise:'Dumbbell Row (Bent Over)',muscle:'Back',sets:3},{exercise:'Pull-ups (Neutral Grip)',muscle:'Back',sets:2},{exercise:'Plank',muscle:'Core',sets:2}];
S().sessionLog={
 '2026-09-28':{0:{weight:'40',reps:[8,7,6]},1:{weight:'BW',reps:[5,4]},2:{weight:'BW',reps:[20,25]}},
 '2026-09-30':{0:{weight:'40',reps:[10,8,7]},1:{weight:'BW',reps:[6,5]},2:{weight:'BW',reps:[30,25]}},
 '2026-10-02':{0:{weight:'45',reps:[8,7]},1:{weight:'BW',reps:[8,6]},2:{weight:'BW',reps:[35]}}
};
S().checkIns={'2026-10-02':{start:{energy:'Weak',feeling:'Bad',note:'<img src=x onerror=alert(1)>'},end:{energy:'Good',feeling:'Great'}}};saveState();`);
const trBefore=tr.memory.get('caprica_workout_v2');
eq(tr.run("workoutTrendData()['Dumbbell Row (Bent Over)'].map(r=>[r.load,r.best,r.total,r.sets])"),[[40,8,21,3],[40,10,25,3],[45,8,15,2]]);
eq(tr.run("Object.keys(workoutTrendData()).length"),3);
ok(tr.run("trendComparison(workoutTrendData()['Dumbbell Row (Bent Over)'].slice(0,2))").includes('2 more reps'));
const mixedComparison=tr.run("trendComparison(workoutTrendData()['Dumbbell Row (Bent Over)'])");
ok(mixedComparison.includes('5 lb heavier'));ok(mixedComparison.includes('2 fewer reps'));ok(mixedComparison.includes('partly logged'));
ok(tr.run("trendComparison(workoutTrendData()['Pull-ups (Neutral Grip)'])").includes('same load (BW)'));
eq(tr.run("workoutTrendData().Plank[0].unit"),'sec');
ok(tr.run("trendComparison(workoutTrendData().Plank)").includes('5 more sec'));
tr.run("openWorkoutTrends('Dumbbell Row (Bent Over)','load')");
const trendsHTML=tr.el('modal').innerHTML;
ok(trendsHTML.includes('<svg'));ok(trendsHTML.includes('Recorded weight'));ok(trendsHTML.includes('Before:'));ok(trendsHTML.includes('Feeling: Great'));
ok(trendsHTML.includes('&lt;img'));ok(!trendsHTML.includes('<img'));
eq(tr.memory.get('caprica_workout_v2'),trBefore);
eq(tr.run('handleBack()'),'sheet');eq(tr.run('modalIsOpen()'),false);
tr.run("delete S().sessionLog['2026-10-02'][0].weight;PROGRESSION['Dumbbell Row (Bent Over)'].weight='999'");
eq(tr.run("workoutTrendData()['Dumbbell Row (Bent Over)'][2].load"),null);
ok(tr.run("trendComparison(workoutTrendData()['Dumbbell Row (Bent Over)'])").includes('load missing'));
ok(tr.run("trendChart(workoutTrendData()['Pull-ups (Neutral Grip)'],'load')").includes('No comparable numeric weights'));
tr.run("S().sessionLog['2026-10-02'][0].reps=['',null,undefined,'garbage',-1]");
eq(tr.run("workoutTrendData()['Dumbbell Row (Bent Over)'].length"),2);
tr.run("S().sessionLog['2026-10-02'][0].reps=[0]");
eq(tr.run("workoutTrendData()['Dumbbell Row (Bent Over)'][2].best"),0);
tr.run("S().dayPlans['2026-10-02'][0].exercise='Dumbbell Row (Chest Supported)'");
eq(tr.run("workoutTrendData()['Dumbbell Row (Bent Over)'].length"),2);
eq(tr.run("workoutTrendData()['Dumbbell Row (Chest Supported)'].length"),1);
ok(tr.run("trendComparison(workoutTrendData()['Dumbbell Row (Chest Supported)'])").includes('two days'));
tr.run("S().dayPlans['2026-10-02'].push({exercise:'Pull-ups (Neutral Grip)',muscle:'Back',sets:1});S().sessionLog['2026-10-02'][3]={weight:'10',reps:[3]}");
eq(tr.run("workoutTrendData()['Pull-ups (Neutral Grip)'][2].label"),'Mixed loads');
eq(tr.run("workoutTrendData()['Pull-ups (Neutral Grip)'][2].load"),null);
tr.run("S().dayPlans['2026-10-02'][3].exercise='__proto__'");
eq(tr.run("workoutTrendData()['__proto__'].length"),1);
tr.run("switchMode('travel');openWorkoutTrends()");
ok(tr.el('modal').innerHTML.includes('No logged reps yet'));
const pinLoad=app('2026-10-02');
pinLoad.run("onRepChange({value:'6'},'2026-10-02',0,0)");
eq(pinLoad.run("peekSession('2026-10-02',0).weight"),'150');
pinLoad.run("PROGRESSION['Barbell Bench Press'].weight='170'");
eq(pinLoad.run("workoutTrendData()['Barbell Bench Press'][0].load"),150);
pinLoad.run("setDayType('2026-09-28','Upper A');onRepChange({value:'6'},'2026-09-28',0,0)");
eq(pinLoad.run("peekSession('2026-09-28',0).weight"),undefined);
const trReload=app('2026-10-02',JSON.parse(pinLoad.memory.get('caprica_workout_v2')));
eq(trReload.run("workoutTrendData()['Barbell Bench Press'][1].load"),150);

// Daily exercise names open that exact trend, including an unlogged exercise.
const dailyTrend=app('2026-10-02');
dailyTrend.run("onRepChange({value:'6'},'2026-10-02',1,0);saveState()");
const dailyBefore=dailyTrend.memory.get('caprica_workout_v2');
const dailyRow=dailyTrend.run("renderExRow('2026-10-02',getPlan('2026-10-02')[0],0)");
const dailyClick=dailyRow.match(/class="ex-cell" onclick="([^"]+)"/)[1];
ok(dailyClick.includes('openExerciseTrends'));
dailyTrend.run(dailyClick);
let dailyModal=dailyTrend.el('modal').innerHTML;
ok(dailyModal.includes('value="Barbell Bench Press" selected'));
ok(dailyModal.includes('No recorded sets for this exercise yet.'));
ok(dailyModal.includes('Exercise settings'));
// Changing the metric keeps settings attached to the original workout slot.
dailyTrend.el('trend-exercise').value='Barbell Bench Press';
const metricAction=dailyModal.match(/id="trend-metric" onchange="([^"]+)"/)[1];
dailyTrend.run('(function(){'+metricAction+'}).call({value:"load"})');
dailyModal=dailyTrend.el('modal').innerHTML;
ok(dailyModal.includes('value="load" selected'));
const settingsAction=dailyModal.match(/onclick="([^"]+)">Exercise settings/)[1];
dailyTrend.run(settingsAction);
ok(dailyTrend.el('modal').innerHTML.includes('<h2>Barbell Bench Press</h2>'));
ok(dailyTrend.el('modal').innerHTML.includes('Swap exercise'));
eq(dailyTrend.memory.get('caprica_workout_v2'),dailyBefore);
dailyTrend.run("closeModal();onRepChange({value:'8'},'2026-10-02',0,0);openExerciseTrends('2026-10-02',0)");
ok(dailyTrend.el('modal').innerHTML.includes('<svg'));
ok(dailyTrend.el('modal').innerHTML.includes('value="Barbell Bench Press" selected'));
eq(dailyTrend.run('handleBack()'),'sheet');
// The overall trends button remains available without a day-specific settings link.
dailyTrend.run('openWorkoutTrends()');
ok(!dailyTrend.el('modal').innerHTML.includes('Exercise settings'));

// Calendar-only overview and month navigation remain read-only.
ok(!html.includes('data-view="weekly"'));
ok(!html.includes('🗓 Monthly'));
ok(html.includes('data-cal="week"') && html.includes('data-cal="month"'));   // v59: Week / Month
const controlsMarkup=html.slice(html.indexOf('<div class="view-bar"'),html.indexOf('<div class="ios-guide"'));
ok(controlsMarkup.includes('id="mode-toggle"'));
ok(!controlsMarkup.includes('navPeriod('));
ok(!controlsMarkup.includes('class="mode-toggle"'));
const calendarLayout=app('2026-10-03');
calendarLayout.run('saveState()');
const calendarSaved=calendarLayout.memory.get('caprica_workout_v2');
calendarLayout.run("viewState.anchor='2026-12-31';setViewMode('weekly');navPeriod(1)");
eq(calendarLayout.run('viewState.mode'),'monthly');
eq(calendarLayout.run('viewState.anchor'),'2027-01-01');
calendarLayout.run('navPeriod(-1)');
eq(calendarLayout.run('viewState.anchor'),'2026-12-01');
calendarLayout.run("viewState.anchor='2026-03-31';navPeriod(-1)");
eq(calendarLayout.run('viewState.anchor'),'2026-02-01');
const calendarMarkup=calendarLayout.run('renderMonth()');
const monthHeader=calendarMarkup.slice(calendarMarkup.indexOf('calendar-month-nav'),calendarMarkup.indexOf('calendar-today'));
ok(monthHeader.includes('Previous month'));
ok(monthHeader.includes('Next month'));
ok(monthHeader.indexOf('Previous month') < monthHeader.indexOf('February 2026'));
ok(monthHeader.indexOf('Next month') > monthHeader.indexOf('February 2026'));
calendarLayout.run('navToday()');
eq(calendarLayout.run('viewState.anchor'),'2026-10-03');
calendarLayout.run("goToDay('2026-10-02');backToMonth()");
eq(calendarLayout.el('view-bar').style.display,'');
eq(calendarLayout.el('mode-toggle').style.display,'');
calendarLayout.run("switchSection('food')");
eq(calendarLayout.el('view-bar').style.display,'none');
calendarLayout.run("switchSection('workout')");
eq(calendarLayout.el('view-bar').style.display,'');
eq(calendarLayout.memory.get('caprica_workout_v2'),calendarSaved);

const a=app();
eq(a.run("projection().firstDate"),'2026-09-21');
eq(a.run("Array.from({length:14},(_,i)=>getDayType(addDays('2026-09-21',i)))"),
 ['Upper A','Lower A','Upper B','Lower B','Upper A','Rest','Rest','Lower A','Upper B','Lower B','Upper A','Lower A','Rest','Rest']);
eq(a.run("getDayType('2026-09-20')"),'Rest');
eq(a.run("getPlan('2026-09-21').map(e=>[e.exercise,e.sets,e.range])"),[
 ['Barbell Bench Press',2,'6-10'],['Pull-ups (Wide Grip)',2,'5-10'],['Pull-ups (Neutral Grip)',2,'5-10'],['Seated Cable Row',2,'8-12'],['Seated Dumbbell Press',2,'8-12'],['Face Pull',2,'12-15'],['Tricep Pushdown (rope)',2,'10-15']]);
// v61: cables are allowed, but every cable exercise in the plan has a replacement that needs no cable.
ok(a.run("GYM_ROTATION.every(t=>GYM_TEMPLATES[t].every(e=>!/cable|pulldown|pushdown|face pull/i.test(e.exercise) || CABLE_ALTS[e.exercise]))"));
ok(a.run("Object.values(CABLE_ALTS).every(e=>!/cable|pulldown|pushdown|face pull|leg extension/i.test(e.exercise) && PROGRESSION[e.exercise])"));
ok(a.run("GYM_ROTATION.every(t=>GYM_TEMPLATES[t].every(e=>!/leg extension|leg curls/i.test(e.exercise)))"));   // no machines
a.run("onRepChange({value:'10'},'2026-09-21',0,0);onRepChange({value:'10'},'2026-09-21',0,1)");
eq(a.run("PROGRESSION['Barbell Bench Press'].weight"),'150');
ok(a.run("allSetsAtTop('2026-09-21',0)"));
a.el('weight-step').value='5';
a.run("approveIncrease('2026-09-21',0)");
eq(a.run("PROGRESSION['Barbell Bench Press'].weight"),'155');
eq(a.run("getWeight('2026-09-21',0,'Barbell Bench Press')"),'150');
a.run("onRepChange({value:'9'},'2026-09-21',0,1)");
eq(a.run("PROGRESSION['Barbell Bench Press'].weight"),'150');
a.run("onRepChange({value:'10'},'2026-09-21',0,1);approveIncrease('2026-09-21',0);approveIncrease('2026-09-21',0)");
eq(a.run("PROGRESSION['Barbell Bench Press'].weight"),'155');
a.run("swapExercise('2026-09-21',0,'Dumbbell Bench Press')");
eq(a.run("PROGRESSION['Barbell Bench Press'].weight"),'150');
eq(a.run("getPlan('2026-09-21')[0].range"),undefined); // new lift uses its own range, never the old one
a.run("onRepChange({value:'12'},'2026-09-21',3,0);onRepChange({value:'12'},'2026-09-21',3,1)");
a.el('weight-step').value='2.5'; a.run("approveIncrease('2026-09-21',3)");
eq(a.run("PROGRESSION['Seated Cable Row'].weight"),'177.5');                    // the kept old weight (175) + 2.5
a.run("onRepChange({value:'10'},'2026-09-21',1,0);onRepChange({value:'10'},'2026-09-21',1,1);approveIncrease('2026-09-21',1)");
eq(a.run("PROGRESSION['Pull-ups (Wide Grip)'].weight"),'BW');
ok(a.memory.get('caprica_workout_v2'));
eq(a.run("getPlan('2026-09-21').length"),7);
a.run("setFullVolume(true)");
eq(a.run("S().fullVolumeFrom"),undefined);
// Misses slide without consuming the sequence.
const skipped=app('2026-09-23');
eq(skipped.run("getDayType('2026-09-23')"),'Upper A');
skipped.run("setDayType('2026-09-21','Upper A');setDayType('2026-09-24','Rest')");
eq(skipped.run("getDayType('2026-09-23')"),'Lower A');
eq(skipped.run("getDayType('2026-09-25')"),'Upper B');
eq(skipped.run("getDayType('2026-09-26')"),'Rest');
skipped.run("S().customTypes.Conditioning=[];setDayType('2026-09-25','Conditioning')");
eq(skipped.run("getDayType('2026-09-28')"),'Upper B');
skipped.run("setDayType('2026-09-26','Lower B')");
eq(skipped.run("getDayType('2026-09-28')"),'Upper A'); // explicit weekend override respected
// Legacy history, custom plans and saved weights survive loading without migration.
const legacy={_schemaVersion:4,progression:{'Barbell Bench Press':{group:'Chest',range:'6-8',top:8,weight:'165'}},
 store:{gym:{dayTypes:{'2026-08-06':'Upper','2026-09-22':'Arms'},dayPlans:{},sessionLog:{'2026-08-06':{0:{weight:'150',reps:[8,8,7],done:true}}},dayNotes:{'2026-08-06':'Original'},exNotes:{},customTypes:{},futureKey:{kept:true}},travel:{dayTypes:{'2026-09-19':'Lower'}}}};
const b=app('2026-09-20',legacy);
eq(b.run("getPlan('2026-08-06').map(e=>e.exercise)"),['Barbell Bench Press','Lat Pulldown','Overhead Press','Barbell Curl','Tricep Pushdown (rope)','Hanging Leg Raises']);
eq(b.run("S().sessionLog['2026-08-06'][0].reps"),[8,8,7]);
eq(b.run("getDayType('2026-09-22')"),'Arms');
eq(b.run("PROGRESSION['Barbell Bench Press'].weight"),'165');
eq(b.run("getPlan('2026-09-21')[0].range"),'6-10');
b.run("saveState()");const saved=JSON.parse(b.memory.get('caprica_workout_v2'));
eq(saved.store.gym.futureKey,{kept:true});
const reload=app('2026-09-20',saved);eq(reload.run("getPlan('2026-08-06')[0].exercise"),'Barbell Bench Press');
b.run("switchMode('travel')");
eq(b.run("projection().firstType"),'Arms');
eq(b.run("getPlan('2026-09-20').length"),6);
eq(b.run("getPlan('2026-09-20')[0].exercise"),'Hammer Curl (band)');
eq(b.run("getDayType('2026-09-21')"),'Rest');
eq(b.run("getDayType('2026-09-22')"),'Upper');
ok(b.run("renderMonth().includes('Exercise block')"));
b.run("switchMode('gym')");ok(!b.run("renderMonth().includes('Exercise block')"));
// Ramp-up only changes future untouched sessions after explicit enablement.
const ramp=app('2026-10-05');
ramp.run("setDayType('2026-09-21','Upper A');onRepChange({value:'8'},'2026-09-21',0,0);setFullVolume(true)");
eq(ramp.run("getPlan('2026-09-21')[0].sets"),2);
eq(ramp.run("templateFor('2026-10-05','Upper A')[0].sets"),3);
eq(ramp.run("templateFor('2026-10-05','Upper A')[4].sets"),2);   // v61: Seated Dumbbell Press (slot 4 since v66) is a 2-set accessory
eq(ramp.run("templateFor('2026-10-05','Upper A').slice(1,3).map(e=>[e.exercise,e.sets])"),[['Pull-ups (Wide Grip)',2],['Pull-ups (Neutral Grip)',2]]);   // v66: 2 + 2 at full volume
ramp.run("onRepChange({value:'8'},'2026-10-05',0,0);setFullVolume(false)");
eq(ramp.run("getPlan('2026-10-05')[0].sets"),3);
eq(ramp.run("templateFor('2026-10-06','Upper A')[0].sets"),2);
// v3 migration remains supported.
const v3=app('2026-09-20',{_schemaVersion:3,sessionLog:{0:{1:{0:{weight:'100',reps:[6,7,8]}}}}});
eq(v3.run("S().dayTypes['2026-06-08']"),'Upper');
eq(v3.run("S().sessionLog['2026-06-08'][0].reps"),[6,7,8]);
ok(v3.memory.has('caprica_workout_v2_v3_backup'));
// All four day screens render, custom cloning keeps ranges, and CSV labels match.
const ui=app();
for(const d of ['2026-09-21','2026-09-22','2026-09-23','2026-09-24']){
 ok(ui.run("renderDayView('"+d+"').includes('2 sets')"));
}
ui.run("setDayType('2026-09-21','Upper A');S().customTypes.Test=templateFor('2026-09-21','Upper A');setDayType('2026-09-22','Test')");
eq(ui.run("getPlan('2026-09-22')[0].range"),'6-10');
ui.run("openExerciseModal('2026-09-21',1)");ok(ui.el('modal').innerHTML.includes('Bodyweight'));
eq(JSON.parse(v3.memory.get('caprica_workout_v2')).sessionLog,undefined); // old top-level keys not carried forward
// Food: totals are recomputed from items, and meals persist across a reload.
const f=app('2026-09-23');
f.run("addMealToDay('2026-09-23',{id:'m1',name:'Oats',items:[{kcal:300,proteinG:10,carbsG:50,fatG:5,grams:80},{kcal:120,proteinG:25}],totals:{kcal:9999}})");
eq(f.run("foodTotalsForDay('2026-09-23')"),{kcal:420,proteinG:35,carbsG:50,fatG:5,count:1});
const fSaved=JSON.parse(f.memory.get('caprica_workout_v2'));
eq(fSaved.food.mealsByDay['2026-09-23'].length,1);
eq(app('2026-09-23',fSaved).run("foodTotalsForDay('2026-09-23').kcal"),420);
f.run("updateMeal('2026-09-23','m1',{name:'Oats + whey'})");
eq(f.run("food.mealsByDay['2026-09-23'][0].name"),'Oats + whey');
f.run("deleteMeal('2026-09-23','m1')");
eq(f.run("foodTotalsForDay('2026-09-23').count"),0);
// Recipes log one portion; saved meals log a copy with fresh ids.
f.run("addRecipe('Chili',4,[{name:'Beef',kcal:1000,proteinG:100},{name:'Beans',kcal:400,proteinG:28}]);logRecipe(food.recipes[0].id)");
eq(f.run("[foodTotalsForDay('2026-09-23').kcal,foodTotalsForDay('2026-09-23').proteinG]"),[350,32]);
f.run("addSavedMeal('Shake',[{id:'x',name:'Whey',kcal:200,proteinG:40}]);logSavedMeal(food.savedMeals[0].id)");
eq(f.run("foodTotalsForDay('2026-09-23').count"),2);
ok(f.run("food.mealsByDay['2026-09-23'][1].id!==food.savedMeals[0].id"));
f.run("deleteSavedMeal(food.savedMeals[0].id);deleteRecipe(food.recipes[0].id)");
eq(f.run("[food.savedMeals.length,food.recipes.length,foodTotalsForDay('2026-09-23').count]"),[0,0,2]);
// A pre-food blob loads with empty food, and saving adds it.
const preFood=app('2026-09-23',{_schemaVersion:4,store:{gym:{},travel:{}}});
eq(preFood.run("food.mealsByDay"),{});
preFood.run("saveState()");ok(JSON.parse(preFood.memory.get('caprica_workout_v2')).food);
// Unknown top-level keys survive a save (the next feature added up there must not be dropped by this build).
const future=app('2026-09-23',{_schemaVersion:5,store:{gym:{},travel:{}},food:fSaved.food,futureTop:{kept:true}});
future.run("saveState()");
eq(JSON.parse(future.memory.get('caprica_workout_v2')).futureTop,{kept:true});
// A synced copy from a pre-food build keeps this device's food and queues a push to repair the server.
const pull=app('2026-09-23',fSaved);
pull.run("applyRemote({updated_at:'t1',data:{_schemaVersion:4,store:{gym:{},travel:{}}}})");
eq(JSON.parse(pull.memory.get('caprica_workout_v2')).food.mealsByDay['2026-09-23'].length,1);
eq(JSON.parse(pull.memory.get('caprica_workout_sync_meta')).dirty,true);
// ...but a copy that has food wins as usual, including an empty log.
pull.run("applyRemote({updated_at:'t2',data:{_schemaVersion:5,store:{gym:{},travel:{}},food:{mealsByDay:{}}}})");
eq(JSON.parse(pull.memory.get('caprica_workout_v2')).food.mealsByDay,{});
eq(JSON.parse(pull.memory.get('caprica_workout_sync_meta')).dirty,false);
eq(pull.run("countMeals("+JSON.stringify(fSaved)+")"),1);
// --- Gate 1a ---
// Navigation is per-device: it never marks sync dirty and never enters the synced blob.
const nav=app('2026-09-23',fSaved);
nav.memory.set('caprica_workout_sync_key','bw-'+'0'.repeat(48));
nav.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false}));
const blobBefore=nav.memory.get('caprica_workout_v2');
nav.run("switchSection('food');setFoodTab('history')");
eq(JSON.parse(nav.memory.get('caprica_workout_sync_meta')).dirty,false);
eq(nav.memory.get('caprica_workout_v2'),blobBefore);
eq(JSON.parse(nav.memory.get('caprica_workout_v2_view')),{section:'food',foodTab:'history',calView:'week'});
nav.run("addMealToDay('2026-09-23',{id:'n1',name:'Apple',items:[{kcal:95}]})");
eq(JSON.parse(nav.memory.get('caprica_workout_sync_meta')).dirty,true);        // real edits still do
eq(JSON.parse(nav.memory.get('caprica_workout_v2')).viewState,undefined);
const navReload=app('2026-09-23',JSON.parse(nav.memory.get('caprica_workout_v2')));
eq(navReload.run("viewState.section"),'today');                                // prefs are this device's only (v59: opens on Today)
// A v36-37 blob's synced viewState is a first-load fallback; this device's own prefs win over it.
const oldView={...fSaved,viewState:{section:'food',foodTab:'saved'}};
eq(app('2026-09-23',oldView).run("[viewState.section,viewState.foodTab]"),['food','saved']);
const withPrefs=(()=>{const x=app('2026-09-23',oldView);x.memory.set('caprica_workout_v2_view',JSON.stringify({section:'workout',foodTab:'recipes'}));x.run("loadState()");return x;})();
eq(withPrefs.run("[viewState.section,viewState.foodTab]"),['workout','recipes']);
// Foreground re-check runs, except while a modal (possibly a half-typed meal) is open.
eq(nav.run("resumeSync()"),true);
nav.el('modal-overlay').classList.contains=()=>true;
eq(nav.run("resumeSync()"),false);
nav.el('modal-overlay').classList.contains=()=>false;
// Going to the background pushes pending changes now; with nothing pending it does nothing.
// (The stub is offline, so an attempted sync shows up as status 'offline'.)
nav.run("syncState={status:'idle'};document.visibilityState='hidden'"); nav.fire('visibilitychange');
eq(nav.run("syncState.status"),'offline');
nav.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false}));
nav.run("syncState={status:'idle'}"); nav.fire('visibilitychange');
eq(nav.run("syncState.status"),'idle');
// Any-day logging: pick a past day, and Log Meal, saved meals and recipes all land on it.
const day=app('2026-09-23');
const click=(act,data={})=>day.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
click('food-open-day',{ds:'2026-09-22'});
eq(day.run("[foodDay(),viewState.foodTab]"),['2026-09-22','today']);
ok(day.run("renderFoodToday().includes('Tuesday, September 22')"));
click('log-meal');
eq(day.run("window._mealEditor.ds"),'2026-09-22');
day.run("window._mealEditor.name='Breakfast';window._mealEditor.items=[{name:'Banana',kcal:'105',proteinG:'1.3',carbsG:'',fatG:'',grams:''}];mealSaveDraft()");
eq(day.run("food.mealsByDay['2026-09-22'].map(m=>m.name)"),['Breakfast']);
eq(day.run("foodTotalsForDay('2026-09-22').kcal"),105);
eq(day.run("(food.mealsByDay['2026-09-23']||[]).length"),0);
day.run("addRecipe('Chili',10,[{name:'Turkey',kcal:2000,proteinG:300}]);logRecipe(food.recipes[0].id)");
day.run("addSavedMeal('Shake',[{name:'Whey',kcal:120,proteinG:25}]);logSavedMeal(food.savedMeals[0].id)");
eq(day.run("food.mealsByDay['2026-09-22'].length"),3);
eq(day.run("foodTotalsForDay('2026-09-22').kcal"),425);
click('food-day-prev'); eq(day.run("foodDay()"),'2026-09-21');
click('food-day-next'); click('food-day-next'); eq(day.run("foodDay()"),'2026-09-23'); // clamps at today
day.run("setFoodDay('2026-12-25')"); eq(day.run("foodDay()"),'2026-09-23');          // no future days
click('food-day-prev'); click('food-day-today'); eq(day.run("foodDay()"),'2026-09-23');
// History: days are tappable, and paging goes back a week at a time.
day.run("viewState.foodTab='history'");
ok(day.run("renderFoodHistory().includes('data-act=\"food-open-day\" data-ds=\"2026-09-22\"')"));
click('food-hist-older'); ok(day.run("renderFoodHistory().includes('data-ds=\"2026-09-16\"')"));
ok(!day.run("renderFoodHistory().includes('data-ds=\"2026-09-22\"')"));
click('food-hist-newer'); ok(day.run("renderFoodHistory().includes('data-ds=\"2026-09-22\"')"));
// Deletes ask first; cancelling keeps the data.
day.run("confirm=()=>false");
const mealId=day.run("food.mealsByDay['2026-09-22'][0].id");
day.run("deleteMeal('2026-09-22','"+mealId+"');deleteSavedMeal(food.savedMeals[0].id);deleteRecipe(food.recipes[0].id)");
eq(day.run("[food.mealsByDay['2026-09-22'].length,food.savedMeals.length,food.recipes.length]"),[3,1,1]);
day.run("confirm=()=>true;deleteMeal('2026-09-22','"+mealId+"')");
eq(day.run("food.mealsByDay['2026-09-22'].length"),2);
// Typed text is escaped, including the meal time.
day.run("setFoodDay(null);addMealToDay('2026-09-23',{id:'x1',name:'<b>n</b>',time:'<img src=x onerror=alert(1)>',items:[]})");
ok(!day.run("renderFoodToday()").includes('<img'));
ok(!day.run("renderFoodToday()").includes('<b>n'));
// Bad numbers are rejected rather than saved as negative or silent zero.
for (const bad of ['-5','abc','1e999']){
  day.run("openMealEditor('2026-09-23',null);window._mealEditor.name='Bad';window._mealEditor.items=[{name:'X',kcal:'100',proteinG:'"+bad+"'}];mealSaveDraft()");
  eq(day.run("food.mealsByDay['2026-09-23'].length"),1);
}
day.run("openRecipeEditor(null);window._recipeEditor.name='R';window._recipeEditor.portions='0';recipeSaveDraft()");
eq(day.run("food.recipes.length"),1);
day.run("window._recipeEditor.portions='8';window._recipeEditor.ingredients=[{name:'Oil',kcal:'-1'}];recipeSaveDraft()");
eq(day.run("food.recipes.length"),1);
day.run("window._recipeEditor.ingredients=[{name:'Oil',kcal:'265',fatG:'30'}];recipeSaveDraft()");
eq(day.run("food.recipes.length"),2);
// --- Gate 2: meal categories and goals ---
const g2=app('2026-09-23');
const click2=(act,data={})=>g2.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
// New meals default by time of day today (test clock is 8am), and to no category on a past day.
eq(g2.run("categoryForNow()"),'breakfast');
g2.run("openMealEditor('2026-09-23',null)"); eq(g2.run("window._mealEditor.category"),'breakfast');
g2.run("openMealEditor('2026-09-22',null)"); eq(g2.run("window._mealEditor.category"),'');
ok(g2.el('modal').innerHTML.includes('<option value="post-workout">'));   // meal types are a dropdown since v50
// Chips select, and a second tap clears.
click2('meal-cat',{cat:'lunch'}); eq(g2.run("window._mealEditor.category"),'lunch');
click2('meal-cat',{cat:'lunch'}); eq(g2.run("window._mealEditor.category"),'');
click2('meal-cat',{cat:'not-a-category'}); eq(g2.run("window._mealEditor.category"),'');
// With no name and no category, nothing saves; a category alone names the meal.
g2.run("window._mealEditor.items=[{name:'Stir-fry',kcal:'600',proteinG:'45'}];mealSaveDraft()");
eq(g2.run("(food.mealsByDay['2026-09-22']||[]).length"),0);
click2('meal-cat',{cat:'lunch'}); g2.run("mealSaveDraft()");
eq(g2.run("food.mealsByDay['2026-09-22'].map(m=>[m.name,m.category])"),[['Lunch','lunch']]);
// Day view groups in the fixed order; older meals without a category are grouped by
// name ("Morning Snack") or under Other — at render time only, never rewritten.
g2.run("addMealToDay('2026-09-22',{id:'d1',name:'Dinner',category:'dinner',items:[{name:'Rice',kcal:200}]});"
 +"addMealToDay('2026-09-22',{id:'b1',name:'Breakfast',category:'breakfast',items:[{name:'Strawberries',kcal:24},{name:'Blueberries',kcal:43}]});"
 +"addMealToDay('2026-09-22',{id:'s1',name:'Morning Snack',items:[{name:'Banana',kcal:105}]});"
 +"addMealToDay('2026-09-22',{id:'o1',name:'Pizza',items:[{kcal:300}]});"
 +"addMealToDay('2026-09-22',{id:'x1',name:'Odd',category:'<img src=x>',items:[]});"
 +"addMealToDay('2026-09-22',{id:'w1',name:'After Work',items:[{name:'Gatorade Zero',kcal:0}]})");
eq(g2.run("groupMealsByCategory(food.mealsByDay['2026-09-22']).map(g=>[g.id,g.meals.map(m=>m.id)])"),
  [['breakfast',['b1']],['am-snack',['s1']],['lunch',[g2.run("food.mealsByDay['2026-09-22'][0].id")]],['post-workout',['w1']],['dinner',['d1']],['other',['o1','x1']]]);
const stored=JSON.parse(g2.memory.get('caprica_workout_v2')).food.mealsByDay['2026-09-22'];
eq(stored.find(m=>m.id==='s1').category,undefined);                        // legacy meal untouched
g2.run("setFoodDay('2026-09-22')");
const dayHtml=g2.run("renderFoodToday()");
const order=['>Breakfast<','>Morning Snack<','>Lunch<','>After Work / Workout<','>Dinner<','>Other<'].map(s=>dayHtml.indexOf(s));
ok(order.every((v,i)=>v>=0&&(i===0||v>order[i-1])));
ok(!dayHtml.includes('<img src=x>'));
ok(dayHtml.includes('Strawberries, Blueberries'));                          // item names shown under the category
// History shows what was eaten, under each category.
const hist=g2.run("renderFoodHistory()");
ok(hist.includes('<b>Breakfast</b> Strawberries, Blueberries'));
ok(hist.includes('<b>Morning Snack</b> Banana'));
ok(hist.includes('<b>Other</b> Pizza; Odd'));
// An older build's edit (patch without `category`) keeps the category.
g2.run("updateMeal('2026-09-22','d1',{id:'d1',name:'Dinner',time:'',items:[{name:'Rice',kcal:250}],notes:''})");
eq(g2.run("food.mealsByDay['2026-09-22'].find(m=>m.id==='d1').category"),'dinner');
// Editing a legacy meal shows its inferred category and saves it for real.
g2.run("openMealEditor('2026-09-22','s1')"); eq(g2.run("window._mealEditor.category"),'am-snack');
g2.run("mealSaveDraft()"); eq(g2.run("food.mealsByDay['2026-09-22'].find(m=>m.id==='s1').category"),'am-snack');
// Saved meals carry their category; recipes default by time today, none on a past day.
g2.run("savedPick('b1')"); eq(g2.run("food.savedMeals[0].category"),'breakfast');
g2.run("setFoodDay('2026-09-21');logSavedMeal(food.savedMeals[0].id)");
eq(g2.run("food.mealsByDay['2026-09-21'][0].category"),'breakfast');
g2.run("addRecipe('Chili',10,[{name:'Turkey',kcal:2000}]);logRecipe(food.recipes[0].id)");
eq(g2.run("food.mealsByDay['2026-09-21'][1].category"),'');
g2.run("setFoodDay(null);logRecipe(food.recipes[0].id)");
eq(g2.run("food.mealsByDay['2026-09-23'][0].category"),'breakfast');
// Goals: editable, validated, saved in the synced food slice, and unknown goal fields kept.
g2.run("food.goals.carbsG=250"); click2('edit-goals');
ok(g2.el('modal').innerHTML.includes('data-input="goal-kcal" value="2200"'));
for (const [k,v] of [['kcal','22000'],['kcal',''],['kcal','abc'],['proteinG','-1'],['proteinG','600']]){
  click2('edit-goals'); g2.run("window._goalsEditor."+k+"="+JSON.stringify(v)); click2('goals-save');
  eq(g2.run("[food.goals.kcal,food.goals.proteinG]"),[2200,160]);
}
click2('edit-goals'); g2.run("window._goalsEditor.kcal='2400';window._goalsEditor.proteinG='170.4'"); click2('goals-save');
eq(g2.run("food.goals"),{kcal:2400,proteinG:170,carbsG:250});
eq(JSON.parse(g2.memory.get('caprica_workout_v2')).food.goals,{kcal:2400,proteinG:170,carbsG:250});
ok(g2.run("renderFoodToday()").includes(' / 2400'));
eq(app('2026-09-23',JSON.parse(g2.memory.get('caprica_workout_v2'))).run("food.goals.kcal"),2400);
// --- Recipe partial portions ---
const rp=app('2026-09-23');
const clickR=(act,data={})=>rp.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
rp.run("addRecipe('Stir-fry',8,[{id:'b',name:'Beef',kcal:1600,proteinG:160,grams:1200},{id:'r',name:'Rice',kcal:700,proteinG:14,portions:7},{id:'o',name:'Oil',kcal:240}],{cookedWeightG:2400});"
 +"addRecipe('Chili',10,[{name:'Turkey',kcal:2000,proteinG:300}])");
const SF=rp.run("food.recipes[0].id"), CH=rp.run("food.recipes[1].id");
// Per-portion maths honours an ingredient's own portion count (rice made 7, not 8).
eq(rp.run("recipePerPortion(food.recipes[0])"),{kcal:330,proteinG:22,carbsG:0,fatG:0});
eq(rp.run("recipePortionWeight(food.recipes[0])"),300);
ok(rp.run("renderFoodRecipes()").includes('330 kcal · 22g P / portion'));
ok(rp.run("renderFoodRecipes()").includes('≈300 g each'));
ok(rp.run("renderFoodRecipes()").includes('data-act=\"log-recipe-amount\"'));
// The one-tap button still logs exactly one portion.
clickR('log-recipe',{id:SF});
eq(rp.run("food.mealsByDay['2026-09-23'][0].name"),'Stir-fry (1 portion)');
eq(rp.run("mealMacros(food.mealsByDay['2026-09-23'][0]).kcal"),330);
// Portions: 1.5 of the batch.
clickR('log-recipe-amount',{id:SF}); rp.run("window._recipeLog.value='1.5'");
ok(rp.run("recipeLogPreviewText()").includes('495 kcal'));
clickR('recipe-log-confirm');
eq(rp.run("[food.mealsByDay['2026-09-23'][1].name,mealMacros(food.mealsByDay['2026-09-23'][1]).kcal]"),['Stir-fry (1.5 portions)',495]);
eq(rp.run("food.mealsByDay['2026-09-23'][1].recipe"),{id:SF,portions:1.5});
eq(rp.run("window._recipeLog"),null);
// Grams: 375 g of a 300 g-per-portion batch = 1.25 portions.
clickR('log-recipe-amount',{id:SF}); clickR('recipe-log-mode',{mode:'grams'});
eq(rp.run("window._recipeLog.value"),'300');                                  // 1 portion carried across as grams
rp.run("window._recipeLog.value='375'");
ok(rp.run("recipeLogPreviewText()").includes('= 1.25 portions'));
ok(rp.run("recipeLogPreviewText()").includes('413 kcal'));
clickR('recipe-log-confirm');
const g375=rp.run("food.mealsByDay['2026-09-23'][2]");
eq([g375.name,g375.recipe],['Stir-fry (375 g)',{id:SF,portions:1.25,grams:375}]);
eq(g375.items.map(i=>[i.name,i.kcal]),[['Beef',250],['Rice',125],['Oil',37.5]]);
// Switching modes keeps the amount.
clickR('log-recipe-amount',{id:SF}); rp.run("window._recipeLog.value='1.5'");
clickR('recipe-log-mode',{mode:'grams'}); eq(rp.run("window._recipeLog.value"),'450');
clickR('recipe-log-mode',{mode:'portions'}); eq(rp.run("window._recipeLog.value"),'1.5');
clickR('recipe-log-cancel');
// Grams need a cooked weight; bad amounts are refused and nothing is logged.
clickR('log-recipe-amount',{id:CH}); clickR('recipe-log-mode',{mode:'grams'});
ok(rp.el('modal').innerHTML.includes('Weigh the whole cooked batch'));
rp.run("window._recipeLog.value='300'"); clickR('recipe-log-confirm');
ok(rp.run("recipeLogAmount().error").includes('cooked weight'));
for (const [mode,v,msg] of [['portions','0','above 0'],['portions','-1','above 0'],['portions','abc','above 0'],['portions','21','more than 20'],['portions','','above 0'],['grams','6000','more than 5000']]){
  rp.run("window._recipeLog={id:'"+(mode==='grams'?SF:CH)+"',mode:'"+mode+"',value:"+JSON.stringify(v)+"}");
  ok(rp.run("recipeLogAmount().error").includes(msg));                       // the user is told why
  clickR('recipe-log-confirm');
  ok(rp.el('toast').textContent.includes(msg));
}
eq(rp.run("food.mealsByDay['2026-09-23'].length"),3);
// Logging goes to the day being viewed.
rp.run("setFoodDay('2026-09-22');window._recipeLog={id:'"+CH+"',mode:'portions',value:'0.5'}"); clickR('recipe-log-confirm');
eq(rp.run("[food.mealsByDay['2026-09-22'][0].name,mealMacros(food.mealsByDay['2026-09-22'][0]).kcal]"),['Chili (0.5 portions)',100]);
// Editor: cooked weight and per-ingredient portions are validated, saved, and clearable; other fields kept.
rp.run("openRecipeEditor('"+SF+"')");
ok(rp.el('modal').innerHTML.includes('data-input="recipe-cooked"') && rp.el('modal').innerHTML.includes('value="2400"'));
ok(rp.el('modal').innerHTML.includes('data-input="ing-portions" data-index="1"'));
rp.run("window._recipeEditor.cookedWeightG='-5';recipeSaveDraft()"); eq(rp.run("food.recipes[0].cookedWeightG"),2400);
rp.run("window._recipeEditor.cookedWeightG='2000';window._recipeEditor.ingredients[1].portions='0';recipeSaveDraft()"); eq(rp.run("food.recipes[0].cookedWeightG"),2400);
rp.run("window._recipeEditor.ingredients[1].portions='7';window._recipeEditor.ingredients[0].futureField=1;recipeSaveDraft()");
eq(rp.run("[food.recipes[0].cookedWeightG,food.recipes[0].ingredients.map(i=>i.portions),food.recipes[0].ingredients[0].futureField]"),[2000,[null,7,null],1]);   // eq() round-trips through JSON: unset shows as null
rp.run("openRecipeEditor('"+SF+"');window._recipeEditor.cookedWeightG='';window._recipeEditor.ingredients[1].portions='';recipeSaveDraft()");
const savedR=JSON.parse(rp.memory.get('caprica_workout_v2')).food.recipes[0];
eq(['cookedWeightG' in savedR,'portions' in savedR.ingredients[1]],[false,false]);
rp.run("openRecipeEditor(null);window._recipeEditor.name='New';window._recipeEditor.cookedWeightG='1800';window._recipeEditor.ingredients=[{name:'X',kcal:'900'}];recipeSaveDraft()");
eq(rp.run("food.recipes[2].cookedWeightG"),1800);
// Old recipes (no cooked weight, no ingredient portions) behave exactly as before.
eq(rp.run("recipePerPortion(food.recipes[1]).kcal"),200);

// --- Editing saved meals ---
const sm=app('2026-09-23');
const clickS=(act,data={})=>sm.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
sm.run("addSavedMeal('Shake',[{id:'w',name:'Whey',kcal:120,proteinG:25,source:'ai',confidence:'high'}],'post-workout');food.savedMeals[0].futureKey='kept';saveState()");
const SM=sm.run("food.savedMeals[0].id");
ok(sm.run("renderFoodSaved()").includes('data-act=\"edit-saved-meal\" data-id=\"'+SM+'\"'));
ok(sm.run("renderFoodSaved()").includes('After Work / Workout · 120 kcal'));
// Log it once before editing: that logged copy must not change afterwards.
clickS('log-saved-meal',{id:SM});
// The editor opens in saved mode: chips, name and items, but no date, time, notes or photo.
clickS('edit-saved-meal',{id:SM});
const smHtml=sm.el('modal').innerHTML;
ok(smHtml.includes('Edit saved meal')); ok(smHtml.includes('<option value="post-workout" selected>'));
ok(!smHtml.includes('data-input="meal-time"')); ok(!smHtml.includes('data-input="meal-notes"')); ok(!smHtml.includes('meal-photo'));
eq(sm.run("[window._mealEditor.kind,window._mealEditor.name,window._mealEditor.category,window._mealEditor.items.map(i=>i.name)]"),['saved','Shake','post-workout',['Whey']]);
// Bad numbers and an empty item list are refused; nothing changes.
sm.run("window._mealEditor.items[0].kcal='-1';mealSaveDraft()");
eq(sm.run("food.savedMeals[0].items[0].kcal"),120);
sm.run("window._mealEditor.items=[{name:'',kcal:''}];mealSaveDraft()");
ok(sm.el('toast').textContent.includes('at least one item')); eq(sm.run("food.savedMeals[0].items.length"),1);
// A real edit: rename, change category, change an amount, add an item.
sm.run("window._mealEditor.name='Shake + banana';window._mealEditor.items=[{id:'w',name:'Whey',kcal:'130',proteinG:'26',source:'ai',confidence:'high'},{name:'Banana',kcal:'105',proteinG:'1.3'}]");
clickS('meal-cat',{cat:'am-snack'}); clickS('meal-save');
const edited=sm.run("food.savedMeals[0]");
eq([edited.id,edited.name,edited.category,edited.items.map(i=>[i.name,i.kcal]),edited.items[0].source,edited.futureKey],
   [SM,'Shake + banana','am-snack',[['Whey',130],['Banana',105]],'ai','kept']);
eq(sm.run("food.savedMeals.length"),1);                                         // updated in place, not duplicated
eq(sm.run("window._mealEditor"),null);
eq(JSON.parse(sm.memory.get('caprica_workout_v2')).food.savedMeals[0].name,'Shake + banana');   // persisted
// The meal logged before the edit is unchanged; logging now uses the new version.
eq(sm.run("food.mealsByDay['2026-09-23'].map(m=>[m.name,mealMacros(m).kcal])"),[['Shake',120]]);
clickS('log-saved-meal',{id:SM});
eq(sm.run("food.mealsByDay['2026-09-23'].map(m=>[m.name,m.category,mealMacros(m).kcal])"),[['Shake','post-workout',120],['Shake + banana','am-snack',235]]);
// Clearing the category removes it; a blank name then isn't allowed.
clickS('edit-saved-meal',{id:SM}); clickS('meal-cat',{cat:'am-snack'});
sm.run("window._mealEditor.name='';mealSaveDraft()"); eq(sm.run("food.savedMeals[0].name"),'Shake + banana');
sm.run("window._mealEditor.name='Shake';mealSaveDraft()");
eq(sm.run("['category' in food.savedMeals[0],food.savedMeals[0].name]"),[false,'Shake']);
// Editing a saved meal that another device deleted meanwhile doesn't resurrect it.
clickS('edit-saved-meal',{id:SM}); sm.run("food.savedMeals=[];mealSaveDraft()");
eq(sm.run("food.savedMeals.length"),0); ok(sm.el('toast').textContent.includes('no longer exists'));
// Cancel leaves it alone; ordinary meal editing is unaffected by the saved mode.
sm.run("addSavedMeal('Oats',[{name:'Oats',kcal:300}])"); clickS('edit-saved-meal',{id:sm.run("food.savedMeals[0].id")});
sm.run("window._mealEditor.name='Changed'"); clickS('meal-cancel'); eq(sm.run("food.savedMeals[0].name"),'Oats');
sm.run("openMealEditor('2026-09-23',null)"); ok(sm.el('modal').innerHTML.includes('data-input="meal-time"')); ok(sm.el('modal').innerHTML.includes('meal-photo'));
// New saved meal from scratch: same saved-mode editor, empty; saving adds it and logs nothing.
ok(sm.run("renderFoodSaved()").includes('data-act=\"new-saved-meal\"'));
const loggedBefore=sm.run("JSON.stringify(food.mealsByDay)");
clickS('new-saved-meal');
ok(sm.el('modal').innerHTML.includes('New saved meal')); ok(!sm.el('modal').innerHTML.includes('data-input="meal-time"'));
eq(sm.run("[window._mealEditor.kind,window._mealEditor.savedId,window._mealEditor.category,window._mealEditor.items.length]"),['saved',null,'',0]);   // no starter row since v50
sm.run("mealSaveDraft()"); ok(sm.el('toast').textContent.includes('Pick a meal'));      // no name, no category
sm.run("window._mealEditor.name='Empty';mealSaveDraft()"); ok(sm.el('toast').textContent.includes('at least one item'));
sm.run("window._mealEditor.items=[{name:'Greek yogurt',kcal:'-3'}];mealSaveDraft()"); eq(sm.run("food.savedMeals.length"),1);
clickS('meal-cat',{cat:'pm-snack'});
sm.run("window._mealEditor.name='';window._mealEditor.items=[{name:'Greek yogurt',kcal:'60',proteinG:'6'},{name:'Hummus',kcal:'100',proteinG:'3'}]"); clickS('meal-save');
eq(sm.run("food.savedMeals.length"),2);
eq(sm.run("[food.savedMeals[1].name,food.savedMeals[1].category,food.savedMeals[1].items.map(i=>[i.name,i.kcal])]"),['Afternoon Snack','pm-snack',[['Greek yogurt',60],['Hummus',100]]]);
eq(sm.run("JSON.stringify(food.mealsByDay)"),loggedBefore);                         // nothing logged
eq(JSON.parse(sm.memory.get('caprica_workout_v2')).food.savedMeals.length,2);           // persisted
eq(sm.run("window._mealEditor"),null);
// ...and it logs like any other saved meal.
clickS('log-saved-meal',{id:sm.run("food.savedMeals[1].id")});
eq(sm.run("food.mealsByDay['2026-09-23'].slice(-1).map(m=>[m.category,mealMacros(m).kcal])"),[['pm-snack',160]]);

// --- Import saved meals ---
const im=app('2026-09-23');
const clickI=(act,data={})=>im.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
const typeI=v=>im.run("handleFoodInput({target:{dataset:{input:'import-text'},value:"+JSON.stringify(v)+"}})");
// The exact text handed to William for his three daily meals.
const THREE={savedMeals:[
 {name:'Breakfast coffee',category:'Breakfast',items:[{name:'Whey isolate, vanilla (1 scoop)',kcal:120,proteinG:27,carbsG:2,fatG:0.5,grams:32},{name:'Creatine',kcal:0,grams:5},{name:'Silk protein almond/cashew, 60 mL',kcal:22,proteinG:1.9},{name:'International Delight Zero, 40 mL',kcal:40}]},
 {name:'Banana + Premier Protein',category:'Morning Snack',items:[{name:'Banana, medium',kcal:105,proteinG:1.3,carbsG:27,fatG:0.4,grams:118},{name:'Premier Protein Chocolate',kcal:160,proteinG:30,carbsG:4,fatG:3}]},
 {name:'Post-workout shake',category:'After Work / Workout',items:[{name:'Whey isolate, vanilla (1 scoop)',kcal:120,proteinG:27,carbsG:2,fatG:0.5,grams:32},{name:'Silk protein almond/cashew, 250 mL',kcal:90,proteinG:8},{name:'Water, 125 mL',kcal:0},{name:'Gatorade Zero',kcal:10}]}]};
im.run("addMealToDay('2026-09-23',{id:'keep',name:'Lunch',category:'lunch',items:[{name:'Rice',kcal:195}]})");
const loggedI=im.run("JSON.stringify(food.mealsByDay)");
ok(im.run("renderFoodSaved()").includes('data-act=\"import-saved-meals\"'));
clickI('import-saved-meals'); ok(im.el('modal').innerHTML.includes('Import saved meals'));
typeI(JSON.stringify(THREE,null,1)); clickI('import-check');
eq(im.run("window._importSaved.result.meals.map(m=>[m.name,m.category,m.replacesId,Math.round(mealMacros(m).kcal)])"),
  [['Breakfast coffee','breakfast',null,182],['Banana + Premier Protein','am-snack',null,265],['Post-workout shake','post-workout',null,220]]);
ok(im.el('modal').innerHTML.includes('3 new · 0 will replace')); ok(im.el('modal').innerHTML.includes('Import 3 saved meals'));
eq(im.run("(food.savedMeals||[]).length"),0);                                    // Check saves nothing
clickI('import-apply');
eq(im.run("food.savedMeals.map(s=>[s.name,s.category,Math.round(mealMacros(s).kcal),Math.round(mealMacros(s).proteinG)])"),
  [['Breakfast coffee','breakfast',182,29],['Banana + Premier Protein','am-snack',265,31],['Post-workout shake','post-workout',220,35]]);
ok(im.el('toast').textContent.includes('3 new, 0 updated'));
eq(JSON.parse(im.memory.get('caprica_workout_v2')).food.savedMeals.length,3);       // persisted (and so synced)
eq(im.run("JSON.stringify(food.mealsByDay)"),loggedI);                            // logged meals untouched
eq(im.run("window._importSaved"),null);
// Importing again updates in place (case-insensitive name match): no duplicates, ids and extra fields kept.
const idsI=JSON.parse(JSON.stringify(im.run("food.savedMeals.map(s=>s.id)"))); im.run("food.savedMeals[0].futureKey='kept'");
const again=JSON.parse(JSON.stringify(THREE)); again.savedMeals[0].name='BREAKFAST COFFEE'; again.savedMeals[0].items[0].kcal=130;
clickI('import-saved-meals'); typeI(JSON.stringify(again)); clickI('import-check');
ok(im.el('modal').innerHTML.includes('0 new · 3 will replace'));
clickI('import-apply');
eq(im.run("[food.savedMeals.length,food.savedMeals.map(s=>s.id),food.savedMeals[0].name,food.savedMeals[0].items[0].kcal,food.savedMeals[0].futureKey]"),
  [3,idsI,'BREAKFAST COFFEE',130,'kept']);
ok(im.el('toast').textContent.includes('0 new, 3 updated'));
// A bare array, category ids, numeric strings and protein/carbs/fat aliases are accepted.
eq(im.run("parseSavedMealsImport("+JSON.stringify(JSON.stringify([{category:'dinner',items:[{name:'Soup',kcal:'150',protein:'9',carbs:12,fat:'4'}]}]))+").meals[0]").items.map(i=>[i.kcal,i.proteinG,i.carbsG,i.fatG]),[[150,9,12,4]]);
eq(im.run("parseSavedMealsImport('[{\"category\":\"dinner\",\"items\":[{\"kcal\":1}]}]').meals[0].name"),'Dinner');   // category names it
// Bad input: clear message, nothing imported (all-or-nothing).
const badCases=[
 ['',"Nothing to import"],['{not json',"valid import text"],['{"meals":[]}',"Expected a list"],['[]',"empty"],
 ['[{"name":"A","category":"Brunch","items":[{"kcal":1}]}]','unknown category'],
 ['[{"name":"A","items":[{"kcal":-5}]}]','kcal must be a number'],['[{"name":"A","items":[{"kcal":"abc"}]}]','kcal must be a number'],
 ['[{"name":"A","items":[{"kcal":20000}]}]','from 0 to 10000'],['[{"name":"A","items":[]}]','at least one item'],
 ['[{"items":[{"kcal":1}]}]','name or a category'],['[{"name":"A","items":[{"kcal":1}]},{"name":"a","items":[{"kcal":2}]}]','appears twice'],
 ['[{"name":"A","items":["x"]}]','not an item'],['[5]','not a meal'],
 [JSON.stringify(Array.from({length:51},(_,i)=>({name:'M'+i,items:[{kcal:1}]}))),'At most 50'],
 ['x'.repeat(200001),'too much text'],
 ['[{"name":"Good","items":[{"kcal":1}]},{"name":"Bad","items":[{"kcal":-1}]}]','Meal 2'],     // one bad meal blocks the good one
];
for (const [text,msg] of badCases){
  const before=im.run("JSON.stringify(food.savedMeals)");
  clickI('import-saved-meals'); typeI(text); clickI('import-check');
  ok(im.run("window._importSaved.result.errors.join(' ')").includes(msg));
  ok(im.el('modal').innerHTML.includes('Nothing will be imported'));
  ok(!im.el('modal').innerHTML.includes('import-apply'));
  clickI('import-apply');                                                        // even forced, nothing happens
  eq(im.run("JSON.stringify(food.savedMeals)"),before);
  clickI('import-cancel');
}
// Pasted text is escaped in the preview and in error messages.
clickI('import-saved-meals'); typeI('[{"name":"<img src=x onerror=alert(1)>","items":[{"name":"<b>i</b>","kcal":1}]}]'); clickI('import-check');
ok(!im.el('modal').innerHTML.includes('<img')); ok(im.el('modal').innerHTML.includes('&lt;img'));
typeI('[{"name":"A","category":"<i>x</i>","items":[{"kcal":1}]}]'); clickI('import-check');
ok(!im.el('modal').innerHTML.includes('<i>x</i>'));
// Editing the text after Check clears the preview, and Import re-checks the current text.
typeI(JSON.stringify(THREE)); clickI('import-check'); ok(im.el('modal').innerHTML.includes('import-apply'));
im.el('import-result').innerHTML='stale preview'; typeI('{broken'); eq(im.el('import-result').innerHTML,''); eq(im.run("window._importSaved.result"),null);
const beforeForced=im.run("JSON.stringify(food.savedMeals)");
clickI('import-apply'); eq(im.run("JSON.stringify(food.savedMeals)"),beforeForced);
ok(im.run("window._importSaved.result.errors[0]").includes('valid import text'));
clickI('import-cancel'); eq(im.run("window._importSaved"),null);

// --- Public site: only the app is served (netlify.toml hides everything else) ---
{
  const root=path.join(__dirname,'..');
  const toml=fs.readFileSync(path.join(root,'netlify.toml'),'utf8').replace(/\r\n/g,'\n');
  const blocks=toml.split('[[redirects]]').slice(1);
  ok(blocks.length>=13);
  for (const b of blocks){                                                           // every rule is a forced 404
    ok(/\n\s*from = "\/[^"]+"/.test(b)); ok(/\n\s*status = 404\b/.test(b)); ok(/\n\s*force = true\b/.test(b));
  }
  const hidden=new Set(blocks.map(b=>b.match(/from = "\/([^"/*]+)(\/\*)?"/)[1]));
  const APP=new Set(['index.html','sw.js','manifest.json','icon-192.png','icon-512.png']);
  const IGNORE=new Set(['.git','.netlify','.claude','node_modules']);                  // never deployed / local only
  const exposed=fs.readdirSync(root).filter(n=>!APP.has(n)&&!IGNORE.has(n)&&!hidden.has(n));
  eq(exposed,[]);                                                                    // a new top-level file or folder must be added to netlify.toml
  for (const a of APP) ok(!hidden.has(a));                                           // and the app itself is never hidden
}

// --- Admin tab ---
{
  const ad=app('2026-09-25');
  const clickA=(act,data={})=>ad.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
  // The app's version and the service worker's must match (they're bumped together).
  const swVersion=fs.readFileSync(path.join(__dirname,'..','sw.js'),'utf8').match(/VERSION = '([^']+)'/)[1];
  eq(ad.run("APP_VERSION"),swVersion);
  // The header toolbar no longer carries the data buttons; the Admin tab exists.
  const toolbar=html.slice(html.indexOf('<div class="toolbar">'),html.indexOf('<div class="view-bar"'));
  for (const f of ['exportCSV()','exportBackup()','openSyncModal()',"'restore-file').click()"]) ok(!toolbar.includes(f));
  ok(toolbar.includes('id="restore-file"')); ok(toolbar.includes('id="install-btn"'));
  ok(html.includes('data-section="admin" id="admin-seg"')); ok(html.includes('id="admin-badge"'));
  // Switching to Admin is navigation: remembered per device, never saved or synced.
  ad.memory.set('caprica_workout_sync_key','bw-'+'0'.repeat(48));
  ad.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false,lastSync:'2026-09-25T10:00:00'}));
  const blobA=ad.memory.get('caprica_workout_v2');
  ad.run("switchSection('admin')");
  eq(ad.run("viewState.section"),'admin');
  eq(ad.memory.get('caprica_workout_v2'),blobA); eq(JSON.parse(ad.memory.get('caprica_workout_sync_meta')).dirty,false);
  eq(JSON.parse(ad.memory.get('caprica_workout_v2_view')).section,'admin');
  const reopened=app('2026-09-25'); reopened.memory.set('caprica_workout_v2_view',JSON.stringify({section:'admin',foodTab:'today'})); reopened.run("loadState()");
  eq(reopened.run("viewState.section"),'admin');
  ad.run("switchSection('nonsense')"); eq(ad.run("viewState.section"),'admin');
  // The page: sync status, inbox, backup/restore, export, version.
  const page=ad.el('workout-container').innerHTML;
  for (const s of ['☁️ Sync','Sync now','Sync settings','📥 Claude inbox','💾 Backup','♻️ Restore','📥 Workout CSV','Unsynced changes on this device: <b>no</b>','App version '+swVersion,'<div class="ver">'+swVersion+' · Admin'])
    ok(page.includes(s));
  ok(page.includes('Gym</b>')===false && page.includes('your Gym workouts'));
  // Without sync: an invitation to set it up instead of status.
  const noSync=app('2026-09-25'); noSync.run("switchSection('admin')");
  ok(noSync.el('workout-container').innerHTML.includes('Set up sync')); ok(!noSync.el('workout-container').innerHTML.includes('Sync now'));
  // Sync problems show on the More (Admin) tab's badge from anywhere, and on the page; details are escaped.
  ad.run("setSyncStatus('offline')"); ok(ad.el('admin-badge').textContent==='📴');
  ad.run("setSyncStatus('error','<img src=x>')"); ok(ad.el('admin-badge').textContent==='⚠️');
  ok(ad.el('workout-container').innerHTML.includes('Last attempt failed: &lt;img')); ok(!ad.el('workout-container').innerHTML.includes('<img src=x>'));
  ad.run("setSyncStatus('ok')"); eq(ad.el('admin-badge').textContent,'');   // v59: badge cleared, label untouched
  ad.run("switchSection('food');setSyncStatus('conflict')"); ok(ad.el('admin-badge').textContent==='⚠️');
  ok(!ad.el('workout-container').innerHTML.includes('Claude inbox'));                  // didn't redraw Admin over Food
  ad.run("switchSection('admin');setSyncStatus('ok')");
  // Unsynced changes and a stale sync are shown.
  ad.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:true,lastSync:'2026-09-01T10:00:00'}));
  ad.run("render()"); ok(ad.el('workout-container').innerHTML.includes('Unsynced changes on this device: <b>yes</b>'));
  ok(ad.el('workout-container').innerHTML.includes('over a week ago'));
  // Inbox card reflects waiting suggestions.
  ad.run("food.inbox={key:'ib-'+'e'.repeat(48)};inboxState.rows=[{id:'q1',days:[]},{id:'q2',days:[]}];render()");
  ok(ad.el('workout-container').innerHTML.includes('<b>2 suggestions</b> waiting')); ok(ad.el('workout-container').innerHTML.includes('data-act="inbox-review"'));
  ad.run("inboxState.rows=[]");
  // Every button reaches the same function as before.
  ad.run("window.__hit=[];syncNow=()=>window.__hit.push('sync');openSyncModal=()=>window.__hit.push('settings');exportBackup=()=>window.__hit.push('backup');exportCSV=()=>window.__hit.push('csv')");
  ad.el('restore-file').click=()=>ad.run("window.__hit.push('restore')");
  for (const a of ['admin-sync-now','admin-sync-settings','admin-backup','admin-restore','admin-csv']) clickA(a);
  eq(JSON.parse(JSON.stringify(ad.run("window.__hit"))),['sync','settings','backup','restore','csv']);
}

// --- Search-first meal editor (v50) ---
{
  const me=app('2026-09-25');
  const clickM=(act,data={})=>me.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
  const typeM=(input,v,i)=>me.run("handleFoodInput({target:{dataset:{input:"+JSON.stringify(input)+(i!=null?",index:'"+i+"'":"")+"},value:"+JSON.stringify(v)+"}})");
  const modal=()=>me.el('modal').innerHTML;
  // Time fills in for today (test clock: 8:00 AM); a past day stays blank; an existing meal keeps its time.
  me.run("openMealEditor('2026-09-25',null)"); eq(me.run("window._mealEditor.time"),'8:00 AM'); ok(modal().includes('value="8:00 AM"'));
  eq(me.run("nowTimeLabel()"),'8:00 AM');
  eq(me.run("[nowTimeLabel(new Date(2026,8,25,18,42)),nowTimeLabel(new Date(2026,8,25,0,5)),nowTimeLabel(new Date(2026,8,25,12,0))]"),['6:42 PM','12:05 AM','12:00 PM']);
  me.run("openMealEditor('2026-09-24',null)"); eq(me.run("window._mealEditor.time"),'');
  me.run("addMealToDay('2026-09-24',{id:'t1',name:'Lunch',category:'lunch',time:'12:15 PM',items:[{name:'Soup',kcal:150}]});openMealEditor('2026-09-24','t1')");
  eq(me.run("window._mealEditor.time"),'12:15 PM');
  // Layout: search bar first, then Add manually / Photo; no starter row; name/notes folded away.
  me.run("openMealEditor('2026-09-25',null)");
  const h=modal();
  ok(h.indexOf('data-act="fs-open"')<h.indexOf('data-act="meal-add-item"')); ok(h.includes('✏️ Add manually')); ok(h.includes('data-act="meal-photo-open"'));
  eq(me.run("window._mealEditor.items.length"),0); ok(h.includes('Search for a food to add it'));
  ok(!h.includes('data-input="meal-name"')); ok(!h.includes('data-input="meal-notes"')); ok(!h.includes('data-input="meal-ai-desc"'));
  clickM('meal-more'); ok(modal().includes('data-input="meal-name"') && modal().includes('data-input="meal-notes"'));
  typeM('meal-name','Big lunch'); clickM('meal-more'); ok(modal().includes('More details <span class="meal-more-sum">(Big lunch)</span>'));
  clickM('meal-photo-open'); ok(modal().includes('data-input="meal-ai-desc"')); clickM('meal-photo-open'); ok(!modal().includes('data-input="meal-ai-desc"'));
  // Meal type is a dropdown: built-ins, then custom, then "Add another…".
  ok(h.includes('<option value="breakfast" selected>Breakfast</option>')); ok(h.includes('<option value="__add__">'));
  typeM('meal-cat-select','dinner'); eq(me.run("window._mealEditor.category"),'dinner');
  typeM('meal-cat-select','bogus'); eq(me.run("window._mealEditor.category"),'');
  // Adding a custom type: named, saved (synced with food), selected, listed after the built-ins.
  me.run("prompt=()=>'  Pre-bed   snack '"); typeM('meal-cat-select','__add__');
  const cid=me.run("window._mealEditor.category"); ok(/^c-/.test(cid));
  eq(me.run("customCategories()"),[{id:cid,label:'Pre-bed snack'}]);
  eq(JSON.parse(me.memory.get('caprica_workout_v2')).food.customCategories,[{id:cid,label:'Pre-bed snack'}]);
  ok(modal().indexOf('>Evening Snack<')<modal().indexOf('>Pre-bed snack<') && modal().indexOf('>Pre-bed snack<')<modal().indexOf('Add another'));
  // Re-adding the same (or a built-in) name reuses it; cancel or blank changes nothing.
  me.run("prompt=()=>'PRE-BED SNACK'"); typeM('meal-cat-select','__add__'); eq(me.run("[window._mealEditor.category,customCategories().length]"),[cid,1]);
  me.run("prompt=()=>'breakfast'"); typeM('meal-cat-select','__add__'); eq(me.run("[window._mealEditor.category,customCategories().length]"),['breakfast',1]);
  me.run("prompt=()=>null"); typeM('meal-cat-select','__add__'); eq(me.run("[window._mealEditor.category,customCategories().length]"),['breakfast',1]);
  me.run("prompt=()=>'   '"); typeM('meal-cat-select','__add__'); eq(me.run("customCategories().length"),1);
  me.run("prompt=()=>'x'.repeat(50)"); typeM('meal-cat-select','__add__'); eq(me.run("customCategories()[1].label.length"),30);
  // Junk in synced data is ignored.
  me.run("food.customCategories.push({id:'<b>',label:'Bad'},{id:'c-ok-1',label:''},null)"); eq(me.run("customCategories().length"),2);
  me.run("food.customCategories.push({id:'c-long-1',label:'y'.repeat(80)})"); eq(me.run("customCategories()[2].label.length"),30);   // over-long name from another device
  me.run("food.customCategories.pop()");
  // Custom types work everywhere categories do: grouping, history, labels, import/inbox by name.
  me.run("addMealToDay('2026-09-25',{id:'p1',name:'Tea',category:'"+cid+"',items:[{name:'Tea',kcal:2}]});addMealToDay('2026-09-25',{id:'p2',name:'Pizza',items:[{kcal:300}]});"
    +"addMealToDay('2026-09-25',{id:'p3',name:'Breakfast',category:'breakfast',items:[{name:'Oats',kcal:300}]})");
  eq(me.run("groupMealsByCategory(food.mealsByDay['2026-09-25']).map(g=>g.label)"),['Breakfast','Pre-bed snack','Other']);
  ok(me.run("renderFoodHistory()").includes('<b>Pre-bed snack</b> Tea'));
  eq(me.run("resolveCategory('pre-bed snack').id"),cid);
  eq(me.run("parseInboxPayload({days:[{date:'2026-09-25',meals:[{category:'Pre-bed snack',items:[{kcal:1}]}]}]}).days[0].meals[0].category"),cid);
  // Items are cards; tap one to edit it with labelled fields; Done closes it.
  me.run("openMealEditor('2026-09-25',null);window._mealEditor.items=[{name:'Jasmine rice, cooked',kcal:195,proteinG:4,carbsG:42.3,fatG:0.4,grams:150,source:'cnf'},{name:'Whey',kcal:120,proteinG:27}];renderMealEditor()");
  let c=modal();
  ok(c.includes('<span class="mic-name">Jasmine rice, cooked</span><span class="mic-kcal">195 kcal</span>')); ok(c.includes('150 g · 4g P · 42.3g C · 0.4g F'));
  ok(c.includes('Health Canada')); ok(!c.includes('data-input="item-kcal"'));
  ok(c.includes('<b>This meal: 315 kcal</b> · 31g P'));
  clickM('item-edit',{index:'1'}); c=modal();
  ok(c.includes('<span>Protein (g)</span>')); ok(c.includes('data-input="item-kcal" data-index="1" placeholder="0" value="120"')); ok(!c.includes('data-index="0" value="195"'));
  typeM('item-kcal','150',1); ok(me.el('meal-total').innerHTML.includes('This meal: 345 kcal'));   // total updates as you type
  clickM('item-done'); ok(!modal().includes('data-input="item-kcal"')); ok(modal().includes('<span class="mic-kcal">150 kcal</span>'));
  // Add manually opens a new empty card, ready to type.
  clickM('meal-add-item'); eq(me.run("[window._mealEditor.items.length,window._mealEditor.editing]"),[3,2]); ok(modal().includes('data-input="item-name" data-index="2"'));
  // Removing a card above the open one keeps the right card open.
  clickM('meal-remove-item',{index:'0'}); eq(me.run("[window._mealEditor.items.length,window._mealEditor.editing]"),[2,1]);
  clickM('meal-remove-item',{index:'1'}); eq(me.run("[window._mealEditor.items.length,window._mealEditor.editing]"),[1,null]);
  // A bad number opens the card that has it.
  me.run("window._mealEditor.items.push({name:'Bad',kcal:'-5'});window._mealEditor.editing=null;mealSaveDraft()");
  eq(me.run("window._mealEditor.editing"),1); ok(me.el('toast').textContent.includes('kcal must be a number'));
  // Empty total hidden; no items -> no total line.
  me.run("window._mealEditor.items=[];renderMealEditor()"); ok(modal().includes('<div class="meal-total" id="meal-total"></div>'));
  // Saved-meal mode: name up top, no time/photo/details; its dropdown says "No meal type".
  me.run("openSavedMealEditor(null)"); c=modal();
  ok(c.includes('data-input="meal-name"')); ok(!c.includes('data-input="meal-time"')); ok(!c.includes('meal-photo')); ok(!c.includes('meal-more')); ok(c.includes('— No meal type —'));
  // Names in cards are escaped.
  me.run("openMealEditor('2026-09-25',null);window._mealEditor.items=[{name:'<img src=x>',kcal:1}];renderMealEditor()"); ok(!modal().includes('<img src=x>'));
}

(async()=>{
  // --- Local test copies never sync (a junk row was created this way on 2026-09-25) ---
  for (const loc of [{hostname:'localhost',protocol:'http:'},{hostname:'127.0.0.1',protocol:'http:'},{hostname:'',protocol:'file:'},{hostname:'app.localhost',protocol:'http:'}]){
    const lt=app('2026-09-25');
    lt.memory.set('caprica_workout_sync_key','bw-'+'0'.repeat(48));
    lt.memory.set('caprica_workout_sync_meta',JSON.stringify({dirty:true}));
    lt.run("navigator.onLine=true;window.__sb=[];fetch=async(u)=>{window.__sb.push(String(u));return {ok:true,status:200,json:async()=>[]};};location.hostname="+JSON.stringify(loc.hostname)+";location.protocol="+JSON.stringify(loc.protocol));
    ok(lt.run("isLocalTestCopy()"));
    await lt.run("syncNow(false)"); ok(lt.el('toast').textContent.includes('off on local test copies'));
    await lt.run("sbReq('workout_state').then(()=>'sent',e=>e.message)").then(m=>ok(m.includes('off on local')));
    await lt.run("resolveConflict('mine')").catch(()=>{});
    lt.run("window._conflictRemote={updated_at:'t',data:{}}"); await lt.run("resolveConflict('mine')");
    eq(lt.run("window.__sb.length"),0);                                              // not one request reached Supabase
  }
  { const live=app('2026-09-25'); live.run("location.hostname='workout-tracker-app-403.netlify.app';location.protocol='https:'"); ok(!live.run("isLocalTestCopy()")); }

  // --- Food search: app side ---
  const fx=app('2026-09-25');
  const tick=()=>new Promise(r=>setImmediate(r));
  const clickF=(act,data={})=>fx.run("(()=>{const e={dataset:"+JSON.stringify({act,...data})+"};e.closest=()=>e;handleFoodClick({target:e});})()");
  const typeF=(input,v)=>fx.run("handleFoodInput({target:{dataset:{input:"+JSON.stringify(input)+"},value:"+JSON.stringify(v)+"}})");
  fx.run("navigator.onLine=true;window.__f=[];window.__failNA=false;"
    +"window.__cnf=[{food_code:1704,food_description:'Banana, raw'},{food_code:3957,food_description:'Pie, fried, fruit (apple, blueberry, peach, strawberry)'},"
    +"{food_code:1705,food_description:'Blueberry, raw'},{food_code:842,food_description:'Chicken, broiler, breast, meat, roasted'},{food_code:571,food_description:'Chicken, broiler, giblets, raw'},{food_code:1579,food_description:'Guava, strawberry, raw'},{food_code:1686,food_description:'Strawberry, frozen, sweetened, whole'},{food_code:'x',food_description:5}];"
    +"window.__na={1704:[{nutrient_name_id:208,nutrient_value:89},{nutrient_name_id:203,nutrient_value:1.09},{nutrient_name_id:205,nutrient_value:22.84},{nutrient_name_id:204,nutrient_value:0.33},{nutrient_name_id:291,nutrient_value:2.6}]};"
    +"window.__ss={1704:[{measure_name:'1 medium (18-20cm)',conversion_factor_value:1.18},{measure_name:'250ml slices',conversion_factor_value:1.58503},{measure_name:'bad',conversion_factor_value:'x'}]};"
    +"window.__off=[{code:'0643843714477',name:'Chocolate Protein Shake <img src=x>',brand:'Premier Protein',per100:{kcal:49.2,proteinG:9.2,carbsG:1.2,fatG:0.9},perServing:null,serving:null,suspect:false},"
    +"{code:'0643843715924',name:'Premier protein',brand:'Premier Protein',per100:{kcal:0.2,proteinG:30,carbsG:5,fatG:3},serving:null,suspect:true},"
    +"{code:'0000000000123',name:'Shake, per serving only',brand:'',per100:null,perServing:{kcal:160,proteinG:30,carbsG:4,fatG:3},serving:null,suspect:false}];"
    +"window.__prod={'0643843714477':{code:'0643843714477',name:'Chocolate Protein Shake',brand:'Premier Protein',per100:{kcal:49.2,proteinG:9.2,carbsG:1.2,fatG:0.9},perServing:{kcal:160,proteinG:30,carbsG:4,fatG:3},serving:{label:'1 Shake (325 ml)',grams:325},suspect:false}};"
    +"fetch=async(u)=>{u=String(u);window.__f.push(u);"
    +"if(u.startsWith(CNF_API+'/food/'))return {ok:true,status:200,json:async()=>window.__cnf};"
    +"if(u.includes('/nutrientamount/')){if(window.__failNA)throw new Error('offline');return {ok:true,status:200,json:async()=>window.__na[u.match(/id=(\\d+)/)[1]]||[]};}"
    +"if(u.includes('/servingsize/'))return {ok:true,status:200,json:async()=>window.__ss[u.match(/id=(\\d+)/)[1]]||[]};"
    +"if(u.startsWith('/api/food-search?q='))return {ok:true,status:200,json:async()=>({results:window.__off})};"
    +"if(u.startsWith('/api/food-search?code=')){const p=window.__prod[decodeURIComponent(u.split('code=')[1])];return p?{ok:true,status:200,json:async()=>({product:p})}:{ok:false,status:404,json:async()=>({error:'not_found'})};}"
    +"throw new Error('unexpected '+u);}");
  fx.run("addMealToDay('2026-09-24',{id:'m1',name:'Lunch',category:'lunch',items:[{name:'Jasmine rice, cooked',kcal:195,proteinG:4,carbsG:42.3,fatG:0.4,grams:150},{name:'Batch 27',kcal:5}]});"
    +"addRecipe('Chili',10,[{name:'Turkey, whole batch',kcal:2000,proteinG:300},{name:'Beans',kcal:900,proteinG:60,grams:1600}])");
  const blobBefore=fx.memory.get('caprica_workout_v2');
  // The editor offers search; opening it loads Health Canada's list once and shows your recent foods.
  fx.run("openMealEditor('2026-09-25',null)"); ok(fx.el('modal').innerHTML.includes('data-act="fs-open"'));
  clickF('fs-open'); await tick(); await tick();
  const fsd=()=>fx.run("window._mealEditor");
  eq(fx.run("window._mealEditor.search.cnfStatus"),'ok');
  eq(fx.run("window.__f.filter(u=>u.includes('/food/?')).length"),1);
  eq(fx.run("window._mealEditor.search.mine.map(f=>f.name)"),['Jasmine rice, cooked','Batch 27','Beans']);   // no gram-less batch ingredient
  ok(fx.run("fsResultsHtml(window._mealEditor)").includes('Type 3+ letters'));
  // Health Canada results: every word must match, and the food-first name ranks top.
  typeF('fs-q','blueberr'); eq(fx.run("window._mealEditor.search.cnf.map(f=>f[1])"),['Blueberry, raw','Pie, fried, fruit (apple, blueberry, peach, strawberry)']);
  typeF('fs-q','chicken breast'); eq(fx.run("window._mealEditor.search.cnf.map(f=>f[0])"),[842]);
  typeF('fs-q','strawberr'); eq(fx.run("window._mealEditor.search.cnf[0][1]"),'Strawberry, frozen, sweetened, whole');   // food-first beats a shorter name
  typeF('fs-q','rice'); eq(fx.run("window._mealEditor.search.mine.map(f=>f.name)"),['Jasmine rice, cooked']);
  eq(fx.run("window._mealEditor.search.cnf.length"),0);
  // Packaged foods: debounced call to the relay; suspect entries flagged; names escaped.
  typeF('fs-q','premier'); eq(fx.run("window._mealEditor.search.offStatus"),'searching');
  await fx.run("fsSearchOff(window._mealEditor)");
  eq(fx.run("window._mealEditor.search.offStatus"),'ok'); eq(fx.run("window._mealEditor.search.off.length"),3);
  ok(fx.run("window.__f").some(u=>u==='/api/food-search?q=premier'));
  const offHtml=fx.run("fsResultsHtml(window._mealEditor)");
  ok(offHtml.includes('⚠️ check label')); ok(!offHtml.includes('<img src=x>')); ok(offHtml.includes('49 kcal · 9.2g P per 100 g'));
  // Offline: no relay call at all.
  fx.run("navigator.onLine=false;window.__f=[]"); typeF('fs-q','gatorade'); eq(fx.run("window._mealEditor.search.offStatus"),'offline');
  ok(!fx.run("window.__f").some(u=>u.startsWith('/api/'))); fx.run("navigator.onLine=true");
  // Pick a Health Canada food: nutrients per 100 g + its serving sizes; a serving chip sets the amount.
  typeF('fs-q','banana'); await fx.run("fsPick(window._mealEditor,'cnf',0)");
  eq(fx.run("window._mealEditor.search.pick.per100"),{kcal:89,proteinG:1.09,carbsG:22.84,fatG:0.33});
  eq(fx.run("window._mealEditor.search.pick.servings"),[{label:'1 medium (18-20cm)',grams:118},{label:'250ml slices',grams:158.5}]);
  ok(fx.el('modal').innerHTML.includes('Canadian Nutrient File (Health Canada)'));
  clickF('fs-serv',{grams:'118'}); eq(fx.run("window._mealEditor.search.pick.amount"),'118');
  ok(fx.run("fsPreviewHtml(window._mealEditor.search.pick)").startsWith('105 kcal'));
  clickF('fs-add');
  eq(fx.run("window._mealEditor.search"),null);
  eq(fx.run("window._mealEditor.items.map(i=>[i.name,i.kcal,i.proteinG,i.carbsG,i.fatG,i.grams,i.source,i.sourceRef])"),[['Banana, raw',105,1.3,27,0.4,118,'cnf','1704']]);  // blank starter row replaced
  eq(fx.memory.get('caprica_workout_v2'),blobBefore);                                   // nothing saved yet
  // An empty manual row left open is replaced by the searched food, not kept as a blank.
  fx.run("mealAddItem()"); eq(fx.run("window._mealEditor.items.length"),2);
  clickF('fs-open'); await tick(); typeF('fs-q','banana'); await fx.run("fsPick(window._mealEditor,'cnf',0)"); clickF('fs-add');
  eq(fx.run("window._mealEditor.items.map(i=>i.name)"),['Banana, raw','Banana, raw']);
  fx.run("window._mealEditor.items.pop()");
  // Details are cached: picking the same food again doesn't refetch.
  clickF('fs-open'); await tick(); fx.run("window.__f=[]"); typeF('fs-q','banana'); await fx.run("fsPick(window._mealEditor,'cnf',0)");
  ok(!fx.run("window.__f").some(u=>u.includes('nutrientamount'))); clickF('fs-back'); ok(fx.el('modal').innerHTML.includes('data-input="fs-q"'));
  // Packaged pick: the full product gives its serving, which becomes the default amount.
  typeF('fs-q','premier'); await fx.run("fsSearchOff(window._mealEditor)"); await fx.run("fsPick(window._mealEditor,'off',0)");
  eq(fx.run("[window._mealEditor.search.pick.amount,window._mealEditor.search.pick.servings[0].label]"),['325','1 serving (1 Shake (325 ml))']);
  clickF('fs-add');
  eq(fx.run("window._mealEditor.items[1].name"),'Chocolate Protein Shake <img src=x> (Premier Protein)');
  eq(fx.run("[window._mealEditor.items[1].kcal,window._mealEditor.items[1].proteinG,window._mealEditor.items[1].source]"),[159.9,29.9,'off']);
  ok(!fx.el('modal').innerHTML.includes('<img src=x>'));                                // escaped back in the editor too
  // A suspect product warns on its page; a serving-only product is counted in servings.
  clickF('fs-open'); await tick(); typeF('fs-q','premier'); await fx.run("fsSearchOff(window._mealEditor)");
  await fx.run("fsPick(window._mealEditor,'off',1)"); ok(fx.el('modal').innerHTML.includes("These numbers don't add up"));
  clickF('fs-back'); await fx.run("fsPick(window._mealEditor,'off',2)");
  eq(fx.run("[window._mealEditor.search.pick.mode,window._mealEditor.search.pick.amount]"),['count','1']);
  typeF('fs-amount','2'); ok(fx.run("fsPreviewHtml(window._mealEditor.search.pick)").startsWith('320 kcal'));
  clickF('fs-back');
  // Your foods scale by weight when a weight was logged…
  typeF('fs-q','jasmine'); await fx.run("fsPick(window._mealEditor,'mine',0)");
  typeF('fs-amount','200'); ok(fx.run("fsPreviewHtml(window._mealEditor.search.pick)").startsWith('260 kcal'));
  clickF('fs-back');
  // …and by count when it wasn't.
  typeF('fs-q','batch'); await fx.run("fsPick(window._mealEditor,'mine',0)");
  eq(fx.run("window._mealEditor.search.pick.mode"),'count'); typeF('fs-amount','3'); ok(fx.run("fsPreviewHtml(window._mealEditor.search.pick)").startsWith('15 kcal'));
  // Bad amounts are refused with a reason; nothing is added.
  typeF('fs-q','jasmine'); await fx.run("fsPick(window._mealEditor,'mine',0)");
  const nItems=fx.run("window._mealEditor.items.length");
  for (const [v,msg] of [['0','above 0'],['-5','above 0'],['abc','above 0'],['','above 0'],['6000','more than 5000']]){
    typeF('fs-amount',v); ok(fx.run("fsPreviewHtml(window._mealEditor.search.pick)").includes(msg));
    clickF('fs-add'); ok(fx.el('toast').textContent.includes(msg));
  }
  eq(fx.run("window._mealEditor.items.length"),nItems); ok(fx.run("!!window._mealEditor.search"));
  // A Health Canada lookup that fails says so and can't be added.
  fx.run("cnfDetailCache.clear();window.__failNA=true"); typeF('fs-q','banana'); await fx.run("fsPick(window._mealEditor,'cnf',0)");
  ok(fx.el('modal').innerHTML.includes('Couldn') && fx.run("fsResult(window._mealEditor.search.pick).error").includes('connection'));
  clickF('fs-add'); eq(fx.run("window._mealEditor.items.length"),nItems); fx.run("window.__failNA=false");
  // An older packaged search that finishes after a newer one doesn't overwrite it (slow phone connection).
  clickF('fs-back');
  fx.run("window.__pend=[];window.__origFetch=fetch;fetch=(u)=>new Promise(res=>window.__pend.push({u:String(u),res}))");
  typeF('fs-q','older'); const pOld=fx.run("fsSearchOff(window._mealEditor)");
  typeF('fs-q','newer'); const pNew=fx.run("fsSearchOff(window._mealEditor)");
  const offReply=name=>"({ok:true,status:200,json:async()=>({results:[{code:'1111111111111',name:'"+name+"',brand:'',per100:{kcal:1,proteinG:0,carbsG:0,fatG:0},suspect:false}]})})";
  fx.run("window.__pend[1].res("+offReply('NEWER')+")"); await pNew;
  fx.run("window.__pend[0].res("+offReply('OLDER')+")"); await pOld;
  eq(fx.run("window._mealEditor.search.off.map(p=>p.name)"),['NEWER']);
  fx.run("fetch=window.__origFetch");
  // A packaged search that returns after the search was closed is dropped.
  clickF('fs-back'); typeF('fs-q','premier'); const late=fx.run("fsSearchOff(window._mealEditor)"); clickF('fs-close'); await late;
  eq(fx.run("window._mealEditor.search"),null); ok(fx.el('modal').innerHTML.includes('data-act="meal-save"'));
  // Save: the rows (with their source) go into the log as usual.
  fx.run("window._mealEditor.name='Snack';mealSaveDraft()");
  eq(fx.run("food.mealsByDay['2026-09-25'][0].items.map(i=>[i.name,i.source])"),[['Banana, raw','cnf'],['Chocolate Protein Shake <img src=x> (Premier Protein)','off']]);
  // The Health Canada list is cached on the device (not in the synced blob) and reused.
  const cache=JSON.parse(fx.memory.get('caprica_workout_v2_cnf')); eq(cache.foods.length,7); ok(!fx.memory.get('caprica_workout_v2').includes('Blueberry, raw'));
  const fx2=app('2026-09-25'); fx2.memory.set('caprica_workout_v2_cnf',JSON.stringify(cache));
  fx2.run("window.__f=[];fetch=async(u)=>{window.__f.push(String(u));throw new Error('offline')}");
  eq(await fx2.run("fsEnsureCnf().then(l=>l.length)"),7); eq(fx2.run("window.__f.length"),0);
  const stale=Object.assign({},cache,{at:'2026-01-01T00:00:00Z'}); const fx3=app('2026-09-25'); fx3.memory.set('caprica_workout_v2_cnf',JSON.stringify(stale));
  fx3.run("window.__f=[];fetch=async(u)=>{window.__f.push(String(u));throw new Error('offline')}");
  eq(await fx3.run("fsEnsureCnf().then(l=>l.length)"),7); eq(fx3.run("window.__f.length"),1);                  // tried to refresh, fell back to stale
  // The saved-meal editor gets search too.
  fx.run("openSavedMealEditor(null)"); ok(fx.el('modal').innerHTML.includes('data-act="fs-open"'));

  // --- Food search: the relay ---
  {
    const {pathToFileURL}=require('node:url');
    const fsFn=(await import(pathToFileURL(path.join(__dirname,'..','netlify','functions','food-search.js')).href)).default;
    const realFetch=global.fetch, realErr=console.error; let calls=[]; const logs=[]; console.error=(...a)=>logs.push(a.join(' '));
    const route=(handler)=>{ calls=[]; global.fetch=async(u,o={})=>{ calls.push({u:String(u),h:o.headers||{}}); return handler(String(u)); }; };
    const call=async(qs,method='GET')=>{ const r=await fsFn(new Request('http://x/api/food-search'+qs,{method})); return {status:r.status,cache:r.headers.get('Cache-Control'),json:await r.json()}; };
    const hit=(o)=>Object.assign({code:'0643843714477',product_name:'Chocolate Protein Shake',brands:'Premier Protein',nutriments:{'energy-kcal_100g':49.2,proteins_100g:9.2,carbohydrates_100g:1.2,fat_100g:0.9}},o);
    try {
      route(()=>new Response(JSON.stringify({hits:[hit(),hit(),hit({code:'0643843715924',nutriments:{'energy-kcal_100g':0.2,proteins_100g:30,carbohydrates_100g:5,fat_100g:3}}),
        hit({code:'1',product_name:'bad code'}),hit({code:'0000000000002',product_name:'',product_name_en:'English name'}),
        hit({code:'0000000000003',product_name:'Water',nutriments:{'energy-kcal_100g':0,proteins_100g:0,carbohydrates_100g:0,fat_100g:0}}),
        hit({code:'0000000000004',product_name:'kJ only',nutriments:{energy_100g:418.4,proteins_100g:5,carbohydrates_100g:15,fat_100g:3.1}}),
        hit({code:'0000000000005',product_name:'Crazy',nutriments:{'energy-kcal_100g':99999,proteins_100g:-3}}),hit({code:'0000000000007',product_name:'One bad number',nutriments:{'energy-kcal_100g':99999,proteins_100g:10,carbohydrates_100g:20,fat_100g:5}}),
        hit({code:'0000000000006',product_name:'Serving only',nutriments:{'energy-kcal_serving':160,proteins_serving:30,carbohydrates_serving:4,fat_serving:3},serving_quantity:325,serving_size:'1 Shake (325 ml)'})]}),{status:200}));
      let r=await call('?q='+encodeURIComponent('premier" OR countries_tags:(x)'));
      eq(r.status,200); ok(r.cache.startsWith('public'));
      const sentQ=new URL(calls[0].u).searchParams.get('q');
      ok(sentQ.endsWith(' countries_tags:"en:canada"')); eq(sentQ.replace(' countries_tags:"en:canada"','').replace(/[^"():]/g,''),'');   // user text can't add query syntax
      ok(calls[0].h['User-Agent'].startsWith('BillysWorkout'));
      const byCode=Object.fromEntries(r.json.results.map(p=>[p.code,p]));
      eq(r.json.results.filter(p=>p.code==='0643843714477').length,1); ok(!byCode['1']);                // deduped; bad codes dropped
      eq([byCode['0643843714477'].suspect,byCode['0643843715924'].suspect,byCode['0000000000003'].suspect],[false,true,false]);
      eq(byCode['0000000000002'].name,'English name'); eq(byCode['0000000000004'].per100.kcal,100);
      ok(!byCode['0000000000005']);                                                      // no usable numbers at all: dropped
      eq([byCode['0000000000007'].per100.kcal,byCode['0000000000007'].per100.proteinG],[null,10]); ok(byCode['0000000000007'].suspect);   // one bad number: blanked and flagged
      eq(byCode['0000000000006'].per100,{kcal:49.2,proteinG:9.2,carbsG:1.2,fatG:0.9}); eq(byCode['0000000000006'].serving,{label:'1 Shake (325 ml)',grams:325});
      for (const bad of ['?q=a','?q='+encodeURIComponent('"():'),'?q='+'x'.repeat(81),'','?code=abc','?code=12']){ r=await call(bad); eq(r.status,400); }
      eq((await call('?q=milk','POST')).status,405);
      route(()=>new Response('upstream secret detail',{status:503})); r=await call('?q=milk');
      eq([r.status,r.json.error],[502,'upstream']); ok(!JSON.stringify(r.json).includes('secret'));
      route(()=>{throw new Error('ECONNRESET')}); eq((await call('?q=milk')).status,502);
      route(u=>new Response(JSON.stringify({status:1,product:{product_name:'Chocolate Protein Shake',brands:'Premier Protein',serving_size:'1 Shake (325 ml)',serving_quantity:325,nutriments:{'energy-kcal_100g':49.2,proteins_100g:9.2,carbohydrates_100g:1.2,fat_100g:0.9,'energy-kcal_serving':160,proteins_serving:30,carbohydrates_serving:4,fat_serving:3}}}),{status:200}));
      r=await call('?code=0643843714477');
      eq([r.status,r.json.product.code,r.json.product.perServing.kcal,r.json.product.serving.grams],[200,'0643843714477',160,325]);
      ok(calls[0].u.startsWith('https://world.openfoodfacts.org/api/v2/product/0643843714477.json'));
      route(()=>new Response(JSON.stringify({status:0}),{status:200})); eq((await call('?code=0643843714477')).status,404);
      route(()=>new Response('nope',{status:404})); eq((await call('?code=0643843714477')).status,404);
      ok(logs.length>=2 && !logs.join(' ').includes('milk') && !logs.join(' ').includes('secret'));   // failures logged, without the search or upstream body
    } finally { global.fetch=realFetch; console.error=realErr; }
  }

  // --- Claude inbox: app side ---
  const ib=app('2026-09-24');
  ib.run("navigator.onLine=true;window.__calls=[];window.__rows=[];window.__fail=false;"
    +"fetch=async(u,o)=>{o=o||{};window.__calls.push({u:String(u),method:o.method||'GET',h:o.headers||{}});if(window.__fail)throw new Error('offline');"
    +"return {ok:true,status:200,json:async()=>(o.method==='DELETE'?[]:window.__rows)};}");
  await ib.run("checkInbox(true)"); eq(ib.run("window.__calls.length"),0);            // no key: no network at all
  // Setup creates a key in the synced food slice and shows it in the Sync panel.
  ib.run("setupInbox()");
  await new Promise(r=>setImmediate(r));                                            // let setup's own check finish (checks are single-flight)
  const IBK=ib.run("inboxKey()"); ok(/^ib-[0-9a-f]{48}$/.test(IBK));
  eq(JSON.parse(ib.memory.get('caprica_workout_v2')).food.inbox.key,IBK);
  ok(ib.el('modal').innerHTML.includes(IBK)); ok(ib.el('modal').innerHTML.includes('data-act="inbox-off"'));
  ok(app('2026-09-24',JSON.parse(ib.memory.get('caprica_workout_v2'))).run("inboxKey()")===IBK);   // survives reload
  // Three rows: a good day, a future-dated one, and junk.
  ib.run("window.__calls=[];window.__rows=["
    +"{id:'r1',note:'Sep 24 <img src=x>',created_at:'t',payload:{days:[{date:'2026-09-24',meals:["
    +"{category:'Breakfast',items:[{name:'Strawberries',kcal:24,grams:75},{name:'Blueberries',kcal:43,grams:75}]},"
    +"{category:'Lunch',name:'Chicken stir-fry',notes:'from batch',items:[{name:'Rice',kcal:195,proteinG:4},{name:'<b>Chicken</b>',kcal:165,proteinG:31}]}]}]}},"
    +"{id:'r2',note:'',created_at:'t',payload:{days:[{date:'2026-12-01',meals:[{category:'Dinner',items:[{kcal:1}]}]}]}},"
    +"{id:'r3',note:'',created_at:'t',payload:'junk'}]");
  await ib.run("checkInbox(true)");
  const ibc0=ib.run("window.__calls[0]");
  ok(ibc0.u.startsWith('https://sqmkjgubujrkxygsukng.supabase.co/rest/v1/food_inbox?select=')); eq(ibc0.h['X-Inbox-Key'],IBK); ok(!ibc0.u.includes(IBK));
  eq(ib.run("inboxState.rows.map(r=>[r.id,!!r.days,!!r.errors])"),[['r1',true,false],['r2',false,true],['r3',false,true]]);
  ok(ib.run("inboxState.rows[1].errors[0]").includes('future'));
  ok(ib.run("renderFood()").includes('2 meals from Claude'));
  eq(ib.run("(food.mealsByDay['2026-09-24']||[]).length"),0);                       // shown, not added
  // Review: escaped, Accept only for usable ones.
  ib.run("addMealToDay('2026-09-24',{id:'x',name:'Chicken stir-fry',category:'lunch',items:[{kcal:1}]})");
  ib.run("openInboxReview()"); const rv=ib.el('modal').innerHTML;
  ok(rv.includes('data-act="inbox-accept" data-id="r1"')); ok(!rv.includes('data-act="inbox-accept" data-id="r2"'));
  ok(rv.includes("Can't use this suggestion")); ok(!rv.includes('<img')); ok(!rv.includes('<b>Chicken')); ok(rv.includes('already logged?'));
  ok(rv.includes('Thursday, September 24')); ok(rv.includes('Breakfast</b>'));
  ib.run("food.mealsByDay['2026-09-24']=[]");
  // Accept adds the meals, records the id, persists, then deletes the row by id.
  ib.run("switchSection('food');setFoodDay(null);setFoodTab('today')");
  ok(ib.el('workout-container').innerHTML.includes('2 meals from Claude'));
  ib.run("window.__calls=[];inboxAccept('r1')");
  // ...and the screen behind the review sheet is redrawn at once (it used to stay stale until the sheet closed).
  ok(ib.el('workout-container').innerHTML.includes('427 / 2200')); ok(!ib.el('workout-container').innerHTML.includes('2 meals from Claude'));
  eq(ib.run("food.mealsByDay['2026-09-24'].map(m=>[m.name,m.category,m.addedBy,Math.round(mealMacros(m).kcal)])"),
    [['Breakfast','breakfast','claude-inbox',67],['Chicken stir-fry','lunch','claude-inbox',360]]);
  eq(ib.run("food.mealsByDay['2026-09-24'][1].notes"),'from batch');
  ok(ib.run("food.inbox.done").includes('r1'));
  ok(JSON.parse(ib.memory.get('caprica_workout_v2')).food.inbox.done.includes('r1'));
  const ibDel=ib.run("window.__calls.find(c=>c.method==='DELETE')"); ok(ibDel.u.endsWith('food_inbox?id=eq.r1')); eq(ibDel.h['X-Inbox-Key'],IBK);
  ib.run("inboxAccept('r1')"); eq(ib.run("food.mealsByDay['2026-09-24'].length"),2);  // never twice
  // If the delete failed and the server still returns r1, it stays hidden — and the delete is retried.
  ib.run("window.__calls=[]");
  await ib.run("checkInbox(true)"); ok(!ib.run("inboxState.rows.map(r=>r.id)").includes('r1'));
  const retried=ib.run("window.__calls.filter(c=>c.method==='DELETE').map(c=>c.u.split('food_inbox')[1])");
  eq(JSON.parse(JSON.stringify(retried)),['?id=eq.r1']);                              // only the already-handled row, nothing pending
  eq(ib.run("window.__calls.find(c=>c.method==='DELETE').h['X-Inbox-Key']"),IBK);
  // An unusable suggestion can't be accepted, even by calling Accept directly.
  ib.run("inboxAccept('r2')"); eq(ib.run("food.mealsByDay['2026-12-01']"),undefined); ok(ib.run("inboxState.rows.map(r=>r.id)").includes('r2'));
  // Accepted on another device (its done list arrived by sync) while still listed here: not added again.
  ib.run("inboxState.rows.push(Object.assign({id:'r9',note:''},parseInboxPayload({days:[{date:'2026-09-23',meals:[{category:'Dinner',items:[{kcal:9}]}]}]})));food.inbox.done.push('r9')");
  ib.run("inboxAccept('r9')"); eq(ib.run("food.mealsByDay['2026-09-23']"),undefined); ok(!ib.run("inboxState.rows.map(r=>r.id)").includes('r9'));
  // Reject/Dismiss adds nothing, records the id, deletes the row.
  ib.run("window.__calls=[];inboxReject('r2');inboxReject('r3')");
  eq(ib.run("food.mealsByDay['2026-12-01']"),undefined);
  ok(ib.run("food.inbox.done").includes('r2') && ib.run("food.inbox.done").includes('r3'));
  eq(ib.run("window.__calls.filter(c=>c.method==='DELETE').length"),2);
  ib.run("window.__rows=[]"); await ib.run("checkInbox(true)"); ok(!ib.run("renderFood()").includes('from Claude'));
  // Network failure and offline are silent and harmless.
  ib.run("window.__fail=true"); await ib.run("checkInbox(true)"); eq(ib.run("inboxState.busy"),false);
  ib.run("window.__fail=false;navigator.onLine=false;window.__calls=[]"); await ib.run("checkInbox(true)"); eq(ib.run("window.__calls.length"),0);
  ib.run("navigator.onLine=true");
  // Throttled to once a minute unless forced.
  ib.run("window.__calls=[]"); await ib.run("checkInbox()"); eq(ib.run("window.__calls.length"),0);
  // The done list is capped.
  ib.run("for(let i=0;i<250;i++) markInboxDone('z'+i)"); eq(ib.run("food.inbox.done.length"),200); eq(ib.run("food.inbox.done[199]"),'z249');
  // Turning off deletes pending rows (by filter, never by key in the URL) and forgets the key.
  ib.run("window.__calls=[];turnOffInbox()");
  eq(ib.run("inboxKey()"),''); const ibOff=ib.run("window.__calls[0]"); eq([ibOff.method,ibOff.u.endsWith('food_inbox?id=not.is.null'),ibOff.h['X-Inbox-Key']],['DELETE',true,IBK]);
  ok(ib.el('modal').innerHTML.includes('data-act="inbox-setup"'));
  // Payload validation.
  const pv=p=>ib.run("parseInboxPayload("+JSON.stringify(p)+")");
  const okMeal={category:'Lunch',items:[{kcal:1}]};
  for (const [p,msg] of [[{},'No days'],[{days:[{date:'2026-02-30',meals:[okMeal]}]},'YYYY-MM-DD'],[{days:[{date:'2026-09-25',meals:[okMeal]}]},'future'],
     [{days:[{date:'2026-09-24',meals:[okMeal]},{date:'2026-09-24',meals:[okMeal]}]},'twice'],[{days:Array.from({length:15},(_,i)=>({date:'2026-09-0'+((i%9)+1),meals:[okMeal]}))},'More than 14'],
     [{days:[{date:'2026-09-24',meals:[]}]},'no meals'],[{days:[{date:'2026-09-24',meals:[{category:'Lunch',items:[]}]}]},'at least one item'],
     [{days:[{date:'2026-09-24',meals:[{category:'Brunch',items:[{kcal:1}]}]}]},'unknown category'],
     [{days:[{date:'2026-09-24',meals:[{category:'Lunch',items:[{kcal:-1}]}]}]},'kcal must be a number']]){
    ok((pv(p).errors||[]).join(' ').includes(msg));
  }
  eq(pv({days:[{date:'2026-09-23',meals:[{category:'dinner',name:'x',time:'7 pm',items:[{kcal:'5'}]}]}]}).days[0].meals[0].time,'7 pm');

  // --- Claude inbox: the posting script ---
  const {pathToFileURL:p2u}=require('node:url');
  const tool=await import(p2u(path.join(__dirname,'..','tools','food-inbox.mjs')).href);
  eq(tool.readInboxKey({BILLYS_INBOX_KEY:' ib-abc123def456ghi789jkl '},'linux'),'ib-abc123def456ghi789jkl');
  eq(tool.readInboxKey({},'linux'),'');
  eq([tool.plausibleKey('ib-'+'a'.repeat(48)),tool.plausibleKey('short'),tool.plausibleKey('has space in it but long enough')],[true,false,false]);
  eq(tool.checkPayload({days:[{date:'2026-09-24',meals:[{items:[{kcal:5}]}]}]},'2026-09-24'),[]);
  ok(tool.checkPayload({days:[{date:'2026-09-25',meals:[{items:[{kcal:5}]}]}]},'2026-09-24')[0].includes('future'));
  ok(tool.checkPayload({days:[{date:'24/09',meals:[{items:[{kcal:-1}]}]}]},'2026-09-24').join(' ').includes('YYYY-MM-DD'));
  ok(tool.checkPayload({days:[{date:'2026-09-24',meals:[{items:[{kcal:'abc'}]}]}]},'2026-09-24').join(' ').includes('kcal must be a number'));
  eq(tool.checkPayload({},'x'),['payload needs a non-empty "days" array']);
  // A fake Supabase that enforces the same per-key rules as the real RLS policies.
  // `leak` switches off one rule at a time: readAny (another key can read), noKeyRead
  // (no key can read), deleteAny (another key can delete).
  function fakeSupabase(leak={}){
    const rows=[]; let n=0; const calls=[];
    return {calls, fetch: async (url,o={})=>{
      const u=new URL(url), key=(o.headers||{})['X-Inbox-Key'], m=o.method||'GET'; calls.push({url:String(url),m,h:o.headers||{},body:o.body});
      const own=r=>!!key&&r.inbox_key===key;
      let out=[];
      if(m==='POST'){ const b=JSON.parse(o.body); if(b.inbox_key!==key) return new Response('rls',{status:403}); rows.push(Object.assign({id:'id'+(++n),created_at:'t'},b)); return new Response('',{status:201}); }
      if(m==='GET') out=rows.filter(r=>own(r)||(key?leak.readAny:leak.noKeyRead));
      if(m==='DELETE'){ const id=(u.searchParams.get('id')||'').replace('eq.',''); for(let i=rows.length-1;i>=0;i--) if(rows[i].id===id&&(own(rows[i])||leak.deleteAny)) out.push(...rows.splice(i,1)); }
      return new Response(JSON.stringify(out),{status:200});
    }};
  }
  const realFetch2=global.fetch;
  try {
    const sb=fakeSupabase(); global.fetch=sb.fetch;
    const K='ib-'+'b'.repeat(48);
    await tool.post(K,{days:[{date:'2026-09-24',meals:[okMeal]}]},'note');
    const pc=sb.calls[0]; ok(pc.url.endsWith('/rest/v1/food_inbox')); ok(!pc.url.includes(K)); eq(pc.h['X-Inbox-Key'],K);
    eq(JSON.parse(pc.body).inbox_key,K); eq(JSON.parse(pc.body).note,'note');
    eq((await tool.pending(K)).length,1); eq((await tool.pending('ib-'+'c'.repeat(48))).length,0);
    ok(!sb.calls.some(c=>c.url.includes(K)));                                     // key never in a URL
    const st=await tool.selftest(); eq(st.length,5); ok(st.every(l=>l.startsWith('PASS')));
    // Each kind of leak is caught by its own check.
    for (const [leak,line] of [['readAny','another key cannot read them'],['noKeyRead','no key reads nothing'],['deleteAny','another key cannot delete them']]){
      global.fetch=fakeSupabase({[leak]:true}).fetch;
      const res=await tool.selftest();
      ok(res.some(l=>l==='FAIL  '+line));
    }
  } finally { global.fetch=realFetch2; }

  // --- Gate 3: food-photo function ---
  const {pathToFileURL}=require('node:url');
  const fn=(await import(pathToFileURL(path.join(__dirname,'..','netlify','functions','analyze-food.js')).href)).default;
  const KEY='bw-'+'a1'.repeat(24);
  const PHOTO='data:image/jpeg;base64,'+'A'.repeat(400);
  const aiOk=(parsed)=>({status:200,body:{choices:[{message:{content:JSON.stringify(parsed)}}]}});
  const egg={items:[{name:'Egg',grams:50,kcal:70,proteinG:6,carbsG:0,fatG:5,confidence:'high',notes:''}],totals:{kcal:1,proteinG:1,carbsG:1,fatG:1},assumptions:['One egg'],warnings:[]};
  // Routes fetch by host: Supabase (sync-code check) or the AI gateway. Records every call and every log line.
  async function call({key=KEY,body={photoBase64:PHOTO,description:'breakfast'},sb={status:200,body:[{updated_at:'t'}]},ai=aiOk(egg),envs={}}={}){
    const calls=[],logs=[];const realFetch=global.fetch,realErr=console.error;
    for(const k of ['OPENAI_API_KEY','OPENAI_BASE_URL','FOOD_AI_DISABLED','FOOD_AI_MODEL']) delete process.env[k];
    Object.assign(process.env,{OPENAI_API_KEY:'gw-key',OPENAI_BASE_URL:'http://gw/v1'},envs);
    for(const [k,v] of Object.entries(envs)) if(v===undefined) delete process.env[k];
    global.fetch=async(url,o={})=>{calls.push({url:String(url),headers:o.headers||{},body:o.body});
      const r=String(url).includes('supabase.co')?sb:ai;
      if(r instanceof Error) throw r;
      return new Response(typeof r.body==='string'?r.body:JSON.stringify(r.body),{status:r.status});};
    console.error=(...a)=>logs.push(a.join(' '));
    try{
      const headers={'Content-Type':'application/json'}; if(key!==null) headers['X-Sync-Key']=key;
      const res=await fn(new Request('http://x/api/analyze-food',{method:'POST',headers,body:typeof body==='string'?body:JSON.stringify(body)}));
      return {status:res.status,json:await res.json(),calls,logs};
    } finally { global.fetch=realFetch; console.error=realErr; }
  }
  // Auth is the sync code, checked against Supabase; nothing reaches the AI without it.
  let r=await call({key:null}); eq([r.status,r.json.error,r.calls.length],[401,'unauthorized',0]);
  r=await call({key:'short'}); eq([r.status,r.calls.length],[401,0]);
  r=await call({key:'has spaces in it but long enough'}); eq([r.status,r.calls.length],[401,0]);
  r=await call({sb:{status:200,body:[]}}); eq([r.status,r.calls.length],[401,1]);          // unknown code: Supabase only
  eq(r.calls[0].headers['X-Sync-Key'],KEY);
  r=await call({sb:{status:540,body:'paused'}}); eq([r.status,r.json.error,r.calls.length],[503,'verify_unavailable',1]); // fail closed
  r=await call({sb:new Error('ENOTFOUND')}); eq([r.status,r.calls.length],[503,1]);
  r=await call({envs:{FOOD_AI_DISABLED:'1'}}); eq([r.status,r.json.error,r.calls.length],[503,'disabled',0]);
  r=await call({envs:{OPENAI_API_KEY:undefined}}); eq([r.status,r.json.error,r.calls.length],[503,'not_configured',1]);
  // Input checks: only real base64 JPEG/PNG/WebP, size-capped.
  for (const bad of ['data:text/plain;base64,AAAA','data:image/gif;base64,AAAA','data:image/jpeg;base64,AA<script>','data:image/svg+xml;base64,AAAA','https://x/y.jpg',42]){
    r=await call({body:{photoBase64:bad}}); eq([r.status,r.json.error],[400,'bad_request']);
  }
  r=await call({body:'not json'}); eq(r.status,400);
  r=await call({body:{photoBase64:'data:image/jpeg;base64,'+'A'.repeat(6*1024*1024)}}); eq([r.status,r.json.error],[413,'too_large']);
  // Success: the AI request carries no sync code, the schema is strict-complete, totals are recomputed.
  r=await call({envs:{FOOD_AI_MODEL:'test-model'}});
  eq(r.status,200); eq(r.json.totals.kcal,70); eq(r.json.model,'test-model'); eq(r.json.assumptions,['One egg']);
  const aiCall=r.calls.find(c=>c.url.startsWith('http://gw/v1/chat/completions'));
  ok(aiCall); ok(!JSON.stringify(aiCall.headers).includes(KEY)); ok(!aiCall.body.includes(KEY));
  const sent=JSON.parse(aiCall.body); eq(sent.model,'test-model');
  (function walk(s){ if(s&&s.type==='object'&&s.properties){ eq([...s.required].sort(),Object.keys(s.properties).sort()); Object.values(s.properties).forEach(walk);} if(s&&s.items) walk(s.items); })(sent.response_format.json_schema.schema);
  // The model's output is cleaned: numbers clamped, strings cut, item count capped, unknown confidence -> low.
  const junk={items:Array.from({length:40},(_,i)=>({name:i===0?'x'.repeat(300):'Item '+i,grams:-5,kcal:i===0?99999:'abc',proteinG:NaN,carbsG:10,fatG:1,confidence:i===0?'sure':'medium',notes:'n'})),totals:{kcal:1},assumptions:[],warnings:['w'.repeat(500)]};
  r=await call({ai:aiOk(junk)});
  eq([r.status,r.json.items.length,r.json.items[0].name.length,r.json.items[0].kcal,r.json.items[0].grams,r.json.items[0].proteinG,r.json.items[0].confidence,r.json.items[1].kcal],[200,25,80,5000,0,0,'low',0]);
  eq(r.json.totals.carbsG,250); eq(r.json.warnings[0].length,200);
  r=await call({ai:aiOk({items:[],totals:{},assumptions:[],warnings:[]})}); eq([r.status,r.json.error],[422,'no_items']);
  // Upstream failures give a plain message, never the upstream body; the logs never hold the sync code.
  r=await call({ai:{status:500,body:'internal detail sk-LEAKY-12345'}});
  eq([r.status,r.json.error],[502,'upstream']); ok(!JSON.stringify(r.json).includes('LEAKY'));
  ok(r.logs.length && !r.logs.join(' ').includes('LEAKY') && !r.logs.join(' ').includes(KEY));
  r=await call({ai:{status:429,body:'slow down'}}); eq([r.status,r.json.error],[429,'busy']);
  r=await call({ai:{status:200,body:{choices:[{message:{content:'not json'}}]}}}); eq([r.status,r.json.error],[502,'bad_output']);
  r=await call({ai:new Error('socket hang up')}); eq([r.status,r.json.error],[502,'upstream']);
  ok(!r.logs.join(' ').includes(KEY));
  eq((await fn(new Request('http://x/api/analyze-food'))).status,405);
  // v64: a typed description with no photo ("✨ Estimate"): same auth, text-only prompt.
  r=await call({key:null,body:{description:'chicken carbonara and spaghetti'}}); eq([r.status,r.calls.length],[401,0]);
  r=await call({body:{description:'chicken carbonara and spaghetti'}});
  eq(r.status,200); eq(r.json.items[0].name,'Egg');
  const txtCall=JSON.parse(r.calls.find(c=>c.url.startsWith('http://gw/v1/chat/completions')).body);
  eq(txtCall.messages[1].content,'chicken carbonara and spaghetti');                          // plain text, no image part
  ok(txtCall.messages[0].content.includes('written description')); ok(!JSON.stringify(txtCall).includes('image_url'));
  ok(txtCall.messages[0].content.includes('carbonara and spaghetti" is one pasta dish'));
  eq(txtCall.response_format.json_schema.strict,true);
  for (const bad of [{},{description:'ab'},{description:'   '},{description:42}]){
    r=await call({body:bad}); eq([r.status,r.json.error,r.calls.length],[400,'bad_request',1]);   // Supabase check only, no AI call
  }
  r=await call({body:{description:'mystery'},ai:aiOk({items:[],totals:{},assumptions:[],warnings:[]})}); eq(r.json.message,'No food was recognised in that description.');
  r=await call({body:{description:'x'.repeat(900)}}); eq(JSON.parse(r.calls[1].body).messages[1].content.length,500);
  // The photo path is unchanged: a photo still gets the image prompt.
  r=await call(); ok(JSON.stringify(JSON.parse(r.calls[1].body).messages[1].content).includes('image_url'));

  // --- Gate 3: app side ---
  const p=app('2026-09-23');
  const realCompress=p.run("compressPhoto");
  // Without Sync there's no way to authenticate: explain, don't call.
  p.run("openMealEditor('2026-09-23',null);startMealPhoto()");
  ok(p.el('toast').textContent.includes('Sync'));
  p.memory.set('caprica_workout_sync_key',KEY);
  // The request goes to the function with the sync code in a header, never the URL.
  p.run("compressPhoto=async()=>'data:image/jpeg;base64,AAAA';window.__calls=[];"
   +"fetch=async(u,o)=>{window.__calls.push({u,o});return {ok:true,status:200,json:async()=>window.__resp};}");
  p.run("window.__resp={items:[{name:'Scrambled eggs',grams:150,kcal:230,proteinG:18,carbsG:2,fatG:16,confidence:'medium',notes:'butter assumed'},{name:'<img src=x onerror=alert(1)>',kcal:-40,proteinG:'9',confidence:'??'}],assumptions:['2 large eggs'],warnings:['<b>Oil unknown</b>']}");
  p.run("window._mealEditor.ai={desc:'2 eggs, toast'}");
  await p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  const c0=p.run("window.__calls[0]");
  eq(c0.u,'/api/analyze-food'); eq(c0.o.headers['X-Sync-Key'],KEY); ok(!c0.u.includes(KEY));
  eq(JSON.parse(c0.o.body).description,'2 eggs, toast');
  // Result lands in the editor as editable rows, replacing the blank starter row; nothing is saved yet.
  eq(p.run("window._mealEditor.items.map(i=>[i.name,i.kcal,i.proteinG,i.source,i.confidence])"),
    [['Scrambled eggs',230,18,'ai','medium'],['<img src=x onerror=alert(1)>',0,9,'ai','low']]);
  eq(p.run("(food.mealsByDay['2026-09-23']||[]).length"),0);
  const modal=p.el('modal').innerHTML;
  ok(modal.includes('nothing is saved until you tap Save')); ok(modal.includes('Assumed: 2 large eggs'));
  ok(!modal.includes('<img src=x')); ok(!modal.includes('<b>Oil')); ok(modal.includes('AI estimate · medium'));
  p.run("window._mealEditor.editing=0;renderMealEditor()"); ok(p.el('modal').innerHTML.includes('AI estimate · medium confidence · butter assumed'));   // opened card: full detail
  p.run("window._mealEditor.editing=null");
  // The user edits a number, then saves: AI markers survive, and the meal is flagged.
  p.run("window._mealEditor.items[1].name='Toast';window._mealEditor.items[1].kcal='80';mealSaveDraft()");
  eq(p.run("food.mealsByDay['2026-09-23'][0].items.map(i=>[i.name,i.kcal,i.source])"),[['Scrambled eggs',230,'ai'],['Toast',80,'ai']]);
  eq(p.run("food.mealsByDay['2026-09-23'][0].aiAssisted"),true);
  // An empty manual row left open is replaced by the photo result, not kept as a blank.
  p.run("openMealEditor('2026-09-23',null);mealAddItem();window.__resp={items:[{name:'Toast',kcal:80,confidence:'high'}]}");
  await p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  eq(p.run("window._mealEditor.items.map(i=>i.name)"),['Toast']);
  // A second photo adds to rows already typed rather than replacing them.
  p.run("openMealEditor('2026-09-23',null);window._mealEditor.items=[{name:'Coffee',kcal:'5'}];window.__resp={items:[{name:'Banana',kcal:105,confidence:'high'}]}");
  await p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  eq(p.run("window._mealEditor.items.map(i=>i.name)"),['Coffee','Banana']);
  // Errors show the server's plain message (escaped); a failure never touches the draft's rows.
  p.run("fetch=async()=>({ok:false,status:401,json:async()=>({message:'This device\\'s sync code wasn\\'t recognised. <i>x</i>'})})");
  await p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  eq(p.run("window._mealEditor.ai.status"),'error'); ok(p.el('modal').innerHTML.includes('wasn&#39;t recognised') || p.el('modal').innerHTML.includes("wasn't recognised"));
  ok(!p.el('modal').innerHTML.includes('<i>x</i>')); eq(p.run("window._mealEditor.items.length"),2);
  p.run("fetch=async()=>{throw new Error('net')}");
  await p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  ok(p.run("window._mealEditor.ai.message").includes('Couldn\'t reach'));
  p.run("fetch=async()=>({ok:true,status:200,json:async()=>({items:[]})})");
  await p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  ok(p.run("window._mealEditor.ai.message").includes('No food'));
  // A result that arrives after the editor was closed is dropped, not applied or saved.
  p.run("window.__resp={items:[{name:'Late',kcal:1}]};let __release;compressPhoto=()=>new Promise(r=>{__release=()=>r('data:image/jpeg;base64,AAAA')});"
   +"fetch=async()=>({ok:true,status:200,json:async()=>window.__resp})");
  const pending=p.run("onMealPhotoChosen({files:[{type:'image/jpeg'}],value:'x'})");
  p.run("mealCancel();__release()"); await pending;
  eq(p.run("window._mealEditor"),null);
  ok(!JSON.stringify(p.run("food.mealsByDay")).includes('Late'));
  // Non-photos are refused before any upload.
  await realCompress({type:'application/pdf',size:10}).then(()=>ok(false),e=>ok(e.message.includes('isn\'t a photo')));
  await realCompress({type:'image/jpeg',size:40*1024*1024}).then(()=>ok(false),e=>ok(e.message.includes('too large')));
  // Photos are never kept: nothing image-like in saved state.
  ok(!p.memory.get('caprica_workout_v2').includes('data:image'));

  // --- v64: ✨ Estimate a typed meal (AI text estimate, built-in fallback) ---
  // The built-in table: whole dishes first, parts for the rest, nothing counted twice.
  const re=app('2026-09-23');
  const rough=q=>re.run("roughEstimate("+JSON.stringify(q)+").items.map(i=>[i.name,i.kcal])");
  eq(rough('chicken carbonara and spaghetti'),[['chicken carbonara',950]]);                  // the pasta is in the dish
  eq(rough('Chicken Carbonara'),[['chicken carbonara',950]]);
  eq(rough('2 slices of pepperoni pizza and a beer'),[['pepperoni pizza',620],['beer',150]]);
  eq(rough('large burger and fries'),[['burger',770],['fries',400]]);
  eq(rough('half a chicken alfredo'),[['chicken alfredo',550]]);
  eq(rough('chicken with rice and broccoli'),[['chicken',250],['rice',210],['broccoli',50]]);
  eq(rough('chicken and alfredo'),[['chicken',250],['alfredo',450],['pasta (assumed)',330]]);
  eq(rough('mac and cheese'),[['mac and cheese',600]]);                                      // not mac + cheese
  eq(rough('oatmeal with banana and coffee'),[['oatmeal',250],['banana',105],['coffee',5]]);
  eq(rough('bowl of zorblax stew'),[]); eq(re.run("roughEstimate('bowl of zorblax stew').unknown"),'zorblax stew');
  eq(rough(''),[]); eq(rough('<script>'),[]);
  // In the search: the ✨ row appears once 3+ letters are typed, escaped.
  re.run("openMealEditor('2026-09-23',null);window._mealEditor.search={q:'ab',mine:[],cnf:[],off:[],cnfStatus:'ok',offStatus:'idle',offMessage:'',pick:null}");
  ok(!re.run("fsResultsHtml(window._mealEditor)").includes('fs-estimate'));
  re.run("window._mealEditor.search.q='<b>pie</b> & fries'");
  let reh=re.run("fsResultsHtml(window._mealEditor)");
  ok(reh.includes('data-act="fs-estimate"')); ok(reh.includes('✨ Estimate “&lt;b&gt;pie&lt;/b&gt; &amp; fries”')); ok(reh.indexOf('fs-estimate') < reh.indexOf('Your foods'));
  // No Sync: straight to the built-in estimate, no network call, nothing saved.
  re.run("window.__rc=[];fetch=async(u,o)=>{window.__rc.push({u,o});throw new Error('should not call')}");
  const reBlob=re.memory.get('caprica_workout_v2');
  re.run("window._mealEditor.search.q='chicken carbonara and spaghetti'");
  await re.run("(()=>{const e={dataset:{act:'fs-estimate'}};e.closest=()=>e;return handleFoodClick({target:e});})()"); await tick();
  eq(re.run("window.__rc.length"),0); eq(re.run("window._mealEditor.search"),null);
  eq(re.run("window._mealEditor.items.map(i=>[i.name,i.kcal,i.proteinG,i.source,i.confidence])"),[['chicken carbonara',950,0,'est','low']]);
  eq(re.memory.get('caprica_workout_v2'),reBlob);
  reh=re.el('modal').innerHTML;
  ok(reh.includes('Rough estimate for “chicken carbonara and spaghetti”')); ok(reh.includes('AI estimate unavailable: AI estimates need ☁️ Sync set up'));
  ok(reh.includes('Rough estimate · calories only')); ok(reh.includes('950 kcal'));
  re.run("window._mealEditor.editing=0;renderMealEditor()"); ok(re.el('modal').innerHTML.includes('add protein, carbs and fat if you know them'));
  re.run("window._mealEditor.editing=null;window._mealEditor.category='dinner';mealSaveDraft()");
  eq(re.run("food.mealsByDay['2026-09-23'][0].items.map(i=>[i.name,i.kcal,i.source])"),[['chicken carbonara',950,'est']]);
  // Nothing recognised: an average meal, said plainly.
  re.run("openMealEditor('2026-09-23',null);window._mealEditor.search={q:'zorblax stew',mine:[],cnf:[],off:[],cnfStatus:'ok',offStatus:'idle',offMessage:'',pick:null}");
  await re.run("fsEstimate(window._mealEditor)");
  eq(re.run("window._mealEditor.items.map(i=>[i.name,i.kcal])"),[['zorblax stew',500]]); ok(re.el('modal').innerHTML.includes('average meal (500 kcal)'));
  // With Sync: the AI gets the words only (no photo), with the sync code in a header.
  re.memory.set('caprica_workout_sync_key',KEY);
  re.run("navigator.onLine=true;window.__rc=[];fetch=async(u,o)=>{window.__rc.push({u,o});return {ok:true,status:200,json:async()=>window.__resp}};"
    +"window.__resp={items:[{name:'Chicken carbonara',grams:450,kcal:980,proteinG:48,carbsG:85,fatG:48,confidence:'medium',notes:''}],assumptions:['One restaurant plate'],warnings:[]}");
  re.run("openMealEditor('2026-09-23',null);window._mealEditor.items=[{name:'Coffee',kcal:'5'}];window._mealEditor.search={q:'chicken carbonara and spaghetti',mine:[],cnf:[],off:[],cnfStatus:'ok',offStatus:'idle',offMessage:'',pick:null}");
  await re.run("fsEstimate(window._mealEditor)");
  const rc=re.run("window.__rc[0]");
  eq(rc.u,'/api/analyze-food'); eq(rc.o.headers['X-Sync-Key'],KEY); eq(JSON.parse(rc.o.body),{description:'chicken carbonara and spaghetti'});
  eq(re.run("window._mealEditor.items.map(i=>[i.name,i.kcal,i.proteinG,i.source])"),[['Coffee','5',null,null],['Chicken carbonara',980,48,'ai']]);
  eq(re.run("window._mealEditor.ai"),undefined);                                             // the photo box stays shut
  reh=re.el('modal').innerHTML; ok(reh.includes('✨ AI estimate for “chicken carbonara and spaghetti” added below (1 item)')); ok(reh.includes('Assumed: One restaurant plate'));
  // The AI fails (e.g. not set up on the server): the built-in estimate fills in and says why.
  re.run("fetch=async()=>({ok:false,status:503,json:async()=>({error:'not_configured',message:'Photo analysis isn\\'t set up on the server yet.'})})");
  re.run("openMealEditor('2026-09-23',null);window._mealEditor.search={q:'large burger and fries',mine:[],cnf:[],off:[],cnfStatus:'ok',offStatus:'idle',offMessage:'',pick:null}");
  await re.run("fsEstimate(window._mealEditor)");
  eq(re.run("window._mealEditor.items.map(i=>[i.name,i.kcal,i.source])"),[['1.4 × burger',770,'est'],['fries',400,'est']]);
  ok(re.el('modal').innerHTML.includes('AI estimate unavailable: Photo analysis isn&#39;t set up') || re.el('modal').innerHTML.includes("AI estimate unavailable: Photo analysis isn't set up"));
  // Offline: no call, built-in estimate.
  re.run("navigator.onLine=false;window.__rc=[];fetch=async(u,o)=>{window.__rc.push(u);throw new Error('x')}");
  re.run("openMealEditor('2026-09-23',null);window._mealEditor.search={q:'poutine',mine:[],cnf:[],off:[],cnfStatus:'ok',offStatus:'idle',offMessage:'',pick:null}");
  await re.run("fsEstimate(window._mealEditor)"); eq(re.run("window.__rc.length"),0); eq(re.run("window._mealEditor.items[0].kcal"),750);
  // An answer that arrives after the editor closed is dropped.
  re.run("navigator.onLine=true;let __go;fetch=()=>new Promise(r=>{__go=()=>r({ok:true,status:200,json:async()=>({items:[{name:'Late',kcal:1}]})})})");
  re.run("openMealEditor('2026-09-23',null);window._mealEditor.search={q:'late dinner',mine:[],cnf:[],off:[],cnfStatus:'ok',offStatus:'idle',offMessage:'',pick:null}");
  const reLate=re.run("fsEstimate(window._mealEditor)"); re.run("mealCancel();__go()"); await reLate;
  eq(re.run("window._mealEditor"),null); ok(!JSON.stringify(re.run("food.mealsByDay")).includes('Late'));
  // --- Android back button (v51) ---
  // One guard entry is kept above the page; each back press consumes it, the
  // app handles it, and the guard is put back.
  const bk=app('2026-09-25');
  eq(bk.hist.entries.length,2); eq(bk.hist.entries[1].state,{bw:'guard'});
  const toastOf=x=>x.el('toast').textContent;
  const actOn=(x,act)=>x.run("(()=>{const e={dataset:{act:'"+act+"'}};e.closest=()=>e;handleFoodClick({target:e});})()");
  // At the first screen: the first back only warns, the second closes the app.
  bk.hist.back(); ok(toastOf(bk).includes('Press back again')); ok(!bk.hist.closed); eq(bk.hist.entries.length,2);
  bk.hist.back(); ok(bk.hist.closed);
  // The warning runs out after 2 s.
  const bx=app('2026-09-25');
  bx.hist.back(); bx.run("navExitArmedAt-=3000"); bx.el('toast').textContent='';
  bx.hist.back(); ok(!bx.hist.closed); ok(toastOf(bx).includes('Press back again'));
  // Screens: back retraces them in reverse, one per press, then warns.
  const bn=app('2026-09-25');
  const blob0=bn.memory.get('caprica_workout_v2');
  bn.run("switchSection('today')"); eq(bn.run("navStack.length"),0);             // no change, nothing recorded (v59: the app opens on Today)
  bn.run("switchSection('food');setFoodTab('history');setFoodDay('2026-09-22')");
  eq(bn.run("[viewState.section,viewState.foodTab,viewState.foodDay]"),['food','today','2026-09-22']);
  bn.hist.back(); eq(bn.run("[viewState.section,viewState.foodTab,viewState.foodDay]"),['food','history',null]);
  bn.hist.back(); eq(bn.run("[viewState.section,viewState.foodTab]"),['food','today']);
  bn.hist.back(); eq(bn.run("viewState.section"),'today'); eq(bn.el('view-bar').style.display,'none');   // calendar bars stay off Today
  eq(bn.run("navStack.length"),0); ok(!bn.hist.closed); eq(bn.hist.entries.length,2);
  bn.hist.back(); ok(toastOf(bn).includes('Press back again')); ok(!bn.hist.closed);
  eq(bn.memory.get('caprica_workout_v2'),blob0);                                   // navigation is never saved as data
  eq(JSON.parse(bn.memory.get('caprica_workout_v2_view')).section,'today');       // but the view pref follows
  // Workout day view: back returns to the calendar, with its bars shown again.
  const bd=app('2026-09-25'); bd.memory.set('caprica_workout_v2_view',JSON.stringify({section:'workout'})); bd.run("loadState()");
  bd.run("goToDay('2026-09-22')"); eq(bd.el('view-bar').style.display,'none');
  bd.hist.back(); ok(bd.run("viewState.mode")!=='day'); eq(bd.el('view-bar').style.display,''); eq(bd.el('mode-toggle').style.display,'');
  // The on-screen "Calendar" / "Back to today" buttons pop rather than push,
  // so back doesn't bounce between two screens.
  bd.run("goToDay('2026-09-22');backToMonth()"); eq(bd.run("navStack.length"),0);
  bd.run("switchSection('food');setFoodDay('2026-09-20');setFoodDay(null)"); eq(bd.run("navStack.length"),1);
  // The list is capped.
  bd.run("for(let i=1;i<=40;i++) setFoodDay(addDays('2026-09-24',-i))"); eq(bd.run("navStack.length"),30);
  // Sheets close before screens change.
  const bs=app('2026-09-25');
  bs.run("switchSection('food');openGoalsEditor()"); ok(bs.el('modal-overlay').classList.contains('show'));
  bs.hist.back(); ok(!bs.el('modal-overlay').classList.contains('show')); eq(bs.run("window._goalsEditor"),null); eq(bs.run("viewState.section"),'food');
  bs.run("openBurnedEditor('2026-09-25')"); bs.hist.back(); ok(!bs.el('modal-overlay').classList.contains('show')); eq(bs.run("window._burnedEditor"),null);
  // Meal editor: back steps out of a picked result, then search, then an open card, then the sheet.
  bs.run("window.__asked=[];confirm=m=>{window.__asked.push(m);return window.__answer;}");
  bs.run("openMealEditor('2026-09-25',null);window._mealEditor.search={q:'egg',mine:[],cnf:[],off:[],pick:{name:'Egg'}}");
  bs.hist.back(); eq(bs.run("window._mealEditor.search.pick"),null); ok(bs.run("!!window._mealEditor.search"));
  bs.hist.back(); eq(bs.run("window._mealEditor.search"),null);
  bs.run("window._mealEditor.editing=0"); bs.hist.back(); eq(bs.run("window._mealEditor.editing"),null); ok(bs.el('modal-overlay').classList.contains('show'));
  bs.hist.back(); eq(bs.run("window._mealEditor"),null); eq(bs.run("window.__asked.length"),0);   // untouched: closes without asking
  // A changed meal asks first; "Cancel" keeps it open with nothing lost.
  bs.run("openMealEditor('2026-09-25',null);window._mealEditor.items.push({name:'Toast',kcal:'80'});window.__answer=false");
  bs.hist.back(); ok(bs.run("window.__asked[0]").includes('Discard this meal')); ok(bs.el('modal-overlay').classList.contains('show'));
  eq(bs.run("window._mealEditor.items.length"),1); eq(bs.hist.entries.length,2); ok(!bs.hist.closed);
  bs.run("window.__answer=true"); bs.hist.back(); eq(bs.run("window._mealEditor"),null);
  eq(bs.run("(food.mealsByDay['2026-09-25']||[]).length"),0);                      // discarded, not saved
  // Editing an existing meal: unchanged closes quietly; a changed time asks.
  bs.run("food.mealsByDay['2026-09-25']=[{id:'m1',name:'Lunch',category:'lunch',time:'12:00 PM',items:[{id:'i1',name:'Soup',kcal:200}]}]");
  bs.run("window.__asked=[];openMealEditor('2026-09-25','m1')"); bs.hist.back(); eq(bs.run("window.__asked.length"),0);
  bs.run("openMealEditor('2026-09-25','m1');window._mealEditor.time='1:00 PM';window.__answer=false"); bs.hist.back(); eq(bs.run("window.__asked.length"),1);
  bs.run("mealCancel()");
  // Saved meals and recipes ask with their own wording.
  bs.run("window.__asked=[];openSavedMealEditor(null);window._mealEditor.name='Shake'"); bs.hist.back(); ok(bs.run("window.__asked[0]").includes('saved meal')); bs.run("mealCancel()");
  bs.run("window.__asked=[];openRecipeEditor(null)"); bs.hist.back(); eq(bs.run("window.__asked.length"),0); eq(bs.run("window._recipeEditor"),null);
  bs.run("openRecipeEditor(null);window._recipeEditor.name='Chili'"); bs.hist.back();
  ok(bs.run("window.__asked[0]").includes('recipe')); ok(bs.run("!!window._recipeEditor")); ok(bs.el('modal-overlay').classList.contains('show'));
  // Guard is always restored after the app handled the press.
  eq(bs.hist.entries.length,2); ok(!bs.hist.closed);

  // --- Calories burned (v51) ---
  const cb=app('2026-09-25');
  eq(cb.run("burnedFor('2026-09-25')"),null);
  ok(cb.run("renderFoodToday()").includes('+ Add calories burned'));
  cb.run("openBurnedEditor('2026-09-25')"); ok(cb.el('modal').innerHTML.includes('data-input="burned-kcal"')); ok(!cb.el('modal').innerHTML.includes('burned-clear'));
  for (const bad of ['','50','abc','20000']){
    cb.el('toast').textContent='';
    cb.run("window._burnedEditor.kcal="+JSON.stringify(bad)+";burnedSave(false)");
    ok(toastOf(cb).includes('must be')); eq(cb.run("burnedFor('2026-09-25')"),null); ok(cb.run("!!window._burnedEditor"));
  }
  cb.run("handleFoodInput({target:{dataset:{input:'burned-kcal'},value:'2650.4'}})"); eq(cb.run("window._burnedEditor.kcal"),'2650.4');   // typing reaches the draft
  cb.run("burnedSave(false)");
  eq(cb.run("burnedFor('2026-09-25')"),2650); eq(cb.run("food.burnedByDay['2026-09-25'].source"),'manual');
  eq(cb.run("window._burnedEditor"),null); ok(!cb.el('modal-overlay').classList.contains('show'));
  eq(JSON.parse(cb.memory.get('caprica_workout_v2')).food.burnedByDay['2026-09-25'].kcal,2650);   // saved, so it syncs
  // Eaten vs burned on the day and in History.
  cb.run("food.mealsByDay['2026-09-25']=[{id:'m1',name:'Day',category:'lunch',items:[{id:'i1',name:'Food',kcal:2150}]}]");
  ok(cb.run("renderFoodToday()").includes('2,150 eaten · 2,650 burned · 500 under'));
  ok(cb.run("renderFoodHistory()").includes('2,150 eaten · 2,650 burned · 500 under'));
  eq(cb.run("[burnedBalance(2800,2650),burnedBalance(2650.2,2650),fmtKcal(12345.6),fmtKcal(-980)]"),['2,800 eaten · 2,650 burned · 150 over','2,650 eaten · 2,650 burned · even','12,346','980']);
  eq(cb.run("renderFoodHistory()").split(' eaten · ').length,2);                         // only the day with a number gets the line
  // Editing shows the current number and a remove button; remove clears the day only.
  cb.run("setBurned('2026-09-24',2400,'manual');openBurnedEditor('2026-09-25')");
  ok(cb.el('modal').innerHTML.includes('value="2650"')); ok(cb.el('modal').innerHTML.includes('burned-clear'));
  cb.run("burnedSave(true)"); eq(cb.run("[burnedFor('2026-09-25'),burnedFor('2026-09-24')]"),[null,2400]);
  // The Day screen's button opens it for the day being shown.
  cb.run("setFoodDay('2026-09-24')"); actOn(cb,'burned-edit');
  eq(cb.run("window._burnedEditor.ds"),'2026-09-24'); actOn(cb,'burned-cancel');
  eq(cb.run("window._burnedEditor"),null); eq(cb.run("burnedFor('2026-09-24')"),2400);
  // Bad stored entries count as none; fields a newer build added survive a change.
  cb.run("food.burnedByDay={a:{kcal:'abc'},b:{kcal:50},c:null,d:{kcal:2000,futureField:7},e:5}");
  eq(cb.run("['a','b','c','e','zz'].map(burnedFor)"),[null,null,null,null,null]);
  cb.run("setBurned('d',2100,'manual')"); eq(cb.run("food.burnedByDay.d.futureField"),7); eq(cb.run("food.burnedByDay.d.kcal"),2100);
  cb.run("food.burnedByDay='junk'"); eq(cb.run("burnedFor('d')"),null); ok(cb.run("renderFoodToday()").includes('+ Add calories burned'));
  // Survives a reload and a save (unknown food keys and entry fields are kept).
  const cbSaved=JSON.parse(cb.memory.get('caprica_workout_v2')); cbSaved.food.burnedByDay={'2026-09-23':{kcal:2500,source:'manual',futureField:1}};
  const cb2=app('2026-09-25',cbSaved); cb2.run("saveState()");
  eq(JSON.parse(cb2.memory.get('caprica_workout_v2')).food.burnedByDay['2026-09-23'],{kcal:2500,source:'manual',futureField:1});
  // Inbox: a day may carry burnedKcal, with or without meals.
  const bp=p=>cb2.run("parseInboxPayload("+JSON.stringify(p)+")");
  eq(bp({days:[{date:'2026-09-24',burnedKcal:2650}]}).days,[{date:'2026-09-24',meals:[],burnedKcal:2650}]);
  eq(bp({days:[{date:'2026-09-24',burnedKcal:2650.6,meals:[okMeal]}]}).days[0].burnedKcal,2651);
  eq(bp({days:[{date:'2026-09-24',meals:[okMeal]}]}).days[0].burnedKcal,undefined);
  for (const [p,msg] of [[{days:[{date:'2026-09-24',burnedKcal:'2650'}]},'calories burned must be'],[{days:[{date:'2026-09-24',burnedKcal:50}]},'calories burned must be'],
     [{days:[{date:'2026-09-24'}]},'no meals or calories burned'],[{days:[{date:'2026-09-24',meals:[]}]},'no meals or calories burned'],
     [{days:[{date:'2026-09-24',meals:'x',burnedKcal:2650}]},'meals must be a list']]){
    ok((bp(p).errors||[]).join(' ').includes(msg));
  }
  cb2.run("setBurned('2026-09-24',2400,'manual')");
  cb2.run("inboxState.rows=[Object.assign({id:'b1',note:''},parseInboxPayload({days:[{date:'2026-09-24',burnedKcal:2650}]}))]");
  ok(cb2.run("renderInboxBanner()").includes('1 suggestion'));
  cb2.run("openInboxReview()"); ok(cb2.el('modal').innerHTML.includes('Calories burned')); ok(cb2.el('modal').innerHTML.includes('replaces 2,400'));
  cb2.run("inboxAccept('b1')");
  eq(cb2.run("[burnedFor('2026-09-24'),food.burnedByDay['2026-09-24'].source]"),[2650,'claude-inbox']);
  eq(cb2.run("food.mealsByDay['2026-09-24']"),undefined);                                // no empty meal list made
  ok(cb2.run("food.inbox.done.includes('b1')")); ok(toastOf(cb2).includes('Calories burned added'));
  cb2.run("inboxState.rows=[Object.assign({id:'b2',note:''},parseInboxPayload({days:[{date:'2026-09-23',burnedKcal:2700,meals:[{category:'Lunch',items:[{kcal:1}]}]}]}))];inboxAccept('b2')");
  eq(cb2.run("[burnedFor('2026-09-23'),food.mealsByDay['2026-09-23'].length]"),[2700,1]); ok(toastOf(cb2).includes('1 meal and calories burned'));
  // The posting tool accepts the same shapes.
  eq(tool.checkPayload({days:[{date:'2026-09-24',burnedKcal:2650}]},'2026-09-24'),[]);
  eq(tool.checkPayload({days:[{date:'2026-09-24',burnedKcal:2650,meals:[{items:[{kcal:5}]}]}]},'2026-09-24'),[]);
  ok(tool.checkPayload({days:[{date:'2026-09-24',burnedKcal:'2650'}]},'2026-09-24').join(' ').includes('burnedKcal must be'));
  ok(tool.checkPayload({days:[{date:'2026-09-24',burnedKcal:20000}]},'2026-09-24').join(' ').includes('burnedKcal must be'));
  ok(tool.checkPayload({days:[{date:'2026-09-24'}]},'2026-09-24').join(' ').includes('no meals or burnedKcal'));
  ok(tool.checkPayload({days:[{date:'2026-09-24',meals:'x',burnedKcal:2650}]},'2026-09-24').join(' ').includes('meals must be a list'));
  // Nutrition calendar: sparse dates, totals, local dates, navigation and read-only state.
  const nc=app('2026-09-30');
  nc.run("food.mealsByDay={'2026-09-29':[{items:[{kcal:1800,proteinG:150}]}], '2026-09-28':[{items:[{kcal:0,proteinG:0}]}]}; setBurned('2026-09-29',2313,'manual'); setBurned('2026-08-31',2501,'manual'); viewState.section='food';");
  eq(nc.run("foodCalendarDay('2026-09-29')"),{eaten:1800,burned:2313,protein:150,balance:-513});
  eq(nc.run("foodCalendarDay('2026-08-31')"),{eaten:null,burned:2501,protein:null,balance:null});
  eq(nc.run("foodCalendarDay('2026-09-28')"),{eaten:0,burned:null,protein:0,balance:null});
  eq(nc.run("foodCalendarDay('2026-09-27')"),{eaten:null,burned:null,protein:null,balance:null});
  const ncBefore=nc.run('JSON.stringify({food,store})');
  nc.run("setFoodTab('calendar')");
  ok(nc.run('renderFood()').includes('September 2026'));
  ok(nc.run('renderFoodCalendar()').includes('data-ds="2026-09-01"'));
  ok(nc.run('renderFood()').includes('513 under'));
  ok(nc.run('renderFoodNav()').includes('data-tab="calendar"'));
  ok(nc.run('renderFoodCalendar()').includes('data-ds="2026-10-01" aria-label="Thursday, October 1: food not logged, burn not logged, protein not logged" disabled'));
  nc.run('moveFoodMonth(-1)'); eq(nc.run('viewState.foodMonth'),'2026-08-01');
  ok(nc.run('renderFoodCalendar()').includes('August 2026'));
  nc.run("setFoodDay('2026-08-31'); handleBack()");
  eq(nc.run('[viewState.foodTab,viewState.foodMonth]'),['calendar','2026-08-01']);
  nc.run('moveFoodMonth(0)'); eq(nc.run('viewState.foodMonth'),'2026-09-01');
  nc.run('handleBack()'); eq(nc.run('viewState.foodMonth'),'2026-08-01');
  nc.run('moveFoodMonth(0)');
  nc.run('moveFoodMonth(1)'); eq(nc.run('viewState.foodMonth'),'2026-09-01');
  eq(nc.run('JSON.stringify({food,store})'),ncBefore);
  nc.run("viewState.foodMonth='2026-01-01'; moveFoodMonth(-1)"); eq(nc.run('viewState.foodMonth'),'2025-12-01');
  nc.run("viewState.foodMonth='2024-02-01'"); ok(nc.run('renderFoodCalendar()').includes('data-ds="2024-02-29"'));
  nc.run("applyViewPrefs({section:'food',foodTab:'calendar'})"); eq(nc.run('viewState.foodTab'),'calendar');
  nc.run("setFoodTab('history')"); ok(nc.run('renderFood()').includes('← Calendar'));
  // --- v59 look: Today home, bottom tabs, Calendar week list ---
  // The tab bar: Today / Calendar / Food / More, in that order; More keeps the Admin id.
  const tabs=html.slice(html.indexOf('<nav class="tabbar"'),html.indexOf('</nav>'));
  eq(tabs.match(/data-section="(\w+)"/g),['data-section="today"','data-section="workout"','data-section="food"','data-section="admin"']);
  ok(!html.includes('<div class="header">'));
  // A fresh install opens on Today (Wed Sep 23 = Upper A, the first gym day; 3 workouts that week).
  const td=app('2026-09-23');
  eq(td.run("viewState.section"),'today'); eq(td.el('view-bar').style.display,'none');
  eq(td.el('screen-title').textContent,'Today'); eq(td.el('screen-kicker').textContent,'WED · SEP 23');
  let tdh=td.el('workout-container').innerHTML;
  for (const t of ['Today’s workout','Upper A','Start workout','Food today','2,200</b><span>kcal left of 2,200','160 g</b><span>protein to go','burned not added','This week · 0 of 3 done'])
    ok(tdh.includes(t),t);
  ok(tdh.includes('color:#ff9f5a'));                                             // upper-body orange
  // Fuel: what's left, then eaten vs burned once burned is added; over the goal reads as "over".
  td.run("addMealToDay('2026-09-23',{id:'n1',name:'Apple',items:[{kcal:95,proteinG:0}]});setBurned('2026-09-23',2500);render()");
  tdh=td.el('workout-container').innerHTML;
  ok(tdh.includes('2,105</b><span>kcal left of 2,200')); ok(tdh.includes('−2,405</b><span>vs 2,500 burned'));
  td.run("addMealToDay('2026-09-23',{id:'n2',name:'Feast',items:[{kcal:3000}]});render()");
  ok(td.el('workout-container').innerHTML.includes('class="over">895</b><span>kcal over 2,200'));
  // Start opens today's workout in the Calendar tab; back (on screen or Android) returns to Today.
  const tdBlob=td.memory.get('caprica_workout_v2');
  td.run("goToDay('2026-09-23')");
  eq(td.run("[viewState.section,viewState.mode]"),['workout','day']); ok(td.el('screen-head').classList.contains('hidden'));
  ok(td.el('workout-container').innerHTML.includes('onclick="screenBack()"'));
  td.run("screenBack()"); eq(td.run("[viewState.section,viewState.mode]"),['today','monthly']); eq(td.el('view-bar').style.display,'none');
  ok(!td.el('screen-head').classList.contains('hidden'));
  td.run("goToDay('2026-09-23')"); td.hist.back(); eq(td.run("viewState.section"),'today');
  eq(td.memory.get('caprica_workout_v2'),tdBlob);                                // navigating is never a data change
  // With nothing to go back to, the on-screen arrow lands on the calendar.
  td.run("goToDay('2026-09-23');navStack.length=0;screenBack()"); eq(td.run("[viewState.section,viewState.mode]"),['workout','monthly']);
  // Once a set is logged: "Continue", progress on the hero and the week bar.
  td.run("switchSection('today');onRepChange({value:'8'},'2026-09-23',0,0)");
  tdh=td.el('workout-container').innerHTML;
  ok(tdh.includes('Continue workout')); ok(tdh.includes('This week · 1 of 3 done')); ok(tdh.includes('<i class="done"></i>'));
  // The Calendar tab always opens on the calendar, even after a day was left open.
  td.run("goToDay('2026-09-23');switchSection('food');switchSection('workout')"); eq(td.run("viewState.mode"),'monthly');
  // A weekend shows the next workout, as a preview.
  const tw=app('2026-09-26'); const twh=tw.el('workout-container').innerHTML;
  ok(twh.includes('Rest day · next workout')); ok(twh.includes('Monday, September 28')); ok(twh.includes('>Preview<')); ok(!twh.includes('Start workout'));
  // Names are escaped on Today and the week list.
  const tx=app('2026-09-23'); tx.run("S().dayPlans['2026-09-23']=[{exercise:'<img src=x>',sets:2,muscle:'Chest'}];render()");
  ok(tx.el('workout-container').innerHTML.includes('&lt;img src=x&gt;')); ok(!tx.el('workout-container').innerHTML.includes('<img src=x>'));
  tx.run("switchSection('workout')"); ok(!tx.el('workout-container').innerHTML.includes('<img src=x>'));
  // Calendar tab: week list by default (this week and next, Mon–Sun), month grid one tap away.
  const tc=app('2026-09-23');
  tc.memory.set('caprica_workout_sync_key','bw-'+'0'.repeat(48));
  tc.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false}));
  const tcBlob=tc.memory.get('caprica_workout_v2');
  tc.run("switchSection('workout')");
  eq(tc.el('screen-title').textContent,'Schedule'); eq(tc.el('view-bar').style.display,'');
  let tch=tc.el('workout-container').innerHTML;
  for (const t of ['This week','SEP 21 – 27','Next week','SEP 28 – OCT 4','ag-badge today','Workout trends']) ok(tch.includes(t),t);
  ok(tch.includes('goToDay(\'2026-09-24\')')); ok(tch.includes('openDayModal(\'2026-09-27\')')); ok(!tch.includes('calendar-month-nav'));
  tc.run("setCalView('month')"); ok(tc.el('workout-container').innerHTML.includes('calendar-month-nav'));
  eq(JSON.parse(tc.memory.get('caprica_workout_v2_view')).calView,'month');
  tc.run("setCalView('bogus')"); eq(tc.run("viewState.calView"),'month');
  eq(tc.memory.get('caprica_workout_v2'),tcBlob); eq(JSON.parse(tc.memory.get('caprica_workout_sync_meta')).dirty,false);
  eq(tc.run("navStack.length"),1);                                               // the view switch isn't a back step
  const tcr=app('2026-09-23'); tcr.memory.set('caprica_workout_v2_view',JSON.stringify({section:'workout',calView:'month'})); tcr.run("loadState();render()");
  ok(tcr.el('workout-container').innerHTML.includes('calendar-month-nav'));
  const tcj=app('2026-09-23'); tcj.memory.set('caprica_workout_v2_view',JSON.stringify({section:'workout',calView:'<x>'})); tcj.run("loadState()"); eq(tcj.run("viewState.calView"),'week');
  // Sunday belongs to the week that started the Monday before.
  ok(app('2026-09-27').run("renderWeekList()").includes('SEP 21 – 27'));
  // Headings for the other tabs.
  tc.run("switchSection('food')"); eq(tc.el('screen-title').textContent,'Food');
  tc.run("switchSection('admin')"); eq(tc.el('screen-title').textContent,'More');
  // --- v60 logger: one exercise at a time ---
  // Wed Sep 23 = Upper A in its 2-set ramp; bench starts at 150, steps of 5.
  const lg=app('2026-09-23');
  lg.memory.set('caprica_workout_sync_key','bw-'+'0'.repeat(48));
  lg.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false}));
  lg.run("saveState()"); lg.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false}));
  const lgBlob=lg.memory.get('caprica_workout_v2');
  const LD='2026-09-23', lgH=()=>lg.el('workout-container').innerHTML;
  lg.run("goToDay('"+LD+"')");
  let h=lgH();
  for (const t of ['id="logger"','Upper A · 1 of 7<','Barbell Bench Press','Set 1 of 2 · target 6-10','First time logging this one.','id="lg-weight" type="text" inputmode="decimal" value="150"','id="lg-reps" type="text" inputmode="numeric" value="6"','Done · rest','<details class="table-fold">','Exercises'])
    ok(h.includes(t),t);
  ok(h.indexOf('id="logger"') < h.indexOf('sheet-header'));                      // the table folds away below
  ok(h.indexOf('Before workout') < h.indexOf('id="logger"'));
  // Steppers change the draft only: nothing saved, not a back step.
  const navLen=lg.run("navStack.length");
  lg.run("logStep('reps',1);logStep('reps',1);logStep('weight',1)");
  h=lgH(); ok(h.includes('value="155"')); ok(h.includes('id="lg-reps" type="text" inputmode="numeric" value="8"'));
  lg.run("logGo('"+LD+"',2);logGo('"+LD+"',0)");
  eq(lg.memory.get('caprica_workout_v2'),lgBlob); eq(lg.run("navStack.length"),navLen);
  eq(JSON.parse(lg.memory.get('caprica_workout_sync_meta')).dirty,false);
  // Done logs the set (and the changed weight), saves, and starts the main-lift rest.
  lg.run("logStep('reps',1);logStep('reps',1);logStep('weight',1);logDone()");
  eq(lg.run("S().sessionLog['"+LD+"'][0].reps"),[8]); eq(lg.run("S().sessionLog['"+LD+"'][0].weight"),'155');
  eq(lg.run("S().dayTypes['"+LD+"']"),'Upper A');                                // the day is pinned
  eq(JSON.parse(lg.memory.get('caprica_workout_sync_meta')).dirty,true);         // a real edit syncs
  eq(lg.run("restTimer.total"),150);
  h=lgH(); ok(h.includes('Set 2 of 2')); ok(h.includes('id="rest-left">2:30')); ok(h.includes('id="lg-reps" type="text" inputmode="numeric" value="8"'));
  ok(h.includes('<button class="done"'));
  lg.run("restAdd(30)"); eq(lg.run("Math.round((restTimer.endsAt-Date.now())/1000)"),180);
  // The last set finishes the exercise and moves on (pull-ups: bodyweight, no weight stepper).
  lg.run("logDone()");
  eq(lg.run("S().sessionLog['"+LD+"'][0].done"),true); eq(lg.run("loggerIndex('"+LD+"')"),1);
  h=lgH(); ok(h.includes('Upper A · 2 of 7<')); ok(h.includes('Bodyweight')); ok(!h.includes('id="lg-weight"')); ok(h.includes('✓ Barbell Bench Press'));
  // Fix an earlier set: tap its dot, change it, save. No rest for an edit.
  lg.run("restSkip();logPickSet('"+LD+"',0,0)");
  h=lgH(); ok(h.includes('Save set 1')); ok(h.includes('id="lg-reps" type="text" inputmode="numeric" value="8"'));
  lg.run("logType('reps','9');logDone()");
  eq(lg.run("S().sessionLog['"+LD+"'][0].reps"),[9,8]); eq(lg.run("restTimer"),null);
  // Bad numbers are refused and change nothing.
  const lgBefore=lg.memory.get('caprica_workout_v2');
  for (const bad of ["logSet('"+LD+"',0,0,'abc',5)","logSet('"+LD+"',0,0,'',-1)","logSet('"+LD+"',0,0,'',1.5)","logSet('"+LD+"',0,2,'',5)","logSet('"+LD+"',9,0,'',5)","logSet('"+LD+"',0,0,'5000',5)"])
    eq(lg.run(bad),false,bad);
  eq(lg.memory.get('caprica_workout_v2'),lgBefore);
  lg.run("logGo('"+LD+"',0);logType('reps','x');logType('weight','<b>')"); eq(lg.run("[logDraft.weight,logDraft.reps]"),['155',8]); ok(!lgH().includes('&lt;b&gt;'));
  // Rest runs out: the timer clears, the phone buzzes if it can, and says so.
  lg.run("restStart(60);restTimer.endsAt=Date.now()-1;restUpdate()");
  eq(lg.run("restTimer"),null); ok(lg.el('toast').textContent.includes('Rest done'));
  // Next time: "Last time" and the steppers start from that session.
  lg.run("S().dayTypes['2026-09-29']='Upper A';invalidateProjection()");
  const lgB2=lg.memory.get('caprica_workout_v2');
  const later=lg.run("renderLogger('2026-09-29')");
  ok(later.includes('Last time, Sep 23: 155 × 9, 8')); ok(later.includes('id="lg-reps" type="text" inputmode="numeric" value="9"')); ok(later.includes('value="155"'));
  eq(lg.memory.get('caprica_workout_v2'),lgB2);                                  // rendering never writes
  // Gym days ask before raising a weight once every set hits the top.
  const up=app('2026-09-23'); up.run("goToDay('"+LD+"');logType('reps','10');logDone();logType('reps','10');logDone()");
  ok(up.run("renderLogger('"+LD+"')").includes('Every set hit 10')===false);      // moved on to pull-ups
  ok(up.run("logGo('"+LD+"',0);renderLogger('"+LD+"')").includes('Every set hit 10 — raise the weight next time?'));
  eq(up.run("getProgression()['Barbell Bench Press'].weight"),'150');             // not raised until approved
  // Finishing every exercise ends the workout: no rest, a toast, all ticked.
  for (let k=0;k<7;k++) up.run("logGo('"+LD+"',"+k+");while(firstOpenSet('"+LD+"',"+k+",getPlan('"+LD+"')["+k+"])!==-1){logType('reps','8');logDone();}");
  eq(up.run("restTimer"),null); ok(up.el('toast').textContent.includes('Workout done')); ok(up.el('workout-container').innerHTML.includes('All exercises done'));
  ok(up.el('workout-container').innerHTML.includes('Workout finished'));
  // Logging without touching the weight still pins the day (and today's load).
  const lp=app('2026-09-23'); lp.run("goToDay('"+LD+"');logDone()");
  eq(lp.run("S().dayTypes['"+LD+"']"),'Upper A'); eq(lp.run("S().sessionLog['"+LD+"'][0].weight"),'150'); eq(lp.run("S().sessionLog['"+LD+"'][0].reps"),[6]);
  // An approved raise rolls back when a set is edited below the top, as in the table.
  const rb=app('2026-09-23'); rb.run("goToDay('"+LD+"');logType('reps','10');logDone();logType('reps','10');logDone()");
  rb.run("getSession('"+LD+"',0).progressed=true;getSession('"+LD+"',0).progressedFrom=150;getProgression()['Barbell Bench Press'].weight='155'");
  rb.run("logPickSet('"+LD+"',0,1);logType('reps','8');logDone()");
  eq(rb.run("getProgression()['Barbell Bench Press'].weight"),'150'); ok(rb.el('toast').textContent.includes('back to 150'));
  // --- v61 plan settings: training days, cable switch, standing swaps ---
  // The real default week is Mon / Tue / Thu / Fri; the rotation fills those days.
  const g4pd=app('2026-09-20',null,{realDays:true});
  eq(g4pd.run("trainingDays()"),[1,2,4,5]);
  eq(g4pd.run("Array.from({length:14},(_,i)=>getDayType(addDays('2026-09-21',i)))"),
   ['Upper A','Lower A','Rest','Upper B','Lower B','Rest','Rest','Upper A','Lower A','Rest','Upper B','Lower B','Rest','Rest']);
  g4pd.memory.set('caprica_workout_sync_key','bw-'+'0'.repeat(48));
  g4pd.memory.set('caprica_workout_sync_meta',JSON.stringify({syncedAt:'t1',dirty:false}));
  g4pd.run("toggleTrainingDay(3)");                                                // add Wednesday
  eq(g4pd.run("store.gym.planSettings.trainingDays"),[1,2,3,4,5]); eq(g4pd.run("getDayType('2026-09-23')"),'Upper B');
  eq(JSON.parse(g4pd.memory.get('caprica_workout_sync_meta')).dirty,true);         // a real setting: it syncs
  for (const bad of ["setTrainingDays([])","setTrainingDays([7])","setTrainingDays(['1'])","setTrainingDays([1,1.5])","setTrainingDays('1,2')"]) eq(g4pd.run(bad),false,bad);
  g4pd.run("setTrainingDays([2])"); g4pd.run("toggleTrainingDay(2)"); eq(g4pd.run("trainingDays()"),[2]);   // never zero days
  ok(g4pd.el('toast').textContent.includes('at least one'));
  eq(g4pd.run("trainingDaysLabel()"),'Tue'); g4pd.run("setTrainingDays([1,2,3,4,5])"); eq(g4pd.run("trainingDaysLabel()"),'Mon–Fri');
  // Cable out: upcoming cable exercises show their replacement; logged days keep what was done.
  const g4cb=app('2026-10-05');
  g4cb.run("onRepChange({value:'8'},'2026-10-05',3,0)");                           // Mon Oct 5 logged with the cable
  g4cb.run("setCableOut(true)");
  eq(g4cb.run("getPlan('2026-10-05')[3].exercise"),'Seated Cable Row');
  const g4up=d=>g4cb.run("templateFor('"+d+"','Upper A').map(e=>e.exercise)");
  eq(g4up('2026-10-12'),['Barbell Bench Press','Pull-ups (Wide Grip)','Pull-ups (Neutral Grip)','Dumbbell Row (Chest Supported)','Seated Dumbbell Press','Dumbbell Reverse Fly','Overhead Dumbbell Triceps Extension']);
  eq(g4cb.run("templateFor('2026-10-12','Lower A')[4].exercise"),'Hanging Leg Raises');
  eq(g4cb.run("templateFor('2026-10-12','Upper B')[1].exercise"),'Chin-ups');
  eq(g4cb.run("templateFor('2026-10-12','Upper A')[3].range"),'8-12');               // the replacement's own targets
  ok(g4cb.run("renderAdmin()").includes('replaces Seated Cable Row while the cable is out'));
  g4cb.run("switchSection('workout')"); ok(g4cb.el('screen-kicker').textContent.includes('cable out'));
  ok(g4cb.el('workout-container').innerHTML.includes('Plan settings'));
  g4cb.run("setSlotChoice('Upper A',3,{sets:4})"); eq(g4cb.run("templateFor('2026-10-12','Upper A')[3].sets"),4);   // the replacement keeps your set count
  g4cb.run("resetSlotChoice('Upper A',3)");
  ok(g4cb.el('workout-container').innerHTML.includes('onclick="openPlanSettings()"'));
  g4cb.run("openPlanSettings()"); eq(g4cb.run("viewState.section"),'admin');
  g4cb.run("setCableOut(false)"); eq(g4up('2026-10-12')[3],'Seated Cable Row'); eq(g4cb.run("store.gym.planSettings.cableOut"),false);
  // Standing swaps: a slot's exercise and/or sets from now on; matching the plan clears it.
  const g4sl=app('2026-10-05');
  eq(g4sl.run("setSlotChoice('Upper A',3,{exercise:'Dumbbell Row'})"),true);
  eq(JSON.parse(g4sl.memory.get('caprica_workout_v2')).store.gym.planSettings.slots['Upper A'][2],{exercise:'Dumbbell Row'});   // saved
  eq(g4sl.run("templateFor('2026-10-12','Upper A')[3].exercise"),'Dumbbell Row');
  eq(g4sl.run("templateFor('2026-10-12','Upper A')[3].range"),undefined);             // the catalog's range applies
  eq(g4sl.run("templateFor('2026-10-12','Upper A')[3].sets"),2);                      // ramp still applies to plan sets
  g4sl.run("setSlotChoice('Upper A',3,{sets:4})");
  eq(g4sl.run("templateFor('2026-10-12','Upper A')[3].sets"),4);                      // a chosen count wins over the ramp
  eq(g4sl.run("store.gym.planSettings.slots['Upper A'][2]"),{exercise:'Dumbbell Row',sets:4});
  for (const bad of ["setSlotChoice('Upper Z',0,{sets:3})","setSlotChoice('Upper A',9,{sets:3})","setSlotChoice('Upper A',-1,{sets:3})","setSlotChoice('Upper A',0,{exercise:'Nope'})","setSlotChoice('Upper A',0,{sets:7})","setSlotChoice('Upper A',0,{sets:'3'})","setSlotChoice('Upper A',0,null)"]) eq(g4sl.run(bad),false,bad);
  g4sl.run("setSlotChoice('Upper A',3,{exercise:'Seated Cable Row'})");             // back to the plan's exercise
  eq(g4sl.run("store.gym.planSettings.slots['Upper A'][2]"),{sets:4});
  g4sl.run("setSlotChoice('Upper A',3,{sets:3})"); eq(g4sl.run("store.gym.planSettings.slots['Upper A']"),undefined);
  // A chosen cable exercise also gives way while the cable is out.
  g4sl.run("setSlotChoice('Upper B',4,{exercise:'Cable Curl'});setCableOut(true)");
  eq(g4sl.run("templateFor('2026-10-12','Upper B')[4].exercise"),'Dumbbell Curl');
  // Unknown fields survive edits and a reload (an older build must not drop them either).
  g4sl.run("store.gym.planSettings.future={x:1};store.gym.planSettings.slots['Upper B'][4].note='keep';setSlotChoice('Upper B',4,{sets:3});saveState()");
  const g4slr=app('2026-10-05',JSON.parse(g4sl.memory.get('caprica_workout_v2')));
  eq(g4slr.run("store.gym.planSettings.future"),{x:1}); eq(g4slr.run("store.gym.planSettings.slots['Upper B'][4]"),{exercise:'Cable Curl',note:'keep',sets:3});
  eq(g4slr.run("cableOut()"),true); eq(g4slr.run("templateFor('2026-10-12','Upper B')[4].exercise"),'Dumbbell Curl');
  g4slr.run("resetSlotChoice('Upper B',4)"); eq(g4slr.run("store.gym.planSettings.slots['Upper B']"),undefined);
  // Garbage in synced settings falls back safely.
  const g4gz=app('2026-10-05'); g4gz.run("store.gym.planSettings={trainingDays:['x',9],cableOut:'yes',slots:{'Upper A':{0:{exercise:'Nope',sets:99}}}}");
  eq(g4gz.run("trainingDays()"),[1,2,3,4,5]); eq(g4gz.run("cableOut()"),false); eq(g4gz.run("templateFor('2026-10-12','Upper A')[0].exercise"),'Barbell Bench Press');
  // The More tab's plan card and slot sheet.
  const g4pc=app('2026-10-05');
  g4pc.run("switchSection('admin')"); let g4pch=g4pc.el('workout-container').innerHTML;
  ok(g4pch.indexOf('Workout plan (Gym)') < g4pch.indexOf('☁️ Sync'));
  eq((g4pch.match(/class="plan-slot"/g)||[]).length,24); ok(g4pch.includes('aria-pressed="true">Mon')); ok(g4pch.includes('aria-pressed="false">Sat'));
  g4pc.run("openSlotEditor('Upper A',3)"); let g4mh=g4pc.el('modal').innerHTML;
  ok(g4mh.includes('Upper A · exercise 4')); ok(g4mh.includes('Plan: Seated Cable Row · 3 sets')); ok(!g4mh.includes('Reset to plan'));
  g4pc.run("slotPick(_slotEdit.names.indexOf('Dumbbell Row (Chest Supported)'));slotSets(1)");
  eq(g4pc.run("store.gym.planSettings.slots['Upper A'][2]"),{exercise:'Dumbbell Row (Chest Supported)',sets:4});
  ok(g4pc.el('modal').innerHTML.includes('Reset to plan')); ok(g4pc.el('workout-container').innerHTML.includes('<i>changed</i>'));
  g4pc.run("slotReset()"); eq(g4pc.run("store.gym.planSettings.slots['Upper A']"),undefined);
  g4pc.el('toast').textContent=''; g4pc.run("slotPick(9999)"); eq(g4pc.el('toast').textContent,''); eq(g4pc.run("store.gym.planSettings.slots['Upper A']"),undefined);
  // Exercise settings on a workout day: "Just this day" (default) or "From now on".
  const g4fs2=app('2026-10-05');
  g4fs2.run("openExerciseModal('2026-10-05',3)"); ok(g4fs2.el('modal').innerHTML.includes('From now on (Upper A)'));
  g4fs2.run("swapExercise('2026-10-05',3,'Dumbbell Row')");
  eq(g4fs2.run("getPlan('2026-10-05')[3].exercise"),'Dumbbell Row'); eq(g4fs2.run("slotChoice('Upper A',3)"),null);
  g4fs2.run("openExerciseModal('2026-10-06',3);setSwapScope('2026-10-06',3,'plan');swapExercise('2026-10-06',3,'Hip Thrust')");
  eq(g4fs2.run("slotChoice('Lower A',3)"),{exercise:'Hip Thrust'}); eq(g4fs2.run("getPlan('2026-10-06')[3].exercise"),'Hip Thrust');
  g4fs2.run("openExerciseModal('2026-10-05',1)"); eq(g4fs2.run("window._swapScope"),'day');   // each exercise starts on "Just this day"
  // --- v62: Today lists every exercise; quick feeling check before and after ---
  const fl=app('2026-10-05');                                                   // Mon, Upper A, nothing logged
  fl.run("switchSection('today')"); let flh=fl.el('workout-container').innerHTML;
  eq((flh.match(/class="td-lift[ "]/g)||[]).length,7);
  for (const t of ['Tricep Pushdown (rope)','Face Pull','2 sets × 12-15','>175<small> lb</small>']) ok(flh.includes(t),t);
  ok(flh.includes('onclick="openFeelPrompt(\'2026-10-05\',\'start\')"'));
  const flBefore=fl.memory.get('caprica_workout_v2');
  fl.run("openFeelPrompt('2026-10-05','start')");
  let fm=fl.el('modal').innerHTML;
  ok(fm.includes('How do you feel?')); for (const v of ['Strong','Normal','Weak']) ok(fm.includes('>'+v+'</button>'));
  ok(fl.el('modal-overlay').classList.contains('show')); eq(fl.memory.get('caprica_workout_v2'),flBefore);   // asking saves nothing
  fl.run("checkInPick('2026-10-05','start',9,true)"); eq(fl.run("workoutCheckIn('2026-10-05','start')"),{});   // bad index ignored
  fl.run("checkInPick('2026-10-05','start',0,true)");
  eq(fl.run("workoutCheckIn('2026-10-05','start').rating"),'Strong');
  ok(!fl.el('modal-overlay').classList.contains('show')); eq(fl.run("viewState.section"),'workout'); eq(fl.run("viewState.dayAnchor"),'2026-10-05');
  fl.run("switchSection('today')"); ok(fl.el('workout-container').innerHTML.includes('onclick="goToDay(\'2026-10-05\')"'));   // answered: straight in
  eq(fl.run("saveWorkoutCheckIn('2026-10-05','start','rating','Great')"),false);  // each question has its own answers
  eq(fl.run("saveWorkoutCheckIn('2026-10-05','end','rating','Strong')"),false);
  // Skip: straight to the workout, nothing saved, and not asked again this session.
  const fk=app('2026-10-05'); fk.run("openFeelPrompt('2026-10-05','start');feelPromptSkip('2026-10-05','start')");
  eq(fk.run("workoutCheckIn('2026-10-05','start')"),{}); eq(fk.run("viewState.dayAnchor"),'2026-10-05');
  fk.run("switchSection('today')"); ok(!fk.el('workout-container').innerHTML.includes('openFeelPrompt'));
  // A workout already under way goes straight back in, answered or not.
  const fg=app('2026-10-05'); fg.run("logSet('2026-10-05',0,0,'',8);switchSection('today')");
  ok(fg.el('workout-container').innerHTML.includes('Continue workout')); ok(!fg.el('workout-container').innerHTML.includes('openFeelPrompt'));
  // Never for a future or rest day.
  fk.el('modal').innerHTML=''; fk.run("openFeelPrompt('2026-10-06','start');openFeelPrompt('2026-10-04','start')"); eq(fk.el('modal').innerHTML,'');
  // After: the last set of today's workout asks how it went; answered once, never again.
  const fe=app('2026-10-05'); fe.run("goToDay('2026-10-05')");
  fe.run("const pl=getPlan('2026-10-05');pl.forEach((e,i)=>{for(let s=0;s<e.sets;s++) if(!(i===pl.length-1&&s===e.sets-1)) logSet('2026-10-05',i,s,'',8)});logPos={ds:'2026-10-05',i:pl.length-1};logDraft=null;render()");
  ok(!fe.el('modal-overlay').classList.contains('show'));
  fe.run("logDone()"); ok(fe.el('modal-overlay').classList.contains('show'));
  fm=fe.el('modal').innerHTML; ok(fm.includes('How did this workout go?')); for (const v of ['Great','Average','Poor']) ok(fm.includes('>'+v+'</button>'));
  fe.run("checkInPick('2026-10-05','end',1,true)"); eq(fe.run("workoutCheckIn('2026-10-05','end').rating"),'Average');
  ok(!fe.el('modal-overlay').classList.contains('show'));
  ok(fe.run("trendCheckInSummary('2026-10-05','end')").startsWith('Average'));
  fe.run("logMove(1)"); ok(!fe.el('modal-overlay').classList.contains('show'));   // already answered
  // "Workout finished" asks if it wasn't answered; a past day never pops up.
  const ff=app('2026-10-05'); ff.run("goToDay('2026-10-05');const pl=getPlan('2026-10-05');pl.forEach((e,i)=>{for(let s=0;s<e.sets;s++) logSet('2026-10-05',i,s,'',8)});logPos={ds:'2026-10-05',i:pl.length-1};render()");
  ok(ff.el('workout-container').innerHTML.includes('Workout finished'));
  ff.run("logMove(1)"); ok(ff.el('modal').innerHTML.includes('How did this workout go?'));
  ff.run("feelPromptSkip('2026-10-05','end')"); eq(ff.run("workoutCheckIn('2026-10-05','end')"),{});
  ff.run("logGo('2026-10-05',5);logMove(1)"); ok(!ff.el('modal-overlay').classList.contains('show'));   // skipped: not asked again
  const fp=app('2026-10-07'); fp.run("setDayType('2026-10-05','Upper A');goToDay('2026-10-05');const pl=getPlan('2026-10-05');pl.forEach((e,i)=>{for(let s=0;s<e.sets;s++) if(!(i===pl.length-1&&s===e.sets-1)) logSet('2026-10-05',i,s,'',8)});logPos={ds:'2026-10-05',i:pl.length-1};logDraft=null;render();logDone()");
  ok(!fp.el('modal-overlay').classList.contains('show'));
  // The day screen's check-in shows the answer and its buttons.
  const fd=fe.run("renderWorkoutCheckIn('2026-10-05','end')"); ok(fd.includes('After workout · Average')); ok(/class="on" aria-pressed="true"[^>]*>Average</.test(fd)); eq((fd.match(/aria-pressed="true"/g)||[]).length,1);
  // --- v63: the logger shows this exercise's history: weight and best set on one chart ---
  const hc=app('2026-10-08');
  hc.run(`S().dayTypes={'2026-09-24':'Upper B','2026-09-28':'Upper B','2026-10-01':'Upper B','2026-10-05':'Upper B'};
  for (const d of Object.keys(S().dayTypes)) S().dayPlans[d]=[{muscle:'Shoulders',exercise:'Dumbbell Overhead Press',sets:3,range:'6-10',top:10},{muscle:'Core',exercise:'Plank',sets:2,range:'20-45 sec',top:45}];
  S().sessionLog={
   '2026-09-24':{0:{weight:'40',reps:[8,7,6]},1:{weight:'BW',reps:[30,30]}},
   '2026-09-28':{0:{weight:'40',reps:[10,9,8]}},
   '2026-10-01':{0:{weight:'45',reps:[7,6,'']},1:{weight:'BW',reps:[40]}},
   '2026-10-05':{0:{weight:'<b>x</b>',reps:[9]}}
  }; saveState(); invalidateProjection();`);
  const hcBefore=hc.memory.get('caprica_workout_v2');
  let hh=hc.run("loggerHistoryChart('Dumbbell Overhead Press','2026-10-01',0)");
  eq((hh.match(/<circle /g)||[]).length,3); eq((hh.match(/<rect /g)||[]).length,3);       // only sessions up to that day
  ok(hh.includes('Weight <b>45 lb</b>')); ok(hh.includes('Best set <b>7 reps</b>'));
  ok(hh.includes('<title>Sep 24: 40 lb</title>')); ok(hh.includes('<title>Sep 28: 10 reps</title>'));
  ok(hh.includes('stroke-dasharray')); ok(hh.includes('Last 3 sessions'));
  ok(/fill="#c6f432" font-size="11">45<\/text>/.test(hh)); ok(/fill="#c6f432" font-size="11">40<\/text>/.test(hh));   // real high and low
  ok(/fill="#7fd3ff" font-size="11">10<\/text>/.test(hh)); ok(/fill="#7fd3ff" font-size="11">7<\/text>/.test(hh));
  ok(hh.includes('onclick="openExerciseTrends(\'2026-10-01\',0)"'));
  hh=hc.run("loggerHistoryChart('Dumbbell Overhead Press','2026-10-08',0)");
  eq((hh.match(/<rect /g)||[]).length,4); eq((hh.match(/<circle /g)||[]).length,3);         // a text weight is a gap, never a point
  ok(!hh.includes('<b>x</b>')); ok(hh.includes('k-w"><i></i>Weight</span>'));               // never shown raw; no number to show
  // Bodyweight / timed: no weight line, seconds on the right.
  hh=hc.run("loggerHistoryChart('Plank','2026-10-08',1)");
  eq((hh.match(/<circle /g)||[]).length,0); ok(hh.includes('Best set <b>40 sec</b>')); ok(hh.includes('k-w">BW<'));
  // A session measured in reps never joins a seconds line (or the other way round).
  hc.run("S().dayPlans['2026-09-28'].push({muscle:'Core',exercise:'Plank',sets:1,range:'8-12',top:12});S().sessionLog['2026-09-28'][2]={weight:'BW',reps:[12]}");
  hh=hc.run("loggerHistoryChart('Plank','2026-10-08',1)"); eq((hh.match(/<rect /g)||[]).length,2); ok(!hh.includes(': 12 sec'));
  hc.run("S().dayPlans['2026-09-28'].pop();delete S().sessionLog['2026-09-28'][2]");
  // No history yet, and a single session.
  ok(hc.run("loggerHistoryChart('Face Pull','2026-10-08',0)").includes('Your chart starts once you log this exercise.'));
  hh=hc.run("loggerHistoryChart('Dumbbell Overhead Press','2026-09-24',0)"); ok(hh.includes('text-anchor="middle"')); ok(!/<text[^>]* x="[^"]*"[^>]* x="/.test(hh));   // one x per label
  // In the logger: under "How to", above the exercise list; drawing it saves nothing.
  eq(hc.memory.get('caprica_workout_v2'),hcBefore);                                         // charts save nothing
  hc.run("setDayType('2026-10-08','Upper B');S().dayPlans['2026-10-08']=S().dayPlans['2026-10-05'];goToDay('2026-10-08')");
  const lgh=hc.el('workout-container').innerHTML;
  ok(lgh.indexOf('class="lg-how"') < lgh.indexOf('class="lg-hist"')); ok(lgh.indexOf('class="lg-hist"') < lgh.indexOf('class="lg-next-head"'));
  ok(lgh.includes('Last 4 sessions'));
  hc.run("logSet('2026-10-08',0,0,'50',8);render()");                                       // today's set joins the chart
  ok(hc.el('workout-container').innerHTML.includes('Weight <b>50 lb</b>')); ok(hc.el('workout-container').innerHTML.includes('>Today</text>'));
  // Timed exercises count seconds in fives.
  const pk=app('2026-09-23'); pk.run("setDayType('2026-09-24','Lower A');S().dayPlans['2026-09-24']=[{muscle:'Core',exercise:'Plank',sets:2,range:'20-45 sec',top:45}];goToDay('2026-09-24')");
  ok(pk.el('workout-container').innerHTML.includes('<span>SEC</span>')); pk.run("logStep('reps',1)");
  ok(pk.el('workout-container').innerHTML.includes('id="lg-reps" type="text" inputmode="numeric" value="25"'));
  // Names and cues are escaped.
  const lx=app('2026-09-23'); lx.run("S().dayPlans['"+LD+"']=[{exercise:'<img src=x>',sets:2,muscle:'Chest',cue:'<b>cue</b>'}];goToDay('"+LD+"')");
  const lxh=lx.el('workout-container').innerHTML; ok(!lxh.includes('<img src=x>')); ok(!lxh.includes('<b>cue</b>')); ok(lxh.includes('&lt;b&gt;cue'));
  // A name with a quote, apostrophe or backslash can't break out of the table's inline handlers (pre-v60 bug).
  const lq=app('2026-09-23'); lq.run("S().dayPlans['"+LD+"']=[{exercise:'Bad\"x\" O\\'Neil \\\\',sets:2,muscle:'Chest'}];goToDay('"+LD+"')");
  const lqh=lq.el('workout-container').innerHTML;
  ok(!lqh.includes('Bad"x'));
  const handler=lqh.match(/onblur="(onWeightBlur\(this,[^"]*)"/)[1].replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
  eq(new Function('onWeightBlur','return '+handler.replace('this','null'))((e,d,i,n)=>n),'Bad"x" O\'Neil \\');

  // --- v64: + Add set / − Remove set in the logger (this day only) ---
  const as=app('2026-09-23'); as.run("goToDay('"+LD+"')");
  let ash=as.el('workout-container').innerHTML;
  ok(ash.includes('<div class="lg-sets"><button onclick="logRemoveSet()" aria-label="Remove the last set">− Remove set</button><button onclick="logAddSet()" aria-label="Add a set">＋ Add set</button></div>'));
  ok(ash.indexOf('class="lg-sets"') < ash.indexOf('class="lg-done"'));                      // above the Done button
  const asTemplate=JSON.stringify(as.run("templateFor('"+LD+"','Upper A')"));
  as.run("logAddSet()");
  eq(as.run("getPlan('"+LD+"')[0].sets"),3); eq(as.run("S().dayTypes['"+LD+"']"),'Upper A');   // pinned, this day's plan only
  eq(JSON.stringify(as.run("templateFor('"+LD+"','Upper A')")),asTemplate); eq(as.run("slotChoice('Upper A',0)"),null);
  ok(as.el('workout-container').innerHTML.includes('Set 1 of 3')); ok(as.el('toast').textContent.includes('Set 3 added'));
  ok(JSON.parse(as.memory.get('caprica_workout_sync_meta')||'{"dirty":true}').dirty!==false);
  // One more set after finishing the exercise reopens it and prefills from the set before.
  as.run("logType('reps','8');logDone();logType('reps','9');logDone();logType('reps','7');logDone()");
  eq(as.run("S().sessionLog['"+LD+"'][0].done"),true); eq(as.run("loggerIndex('"+LD+"')"),1);
  as.run("logGo('"+LD+"',0);logAddSet()");
  eq(as.run("S().sessionLog['"+LD+"'][0].done"),false); eq(as.run("loggerIndex('"+LD+"')"),0);
  ash=as.el('workout-container').innerHTML; ok(ash.includes('Set 4 of 4')); ok(ash.includes('id="lg-reps" type="text" inputmode="numeric" value="7"'));
  // Remove: the empty extra set goes and the exercise is done again; a logged set is never removed.
  as.run("logRemoveSet()");
  eq(as.run("getPlan('"+LD+"')[0].sets"),3); eq(as.run("S().sessionLog['"+LD+"'][0].done"),true); eq(as.run("S().sessionLog['"+LD+"'][0].reps"),[8,9,7]);
  ok(as.el('workout-container').innerHTML.includes('<button onclick="logRemoveSet()" class="off"'));
  as.run("logRemoveSet()");
  eq(as.run("getPlan('"+LD+"')[0].sets"),3); eq(as.run("S().sessionLog['"+LD+"'][0].reps"),[8,9,7]); ok(as.el('toast').textContent.includes('Set 3 is logged'));
  // Limits: 6 sets at most, 1 at least.
  as.run("logGo('"+LD+"',2);for(let k=0;k<8;k++) logAddSet()"); eq(as.run("getPlan('"+LD+"')[2].sets"),6); ok(as.el('toast').textContent.includes('6 sets is the most'));
  ok(as.el('workout-container').innerHTML.includes('<button onclick="logAddSet()" class="off"'));
  as.run("for(let k=0;k<8;k++) logRemoveSet()"); eq(as.run("getPlan('"+LD+"')[2].sets"),1); ok(as.el('toast').textContent.includes('Keep at least one set'));
  // Another day of the same workout keeps the plan's set count.
  as.run("S().dayTypes['2026-09-29']='Upper A';invalidateProjection()"); eq(as.run("getPlan('2026-09-29')[0].sets"),as.run("templateFor('2026-09-29','Upper A')[0].sets"));
  // Adding a set rolls back an approved raise (not every set is at the top any more).
  const ar=app('2026-09-23'); ar.run("goToDay('"+LD+"');logType('reps','10');logDone();logType('reps','10');logDone()");
  ar.run("syncProgression('"+LD+"',0,true)"); eq(ar.run("getProgression()['Barbell Bench Press'].weight"),'155');
  ar.run("logGo('"+LD+"',0);logAddSet()"); eq(ar.run("getProgression()['Barbell Bench Press'].weight"),'150'); ok(ar.el('toast').textContent.includes('back to 150'));

  // --- v65: warm-up sets ---
  // Defaults: 2 on the first heavy compound for a muscle, 1 on a later compound for that muscle, else 0.
  const wu=app('2026-09-23',null,{warmups:true});
  eq(wu.run("[0,1,2].map(k=>plannedWarmups('"+LD+"',k))"),[2,0,0]);                         // bench 2, both pull-ups (bodyweight) 0
  eq(wu.run("[5,6].map(k=>plannedWarmups('"+LD+"',k))"),[0,0]);                             // face pull, pushdown: not compound
  eq(wu.run("defaultWarmups('"+LD+"',1,{muscle:'Back',exercise:'Mystery Row'},[])"),0);       // no weight known → 0
  eq(wu.run("defaultWarmups('"+LD+"',3,getPlan('"+LD+"')[3],getPlan('"+LD+"'))"),1);           // cable row: back already worked by pull-ups
  eq(wu.run("defaultWarmups('"+LD+"',0,{muscle:'Back',exercise:'Seated Cable Row'},[])"),2);
  for (const n of ['Band Chest Press','Glute Bridge (band)','Barbell Curl','Plank','Leg Extension','Band Squat','Band Row','Band Deadlift','Single-Leg Deadlift (band)','Band Split Squat']) eq(wu.run("isCompoundLift("+JSON.stringify(n)+")"),false);
  for (const n of ['Barbell Back Squat','Romanian Deadlift','Lat Pulldown','Dumbbell Row','Hip Thrust','Dumbbell Reverse Lunge','Incline Barbell Press']) eq(wu.run("isCompoundLift("+JSON.stringify(n)+")"),true);
  // The logger opens on warm-up 1: ~50% of 150 rounded to 5 lb, 8 reps.
  const wuBlob=wu.memory.get('caprica_workout_v2');
  wu.run("goToDay('"+LD+"')");
  let wh=wu.el('workout-container').innerHTML;
  for (const t of ['Warm-up 1 of 2 · ~50% of 150 lb · then 2 working sets','id="lg-weight" type="text" inputmode="decimal" value="75"','id="lg-reps" type="text" inputmode="numeric" value="8"','Done · warm-up','<span>Warm-ups</span>','<b>2</b>','Skip →'])
    ok(wh.includes(t),t);
  eq((wh.match(/<button class="warm/g)||[]).length,2); ok(!wh.includes('Set 1 of 2'));
  eq(wu.memory.get('caprica_workout_v2'),wuBlob);                                             // showing it saves nothing
  // Done logs the warm-up only: no working reps, no load pinned, no progression; 1:00 rest.
  wu.run("logDone()");
  eq(wu.run("S().sessionLog['"+LD+"'][0].warmup"),[{weight:'75',reps:8}]); eq(wu.run("S().sessionLog['"+LD+"'][0].reps"),[]);
  eq(wu.run("S().sessionLog['"+LD+"'][0].weight"),undefined); eq(wu.run("S().sessionLog['"+LD+"'][0].done"),undefined);
  eq(wu.run("getProgression()['Barbell Bench Press'].weight"),'150'); eq(wu.run("S().dayTypes['"+LD+"']"),'Upper A');
  eq(wu.run("restTimer.total"),60); eq(wu.run("hasLog('"+LD+"')"),false);
  wh=wu.el('workout-container').innerHTML; ok(wh.includes('Warm-up 2 of 2 · ~70% of 150 lb')); ok(wh.includes('value="105"')); ok(wh.includes('id="lg-reps" type="text" inputmode="numeric" value="5"'));
  // Change the numbers like any set, then the last warm-up hands over to set 1 at the working weight.
  wu.run("restSkip();logStep('weight',1);logDone()");
  eq(wu.run("S().sessionLog['"+LD+"'][0].warmup[1]"),{weight:'110',reps:5});
  wh=wu.el('workout-container').innerHTML; ok(wh.includes('Set 1 of 2 · target 6-10')); ok(wh.includes('value="150"')); ok(wh.includes('Done · rest'));
  ok(wh.includes('<span>Warm-ups</span>')); ok(!wh.includes('Skip →'));                    // still adjustable, nothing left to skip
  // The first working set closes the warm-ups; their dots stay and can be fixed.
  wu.run("logDone()"); wh=wu.el('workout-container').innerHTML;
  ok(!wh.includes('<span>Warm-ups</span>')); eq((wh.match(/<button class="warm done"/g)||[]).length,2);
  eq(wu.run("S().sessionLog['"+LD+"'][0].reps"),[6]); eq(wu.run("restTimer.total"),150);
  wu.run("restSkip();logPickWarmup('"+LD+"',0,0)"); wh=wu.el('workout-container').innerHTML;
  ok(wh.includes('Save warm-up 1')); ok(wh.includes('value="75"'));
  wu.run("logType('reps','10');logDone()");
  eq(wu.run("S().sessionLog['"+LD+"'][0].warmup[0]"),{weight:'75',reps:10}); eq(wu.run("restTimer"),null);   // an edit: no rest
  ok(wu.el('workout-container').innerHTML.includes('Set 2 of 2'));
  // Warm-ups never reach Trends, the chart or "Last time".
  wu.run("logDone()");
  eq(wu.run("workoutTrendData()['Barbell Bench Press'].slice(-1)[0].best"),6);
  wu.run("S().dayTypes['2026-09-29']='Upper A';invalidateProjection()");
  ok(wu.run("renderLogger('2026-09-29')").includes('Last time, Sep 23: 150 × 6, 6'));
  eq(wu.run("plannedWarmups('2026-09-29',0)"),2);                                             // another day: the default again
  // Kept through save → reload, including fields a newer build might add.
  wu.run("S().sessionLog['"+LD+"'][0].warmup[0].futureField='keep';saveState()");
  const wuR=app('2026-09-23',JSON.parse(wu.memory.get('caprica_workout_v2')),{warmups:true});
  eq(wuR.run("S().sessionLog['"+LD+"'][0].warmup[0]"),{weight:'75',reps:10,futureField:'keep'});
  wuR.run("logWarmup('"+LD+"',0,0,'80',9)"); eq(wuR.run("S().sessionLog['"+LD+"'][0].warmup[0]"),{weight:'80',reps:9,futureField:'keep'});
  // ＋ / − / Skip: this day only, 0–4, never below a logged warm-up, only before the first working set.
  const wc=app('2026-09-23',null,{warmups:true}); wc.run("goToDay('"+LD+"');logWarmupCount(1)");
  eq(wc.run("getPlan('"+LD+"')[0].warmups"),3); eq(wc.run("templateFor('"+LD+"','Upper A')[0].warmups"),undefined);
  eq(wc.run("[0,1,2].map(w=>warmupSuggest('"+LD+"',0,getPlan('"+LD+"')[0],w).weight)"),['60','90','120']);   // 40 / 60 / 80%
  ok(wc.el('workout-container').innerHTML.includes('Warm-up 1 of 3'));
  // Suggestions round to the exercise's step: 155 lb with 3 warm-ups → 40% = 60, 60% = 95 (not 62 / 93).
  eq(wc.run("getProgression()['Barbell Bench Press'].weight='155';[0,1].map(w=>warmupSuggest('"+LD+"',0,getPlan('"+LD+"')[0],w).weight)"),['60','95']);
  wc.run("getProgression()['Barbell Bench Press'].weight='150'");
  wc.run("logWarmupCount(1);logWarmupCount(1)"); eq(wc.run("plannedWarmups('"+LD+"',0)"),4); ok(wc.el('toast').textContent.includes('4 warm-ups is the most'));
  wc.run("logDone();logDone();logWarmupCount(-1);logWarmupCount(-1);logWarmupCount(-1)");
  eq(wc.run("plannedWarmups('"+LD+"',0)"),2); ok(wc.el('toast').textContent.includes('Warm-up 2 is logged'));
  wc.run("logWarmupCount(1);logSkipWarmups()"); eq(wc.run("plannedWarmups('"+LD+"',0)"),2); ok(wc.el('workout-container').innerHTML.includes('Set 1 of 2'));
  wc.run("logDone();logWarmupCount(1)"); eq(wc.run("plannedWarmups('"+LD+"',0)"),2); ok(wc.el('toast').textContent.includes('Warm-ups come before'));
  // An exercise with none can have some added; tapping set 1 skips them for good once it's logged.
  const wz=app('2026-09-23',null,{warmups:true}); wz.run("goToDay('"+LD+"');logGo('"+LD+"',5);logWarmupCount(1)");
  ok(wz.el('workout-container').innerHTML.includes('Warm-up 1 of 1')); eq(wz.run("loggerDraft('"+LD+"',5).w"),0);
  wz.run("logPickSet('"+LD+"',5,0)"); ok(wz.el('workout-container').innerHTML.includes('Set 1 of 2')); eq(wz.run("logDraft.w"),undefined);
  wz.run("logDone()"); eq(wz.run("openWarmup('"+LD+"',5,getPlan('"+LD+"')[5])"),-1);
  // Bodyweight: the suggestion keeps the label; bad numbers are refused and change nothing.
  wz.run("logGo('"+LD+"',1);logWarmupCount(1)"); eq(wz.run("loggerDraft('"+LD+"',1).weight"),'BW');
  const wzB=wz.memory.get('caprica_workout_v2');
  for (const bad of ["logWarmup('"+LD+"',0,0,'abc',5)","logWarmup('"+LD+"',0,0,'',-1)","logWarmup('"+LD+"',0,4,'',5)","logWarmup('"+LD+"',9,0,'',5)","logWarmup('"+LD+"',0,0,'5000',5)","logWarmup('"+LD+"',0,0.5,'',5)"])
    eq(wz.run(bad),false,bad);
  eq(wz.memory.get('caprica_workout_v2'),wzB);

  // --- v66: Upper A's combined pull-up is now Wide Grip + Neutral Grip, 2 sets each ---
  const pu=app('2026-10-05');
  eq(pu.run("GYM_TEMPLATES['Upper A'].map(e=>[e.exercise,e.sets,e.range])").slice(0,4),
     [['Barbell Bench Press',3,'6-10'],['Pull-ups (Wide Grip)',2,'5-10'],['Pull-ups (Neutral Grip)',2,'5-10'],['Seated Cable Row',3,'8-12']]);
  ok(pu.run("GYM_ROTATION.every(t=>GYM_TEMPLATES[t].every(e=>e.exercise!=='Pull-ups (Wide/Neutral)'))"));
  ok(pu.run("GYM_TEMPLATES['Upper A'][2].cue").includes('Palms facing each other'));
  // Slot keys: one per template slot, all different; types without a map use positions.
  ok(pu.run("Object.entries(SLOT_KEYS).every(([t,m])=>m.length===GYM_TEMPLATES[t].length && new Set(m.map(String)).size===m.length)"));
  eq(pu.run("GYM_TEMPLATES['Upper A'].map((_,k)=>slotKey('Upper A',k))"),[0,1,'1n',2,3,4,5]); eq(pu.run("slotKey('Upper B',3)"),3);
  // Choices saved before the split keep pointing at the same exercises, with no rewrite of the saved data.
  const puSeed=app('2026-10-05');   // a save from before the split: slot 1 = combined pull-up, 2 = cable row, 4 = face pull
  puSeed.run("store.gym.planSettings={slots:{'Upper A':{1:{sets:4},2:{exercise:'Dumbbell Row'},4:{sets:3}}}};saveState()");
  const puA=app('2026-10-05',JSON.parse(puSeed.memory.get('caprica_workout_v2'))); const puBefore=JSON.stringify(puA.run("store.gym.planSettings"));
  ok(puBefore.includes('"Dumbbell Row"'));
  eq(puA.run("templateFor('2026-10-12','Upper A').map(e=>[e.exercise,e.sets])"),
     [['Barbell Bench Press',2],['Pull-ups (Wide Grip)',4],['Pull-ups (Neutral Grip)',2],['Dumbbell Row',2],['Seated Dumbbell Press',2],['Face Pull',3],['Tricep Pushdown (rope)',2]]);
  eq(JSON.stringify(puA.run("store.gym.planSettings")),puBefore);
  // The new Neutral slot saves under its own key, and resets cleanly.
  puA.run("setSlotChoice('Upper A',2,{sets:3})");
  eq(puA.run("store.gym.planSettings.slots['Upper A']['1n']"),{sets:3}); eq(puA.run("templateFor('2026-10-12','Upper A')[2].sets"),3);
  eq(puA.run("store.gym.planSettings.slots['Upper A'][1]"),{sets:4});                       // Wide's choice untouched
  puA.run("resetSlotChoice('Upper A',2)"); eq(puA.run("store.gym.planSettings.slots['Upper A']['1n']"),undefined);
  puA.run("setSlotChoice('Upper A',3,{exercise:'Seated Cable Row'})"); eq(puA.run("store.gym.planSettings.slots['Upper A'][2]"),undefined);   // back to plan: key 2 cleared
  puA.run("openSlotEditor('Upper A',2)"); ok(puA.el('modal').innerHTML.includes('Plan: Pull-ups (Neutral Grip) · 2 sets'));
  // A day already logged with the combined pull-up keeps it; untouched days get the new pair.
  const puH=app('2026-10-05'); puH.run("onRepChange({value:'7'},'2026-10-05',1,0)");
  eq(puH.run("getPlan('2026-10-05').length"),7);                                             // pinned with today's layout
  puH.run("S().dayTypes['2026-09-28']='Upper A';S().dayPlans['2026-09-28']=[{muscle:'Chest',exercise:'Barbell Bench Press',sets:3},{muscle:'Back',exercise:'Pull-ups (Wide/Neutral)',sets:3}];S().sessionLog['2026-09-28']=[{reps:[8]},{reps:[7,6,6]}];invalidateProjection()");
  eq(puH.run("getPlan('2026-09-28').map(e=>e.exercise)"),['Barbell Bench Press','Pull-ups (Wide/Neutral)']);
  eq(puH.run("getPreviousStats('Pull-ups (Wide/Neutral)','2026-10-12').reps"),[7,6,6]);       // old history stays under its own name
  const puNext=puH.run("Array.from({length:14},(_,i)=>addDays('2026-10-06',i)).find(d=>getDayType(d)==='Upper A')");
  ok(!puH.run("S().dayPlans['"+puNext+"']"));                                                    // untouched…
  eq(puH.run("getPlan('"+puNext+"').slice(1,3).map(e=>e.exercise)"),['Pull-ups (Wide Grip)','Pull-ups (Neutral Grip)']);   // …so it gets the pair

  // --- v67: "Reverse Fly" is shown and planned as "Dumbbell Reverse Fly" ---
  const rf=app('2026-10-05');
  eq(rf.run("CABLE_ALTS['Face Pull'].exercise"),'Dumbbell Reverse Fly'); eq(rf.run("CABLE_ALTS['Face Pull'].range"),'12-15');
  ok(rf.run("GYM_ROTATION.every(t=>GYM_TEMPLATES[t].concat(Object.values(CABLE_ALTS)).every(e=>e.exercise!=='Reverse Fly'))"));
  eq(rf.run("PROGRESSION['Dumbbell Reverse Fly'].group"),'Deltoids'); eq(rf.run("PROGRESSION['Dumbbell Reverse Fly'].weight"),'20');
  // The old name is never offered in a picker…
  ok(!rf.run("EX_BY_GROUP['Deltoids']").includes('Reverse Fly')); ok(rf.run("EX_BY_GROUP['Deltoids']").includes('Dumbbell Reverse Fly'));
  rf.run("openSlotEditor('Upper A',5)"); ok(!rf.run("_slotEdit.names").includes('Reverse Fly')); ok(rf.run("_slotEdit.names").includes('Dumbbell Reverse Fly'));
  eq(rf.run("pickable(['Reverse Fly','Face Pull'])"),['Face Pull']);
  // …but a day logged with it keeps it, with its history and weight.
  rf.run("S().dayTypes['2026-09-28']='Upper A';S().dayPlans['2026-09-28']=[{muscle:'Deltoids',exercise:'Reverse Fly',sets:2}];S().sessionLog['2026-09-28']=[{weight:'25',reps:[14,13]}];invalidateProjection()");
  eq(rf.run("getPlan('2026-09-28')[0].exercise"),'Reverse Fly'); ok(rf.run("renderLogger('2026-09-28')").includes('Reverse Fly'));
  eq(rf.run("getPreviousStats('Reverse Fly','2026-10-05').reps"),[14,13]); eq(rf.run("workoutTrendData()['Reverse Fly'].length"),1);
  // The working weight carries over once from the old name's saved progression.
  const rfSeed=app('2026-10-05'); rfSeed.run("PROGRESSION['Reverse Fly'].weight='25';saveState()");
  const rfBlob=JSON.parse(rfSeed.memory.get('caprica_workout_v2')); delete rfBlob.progression['Dumbbell Reverse Fly'];   // a save from before v67
  const rfA=app('2026-10-05',rfBlob); eq(rfA.run("PROGRESSION['Dumbbell Reverse Fly'].weight"),'25'); eq(rfA.run("PROGRESSION['Dumbbell Reverse Fly'].range"),'12-15');
  rfA.run("PROGRESSION['Dumbbell Reverse Fly'].weight='30';saveState()");
  const rfB=app('2026-10-05',JSON.parse(rfA.memory.get('caprica_workout_v2'))); eq(rfB.run("PROGRESSION['Dumbbell Reverse Fly'].weight"),'30');   // its own weight wins after that
  eq(rfB.run("PROGRESSION['Reverse Fly'].weight"),'25');                                      // the old one is left alone
  const rfJunk=JSON.parse(rfSeed.memory.get('caprica_workout_v2')); delete rfJunk.progression['Dumbbell Reverse Fly']; rfJunk.progression['Reverse Fly']='junk';
  eq(app('2026-10-05',rfJunk).run("PROGRESSION['Dumbbell Reverse Fly'].weight"),'20');         // garbage → the catalog default
  // With the cable out, Face Pull's slot shows the new name.
  rf.run("setCableOut(true)"); eq(rf.run("templateFor('2026-10-12','Upper A')[5].exercise"),'Dumbbell Reverse Fly');

  // --- v67: add your own exercise ---
  eq(app().run("['8-12','10',' 8 - 12 ','30-60 sec','8-12 / Leg','12-15 / side'].map(v=>parseOwnRange(v))"),
     [{range:'8-12',top:12},{range:'10',top:10},{range:'8-12',top:12},{range:'30-60 sec',top:60},{range:'8-12 / leg',top:12},{range:'12-15 / side',top:15}]);
  eq(app().run("['','abc','12-8','0','8-400','8-12 reps'].map(v=>parseOwnRange(v))"),[null,null,null,null,null,null]);
  const own=app('2026-10-05');
  own.run("openAddExercise('2026-10-05')"); let ownh=own.el('modal').innerHTML;
  ok(ownh.includes('<div id="own-ex" style="display:none">')); ok(ownh.includes('id="own-name"')); ok(ownh.includes('onchange="ownExToggle()"'));
  ok(own.el('add-exercise').innerHTML.endsWith('<option value="__own__">＋ Add your own…</option>'));
  own.el('add-exercise').value='__own__'; own.run("ownExToggle()"); eq(own.el('own-ex').style.display,'');
  // Add sheet: a new Shoulders exercise, saved, listed, and on the day.
  const ownLen=own.run("getPlan('2026-10-05').length");
  own.el('add-group').value='Shoulders'; own.el('own-name').value='  Cable   Y Raise '; own.el('own-range').value='12-15';
  own.run("doAddExercise('2026-10-05')");
  eq(own.run("getPlan('2026-10-05').length"),ownLen+1); eq(own.run("getPlan('2026-10-05')["+ownLen+"]"),{muscle:'Shoulders',exercise:'Cable Y Raise',sets:3});
  eq(own.run("PROGRESSION['Cable Y Raise']"),{group:'Shoulders',range:'12-15',top:15,weight:'',custom:true});
  ok(own.run("EX_BY_GROUP['Shoulders']").includes('Cable Y Raise')); ok(own.el('toast').textContent.includes('Added: Cable Y Raise'));
  // It survives a reload (and a sync, which reloads) and shows in the plan's slot picker.
  const ownR=app('2026-10-05',JSON.parse(own.memory.get('caprica_workout_v2')));
  eq(ownR.run("PROGRESSION['Cable Y Raise'].custom"),true); ok(ownR.run("EX_BY_GROUP['Shoulders']").includes('Cable Y Raise'));
  ownR.run("openSlotEditor('Upper A',4)"); ok(ownR.run("_slotEdit.names").includes('Cable Y Raise'));
  ok(!ownR.run("EX_BY_GROUP['Deltoids']").includes('Reverse Fly'));                                // the rebuild still hides retired names
  // Checks: nothing is added on a bad entry.
  const ownKeys=()=>own.run("Object.keys(PROGRESSION).length"), k0=ownKeys(), p0=own.run("getPlan('2026-10-05').length");
  for (const [nm,rg,why] of [['','8-12','Give it a name'],['X','8-12','Give it a name'],['x'.repeat(41),'8-12','Give it a name'],['Good Name','lots','Rep target like'],['=HYPERLINK(1)','8-12','Start the name with'],['-Dips','8-12','Start the name with'],['reverse fly','8-12','used by an old exercise']]){
    own.run("openAddExercise('2026-10-05')"); own.el('add-group').value='Chest'; own.el('add-exercise').value='__own__';
    own.el('own-name').value=nm; own.el('own-range').value=rg; own.run("doAddExercise('2026-10-05')");
    ok(own.el('toast').textContent.includes(why),nm+' → '+own.el('toast').textContent); eq(ownKeys(),k0); eq(own.run("getPlan('2026-10-05').length"),p0);
  }
  own.run("openAddExercise('2026-10-05')"); own.el('add-group').value='Nope'; own.el('add-exercise').value='__own__'; own.el('own-name').value='Thing'; own.el('own-range').value='8';
  own.run("doAddExercise('2026-10-05')"); ok(own.el('toast').textContent.includes('Pick a muscle group')); eq(ownKeys(),k0);
  // A name that already exists (any case) is simply used, not duplicated.
  own.el('add-group').value='Deltoids'; own.el('own-name').value='face PULL'; own.run("doAddExercise('2026-10-05')");
  eq(ownKeys(),k0); eq(own.run("getPlan('2026-10-05').slice(-1)[0].exercise"),'Face Pull');
  // Bodyweight, and awkward characters: stored as typed, escaped everywhere they show.
  own.run("openAddExercise('2026-10-05')"); own.el('add-group').value='Chest'; own.el('add-exercise').value='__own__';
  own.el('own-name').value="Bob's <b>Dip</b> \\ x"; own.el('own-range').value='6-10'; own.el('own-bw').checked=true; own.run("doAddExercise('2026-10-05')");
  const odd="Bob's <b>Dip</b> \\ x"; eq(own.run("PROGRESSION["+JSON.stringify(odd)+"].weight"),'BW');
  own.run("updateAddExercises()"); ok(!own.el('add-exercise').innerHTML.includes('<b>')); ok(own.el('add-exercise').innerHTML.includes('Bob&#39;s &lt;b&gt;Dip&lt;/b&gt;') || own.el('add-exercise').innerHTML.includes("Bob's &lt;b&gt;Dip&lt;/b&gt;"));
  const oddIdx=own.run("getPlan('2026-10-05').length-1");
  own.run("openExerciseModal('2026-10-05',"+oddIdx+")"); ownh=own.el('modal').innerHTML; ok(!ownh.includes('<b>Dip'));
  const chip=ownh.match(/onclick="(swapExercise\('2026-10-05',\d+,'Bob[^"]*)"/);
  ok(chip); eq(new Function('swapExercise','return '+chip[1].replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&'))((d,i,n)=>n),odd);
  ok(own.run("renderLogger('2026-10-05')").length>0); ok(!own.run("renderDay('2026-10-05',true,true)").includes('<b>Dip'));
  // Swap list: "＋ Add your own…" makes one and swaps to it; "From now on" also changes the plan.
  own.run("openExerciseModal('2026-10-05',4)"); ok(own.el('modal').innerHTML.includes('onclick="openOwnExercise(\'2026-10-05\',4)">＋ Add your own…'));
  own.run("setSwapScope('2026-10-05',4,'plan');openOwnExercise('2026-10-05',4)"); ownh=own.el('modal').innerHTML;
  ok(ownh.includes('Replaces Seated Dumbbell Press on')); ok(ownh.includes('and from now on')); ok(ownh.includes('<option value="Shoulders" selected>'));
  ok(ownh.includes('<div id="own-ex">'));
  own.el('add-group').value='Shoulders'; own.el('own-name').value='Landmine Press'; own.el('own-range').value='8-12'; own.el('own-bw').checked=false;
  own.run("saveOwnExercise('2026-10-05',4)");
  eq(own.run("getPlan('2026-10-05')[4].exercise"),'Landmine Press'); eq(own.run("slotChoice('Upper A',4)"),{exercise:'Landmine Press'});
  eq(own.run("templateFor('2026-10-12','Upper A')[4].exercise"),'Landmine Press'); ok(own.el('toast').textContent.includes('Added Landmine Press'));
  own.run("openOwnExercise('2026-10-05',4)"); own.el('own-name').value='nope'; own.el('own-range').value='bad';
  own.run("saveOwnExercise('2026-10-05',4)"); eq(own.run("getPlan('2026-10-05')[4].exercise"),'Landmine Press');   // refused: no swap
  // A custom workout's add sheet takes one too.
  own.run("S().customTypes={'Home day':[]};window._ctEditing='Home day';openAddToTemplate()");
  own.el('add-group').value='Back'; own.el('add-exercise').value='__own__'; own.el('own-name').value='Towel Row'; own.el('own-range').value='10-15'; own.el('own-bw').checked=true;
  own.run("doAddToTemplate()"); eq(own.run("S().customTypes['Home day']"),[{muscle:'Back',exercise:'Towel Row',sets:3}]);
  // Travel mode keeps its own list.
  own.run("switchMode('travel')"); own.run("openAddExercise('2026-10-06')");
  own.el('add-group').value='Back'; own.el('add-exercise').value='__own__'; own.el('own-name').value='Door Row'; own.el('own-range').value='10-15'; own.el('own-bw').checked=false;
  eq(own.run("addCustomExercise('Back','Door Row','10-15',false).name"),'Door Row');
  ok(own.run("TRAVEL_PROGRESSION['Door Row'].custom")); eq(own.run("PROGRESSION['Door Row']"),undefined); ok(own.run("TRAVEL_EX_BY_GROUP['Back']").includes('Door Row'));
  const ownT=app('2026-10-05',JSON.parse(own.memory.get('caprica_workout_v2'))); ok(ownT.run("TRAVEL_EX_BY_GROUP['Back']").includes('Door Row'));

  // --- v64: keep the screen on in the logger, 10 minutes after the last tap ---
  const wk=app('2026-09-23');
  wk.run("var wkLog=[];document.visibilityState='visible';navigator.wakeLock={request(t){const l={type:t,released:false,ls:[],addEventListener(e,f){this.ls.push(f)},release(){this.released=true;wkLog.push('release');this.ls.forEach(f=>f())}};wkLog.push('request:'+t);return Promise.resolve(l)}}");
  const wkBlob=wk.memory.get('caprica_workout_v2');
  wk.fire('click'); await tick(); eq(wk.run("wkLog"),[]);                                    // not in the logger: nothing asked
  wk.run("goToDay('"+LD+"')"); wk.fire('click'); await tick();
  eq(wk.run("wkLog"),['request:screen']); ok(wk.run("!!awakeLock")); eq(wk.el('lg-awake').textContent,'☀ Screen stays on');
  eq(wk.run("awakeUntil-Date.now()"),600000);                                                 // 10 minutes
  wk.fire('click'); await tick(); eq(wk.run("wkLog"),['request:screen']);                    // a tap restarts the clock, no second lock
  ok(wk.run("renderLogger('"+LD+"')").includes('id="lg-awake">☀ Screen stays on<'));
  eq(wk.memory.get('caprica_workout_v2'),wkBlob);                                            // never saved
  // Ten minutes with no tap: released.
  wk.run("awakeUntil=Date.now()-1;awakeExpire()"); eq(wk.run("wkLog"),['request:screen','release']); eq(wk.run("awakeLock"),null); eq(wk.el('lg-awake').textContent,'');
  // The phone drops it when the app is hidden; coming back inside the window asks again.
  wk.fire('click'); await tick(); wk.run("awakeLock.release()"); eq(wk.run("awakeLock"),null);
  wk.run("document.visibilityState='hidden'"); wk.fire('visibilitychange'); await tick(); eq(wk.run("wkLog.filter(x=>x==='request:screen').length"),2);
  wk.run("document.visibilityState='visible'"); wk.fire('visibilitychange'); await tick(); eq(wk.run("wkLog.filter(x=>x==='request:screen').length"),3); ok(wk.run("!!awakeLock"));
  // Leaving the logger (any way, back button included) lets go at once.
  wk.run("switchSection('food')"); eq(wk.run("awakeLock"),null); eq(wk.run("awakeUntil"),0); eq(wk.run("wkLog[wkLog.length-1]"),'release');
  // A phone that refuses (or has no wake lock) just carries on.
  const wr=app('2026-09-23'); wr.run("document.visibilityState='visible';navigator.wakeLock={request(){return Promise.reject(new Error('NotAllowed'))}};goToDay('"+LD+"')");
  wr.fire('click'); await tick(); eq(wr.run("awakeLock"),null); eq(wr.run("awakeAsking"),false);
  const wn=app('2026-09-23'); wn.run("goToDay('"+LD+"')"); wn.fire('click'); await tick(); eq(wn.run("awakeLock"),null);
  // Rest days have no logger: nothing asked.
  const wd=app('2026-09-23'); wd.run("var n=0;document.visibilityState='visible';navigator.wakeLock={request(){n++;return Promise.resolve({release(){}})}};setDayType('2026-09-26','Rest');goToDay('2026-09-26')");
  wd.fire('click'); await tick(); eq(wd.run("n"),0);


  finished=true;
  console.log(checks+' assertions passed: scheduling, history, travel, ramp, progression, storage, migration, rendering, food, any-day food, meal categories, goals, recipe portions, saved-meal editing, saved-meal import, Claude inbox, sync-merge, navigation, admin tab, meal editor, food search, public-site rules, photo function, photo flow, back button, calories burned and the v59 Today/tabs/week list the v60 logger, v61 plan settings, v62 check-ins and v63 history chart.');
})().catch(e=>{console.error(e);process.exit(1);});
