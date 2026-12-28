window.reefRecords.push({id:'60',commonName:'Twofin flashlightfish',scientificName:'Anomalops katoptron',group:'Fish',zone:'Northern GBR · cave entrance',scale:'11–14 cm in this model',inspector:{
 compare:'34',fact:'Bacteria living in a pocket beneath each eye give off blue light. The fish rolls the pocket inwards to hide it. In daylight it shelters in caves.',
 lookFor:'Keep track of a single fish. Count how many times its light disappears in ten seconds.',
 question:'What changes when drifting prey is available?',
 discovery:{label:'Compare with research',answer:'In a tank experiment, the fish showed their lights for longer while feeding. The timing here illustrates that result. The distances and number of fish are estimates.',followUp:'What else could hide a light from the observer?'},
 references:[{title:'Fishes of Australia · northern GBR',url:'https://fishesofaustralia.net.au/Home/species/3734'},
 {title:'Hellinger et al. · feeding experiments and video',url:'https://doi.org/10.1371/journal.pone.0170489'},
 {title:'Jägers et al. · schooling and spacing',url:'https://www.nature.com/articles/s41598-021-85770-w'}]}})
window.reefRecords.push({id:'64',commonName:'Colonial hydroids',scientificName:'Hydrozoa · modelled on Obelia',group:'Cnidarians',zone:'South rim and rocky ledges',scale:'Stems about 1–6 cm tall',inspector:{
 compare:'01',
 fact:'Each star is a feeding polyp. It waits with its tentacles spread. Tiny capsules called nematocysts fire threads that can sting or entangle prey. A tentacle bends to bring the catch to the mouth. Even with its tentacles out, a polyp may let food pass while it digests.',
 question:'Which tentacle touches the drifting larva first?',
 lookFor:'Choose Feeding polyp and follow a golden crustacean larva, called a nauplius. Watch the mouth open. Try Add plankton just after a meal, then Reverse flow. The model slows the drift and shortens feeding and digestion.',
 discovery:{label:'Read the anatomy',answer:'The feeding polyp, or hydranth, sits in a clear cup called a hydrotheca. The raised tip carrying its mouth is the hypostome. Its movement here draws on observations of another hydroid, Hydractinia. Larger cases in the branch forks hold reproductive tissue.',followUp:'Choose Runners. Trace an upright stem (hydrocaulus) down to the network of tubes (hydrorhiza) that anchors the colony. Food can travel through these tubes, called stolons. Which other stems could share this meal?'},
 references:[
   {title:'Video · watch Obelia polyps feeding under a microscope',url:'https://www.youtube.com/watch?v=ZQ-sF8nY5M4&t=35s'},
   {title:'Miglietta et al. · prey capture and digestion in hydroids',url:'https://www.vliz.be/imisdocs/publications/232610.pdf#page=3'},
   {title:'Acadia University · how Obelia tentacles catch prey',url:'https://plato.acadiau.ca/courses/biol/reekie/1113/beach/obelia.htm'},
   {title:'Houvenaghel · mouth movements in Hydractinia',url:'https://www.vliz.be/imisdocs/publications/ocrd/129014.pdf#page=6'},
   {title:'Museums Victoria · colony photographs and anatomy',url:'https://collections.museumsvictoria.com.au/species/14019'},
   {title:'Jan Watson · branching patterns and feeding cups',url:'https://nimpis.marinepests.gov.au/species/species/12'},
   {title:'University of Puget Sound · how polyps share food',url:'https://www.pugetsound.edu/puget-sound-museum-natural-history/exhibits/marine-panel/sea-thread-hydroid'},
   {title:'Heron Island · luminous hydroids on the reef',url:'https://isbc-2018.sciencesconf.org/183091.html'}
 ]}})
window.makeNightDive=function(api){
 const {T,reef,branches,cups,skin,camera,diver,canvas,life,notify,macro}=api,V=T.Vector3
 const state={clock:0,time:'Day',lamp:0,moon:.1,prey:false,density:1,event:'ordinary',speed:1}
 const optic=nightOptics(T,reef,branches,cups,skin,state,api.garden)
 const animals=nightLife({...api,optic,state})
 const $=id=>document.getElementById(id)
 const sites={
   ledge:['North passage',[1.8,.675,.735],[1.8,1.93,.67]],
   cave:['Under the ledge',[1.8,1.19,.608],[1.8,2.52,.633]],
   garden:['Branching garden',[-.105,-.74,.363],[-.115,.035,.297]],
   channel:['Outer channel',[.72,-1.52,.75],[1.82,-1.43,.469]],
   rim:['South rim',[1.27,-3.01,.232],[1.27,-2.55,-.03]],
   hydroids:['Hydroid colony'],
   east:['Eastern meadow',[3.87,-.53,.085],[3.81,-.01,-.175]]
 }
 const dock=document.createElement('aside')
 dock.id='nightKit';dock.className='glass';dock.hidden=true;dock.setAttribute('aria-label','Night dive tools')
 const lamps=['Lights off','White torch','Blue + filter','Low light']
 const buttons=(list,key)=>list.map((name,i)=>'<button data-'+key+'="'+i+'">'+name+'</button>').join('')
 const times=['Day','Dusk','Night','Dawn']
 dock.innerHTML=`<div class="nightHead"><span class="caps">Observation tools</span><button id="foldKit" aria-label="Hide tools">×</button></div>
 <button id="enterNight">Begin a night dive</button>
 <div class="strip times">${buttons(times,'hour')}</div>
 <button id="watchSky">Watch dusk · 45 s</button>
 <div class="nightLine"><strong>Camera light</strong><span id="moonRead"></span></div>
 <div class="strip lamps">${buttons(lamps,'lamp')}</div>
 <div class="nightLine"><label for="nightSite">Fixed stations</label></div>
 <div class="nightLine"><select id="nightSite">${Object.entries(sites).map(([k,[s]])=>'<option value="'+k+'">'+s+'</option>').join('')}</select><button id="goSite">Visit</button></div>
 <div class="strip twin"><button id="takeNote">Take photo</button><button id="notebook">Notebook</button></div>
 <details id="nights"><summary>Moon &amp; special nights</summary>
 <label for="occasion">Choose a field visit</label>
 <select id="occasion"><option value="ordinary">Any season · open water</option><option value="rich">A dense plankton patch</option><option value="warm">November · warm water</option></select>
 <label for="phase" id="ageLabel"></label><input id="phase" type="range" min="0" max="29" value="3">
 <button id="spawning">Visit a spawning night</button>
 <small>Compare a warm spring night 4–6 nights after full moon with another date. This is a model of one spawning window.</small></details>
 <details id="equipment"><summary>Investigation tools</summary>
 <label for="patch">Luminous plankton</label><select id="patch"><option value="0">Absent</option><option value="1" selected>Scattered</option><option value="6">Dense patch</option></select>
 <label class="nightCheck"><input type="checkbox" id="preyCloud"> Drifting prey in the passage</label>
 <div class="strip twin"><button id="hydro" aria-pressed="false">Hydrophone</button><button id="cellLens">Cell lens</button></div>
 <small>Simulated reef sounds · headphones optional</small>
 <label for="nightSpeed">Observation speed</label><select id="nightSpeed"><option value=".25">¼× · slow motion</option><option value="1" selected>1× · normal</option><option value="4">4× · time-lapse</option></select>
 <button id="macroReef">Inspect coral polyps</button>
 </details>`
 const bar=document.createElement('div')
 bar.id='nightBar';bar.className='glass';bar.hidden=true
 bar.innerHTML='<button id="quickLamp"></button><button id="quickPhoto" aria-label="Take observation photo" title="Take observation photo"><svg width="18" height="16" viewBox="0 0 24 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 5h5l2-3h6l2 3h5v13H2z"/><circle cx="12" cy="11" r="4"/></svg></button><button id="quiet">Hide controls</button>'
 $('world').append(dock,bar)
 const kit=window.nightKit({api,state,sites,lamps,animals})
 function open(show){
   dock.hidden=!show
   $('nightToggle').setAttribute('aria-expanded',show)
   $('world').classList.toggle('kitOpen',show)
   if(show){api.hideCard();api.resetInput();dock.scrollTop=0}
   sync()
 }
 function sync(){
   const dark=state.time!=='Day'
   $('world').classList.toggle('atNight',dark)
   bar.hidden=!dark||!dock.hidden
   $('enterNight').hidden=dark
   for(const b of dock.querySelectorAll('[data-hour]'))b.setAttribute('aria-pressed',times[b.dataset.hour]===state.time)
   for(const b of dock.querySelectorAll('[data-lamp]')){
     b.disabled=!dark;b.setAttribute('aria-pressed',Number(b.dataset.lamp)===state.lamp)
   }
   $('quickLamp').textContent=state.time+' · '+lamps[state.lamp]+(state.speed!==1?' · '+state.speed+'×':'')
   $('preyCloud').checked=state.prey
   $('patch').value=state.density
 }
 function place(id){
   if(id==='hydroids'){
     api.resetInput();api.see('64');$('nightSite').value=id
     return
   }
   const [,p,q]=sites[id]
   api.release();api.resetInput();diver.place(new V(...p),new V(...q))
   $('nightSite').value=id;canvas.focus()
 }
 let trial=null
 function timeTrial(body){
   api.resume()
   trial={body,until:state.clock+10,prey:state.prey,time:state.time}
 }
 function afterRender(){
   if(trial){
     const {body,until,prey,time}=trial
     if(diver.observationMesh!==body||macro.active)trial=null
     else{
       const left=until-state.clock
       const changed=prey!==state.prey||time!==state.time
       const text='Twofin flashlightfish · '+(body.userData.individual+1)
       if(left<.0001||changed){
         $('who').textContent=text;trial=null
         notify(changed?'Conditions changed · Start a new count':'10 seconds complete')
       }else{
         const value='Fish '+(body.userData.individual+1)+' · '+left.toFixed(1)+' s'
         if($('who').textContent!==value)$('who').textContent=value
       }
     }
   }
   kit.afterRender()
 }
 function prey(v){state.prey=v;api.resume();sync()}
 let sweep=null
 // Fixed choices hold a light level for comparisons. A sweep runs on the
 // same simulation clock as the animals, respecting pause and speed.
 function step(dt){
   if(sweep&&!sweep.held){
     sweep.at+=dt
     const x=Math.min(1,sweep.at/45)
     life.mode.gradient=sweep.start+(sweep.end-sweep.start)*(.5-.5*Math.cos(Math.PI*x))
     if(x===1)api.setLight(sweep.end?'Night':'Day')
     else if(sweep.readout!==Math.ceil(45-sweep.at)){
       sweep.readout=Math.ceil(45-sweep.at)
       $('watchSky').textContent='Hold '+state.time.toLowerCase()+' · '+sweep.readout+' s left'
     }
   }
   state.morning=life.mode.morning
   animals.step(dt)
 }
 $('watchSky').onclick=()=>{
   if(sweep){
     sweep.held=!sweep.held
     const action=sweep.held?'Resume ':'Hold '
     $('watchSky').textContent=action+state.time.toLowerCase()+' · '+Math.ceil(45-sweep.at)+' s left'
     if(!sweep.held)api.resume()
     return
   }
   const start=reef.ledge.dark.value,end=state.time==='Day'||state.time==='Dusk'?1:0
   jump(end?'Dusk':'Dawn')
   sweep={start,end,at:0}
   life.mode.gradient=start
 }
 function change(time){
   sweep=null;delete life.mode.gradient
   $('watchSky').textContent='Watch '+(time==='Night'||time==='Dawn'?'dawn':'dusk')+' · 45 s'
   state.time=time
   if(time==='Day')state.lamp=0
   sync()
 }
 function date(reset=false){
   const age=+$('phase').value,type=$('occasion').value
   state.moon=.5-.5*Math.cos(age*2*Math.PI/29.53)
   const phase=age===0||age===29?'New moon':age<7?'Waxing crescent':age===7?'First quarter':age<15?'Waxing gibbous':age===15?'Full moon':age<22?'Waning gibbous':age===22?'Last quarter':'Waning crescent'
   $('moonRead').textContent=phase
   $('ageLabel').textContent=age>=15?phase+' · '+(age-15)+' nights after full':phase+' · lunar day '+(age+1)
   const event=type==='warm'&&age>=19&&age<=21?'spawn':type==='rich'?'rich':'ordinary'
   if(reset||state.event!==event)animals.restart()
   state.event=event
   if(reset)state.density=type==='rich'?6:1
   sync()
 }
 function jump(hour){
   api.setLight(hour);api.resume()
 }
 $('nightToggle').onclick=()=>open(dock.hidden)
 $('enterNight').onclick=()=>{jump('Night');place('ledge');open(false)}
 $('foldKit').onclick=()=>{open(false);canvas.focus()}
 $('goSite').onclick=()=>{place($('nightSite').value);open(false)}
 $('quickLamp').onclick=()=>{state.lamp=(state.lamp+1)%4;sync()}
 for(const b of dock.querySelectorAll('[data-hour]'))b.onclick=()=>jump(times[b.dataset.hour])
 for(const b of dock.querySelectorAll('[data-lamp]'))b.onclick=()=>{state.lamp=Number(b.dataset.lamp);sync()}
 $('nightSpeed').onchange=()=>{state.speed=+$('nightSpeed').value;api.resume();sync()}
 $('patch').onchange=()=>{
   state.density=+$('patch').value
   if(!state.density)animals.clearFlashes()
   if(state.density===6)$('occasion').value='rich'
   else if($('occasion').value==='rich')$('occasion').value='ordinary'
   date()
 }
 $('preyCloud').onchange=()=>{prey($('preyCloud').checked);api.labels()}
 $('phase').oninput=()=>{animals.restart();date()}
 $('occasion').onchange=()=>{date(true);jump('Night')}
 $('spawning').onclick=()=>{
   $('phase').value=20;$('occasion').value='warm';date(true);jump('Night')
   place('garden');open(false)
 }
 $('macroReef').onclick=()=>{open(false);api.startMacro(undefined,true)}
 function restore(){ $('world').classList.remove('quietDive') }
 $('quiet').onclick=()=>{$('world').classList.add('quietDive');canvas.focus()}
 $('world').insertAdjacentHTML('beforeend','<button class="glass" id="restoreDive">Show controls</button>')
 $('restoreDive').onclick=restore
 document.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&(!dock.hidden||$('world').classList.contains('quietDive'))){
     e.stopImmediatePropagation();restore();open(false);canvas.focus()
   }
 },true)
 document.addEventListener('pointerdown',e=>{if(!dock.hidden&&!e.target.closest('#nightKit,#nightToggle,dialog'))open(false)},true)
 function home(){
   restore();open(false);state.speed=1;state.prey=false;$('phase').value=3;$('occasion').value='ordinary';date(true);$('nightSpeed').value=1
   kit.silence()
 }
 date()
 return {state,optic,place,change,home,prey,resume:api.resume,pick:animals.pick,
   next(body){api.see('60',animals.group[(body.userData.individual+1)%animals.group.length].body)},
   timeTrial,rate:()=>state.speed,step,prepare:animals.prepare,afterRender,
   begin(){
     if(new URLSearchParams(location.search).has('night')){
       api.setLight('Night');place('ledge');reef.ledge.dark.value=api.school.dark=1;life.mode.night=true
     }
   },
   stats:()=>({...state,...animals.stats(),tracking:diver.observationMesh?.userData.individual})}
}
