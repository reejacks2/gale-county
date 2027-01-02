import fs from 'fs';const e=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync('game.wasm')),{}).exports;e.__wasm_call_ctors?.();
let bad=0,mn=[99,99,99],mc=[9999,9999,9999],mx=[0,0,0];
for(let s=1;s<=400;s++){const h=e.vd_open(1,0,0,s*7919);for(let l=0;l<3;l++){e.vd_warp(h,l,0,0,0);const n=e.vd_peek(h,13),seen=new Map([[n+1,0]]),q=[n+1];
 while(q.length){const c=q.shift();for(const d of[1,-1,n,-n]){const v=e.vd_cell(h,(c+d)%n,Math.floor((c+d)/n));if((v===0||v===5||v===6)&&!seen.has(c+d)){seen.set(c+d,seen.get(c)+1);q.push(c+d)}}}
 const at=k=>Math.floor(e.vd_thing(h,k,0,1))*n+Math.floor(e.vd_thing(h,k,0,0));const kd=seen.get(at(23)),bd=seen.get(at(4));
 const st=e.vd_peek(h,12);mn[l]=Math.min(mn[l],st);mc[l]=Math.min(mc[l],seen.size);mx[l]=Math.max(mx[l],kd|0);
 if(!(kd>8)||!(bd>0)||seen.size<n*n*.3){if(bad++<4)console.log('bad',s,l,'key',kd,'boss',bd,'cells',seen.size,[...Array(n)].map((_,y)=>[...Array(n)].map((_,x)=>'.#PSRDLc'[e.vd_cell(h,x,y)]).join('')).join('\n'))}}}
console.log('bad',bad,'min staff',mn,'min cells',mc,'max key distance',mx)
