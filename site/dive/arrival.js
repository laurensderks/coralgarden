/* A pair of illustrated reef fish greet and chase while the dive starts.
   All artwork is inline so it can swim before Three or the model files arrive. */
;(()=>{
 'use strict'
 const main=document.getElementById('world'), oldStatus=document.getElementById('waiting')
 const root=document.createElement('div')
 root.id='arrival'
 root.innerHTML=`
   <div class="intro">
    <div class="location">Great Barrier Reef</div>
    <div class="dive-title"></div>
    <div class="race" aria-hidden="true"></div>
    <div class="track" aria-hidden="true"><div class="fill"></div></div>
    <p class="state" role="status" aria-live="polite">Loading the reef…</p>
    <div class="fallback" hidden><a href="">Try again</a><a href="reef-guide.html">Open the field guide</a></div>
   </div>`
 const find=selector=>root.querySelector(selector)
 find('.dive-title').textContent=main.querySelector('h1').textContent
 const sport=find('.race'), status=find('.state'),fill=find('.fill'), links=find('.fallback')
 document.body.appendChild(root)
 oldStatus.hidden=true
 main.inert=true
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let closed=false,started=false,failed=false,loaded=0
 let reefReady=false,chaseSeen=false
 const slow=setTimeout(()=>{if(!closed&&!failed)links.hidden=false},18000)
 function record(event){
   if(!started&&event.target instanceof HTMLScriptElement&&event.target.hasAttribute('defer')){
     // Count completed scripts. Reserve the final segment for the first render.
     loaded++
     const total=document.querySelectorAll('script[defer][src]').length
     if(total)fill.style.transform='scaleX('+Math.min(.87,.87*loaded/total)+')'
   }
 }
 function detach(){
   clearTimeout(slow)
   document.removeEventListener('load',record,true)
   window.removeEventListener('error',checkError,true)
   reduced.removeEventListener?.('change',motion)
 }
 function checkError(event){
   if(!started&&event.target instanceof HTMLScriptElement&&event.target.hasAttribute('defer'))fail()
 }
 function fail(){
   if(closed||failed)return
   failed=true
   detach()
   status.textContent='The reef couldn’t load.'
   links.hidden=false
   find('.track').hidden=true
   for(const a of root.getAnimations({subtree:true}))a.pause()
 }
 function finish(){
   if(closed||failed)return
   reefReady=true
   clearTimeout(slow)
   links.hidden=true
   fill.style.transform='scaleX(1)'
   status.textContent='Reef ready'
   reveal()
 }
 function reveal(){
   if(closed||failed||!reefReady||(!chaseSeen&&!window.reefStream))return
   closed=true
   detach()
   main.inert=false
   root.setAttribute('aria-hidden','true')
   root.classList.add('leaving')
   setTimeout(()=>root.remove(),reduced.matches?0:460)
   delete window.reefArrival
 }
 window.reefArrival={finish,fail,begin(){
   if(failed)return false
   started=true
   status.textContent='Preparing the dive…'
   fill.style.transform='scaleX(.94)'
   return true
 }}
 document.addEventListener('load',record,true)
 window.addEventListener('error',checkError,true)
 // A scattering of plankton and two reefs drawn in silhouette.
 let seed=391
 const rand=()=> (seed=Math.imul(seed,16807)>>>0)/4294967296
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('')
 const point=(x,y)=>Math.round(x)+' '+Math.round(y)
 // Merge twigs of equal thickness. A silhouette costs a few dozen paths.
 function branch(lines,x,y,len,a,depth){
   const u=x+Math.sin(a)*len,v=y-Math.cos(a)*len
   const w=Math.max(1,Math.round(len*(.17+.025*depth)))
   lines[w]=(lines[w]||'')+'M'+point(x,y)+'Q'+point(x+(u-x)*.18,y-len*.5)+' '+point(u,v)
   if(depth>0){
     const sign=rand()>.5?1:-1
     branch(lines,u,v,len*(.6+.19*rand()),a*.7+sign*.32,depth-1)
     branch(lines,u,v,len*(.6+.22*rand()),a*.62-sign*(.3+rand()*.8),depth-1)
   }
 }
 function reefLayer(colour,n,s){
   const sides=[[],[]]
   for(let i=0;i<n;i++){
     const x=rand()**1.6*460
     branch(sides[i%2?0:1],i%2?x:1440-x,319,(31+rand()*64)*s*(1-.68*x/460),rand()-.5,4)
   }
   return sides.map(lines=>`<g fill="none" stroke="${colour}" stroke-linecap="round">${lines.map((d,w)=>`<path stroke-width="${w}" d="${d}"/>`).join('')}</g>`)
 }
 // Keep the original drawing coordinates. Each half scales from its
 // own bottom corner, leaving open water between them on wide screens.
 function reefEdges(){
   const back=reefLayer('#0c52605e',28,1.13)
   const mid=reefLayer('#052f40',21,.98)
   const front=reefLayer('#021f2d',34,.75)
   const floor=['M0 209Q125 221 164 252T327 281L523 315H0Z','M1440 195Q1321 213 1232 266T917 315H1440Z']
   return floor.map((base,i)=>`
     <svg aria-hidden="true" class="garden-edge ${i?'right':'left'}" viewBox="${720*i} 0 720 315" preserveAspectRatio="${i?'xMax':'xMin'}YMax meet">
       ${back[i]}${mid[i]}<path fill="#021f2d" d="${base}"/>${front[i]}
     </svg>`).join('')
 }
 root.insertAdjacentHTML('afterbegin',`
 <svg aria-hidden="true" class="water" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" fill="#c3fff7">
  ${repeat(150,()=>`<circle cx="${rand()*1440}" cy="${rand()*900}" r="${.6+rand()**4*2}" opacity="${.1+rand()*.4}"/>`)}
 </svg>
 ${reefEdges()}`)

 // Side profiles face right. The flexible tail, pectoral fin and the foreshortened
 // head are separate layers, so a turn shows the front of the fish.
 function fish(warm){
   const id=warm?'anemone':'puller'
   const host=document.createElement('div')
   host.className='minnow '+id
   sport.appendChild(host)
   const svg=(body,cl='')=>`<svg class="${cl}" viewBox="-100 -60 200 120" fill="none" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
   const fin=warm?'#ffa331':'#56dece'
   const body=warm?'M-55 -9C-34 -12 -32 -38 3 -39Q42 -42 66 -10Q78 0 66 8C52 24 35 37 6 36C-32 34 -36 11 -55 9Z':
     'M-49 -6C-28 -11 -21 -34 12 -33Q44 -32 68 -4Q74 1 65 5C46 22 34 29 8 29C-18 29 -30 10 -49 7Z'
   const iris=(x,y,r)=>`<g transform="translate(${x} ${y}) scale(${r/10})"><circle fill="#0c3946" cx="0" cy="0" r="11"/>
     <circle r="9.7" fill="${warm?'#ffda77':'#acefeb'}"/><circle cy="1" r="8.7" fill="#014053"/>
     <circle cx="1" r="7.2" fill="#00142b"/><circle cx="3" cy="-3.1" r="2.4" fill="white"/><circle cx="-2" cy="4" r="1" fill="#63caee"/></g>`
   const tail=warm?'M-45 -7 Q-63 -11 -79 -22 C-93 -23 -93 23 -79 23 Q-60 16 -45 7Z':
     'M-43 -5 Q-71 -20 -93 -29 Q-81 -9 -66 0 Q-78 7 -93 29 Q-64 18 -43 5Z'
   const leaf=warm?'M-41 -15C-47 -44 -35 -45 -25 -39Q-4 -57 28 -36L43 -23ZM-39 14Q-47 36 -34 37L4 29ZM-3 26Q-14 48 -19 47L24 30Z':
     'M-40 -11Q-36 -25 -23 -30Q-8 -44 29 -32L34 -22ZM-36 13Q-38 22 -44 27L6 24ZM-6 24L-19 41Q2 40 22 24Z'
   const edge=warm?'#ffd473':'#9cfff4'
   const shade=warm?'#cb451d':'#028c98'
   const base=warm?'#ffd266':'#7dfff4'
   const stops=warm?
    ['#ffda76','#ff9e1d','#fc7017','#c8491a']:['#98ffda','#22ccc1','#22aaca','#b3f5e3']
   const defs=`<defs>
     <linearGradient id="${id}-skin" x2="0%" y2="100%">${stops.map((c,i)=>`<stop offset="${i/3}" stop-color="${c}"/>`).join('')}</linearGradient>
     <linearGradient id="${id}-fin"><stop stop-color="${fin}" stop-opacity=".46"/><stop offset="1" stop-color="${shade}"/></linearGradient>
     <clipPath id="${id}-shape"><path d="${body}"/></clipPath>
     <clipPath id="${id}-tail"><path d="${tail}"/></clipPath>
    </defs>`
   const band=warm?`<path fill="#182436" d="M-55 -9 Q-38 -7 -35 -34L26 -39Q11 -2 34 21C5 29 -30 8 -55 6Z"/>
     <path d="M23 -40C10 -18 16 15 35 34L51 27Q21 -4 36 -36Z" fill="#fff8e9" stroke="#292f3a" stroke-width="2"/>
     <path d="M24 -40C12 -20 19 19 38 31" stroke="#a3e5ef" stroke-width="3"/>`:
     `<path fill="#b3fff6" opacity=".28" d="M-48 6Q12 23 68 3L29 36H-38Z"/>
     <path d="M-43 -5Q0 -29 43 -14" stroke="#c7ffb6" stroke-width="2" opacity=".58"/>`
   const tailSVG=svg(`<path d="${tail}" fill="url(#${id}-fin)" stroke="${edge}" stroke-width="1.25"/>
     <g clip-path="url(#${id}-tail)" stroke="${edge}" opacity=".73">${repeat(13,i=>`<path d="M-45 ${(i-6)*.61}L-95 ${(i-6)*5.1}" stroke-width=".8"/>`)}</g>`,'tail')
   const side=svg(`${defs}
    <path d="${leaf}" fill="url(#${id}-fin)" stroke="${edge}" stroke-width="1"/>
    <path d="${body}" fill="url(#${id}-skin)" stroke="${base}" stroke-width="1"/>
    <g clip-path="url(#${id}-shape)">${band}
     <g fill="${base}">${repeat(7,row=>repeat(13,j=>`<ellipse cx="${j*6+row%2*3-48}" cy="${-30+row*6}" rx="1.95" ry="1.45" opacity="${(warm?.1:.25)*(.4+rand())}"/>`))}</g>
     <path d="M-37 -16 Q11 -58 62 -12" stroke="#fff5b5" stroke-width="4" opacity=".32"/>
     <path d="M39 -14Q24 4 46 15" stroke="${shade}" stroke-width="1.8"/>
     <path d="M40 -13Q29 4 47 14" stroke="#fff" opacity=".52"/>
     <path d="M59 5Q62 7 72 2" stroke="#163948" stroke-width="1.6"/>
    </g>${iris(48,-7,warm?9:10)}`)
   const pectoral=svg(`<path d="M22 1C13 -1 -9 3 -15 10 Q-18 22 0 22 Q17 20 22 1" fill="url(#${id}-fin)" stroke="${edge}"/>
    ${repeat(6,i=>`<path d="M20 3L${i*4-13} ${9+i*2.5}" stroke="${base}" stroke-width=".8" opacity=".65"/>`)}`,'fin')
   const faceSVG=svg(`<g fill="url(#${id}-fin)" stroke="${edge}" stroke-width="1">
    <path d="M-11 -22 Q-12 -42 -3 -46 Q11 -38 12 -17" />
    <path d="M-12 14L-10 42L0 27L11 42L13 14Z"/>
    ${[-1,1].map(dir=>`<g transform="scale(${dir} 1)">
      <path d="M15 6Q32 0 45 10Q48 17 38 24Q25 22 15 12Z"/>
      <path d="M19 10L41 11M19 11L40 16M20 12L36 20" opacity=".65"/>
    </g>`).join('')}
    </g>
    <path d="M0 -34C-31 -30 -29 13 -9 30Q0 38 9 30C29 13 31 -30 0 -34" fill="url(#${id}-skin)" stroke="${edge}"/>
    ${warm?'<path d="M-22 -9Q-18 -34 0 -34Q18 -34 22 -9 Q13 -26 0 -25Q-13 -26 -22 -9" fill="#fff6de"/>':''}
    <path d="M-15 8Q-12 15 -8 16 M15 8Q12 15 8 16" stroke="${shade}" stroke-width="2"/>
    ${iris(-15,-6,6.3)}${iris(15,-6,6.3)}<path d="M-5 6Q0 9 5 6" stroke="#073042" stroke-width="1.6"/>`)
   host.innerHTML=`<div class="profile">${tailSVG}${side}${pectoral}</div><div class="face">${faceSVG}</div>`
   return host
 }
 const pair=[fish(false),fish(true)]
 // Simulate a short encounter, then give its transforms to the browser compositor.
 // It can keep swimming while the main thread builds the WebGL scene.
 function motion(){
   if(failed||closed)return
   for(const a of sport.getAnimations({subtree:true}))a.cancel()
   const still=reduced.matches
   const agents=pair.map((node,i)=>({
     node,x:(i?1:-1)*(still?91:213),y:(i?1:-1)*(still?5:22),vx:0,vy:0,
     angle:i*Math.PI,size:i?1.03:1,phase:i*2.1,side:i?1:-1
   }))
   function plan(){
     if(closed||failed||reduced.matches!==still)return
     const tracks=agents.map(()=>({body:[],side:[],face:[],tail:[],fin:[]}))
     const dt=1/30, clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x))
     let state='meet', leader,other,elapsed=0,t=0,turns=0
     const greetings=[]
     const speed=213+rand()*27
     function next(mode){state=mode;elapsed=0}
     for(let k=0;k<(still?1:425);k++){
       const l=leader, f=other
       if(state==='meet'&&agents.every(a=>Math.abs(a.x-a.side*84)<3)){
         if(turns===2)break
         leader=agents.find(a=>a.side===1)
         other=agents.find(a=>a!==leader)
         greetings.push(t)
         next('greet')
       }else if(state==='greet'&&elapsed>.42)next('dash')
       else if(state==='dash'&&l.x>=241)next('wheel')
       else if(state==='wheel'&&l.x<91&&f.x>164)next('follow')
       else if(state==='follow'&&l.x<=-226){
         l.side=-1;f.side=1;turns++;next('meet')
       }
       for(const [i,a] of agents.entries()){
         const isLead=a===leader
         let goal=a.side*84, lane=0, heading=-a.side, pace=154
         if(state==='dash'){
           goal=isLead?335:leader.x-157
           heading=1
           lane=isLead?47:42
           pace=isLead?speed:speed*1.14
         }else if(state==='wheel'||state==='follow'){
           heading=isLead||state==='follow'?-1:1
           goal=isLead?-310:heading>0?216:Math.max(84,leader.x+170)
           lane=heading>0?53:-51
           pace=isLead?speed+18:speed*1.16
         }
         const old=a.angle
         const target=heading===1?0:Math.PI
         a.angle+=clamp(target-a.angle,-dt*7.7,dt*7.7)
         const yaw=Math.cos(a.angle)
         // Brake near a face or an edge. A turn still carries forward momentum.
         const v=Math.min(pace,Math.max(0,(goal-a.x)*heading*4.4))
         a.vx+=(v*yaw-a.vx)*.33
         a.x+=a.vx*dt
         const surge=Math.sin(a.phase*.21+i)*4+Math.sin(a.phase*.13)*2
         a.vy+=((lane+surge-a.y)*5.6-a.vy)*.28
         a.y+=a.vy*dt
         a.phase+=dt*(8+Math.abs(a.vx)*.057+Math.abs(a.angle-old)*12)
         const kick=Math.sin(a.phase)
         const tilt=clamp(a.vy*.078*yaw,-13,13)+kick*1.2
         const size=a.size*(1+a.y*.0012+.036*Math.sin(a.angle))
         const tr=tracks[i], sideWidth=Math.abs(yaw)
         tr.body.push('translate('+(a.x/2).toFixed(3)+'%,'+(a.y/1.2).toFixed(3)+'%) rotate('+tilt.toFixed(1)+'deg) scale('+size.toFixed(3)+')')
         tr.side.push({transform:'scaleX('+yaw.toFixed(4)+')',opacity:clamp((sideWidth-.22)*4.5,0,1)})
         tr.face.push({transform:'translateX('+(yaw*16).toFixed(2)+'%)',opacity:clamp((.47-sideWidth)*4,0,1)})
         tr.tail.push('scaleX('+(1-.16*kick*kick).toFixed(3)+') rotate('+(kick*7).toFixed(2)+'deg)')
         tr.fin.push('rotate('+(-8+13*Math.cos(a.phase*.71)).toFixed(1)+'deg) scaleX('+(.8+.16*kick).toFixed(2)+')')
       }
       elapsed+=dt;t+=dt
     }
     const time={duration:t*1000,fill:'forwards'}
     let clock
     for(const [i,a] of agents.entries()){
       const tr=tracks[i], el=a.node
       if(still||!el.animate){
         el.style.transform=tr.body[0]
         el.querySelector('.profile').style.transform=tr.side[0].transform
         continue
       }
       clock=el.animate({transform:tr.body},time)
       el.querySelector('.profile').animate(tr.side,time)
       el.querySelector('.face').animate(tr.face,time)
       el.querySelector('.tail').animate({transform:tr.tail},time)
       el.querySelector('.fin').animate({transform:tr.fin},time)
     }
     // The second nose-to-nose greeting completes one chase. Use the fish's
     // animation timeline so loading and the chase run concurrently.
     if(!chaseSeen){
       const complete=()=>{chaseSeen=true;reveal()}
       if(!clock)complete()
       else sport.animate([],1000*(greetings[1]??t)).onfinish=complete
     }
     // A little air between the two noses marks the moment the chase changes hands.
     if(clock)for(const meet of greetings){
       for(let i=0;i<3;i++){
         const ring=document.createElement('span')
         ring.className='greeting'
         sport.appendChild(ring)
         const drift=(i-1)*125
         const rising=ring.animate([
           {opacity:0,transform:'translate(-50%,0) scale(.25)'},
           {opacity:.88,transform:'translate(-50%,-115%) scale(.65)',offset:.2},
           {opacity:0,transform:'translate('+(drift-50)+'%,-920%) scale(1.15)'}
         ],{delay:meet*1000+150*i,duration:1150+i*55,easing:'ease-out'})
         rising.onfinish=rising.oncancel=()=>ring.remove()
       }
     }
     if(clock)clock.onfinish=()=>{
       if(!closed&&!failed&&reduced.matches===still){
         for(const el of pair)for(const a of el.getAnimations({subtree:true}))a.cancel()
         plan()
       }
     }
   }
   plan()
 }
 reduced.addEventListener?.('change',motion)
 motion()
})()
