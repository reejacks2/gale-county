// A robot plays whole floors: finds the key, the boss and the toy, barking and swapping as it goes
import fs from 'fs';const e=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(new URL('../game.wasm',import.meta.url))),{}).exports;e.__wasm_call_ctors?.();
const wrap=a=>{while(a>Math.PI)a-=2*Math.PI;while(a<-Math.PI)a+=2*Math.PI;return a},R=[[],[],[]];
for(let s=1;s<=(+process.argv[2]||12);s++)for(let l=0;l<3;l++){
 const h=e.vd_open(1,0,0,s*104729);e.vd_warp(h,l,0,0,0);const P=i=>e.vd_peek(h,i),n=P(13);let t=0,naps=0,sw=0,pen=0,low=100;
 for(;t<900&&P(0)!==4;t+=1/60){
  if(P(0)===5){naps++;e.vd_tick(h,1/60,390,760,512);e.vd_tick(h,1/60,390,760,0);continue}
  const x=P(1),y=P(2),a=P(5),who=P(4);low=Math.min(low,P(3));let k=0,foe=null,fd=99;
  for(const q of[1,2,3,4])for(let i=0;i<30;i++){const fx=e.vd_thing(h,q,i,0);if(fx<0)break;if(e.vd_thing(h,q,i,2)===4)continue;const fy=e.vd_thing(h,q,i,1),d=Math.hypot(fx-x,fy-y);if(d<fd&&d<7&&e.vd_thing(h,q,i,3)){fd=d;foe=[fx,fy,q]}}
  let look=0;
  if(foe){const da=wrap(Math.atan2(foe[1]-y,foe[0]-x)-a);look=Math.max(-.09,Math.min(.09,da));
   const want=fd<1.5||P(15)<12?0:1;if(want!==who&&t-sw>1.2){k|=128;sw=t}
   if(Math.abs(da)<.2)k|=64;if(who===0&&fd>1.1)k|=1;else if(who===1)k|=Math.sin(t*2.1)>0?4:8;
  }else{
   const tg=P(8)?(e.vd_thing(h,26,0,0)>0?26:4):23,tx=Math.floor(e.vd_thing(h,tg,0,0)),ty=Math.floor(e.vd_thing(h,tg,0,1));
   const D=new Map([[ty*n+tx,0]]),q=[ty*n+tx],me=Math.floor(y)*n+Math.floor(x);while(q.length&&!D.has(me)){const c=q.shift();for(const d of[1,-1,n,-n]){const v=e.vd_cell(h,(c+d)%n,Math.floor((c+d)/n));if((v===0||v===5||v===6)&&!D.has(c+d)){D.set(c+d,D.get(c)+1);q.push(c+d)}}}
   let g=me;for(const d of[1,-1,n,-n])if(D.has(me+d)&&D.get(me+d)<D.get(me))g=me+d;
   const gx=g===me?e.vd_thing(h,tg,0,0):g%n+.5,gy=g===me?e.vd_thing(h,tg,0,1):Math.floor(g/n)+.5,da=wrap(Math.atan2(gy-y,gx-x)-a);look=Math.max(-.12,Math.min(.12,da));if(Math.abs(da)<.5)k|=1;
  }
  e.vd_look(h,look);pen=Math.max(pen,e.vd_tick(h,1/60,390,760,k));
 }
 R[l].push({won:P(0)===4,t:Math.round(t),naps,low:Math.round(low),u:P(11)+'/'+P(12)});
}
R.forEach((r,i)=>console.log('floor',i+1,'won',r.filter(x=>x.won).length+'/'+r.length,'| seconds',r.map(x=>x.t).join(' '),'| naps',r.map(x=>x.naps).join(' '),'| lowest health',r.map(x=>x.low).join(' '),'| union',r.map(x=>x.u).join(' ')));
