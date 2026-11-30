import {chapters,lessons,partsFor,voltageFor} from './lessons.js';
import {createState,sliderFor,simulate,act} from './simulation.js';
import {Laboratory} from './scene.js';

const $=id=>document.getElementById(id),format=n=>new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:2}).format(n);
if('scrollRestoration' in history)history.scrollRestoration='manual';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const saved=(()=>{try{const value=JSON.parse(localStorage.getItem('elektrolab-v1')||'{}');return value&&typeof value==='object'?value:{}}catch{return {}}})();
let completed=new Set(Array.isArray(saved.completed)?saved.completed.filter(id=>lessons.some(l=>l.id===id)):[]),preferences={labels:saved.labels!==false,flow:saved.flow!==false};
let current,state,result,tab='principle',mode='3d',lab,answered=null,last=performance.now(),uiTime=0;
const collapsed=new Set(chapters.map((_,i)=>i));
function save(){try{localStorage.setItem('elektrolab-v1',JSON.stringify({completed:[...completed],labels:preferences.labels,flow:preferences.flow,last:current.id}));}catch{}}
function renderNav(){
 const query=$('search').value.trim().toLocaleLowerCase('cs');
 $('lesson-nav').replaceChildren();let found=0;
 chapters.forEach((chapter,i)=>{
  const matching=lessons.filter(l=>l.chapter===i&&(!query||`${l.title} ${l.intro} ${chapter.name}`.toLocaleLowerCase('cs').includes(query)));if(!matching.length)return;found+=matching.length;
  const section=document.createElement('section');section.className=`chapter ${collapsed.has(i)&&!query?'collapsed':''}`;
  const head=document.createElement('button');head.className='chapter-heading';head.setAttribute('aria-expanded',String(!collapsed.has(i)||!!query));head.innerHTML=`<span class="chapter-icon">${chapter.icon}</span><span>${chapter.name}</span><span class="chevron">${collapsed.has(i)&&!query?'＋':'−'}</span>`;head.onclick=()=>{collapsed.has(i)?collapsed.delete(i):collapsed.add(i);renderNav();};section.appendChild(head);
  const list=document.createElement('div');list.className='chapter-lessons';matching.forEach(l=>{const b=document.createElement('button');b.className=`lesson-link ${l.id===current.id?'current':''}`;if(l.id===current.id)b.setAttribute('aria-current','page');b.innerHTML=`<span class="lesson-num">${String(lessons.indexOf(l)+1).padStart(2,'0')}</span><span>${l.title}</span>${completed.has(l.id)?'<span class="done" aria-label="Dokončeno">✓</span>':''}`;b.onclick=()=>{location.hash=l.id;$('sidebar').classList.remove('open');};list.appendChild(b);});section.appendChild(list);$('lesson-nav').appendChild(section);
 });if(!found)$('lesson-nav').innerHTML='<p class="empty-search">Žádná lekce neodpovídá hledání.</p>';
 $('total-progress').textContent=`${completed.size} / ${lessons.length}`;$('course-progress').value=completed.size;
}
function pickLesson(){let id;try{id=decodeURIComponent(location.hash.slice(1));}catch{id='';}const fallback=lessons.find(l=>l.id===saved.last)||lessons.find(l=>l.id==='board-tour');current=lessons.find(l=>l.id===id)||fallback;state=createState(current);answered=null;collapsed.delete(current.chapter);const chapter=chapters[current.chapter],index=lessons.indexOf(current);
 $('chapter-name').textContent=chapter.name;$('lesson-eyebrow').textContent=`${chapter.name.toLocaleUpperCase('cs')} · LEKCE ${String(index+1).padStart(2,'0')}`;$('lesson-title').textContent=current.title;$('lesson-intro').textContent=current.intro;$('lesson-duration').textContent=`${current.duration} minut`;$('experiment-title').textContent=current.experiment;$('takeaway').textContent=current.takeaway;$('lesson-position').textContent=`Lekce ${index+1} z ${lessons.length}`;$('previous').disabled=index===0;$('next').disabled=index===lessons.length-1;document.title=`${current.title} — Elektrolab`;
 result=simulate(current,state);renderNav();renderKnowledge();renderQuiz();renderControls();lab?.build(current);renderReadings();renderSchema();save();document.querySelector('.lesson-link.current')?.scrollIntoView({block:'nearest'});requestAnimationFrame(()=>window.scrollTo({top:0,behavior:'instant'}));
}
function renderKnowledge(){const content=$('knowledge-content');if(tab==='principle')content.innerHTML=`<h2>${current.type==='board'?'Každý prvek má svůj úkol':current.title}</h2>${current.explanation.map(p=>`<p>${escape(p)}</p>`).join('')}<div class="principle-steps">${current.steps.map(s=>`<div class="principle-step"><p>${escape(s)}</p></div>`).join('')}</div>`;
 if(tab==='parts')content.innerHTML=`<h2>Z čeho se obvod skládá</h2>${partsFor(current).map(([name,desc])=>`<div class="part-item"><b>${escape(name)}</b><span>${escape(desc)}</span></div>`).join('')}`;
 if(tab==='math')renderMath();
}
function renderMath(){const t=current.type;let formula='P = U × I',explanation='Pro odporovou zátěž nebo ideální stejnosměrný obvod. U střídavých motorů a dalších zátěží je třeba zohlednit účiník.',calculation=`I = ${format(result?.P??current.power)} W / ${voltageFor(current)} V = ${format(result?.I??current.power/voltageFor(current))} A`;
 if(t==='meter'){formula='E = P × t';explanation='Energie v kWh = příkon v kW × doba v hodinách.';calculation=`${format(state.value/1000)} kW × 1 h = ${format(state.value/1000)} kWh`}
 if(t==='transformer'){formula='U₂ / U₁ = N₂ / N₁';explanation='Poměr napětí ideálního transformátoru odpovídá poměru závitů.';calculation=`U₂ = 230 × ${state.value} / 100 = ${format(230*state.value/100)} V`}
 if(t==='rcd'){formula='IΔ = | IL − IN |';explanation='V jednofázovém obvodu chránič sleduje velikost rozdílu pracovních proudů.';calculation=`Reziduální proud modelu: ${state.value} mA. Jmenovitá hodnota IΔn = 30 mA.`}
 if(t==='backup'){formula='t ≈ E × η / P';explanation='Odhad výdrže pro 2 kWh využitelné energie a účinnost 90 %, bez vlastního odběru zdroje.';calculation=`t = 2 × 0,9 / ${format(state.value/1000)} = ${format(1.8/(state.value/1000))} h`}
 if(['load','fuse','breaker'].includes(t)){formula='Pz = I² × R';explanation='Tepelné ztráty vodiče rostou s druhou mocninou proudu při stálém odporu.';calculation=`Při ${format(result?.I||0)} A a modelovém odporu 0,1 Ω: Pz = ${format((result?.I||0)**2*.1)} W.`}
 if(t==='parallel'){formula=state.series?'R = R₁ + R₂':'1/R = 1/R₁ + 1/R₂';explanation='Dvě stejné odporové žárovky 60 W / 230 V, modelované konstantním odporem.';calculation=`Každá má R ≈ ${format(230**2/60)} Ω. Celkový příkon: ${format(result?.P||0)} W.`}
 if(['thermostat','boiler','incubator','fridge','aircon'].includes(t)){formula=t==='aircon'?'Q̇ = ε × P':'Q = m × c × ΔT';explanation=t==='aircon'?'Ilustrační chladicí faktor ε = 3.':'Teplo potřebné pro změnu teploty závisí na hmotnosti a měrné tepelné kapacitě.';calculation=t==='aircon'?`Q̇ = 3 × ${format(result?.P||0)} = ${format((result?.P||0)*3)} W`:`Aktuálně ${format(state.temperature)} °C, požadováno ${format(state.value)} °C. Model zahrnuje ochlazování k okolí.`}
 $('knowledge-content').innerHTML=`<h2>Princip v číslech</h2><div class="formula">${escape(formula)}</div><p>${escape(explanation)}</p><div class="calc-line">${escape(calculation)}</div>`;
}
function button(label,action,index,on=false,kind=''){const b=document.createElement('button');b.className=`control-button ${on?'on':''} ${kind}`;b.innerHTML=`<span class="switch-dot" aria-hidden="true"></span>${escape(label)}`;b.setAttribute('aria-pressed',String(on));b.onclick=()=>{if(current.type==='bell'&&action==='start')state.value=2;act(state,action,index);result=simulate(current,state);renderControls();renderReadings();renderSchema();};return b;}
function renderControls(){const c=$('controls');c.replaceChildren();const t=current.type;
 const add=(...args)=>c.appendChild(button(...args));
 if(!['twoway','cross','timer','sensor','toaster','bell','gate'].includes(t))add(t==='boiler'?'Povolení ohřevu':t==='solar'?'Střídač':t==='tank'?'Automatický provoz':'Napájení','power',null,state.on);
 if(t==='board'||t==='hunt')for(let i=0;i<3;i++)add(['Světla','Zásuvky','Ohřev'][i],'branch',i,state.branch[i]);
 if(['board','fault','breaker'].includes(t)){add('Přetížení','fault','overload',state.fault==='overload','danger');add('Zkrat','fault','short',state.fault==='short','danger');}
 if(['board','fault','earth'].includes(t))add(t==='earth'?'Fáze na kryt':'Unikající proud','fault',t==='earth'?'earth':'leak',state.fault!=='none'&&['earth','leak'].includes(state.fault),'danger');
 if(['board','rcd'].includes(t))add('TEST chrániče','test',null,false);
 if(['board','fault','rcd','breaker','fuse','hunt','earth','load','socket','generator'].includes(t))add(t==='fuse'?'Vyměnit pojistku':'Obnovit ochranu','restore',null,false);
 if(t==='parallel'){add(state.series?'Sériově':'Paralelně','series',null,state.series);add('Druhá žárovka','branch',1,state.branch[1]);}
 if(['twoway','cross'].includes(t))for(let i=0;i<(t==='cross'?3:2);i++)add(['Přepínač A','Přepínač B','Křížový přepínač'][i],'switch',i,state.switches[i]);
 if(['timer','toaster','bell'].includes(t))add(t==='bell'?'Zazvonit':t==='timer'?'Stisknout tlačítko':'Spustit opékání','start',null,state.remaining>0);
 if(t==='sensor')add('Simulovat pohyb','motion',null,state.remaining>0);
 if(['motor','fan','magnet'].includes(t))add('Obrátit polaritu','reverse',null,state.reverse);
 if(t==='gate'){add('Otevřít','open',null,state.direction===1);add('Zavřít','close',null,state.direction===-1);add('Překážka / zastavit','stop',null,state.obstacle,'danger');}
 if(t==='backup'||t==='generator')add(state.grid?'Síť je dostupná':'Výpadek sítě','grid',null,state.grid);
 if(t==='generator'){add('Spustit generátor','generator',null,state.generator);for(const [key,name]of [['grid','Zdroj: síť'],['off','Poloha 0'],['generator','Zdroj: generátor']])add(name,'source',key,state.source===key);}
 const slider=sliderFor(current);if(slider){const wrap=document.createElement('div');wrap.className='slider-control';const label=document.createElement('label');label.htmlFor='value-slider';label.innerHTML=`<span>${escape(slider.label)}</span><output id="slider-output">${format(state.value)} ${escape(slider.unit)}</output>`;const input=document.createElement('input');input.id='value-slider';input.type='range';input.min=slider.min;input.max=slider.max;input.step=slider.step;input.value=state.value;input.oninput=()=>{state.value=Number(input.value);if(t==='tank')state.level=state.value;$('slider-output').textContent=`${format(state.value)} ${slider.unit}`;result=simulate(current,state);renderReadings();renderSchema();};wrap.append(label,input);c.appendChild(wrap);}
}
function renderQuiz(){ $('quiz-question').textContent=current.question;$('quiz-feedback').textContent='';$('quiz-answers').replaceChildren();current.answers.forEach((a,i)=>{const b=document.createElement('button');b.className='answer';b.textContent=a;b.onclick=()=>{answered=i;for(const [j,item]of [...$('quiz-answers').children].entries())item.className=`answer ${j===i?(i===current.correct?'correct':'incorrect'):''}`;if(i===current.correct){completed.add(current.id);$('quiz-feedback').textContent='Správně. Tuto lekci máte splněnou.';save();renderNav();}else $('quiz-feedback').textContent='Zkuste to ještě jednou. Pomůže vysvětlení principu a vlastní pokus.';};$('quiz-answers').appendChild(b);});}
function renderReadings(){result.metrics.forEach(([name,value],i)=>{$(`metric-label-${i}`).textContent=name;$(`metric-${i}`).textContent=value;});$('circuit-status').textContent=result.status;$('circuit-status').style.color=state.tripped?'#b0694d':result.active?'#407b4b':'#7e8c77';$('feedback').textContent=result.message;$('feedback').classList.toggle('fault',state.tripped||state.heat>.1);$('stage-label').textContent=state.tripped?'Ochrana odpojila obvod':mode==='3d'?'Prostorový výukový model':'Funkční schéma';if(tab==='math')renderMath();}

function renderSchema(){
 const t=current.type,active=result.active,stroke=active?'#98704d':'#9da99a',flow=active&&preferences.flow?' schema-flow':'',isParallel=t==='parallel'&&!state.series;
 const text=(x,y,s,size=13)=>`<text x="${x}" y="${y}" fill="#4f6955" font-family="Arial,sans-serif" font-size="${size}" text-anchor="middle">${escape(s)}</text>`;
 const wire=(d,c=stroke)=>`<path d="${d}" class="schema-wire${flow}" stroke="${c}"/>`;
 const lamp=(x,y,on=true)=>`<circle cx="${x}" cy="${y}" r="25" fill="${active&&on?'#f6e0a3':'#f4f6ed'}" stroke="#748e69" stroke-width="2"/><path d="M${x-16} ${y-16}l32 32m0-32-32 32" stroke="#748e69" stroke-width="2"/>`;
 const block=(x,y,title,subtitle='')=>`<rect x="${x-56}" y="${y-28}" width="112" height="56" rx="5" fill="#f9fbf3" stroke="#819775" stroke-width="2"/>${text(x,y-1,title,12)}${text(x,y+17,subtitle,10)}`;
 let content=wire('M90 115V65H520V230H90V165')+`<circle cx="90" cy="140" r="25" fill="#f8faee" stroke="#748e69" stroke-width="2"/>${text(90,147,'~',25)}${text(90,278,`${voltageFor(current)} V`)}`;
 const sw=`<path d="M210 65H260" stroke="#eaf0e9" stroke-width="7"/><circle cx="210" cy="65" r="3" fill="#697f5f"/><circle cx="260" cy="65" r="3" fill="#697f5f"/><path d="M210 65L258 ${active?65:40}" stroke="#637f5c" stroke-width="3"/>`;
 if(['board','fault','breaker','rcd','hunt','earth','fuse'].includes(t)){
  content=wire('M65 70H560')+wire('M65 235H560','#4d89bc')+text(45,74,'L')+text(45,239,'N')+block(160,70,t==='fuse'?'POJISTKA':'VYPÍNAČ',state.on?'ZAP':'VYP')+block(320,70,t==='breaker'?'JISTIČ':'CHRÁNIČ',state.tripped?'ODPOJENO':t==='breaker'?'B16':'IΔn = 30 mA');
  for(let i=0;i<3;i++){const x=150+i*150;content+=wire(`M${x} 70V150`)+wire(`M${x} 200V235`)+lamp(x,175,state.branch[i])+text(x,280,['Světla','Zásuvky','Ohřev'][i],11);}
  content+=wire('M65 310H560','#8d9c43')+text(42,314,'PE');
 }else if(['lamp','parallel','twoway','cross','timer','sensor','dimmer'].includes(t)){
  content+=sw+text(238,32,['twoway','cross'].includes(t)?'Přepínací cesty':t==='dimmer'?'Stmívač':t==='timer'?'Časové relé':'Ovládání',11);
  content+=`<path d="M365 65H435" stroke="#eaf0e9" stroke-width="8"/>`+lamp(400,65);
  if(t==='parallel'){if(isParallel)content+=wire('M310 65V150H485V65')+lamp(400,150,state.branch[1]);else content+=`<path d="M520 115V185" stroke="#eaf0e9" stroke-width="8"/>`+lamp(520,150,state.branch[1]);content+=text(370,280,state.series?'Sériové zapojení':'Paralelní větve',12);}
  else content+=text(390,280,'Světelný obvod',12);
 }else if(['motor','fan','gate','tank','generator'].includes(t)){
  content+=block(240,65,t==='gate'?'ŘÍZENÍ BRÁNY':t==='tank'?'HLADINOVÉ RELÉ':'REGULÁTOR')+`<circle cx="420" cy="65" r="28" fill="#e4eedd" stroke="#748e69" stroke-width="2"/>${text(420,73,'M',23)}${text(400,280,t==='generator'?'Generátor · přepínání zdrojů':'Pohon a řídicí obvod',12)}`;
 }else if(['transformer','bell','magnet'].includes(t)){
  content+=block(320,65,t==='magnet'?'CÍVKA':'TRANSFORMÁTOR')+text(320,280,t==='transformer'?`N₁ : N₂ = 100 : ${state.value}`:t==='bell'?'Sekundární obvod zvonku':'Stejnosměrné buzení',12);
 }else if(['solar','solar-lamp','backup','house'].includes(t)){
  content=wire('M115 150H230M342 150H455')+block(110,150,t==='backup'?'BATERIE':t==='house'?'SÍŤ':'FV PANEL')+block(286,150,t==='solar-lamp'?'REGULÁTOR':'STŘÍDAČ')+block(510,150,t==='solar-lamp'?'SVĚTLO':'DŮM')+text(290,255,t==='solar'?`Výroba ${format(result.P)} W · odběr 2 000 W`:t==='backup'?'Oddělená zálohovaná část':'Tok energie mezi zdrojem a odběrem',12);
 }else{
  content+=block(240,65,['socket','load','meter'].includes(t)?'JIŠTĚNÍ':'TERMOSTAT')+block(435,65,['socket','load','meter'].includes(t)?'SPOTŘEBIČ':['fridge','aircon'].includes(t)?'KOMPRESOR':'TOPNÉ TĚLESO')+text(330,280,current.title,12);
 }
 $('schema').innerHTML=`<svg viewBox="0 0 620 345" role="img" aria-label="${escape(current.title)}: funkční schéma">${content}</svg>`;
}

function setMode(value){mode=value;$('canvas').hidden=value!=='3d';$('scene-labels').hidden=value!=='3d';$('schema').hidden=value!=='schema';document.querySelector('.view-hint').hidden=value!=='3d';for(const m of ['3d','schema']){$(`mode-${m}`).classList.toggle('selected',m===value);$(`mode-${m}`).setAttribute('aria-pressed',String(m===value));}renderReadings();if(value==='3d')lab?.resize();else renderSchema();}
function openDialog(id){$(id).showModal();}
$('search').addEventListener('input',renderNav);
$('previous').onclick=()=>{const i=lessons.indexOf(current);if(i>0)location.hash=lessons[i-1].id;};$('next').onclick=()=>{const i=lessons.indexOf(current);if(i<lessons.length-1)location.hash=lessons[i+1].id;};
$('reset-experiment').onclick=()=>{state=createState(current);result=simulate(current,state);renderControls();renderReadings();renderSchema();};
$('mode-3d').onclick=()=>setMode('3d');$('mode-schema').onclick=()=>setMode('schema');$('reset-view').onclick=()=>lab?.resetView();
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.querySelector('.lab').requestFullscreen();}catch{$('feedback').textContent='Tento prohlížeč nepovolil režim celé obrazovky.';}};
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('[data-tab]').forEach(item=>{item.classList.toggle('active',item===b);item.setAttribute('aria-selected',String(item===b));});renderKnowledge();});
$('about-open').onclick=()=>openDialog('about-dialog');$('settings-open').onclick=()=>openDialog('settings-dialog');document.querySelectorAll('.dialog-close').forEach(b=>b.onclick=()=>b.closest('dialog').close());document.querySelectorAll('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();}}));
$('show-labels').checked=preferences.labels;$('show-flow').checked=preferences.flow;
$('show-labels').onchange=()=>{preferences.labels=$('show-labels').checked;if(lab)lab.labelVisible=preferences.labels;save();};$('show-flow').onchange=()=>{preferences.flow=$('show-flow').checked;if(lab)lab.animations=preferences.flow&&!matchMedia('(prefers-reduced-motion: reduce)').matches;save();renderSchema();};
$('clear-progress').onclick=()=>{completed.clear();save();renderNav();renderQuiz();$('settings-feedback').textContent='Uložený postup byl vymazán.';};
$('menu-toggle').onclick=()=>$('sidebar').classList.toggle('open');document.addEventListener('click',e=>{if(!e.target.closest('.sidebar')&&!e.target.closest('#menu-toggle'))$('sidebar').classList.remove('open');});
document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.target.matches('input,textarea')&&!document.querySelector('dialog[open]')){e.preventDefault();$('sidebar').classList.add('open');$('search').focus();}if(e.key==='Escape')$('sidebar').classList.remove('open');});
window.addEventListener('hashchange',pickLesson);
try{lab=new Laboratory($('canvas'),$('scene-labels'),part=>{if(part.action==='inspect'){$('feedback').textContent=`${part.name}: ochranný kolík je spojený s PE, dva otvory slouží pracovním vodičům.`;return;}if(part.action==='switch'&&!['twoway','cross'].includes(current.type))act(state,'power');else act(state,part.action,part.index);result=simulate(current,state);renderControls();renderReadings();renderSchema();});lab.labelVisible=preferences.labels;lab.animations=preferences.flow&&!matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(error){console.error('WebGL initialization failed',error);$('webgl-error').hidden=false;}
pickLesson();if(!lab)setMode('schema');
function frame(now){requestAnimationFrame(frame);if(document.hidden){last=now;return;}const dt=Math.min((now-last)/1000,.1);last=now;const wasTripped=state.tripped,wasRunning=result.active;result=simulate(current,state,dt);if(mode==='3d'&&lab)lab.update(state,result,now/1000,dt);uiTime+=dt;if(uiTime>.15){uiTime=0;renderReadings();if(mode==='schema')renderSchema();if(wasTripped!==state.tripped||wasRunning!==result.active)renderControls();}}
requestAnimationFrame(frame);
