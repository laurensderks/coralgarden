/* Water moving through Halodule. The seagrass itself never emits light.
   The passing crests pick out small groups of blades. The locations and
   enhanced encounter rate are illustrative. See Hansen & Reidenbach (2017)
   for flow within sparse and dense stands. */
window.nightMeadow=function(T,meadow,plankton,current,seed){
 const {smoothstep}=T.MathUtils,V=T.Vector3,tau=2*Math.PI
 let key=seed^0x59ad48
 const draw=()=>((key=Math.imul(key,1664525)+1013904223>>>0)/4294967296)
 // Visit each leaf when a crest crosses its tip, rather than testing
 // tens of thousands of blades each tick. One complete orbit corresponds
 // to the slow travelling bend in shoal-weed.js.
 const count=240,slots=Array.from({length:count},()=>[])
 for(const mesh of meadow.meshes){
   const a=mesh.instanceMatrix.array
   for(let i=0;i<mesh.count;i++){
     const k=i*16,x=a[k+12],y=a[k+13],h=a[k+10]
     const phase=5.7*x-4.2*y+2.12+.24*Math.sin(12*y-5*x)+.33*(draw()-.5)
     const edge=1-meadow.density(x,y)
     const leaf={a,k,x,y,h,edge,u:.82+.18*draw()}
     const slot=Math.floor(((phase/tau%1)+1)%1*count)
     slots[slot].push(leaf)
     if(draw()<.38)slots[(slot+count/2)%count].push(leaf)
   }
 }
 const p=new V(),v=new V(),water=new V()
 function cross(b,t,density){
   const {a,k,x,y,h,u,edge}=b
   // Small eddies break up the advancing front. On the sparse edges
   // water reaches further between the leaves than deep in a thick bed.
   const wave=.49+.29*Math.sin(5.8*y+3.3*x-1.16*t)+.22*Math.sin(11.7*x-4.1*y+.87*t)
   const surge=smoothstep(wave,.19,.84)
   if(surge<.035)return
   meadow.blade(a,k,t,u,p)
   current(p,water)
   meadow.blade(a,k,t-.012,u,v)
   v.sub(p).multiplyScalar(-1/.012).sub(water)
   const shear=smoothstep(v.length(),.039,.119)
   if(shear<.008)return
   // Carry the open-water patch field across the outer meadow, including
   // the incoming side beyond the periodic eight-metre survey.
   const abundance=plankton.concentration(p,Math.abs(p.x)>3)
   const filament=smoothstep(wave+.11*Math.sin(24*x+18*y-1.7*t),.48,.94)
   // In the eastern inlet the breaking edge of a shoal catches an
   // additional ribbon of cells. This deliberate accent follows the
   // surge across real shoots and leaves the sand between stands dark.
   const inlet=smoothstep(x,2.94,3.63)*(1-smoothstep(Math.abs(y),.22,.62))
   const ribbon=inlet*filament*(.42+.58*smoothstep(Math.sin(4.6*x-7.8*y+t*.57),-.7,.82))
   const rate=(.24+.84*abundance+.68*ribbon)*(.87+.86*edge)*surge*shear*(1+1.3*filament)
   // An occasional richer filament is an artistic emphasis on the tip
   // vortices. A dense patch increases the number of encounters, not power.
   const encounters=rate*(density===6?3.2:1)*(h/.105)
   for(let n=encounters;n>0;n--){
     if(n<1&&draw()>=n)break
     const spread=.007+.018*draw(),spin=draw()*tau
     const q=p.clone().addScaledVector(v,-.04-.15*draw())
     q.x+=spread*Math.cos(spin)
     q.y+=spread*Math.sin(spin)
     q.z+=spread*(2.1*draw()-.94)
     if(q.z<a[k+14]+.009)continue
     const impulse=v.clone().multiplyScalar(.11+.18*draw())
     impulse.z+=.026*(draw()-.22)
     plankton.leafFlash(q,impulse,.32+.55*draw()**1.32,.0037+.0041*draw(),draw)
   }
 }
 let previous=0
 return function step(t,density){
   meadow.advance(t)
   const next=Math.floor(t*1.74/tau*count)
   for(;previous<next;previous++){
     if(density)for(const b of slots[previous%count])cross(b,t,density)
   }
 }
}
