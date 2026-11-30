import {voltageFor} from './lessons.js';
export function initialState(l){return {on:true,value: l.type==='incubator'?37.5:['thermostat','aircon'].includes(l.type)?22:l.type==='boiler'?55:l.type==='fridge'?5:l.type==='transformer'?5:l.type==='tank'?45:['timer','toaster'].includes(l.type)?8:60,branch:[true,true,true],series:false,reverse:false,tripped:false,fault:'none',leak:0,heat:0,time:0,remaining:0,temperature:['fridge','aircon'].includes(l.type)?26:l.type==='incubator'?32:18,level:45,pump:false,position:0,direction:0,obstacle:false,grid:true,source:'grid',generator:false,battery:75,switches:[true,true,false],elapsed:0};}
export function sliderFor(l){
 const t=l.type;
 if(['load','socket','meter','house','breaker','fuse','backup','generator'].includes(t))return {label:'Příkon připojené zátěže',min:100,max:t==='backup'?3000:6000,step:100,unit:'W',initial:l.power};
 if(t==='rcd')return {label:'Reziduální proud',min:0,max:50,step:1,unit:'mA',initial:0};
 if(['dimmer','motor','fan','magnet'].includes(t))return {label:t==='magnet'?'Buzení cívky':'Nastavení výkonu',min:0,max:100,step:1,unit:'%',initial:60};
 if(['solar','solar-lamp'].includes(t))return {label:'Osvit panelu',min:0,max:100,step:1,unit:'%',initial:60};
 if(t==='sensor')return {label:'Okolní osvětlení',min:0,max:500,step:10,unit:'lx',initial:60};
 if(['timer','toaster'].includes(t))return {label:'Délka cyklu',min:3,max:30,step:1,unit:'s',initial:8};
 if(t==='tank')return {label:'Hladina (ruční zásah)',min:0,max:100,step:1,unit:'%',initial:45};
 if(t==='transformer')return {label:'Závity sekundáru při N₁ = 100',min:2,max:50,step:1,unit:'závitů',initial:5};
 if(['thermostat','boiler','incubator','fridge','aircon'].includes(t))return {label:'Požadovaná teplota',min:t==='boiler'?30:t==='incubator'?35:t==='fridge'?2:16,max:t==='boiler'?75:t==='incubator'?40:t==='fridge'?10:30,step:t==='incubator'?.1:1,unit:'°C',initial:t==='boiler'?55:t==='incubator'?37.5:t==='fridge'?5:22};
 return null;
}
export function createState(l){const s=initialState(l);const slider=sliderFor(l);if(slider)s.value=slider.initial;return s;}
export function act(s,action,index){
 if(action==='power')s.on=!s.on;
 if(action==='branch')s.branch[index]=!s.branch[index];
 if(action==='switch')s.switches[index]=!s.switches[index];
 if(action==='series')s.series=!s.series;
 if(action==='reverse')s.reverse=!s.reverse;
 if(action==='fault')s.fault=s.fault===index?'none':index;
 if(action==='test'&&s.on)s.tripped=true;
 if(action==='restore'){s.tripped=false;s.heat=0;}
 if(action==='start'){s.on=true;s.remaining=s.value;s.elapsed=0;}
 if(action==='motion'&&s.value<100)s.remaining=8;
 if(action==='grid')s.grid=!s.grid;
 if(action==='generator')s.generator=!s.generator;
 if(action==='source')s.source=index;
 if(action==='open'){s.obstacle=false;s.direction=1;s.on=true;}
 if(action==='close'){s.obstacle=false;s.direction=-1;s.on=true;}
 if(action==='stop'){s.obstacle=true;s.direction=0;}
}
export function simulate(l,s,dt=0){
 const t=l.type,U=voltageFor(l);s.time+=dt;let P=l.power,active=s.on&&!s.tripped,output=active,limit=16,extra='',message='Obvod je uzavřený. Sledujte cestu pracovního proudu a porovnejte funkce jednotlivých prvků.';
 if(['load','socket','meter','house','breaker','fuse','backup','generator'].includes(t))P=s.value;
 if(t==='board'||t==='hunt'){P=s.branch.reduce((sum,b,i)=>sum+(b?(t==='hunt'?[100,1500,1000]:[100,1500,800])[i]:0),0);if(s.fault==='overload')P=6000;}
 if(t==='parallel'){P=s.series?(s.branch[1]?30:0):(s.branch[1]?120:60);active=active&&P>0;output=active;}
 if(['twoway','cross'].includes(t)){output=active&&(s.switches[0]===s.switches[1])!==(t==='cross'&&s.switches[2]);active=output;}
 if(['dimmer','motor','fan','magnet'].includes(t)){P=l.power*s.value/100;output=active&&s.value>0;}
 if(['timer','toaster','bell','sensor'].includes(t)){
   s.remaining=Math.max(0,s.remaining-dt);active=active&&s.remaining>0;output=active;extra=`${s.remaining.toFixed(1)} s`;message=s.remaining>0?`Cyklus běží. Zbývá ${s.remaining.toFixed(1)} s do automatického vypnutí.`:'Připraveno. Spusťte cyklus tlačítkem.';
 }
 if(t==='tank'){
   if(s.level<25)s.pump=true;if(s.level>=85)s.pump=false;
   active=active&&s.pump;output=active;s.level=Math.max(0,Math.min(100,s.level+(active?9:-1.5)*dt));extra=`${s.level.toFixed(0)} %`;
   message=s.pump?'Hladina klesla pod dolní mez. Čerpadlo doplňuje až k horní mezi 85 %.':'Čerpadlo stojí. Sepne, až hladina klesne pod 25 %.';
 }
 if(t==='gate'){
   if(!s.on||s.obstacle)s.direction=0;
   s.position=Math.max(0,Math.min(100,s.position+s.direction*18*dt));if((s.position===100&&s.direction===1)||(s.position===0&&s.direction===-1))s.direction=0;
   active=active&&s.direction!==0;output=active;extra=`${s.position.toFixed(0)} %`;message=s.obstacle?'Překážka zastavila pohon. Nový povel může spustit další pohyb.':s.direction?'Brána se pohybuje. Koncový spínač pohon zastaví v krajní poloze.':'Pohon stojí. Zvolte směr otevírání nebo zavírání.';
 }
 if(['thermostat','boiler','incubator','fridge','aircon'].includes(t)){
   const cooling=['fridge','aircon'].includes(t),h=t==='incubator'?.15:1;
   if(cooling){if(s.temperature>s.value+h)s.pump=true;if(s.temperature<s.value-h)s.pump=false;}
   else {if(s.temperature<s.value-h)s.pump=true;if(s.temperature>s.value+h)s.pump=false;}
   active=active&&s.pump;output=active;
   const ambient=cooling?27:18,rate=t==='incubator'?.22:t==='boiler'?1.7:.9;
   s.temperature+=(active?(cooling?-rate:rate):(ambient-s.temperature)*.028)*dt;extra=`${s.temperature.toFixed(1)} °C`;
   message=`Teplota ${s.temperature.toFixed(1)} °C, požadavek ${s.value.toFixed(t==='incubator'?1:0)} °C. ${active?(cooling?'Kompresor běží.':'Topné těleso je zapnuté.'):'Regulátor nyní neodebírá výkon.'} Čas je zrychlený.`;
 }
 if(t==='transformer'){extra=`${(230*s.value/100).toFixed(1)} V`;message=`Při poměru závitů 100 : ${s.value} je ideální výstupní napětí ${(230*s.value/100).toFixed(1)} V.`;}
 if(t==='solar'){P=3000*s.value/100;active=s.on;output=active&&P>0;extra=`${((2000-(active?P:0))/1000).toFixed(2)} kW`;message=active?P>2000?`Přebytek ${((P-2000)/1000).toFixed(2)} kW je k dispozici pro export nebo ukládání.`:`Síť doplňuje chybějících ${((2000-P)/1000).toFixed(2)} kW.`:'Střídač je odpojený; spotřebu domu dodává síť.';}
 if(t==='solar-lamp'){
   const day=s.value>=10;P=day?40*s.value/100:8;active=s.on&&(day||s.battery>0);output=active&&!day;s.battery=Math.max(0,Math.min(100,s.battery+(active?(day?P/10:-.8):0)*dt));extra=`${s.battery.toFixed(0)} %`;message=day?'Panel dobíjí baterii. Světlo je za dne vypnuté.':'Světlo odebírá energii z baterie; při vybití se vypne.';
 }
 if(t==='backup'){active=s.on&&(s.grid||s.battery>0);output=active;extra=`${(2*.9/(P/1000)).toFixed(1)} h`;message=s.grid?'Síť napájí zátěž. Baterie je připravená na výpadek.':`Zátěž napájí baterie. Odhad výdrže při plném využitelném zásobníku: ${extra}.`;if(!s.grid&&active)s.battery=Math.max(0,s.battery-P/20000*dt);}
 if(t==='generator'){active=s.on&&((s.source==='grid'&&s.grid)||(s.source==='generator'&&s.generator));if(active&&P>3000){s.tripped=true;active=false;}output=active;message=s.source==='off'?'Přepínač je v poloze 0. Oba zdroje jsou od zátěže odpojené.':active?`Zátěž je připojena ke zdroji: ${s.source==='grid'?'distribuční síť':'generátor'}. Druhý zdroj je oddělený.`:'Zvolený zdroj není dostupný nebo je přetížený.';}
 if(t==='fuse')limit=10;
 if(['board','fault','breaker','fuse','load','socket'].includes(t)){
   if(s.fault==='overload')P=6000;
   const amps=s.on&&!s.tripped?P/U:0;
   if(amps>limit)s.heat+=dt*(amps/limit-1)*1.2;else s.heat=Math.max(0,s.heat-dt*.7);
   if(s.heat>=2||s.fault==='short'&&s.on)s.tripped=true;
 }
 const residual=t==='rcd'?s.value:s.fault==='leak'||s.fault==='earth'?40:t==='hunt'&&s.branch[1]?40:0;
 if(residual>=30&&s.on)s.tripped=true;
 active=active&&!s.tripped;output=output&&!s.tripped;
 const actual=active?P:0,I=active?P/U:0;
 if(s.tripped){message=t==='fuse'?'Tavný prvek se přetavil. Snižte zátěž a vyměňte pojistku.':residual>=30?'Proudový chránič odpojil obvod kvůli rozdílu pracovních proudů. Odstraňte únik a obnovte ochranu.':s.fault==='short'?'Elektromagnetická spoušť odpojila modelový zkrat. Odstraňte poruchu před obnovením.':'Nadproudová ochrana odpojila obvod. Snižte zatížení a obnovte ochranu.';}
 else if(['load','breaker','fuse','socket'].includes(t))message=I>limit?`Proud ${I.toFixed(1)} A překračuje ${limit} A. V modelu se hromadí teplo a ochrana brzy odpojí obvod.`:`Proud ${I.toFixed(1)} A. Modelový jmenovitý proud ochrany je ${limit} A.`;
 else if(t==='parallel')message=s.series?'Sériové zapojení: dvě stejné odporové žárovky sdílejí napětí. Odpojení jedné rozpojí celý obvod.':'Paralelní zapojení: každá větev má 230 V. Odpojení jedné nevyřadí druhou.';
 else if(t==='rcd')message=`Reziduální proud ${residual} mA. Model vybaví při 30 mA; skutečná reakce se řídí charakteristikou přístroje.`;
 else if(t==='meter')message=`Za hodinu odebere tato zátěž ${(actual/1000).toFixed(2)} kWh. Při ilustrační ceně 6 Kč/kWh je to ${(actual/1000*6).toFixed(2)} Kč.`;
 else if(!s.on)message='Napájení modelu je vypnuté. Zapnutím obnovíte funkční obvod.';
 let metrics=[['Napětí',`${U} V`],['Proud',`${I.toFixed(2)} A`],['Příkon',`${actual.toFixed(0)} W`]];
 if(t==='rcd')metrics[2]=['Reziduální proud',`${residual} mA`];
 if(['thermostat','boiler','incubator','fridge','aircon'].includes(t))metrics[0]=['Teplota',extra];
 if(t==='aircon')metrics[2]=['Chladicí výkon',`${(actual*3).toFixed(0)} W`];
 if(t==='tank')metrics[0]=['Hladina',extra];
 if(t==='gate')metrics[0]=['Otevření',extra];
 if(t==='transformer')metrics[2]=['Sekundární napětí',extra];
 if(t==='solar')metrics[1]=['Odběr ze sítě',extra];
 if(['solar-lamp','backup'].includes(t))metrics[0]=['Baterie',`${s.battery.toFixed(0)} %`];
 if(t==='backup')metrics[2]=['Výdrž při 2 kWh',extra];
 if(['motor','fan'].includes(t))metrics[2]=['Otáčky',`${active?Math.round(s.value*30):0} ot/min`];
 if(t==='magnet')metrics[2]=['Póly',s.reverse?'S / N':'N / S'];
 if(t==='meter')metrics[2]=['Energie za hodinu',`${(actual/1000).toFixed(2)} kWh`];
 return {active,output,P:actual,I,U,residual,message,metrics,brightness:output?(['dimmer','parallel'].includes(t)?t==='parallel'?(s.series?.25:1):s.value/100:1):0,status:s.tripped?'Odpojeno':active?'V provozu':s.on?'Připraveno':'Vypnuto'};
}
