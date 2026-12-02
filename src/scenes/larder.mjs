// Artwork and door slots from the locked Direction G2 mockup.
const palette = {
  light:{wall:"#F4E6CA",wall2:"#EFDDBC",line:"#2E2218",wood:"#BC8A52",wood2:"#8F6436",paper:"#FFF8EA",glass:"#E2EDE7",teal:"#1F6E64",red:"#B83A28",amber:"#E0A33C",cream:"#F3E6C8",kraft:"#D6B583",copper:"#C27A3A",robot:"#DCE6E2",robot2:"#AFC3BC",screen:"#173B36",eye:"#BDF2E4",holly:"#2F6B45",floor:"#D8C29C",floor2:"#CAB088",sky1:"#AFC6D8",sky2:"#E8EEF0",moon:"#FFF7E0",roofs:"#8FA3B3",snow:"#FFFFFF",bulbW:"#FFF3C4",glow:"#FFD98A",glowOp:.45,dark:false},
  dark:{wall:"#2B2118",wall2:"#261D15",line:"#0C0804",wood:"#634528",wood2:"#45301B",paper:"#3C3024",glass:"#37443E",teal:"#2E8A7C",red:"#963223",amber:"#C08128",cream:"#4C3F2E",kraft:"#6A5236",copper:"#83502A",robot:"#8A9C96",robot2:"#66786F",screen:"#0E2522",eye:"#9FF5DF",holly:"#2A5A3B",floor:"#231A12",floor2:"#1D150E",sky1:"#07111B",sky2:"#1B2F44",moon:"#F3EBCF",roofs:"#1A2836",snow:"#C9D3DC",bulbW:"#FFF3C4",glow:"#FFC65A",glowOp:.8,dark:true}
};
const slots = [
  ["L1",46,150,76,76,"round",7],["L2",160,146,76,84,"rect",14],["L3",282,152,136,78,"rect",1],["L4",476,156,76,76,"round",19],
  ["L5",48,326,76,86,"rect",10],["L6",288,340,76,76,"round",4],["L7",412,338,150,80,"rect",22],
  ["L8",46,526,76,82,"rect",3],["L9",158,530,78,78,"rect",17],["L10",392,532,172,76,"rect",12],
  ["L11",50,662,180,76,"rect",20],["L12",478,664,80,76,"rect",9],
  ["R1",638,170,76,76,"round",5],["R2",747,146,76,96,"rect",16],["R3",850,172,76,76,"rect",2],
  ["R4",636,356,76,76,"round",11],["R5",752,358,116,80,"rect",23],["R6",910,350,76,86,"rect",8],["R7",1030,352,76,76,"round",18],
  ["R8",636,538,78,80,"rect",13],["R9",750,542,130,76,"rect",6],["R10",910,532,76,86,"rect",21],
  ["R11",646,664,168,76,"rect",15],["R13",866,664,84,76,"rect",24],["R12",1038,632,84,80,"rect",25]
];

function rng(seed){ let x=seed; return ()=>{ x=(x*16807)%2147483647; return (x-1)/2147483646; }; }

function sceneLarder(P,id){
 const L=P.line, S2=`stroke="${L}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`, S1=`stroke="${L}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
 const R=rng(23);
 let o=`<defs>
 <pattern id="${id}wp" width="36" height="36" patternUnits="userSpaceOnUse"><rect width="18" height="36" fill="${P.wall2}"/><circle cx="27" cy="9" r="2.2" fill="${P.teal}" opacity=".2"/><circle cx="27" cy="27" r="1.6" fill="${P.red}" opacity=".18"/></pattern>
 <pattern id="${id}grain" width="60" height="10" patternUnits="userSpaceOnUse"><path d="M0 5Q15 2 30 5T60 5" stroke="${L}" stroke-width=".9" opacity=".22" fill="none"/></pattern>
 <pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="${L}" stroke-width="1.1" opacity=".28"/></pattern>
 <pattern id="${id}tile" width="44" height="44" patternUnits="userSpaceOnUse"><rect width="44" height="44" fill="${P.floor}"/><rect width="22" height="22" fill="${P.floor2}"/><rect x="22" y="22" width="22" height="22" fill="${P.floor2}"/></pattern>
 <pattern id="${id}gin" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="${P.paper}"/><rect width="6" height="12" fill="${P.red}" opacity=".5"/><rect width="12" height="6" fill="${P.red}" opacity=".5"/></pattern>
 <radialGradient id="${id}glow"><stop offset="0" stop-color="${P.glow}" stop-opacity="${P.glowOp}"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>
 <radialGradient id="${id}vig" cx=".5" cy=".42" r=".78"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
 <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky1}"/><stop offset="1" stop-color="${P.sky2}"/></linearGradient>
 </defs>`;
 const holly=(x,y,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0C6 -10 16 -12 26 -8C20 -6 22 0 16 0C20 4 12 6 8 4C6 8 0 6 0 0Z" fill="${P.holly}" ${S1}/><path d="M0 0C-6 -10 -16 -12 -26 -8C-20 -6 -22 0 -16 0C-20 4 -12 6 -8 4C-6 8 0 6 0 0Z" fill="${P.holly}" ${S1}/><circle cx="-4" cy="-4" r="4" fill="${P.red}" ${S1}/><circle cx="4" cy="-5" r="4" fill="${P.red}" ${S1}/><circle cx="0" cy="2" r="4" fill="${P.red}" ${S1}/></g>`;
 const star=(x,y,r,f)=>{ let d=""; for(let i=0;i<10;i++){ const a=-Math.PI/2+i*Math.PI/5, rr=i%2?r*.45:r; d+=(i?"L":"M")+(x+Math.cos(a)*rr).toFixed(1)+" "+(y+Math.sin(a)*rr).toFixed(1); } return `<path d="${d}Z" fill="${f}" ${S1}/>`; };
 const gman=(x,y)=>`<g transform="translate(${x} ${y})"><path d="M-6 -18A8 8 0 1 1 6 -18L4 -11H13A4 4 0 0 1 13 -4H6L9 10A4 4 0 0 1 2 12L0 4L-2 12A4 4 0 0 1 -9 10L-6 -4H-13A4 4 0 0 1 -13 -11H-4Z" fill="${P.copper}" ${S1}/><circle cx="-3" cy="-21" r="1.4" fill="#FFFFFF"/><circle cx="3" cy="-21" r="1.4" fill="#FFFFFF"/><circle cx="0" cy="-6" r="1.5" fill="#FFFFFF"/><circle cx="0" cy="0" r="1.5" fill="#FFFFFF"/></g>`;
 // wall
 o+=`<rect width="1200" height="800" fill="${P.wall}"/><rect width="1200" height="746" fill="url(#${id}wp)"/>`;
 // window with a snowy street, valance, sill, candle
 o+=`<rect x="946" y="48" width="228" height="196" rx="6" fill="${P.wood}" ${S2}/><rect x="960" y="62" width="200" height="168" fill="url(#${id}sky)" ${S1}/>`;
 if(P.dark) for(let i=0;i<18;i++) o+=`<circle cx="${(966+R()*188).toFixed(1)}" cy="${(68+R()*70).toFixed(1)}" r="${(R()*1.2+.5).toFixed(2)}" fill="#F4EFD9"/>`;
 o+=`<circle cx="1122" cy="98" r="15" fill="${P.moon}" ${S1}/>`;
 o+=`<path d="M960 200L984 184V170H994V178L1012 166L1040 186L1066 170L1092 188L1112 176L1160 198V230H960Z" fill="${P.roofs}" ${S1}/><rect x="1006" y="190" width="7" height="9" fill="${P.amber}"/><rect x="1070" y="192" width="7" height="9" fill="${P.amber}"/><rect x="1124" y="197" width="7" height="9" fill="${P.amber}"/>`;
 o+=`<path d="M960 214C1010 204 1080 210 1160 202V230H960Z" fill="${P.snow}"/>`;
 for(let i=0;i<22;i++) o+=`<circle cx="${(964+R()*192).toFixed(1)}" cy="${(66+R()*140).toFixed(1)}" r="${(1+R()*1.6).toFixed(2)}" fill="${P.snow}" opacity=".9"/>`;
 o+=`<path d="M1060 62V230M960 146H1160" stroke="${P.wood}" stroke-width="7"/><rect x="960" y="62" width="200" height="168" fill="none" ${S1}/>`;
 let v="M938 38H1182V60"; for(let i=9;i>=0;i--){ const x0=938+(i+1)*24.4, x1=938+i*24.4; v+=`Q${(x0-12.2).toFixed(1)} 80 ${x1.toFixed(1)} 60`; }
 o+=`<path d="${v}Z" fill="url(#${id}gin)" ${S1}/>`;
 o+=`<rect x="936" y="242" width="248" height="12" rx="2" fill="${P.wood}" ${S2}/>`;
 o+=`<path d="M996 242L1008 214L1020 242Z" fill="${P.holly}" ${S1}/><path d="M1000 230L1008 206L1016 230Z" fill="${P.holly}" ${S1}/>`+star(1008,204,6,P.amber);
 if(P.dark) o+=`<circle cx="1146" cy="204" r="40" fill="url(#${id}glow)"/>`;
 o+=`<rect x="1140" y="214" width="12" height="28" fill="${P.paper}" ${S1}/><path d="M1146 214V208" ${S1}/><path d="M1146 194Q1153 203 1146 208Q1139 203 1146 194Z" fill="${P.amber}" ${S1}/>`;
 o+=holly(1062,250,.8);
 // hanging sign "SNACK TIME"
 o+=`<path d="M72 12V50M228 12V50" ${S1}/><rect x="50" y="48" width="200" height="44" rx="10" fill="${P.wood}" ${S2}/><rect x="50" y="48" width="200" height="44" rx="10" fill="url(#${id}grain)"/><text x="150" y="80" text-anchor="middle" font-family="'Baloo 2', sans-serif" font-weight="800" font-size="25" letter-spacing="1.5" fill="${P.dark?'#F6E7C8':P.line}">SNACK TIME</text>`;
 // shelves (top surface y): items stand on them
 const planks=[[16,584,236],[16,584,426],[16,584,616],[616,940,256],[616,1184,446],[616,1004,626]];
 const shelf=(x1,x2,y)=>{ let t=`<rect x="${x1}" y="${y+14}" width="${x2-x1}" height="18" fill="#000" opacity=".08"/>`;
   const br=[x1+34,x2-64]; if(x2-x1>420) br.push((x1+x2)/2-15);
   for(const bx of br) t+=`<path d="M${bx} ${y+14}V${y+50}L${bx+30} ${y+14}" fill="none" stroke="${P.wood2}" stroke-width="7" stroke-linejoin="round"/><path d="M${bx-3.5} ${y+14}V${y+53}L${bx+34} ${y+14}" fill="none" ${S1}/>`;
   t+=`<rect x="${x1}" y="${y}" width="${x2-x1}" height="14" fill="${P.wood}" ${S2}/><rect x="${x1}" y="${y}" width="${x2-x1}" height="14" fill="url(#${id}grain)"/>`;
   let lace=`M${x1} ${y+14}`; for(let x=x1;x<x2;x+=16){ lace+=`Q${x+8} ${y+27} ${Math.min(x+16,x2)} ${y+14}`; }
   t+=`<path d="${lace}Z" fill="${P.paper}" ${S1}/>`; for(let x=x1+8;x<x2;x+=16) t+=`<circle cx="${x}" cy="${y+18}" r="1.6" fill="${P.red}"/>`;
   return t; };
 for(const [a,b,y] of planks) o+=shelf(a,b,y);
 // skirting + floor
 o+=`<rect x="0" y="732" width="1200" height="14" fill="${P.wood2}" ${S1}/><rect x="0" y="746" width="1200" height="54" fill="url(#${id}tile)"/><path d="M0 746H1200" ${S2}/>`;
 const baseY=(x,yb)=>{ let best=746; for(const [a,b,y] of planks){ if(x>=a&&x<=b&&y>=yb-2&&y<best) best=y; } return best; };
 // containers behind the doors
 const jar=(x,y,w,h,yb,lid,fill)=>{ const bx=x-12,bw=w+24,top=y-28; const lf=lid==="gin"?`url(#${id}gin)`:lid;
  let t=`<rect x="${bx}" y="${top+12}" width="${bw}" height="${yb-top-12}" rx="18" fill="${P.glass}" ${S2}/>`;
  t+=`<rect x="${bx+6}" y="${(top+(yb-top)*.42).toFixed(1)}" width="${bw-12}" height="${((yb-top)*.58-6).toFixed(1)}" rx="12" fill="${fill}" opacity=".9"/>`;
  for(let i=0;i<5;i++) t+=`<circle cx="${(bx+14+R()*(bw-28)).toFixed(1)}" cy="${(top+(yb-top)*.5+R()*((yb-top)*.4)).toFixed(1)}" r="3" fill="${P.paper}" opacity=".7"/>`;
  t+=`<path d="M${bx+10} ${top+28}V${yb-14}" stroke="#FFFFFF" stroke-width="4" stroke-linecap="round" opacity="${P.dark?.2:.75}"/>`;
  t+=`<rect x="${bx+12}" y="${top+2}" width="${bw-24}" height="14" fill="${P.glass}" ${S1}/>`;
  t+= lid==="gin" ? `<path d="M${bx+2} ${top+8}Q${bx+bw/2} ${top-26} ${bx+bw-2} ${top+8}L${bx+bw-10} ${top+14}H${bx+10}Z" fill="${lf}" ${S2}/><path d="M${bx+10} ${top+8}H${bx+bw-10}" stroke="${P.red}" stroke-width="3"/>`
                  : `<rect x="${bx+6}" y="${top-10}" width="${bw-12}" height="16" rx="4" fill="${lf}" ${S2}/>`;
  return t; };
 const tin=(x,y,w,h,yb,col,band)=>{ const bx=x-8,bw=w+16,top=y-16;
  let t=`<rect x="${bx}" y="${top+8}" width="${bw}" height="${yb-top-8}" rx="4" fill="${col}" ${S2}/><rect x="${bx-3}" y="${top}" width="${bw+6}" height="13" rx="3" fill="${col}" ${S2}/>`;
  t+=`<path d="M${bx} ${yb-6}H${bx+bw}" stroke="${band}" stroke-width="4"/><path d="M${bx} ${yb-9}H${bx+bw}" ${S1}/>`;
  for(let i=0;i<Math.floor(bw/14);i++) t+=`<circle cx="${bx+9+i*14}" cy="${top+6.5}" r="1.8" fill="${band}"/>`;
  return t; };
 const box=(x,y,w,h,yb,col,rib)=>{ const bx=x-8,bw=w+16,top=y-14,cx=bx+bw/2;
  return `<rect x="${bx}" y="${top}" width="${bw}" height="${yb-top}" rx="3" fill="${col}" ${S2}/><path d="M${bx} ${top+8}H${bx+bw}" ${S1}/><rect x="${cx-6}" y="${top}" width="12" height="${yb-top}" fill="${rib}" ${S1}/>`+
   `<path d="M${cx} ${top}C${cx-28} ${top-24} ${cx-32} ${top+4} ${cx} ${top}C${cx+28} ${top-24} ${cx+32} ${top+4} ${cx} ${top}Z" fill="${rib}" ${S1}/><path d="M${cx-1} ${top}L${cx-12} ${top+16}M${cx+1} ${top}L${cx+12} ${top+16}" stroke="${rib}" stroke-width="5" stroke-linecap="round"/>`; };
 const bin=(x,y,w,h,yb)=>{ const bx=x-20,bw=w+40,top=y-30;
  return `<path d="M${bx} ${yb}V${top+30}Q${bx} ${top} ${bx+30} ${top}H${bx+bw-30}Q${bx+bw} ${top} ${bx+bw} ${top+30}V${yb}Z" fill="${P.teal}" ${S2}/><path d="M${bx+24} ${top+13}H${bx+bw-24}" ${S1}/><rect x="${bx+bw/2-16}" y="${top+4}" width="32" height="7" rx="3.5" fill="${P.paper}" ${S1}/>`; };
 const crate=(x,y,w,h,yb)=>{ const bx=x-16,bw=w+32,top=y-12; let t="";
  for(let i=0;i<7;i++){ const ax=bx+18+i*((bw-36)/6); t+=`<circle cx="${ax.toFixed(1)}" cy="${top-6-(i%2)*6}" r="12" fill="${i%3===2?P.amber:P.red}" ${S1}/><path d="M${ax.toFixed(1)} ${top-18-(i%2)*6}v-6" ${S1}/>`; }
  t+=`<rect x="${bx}" y="${top}" width="${bw}" height="${yb-top}" fill="${P.kraft}" ${S2}/>`; for(let k=1;k<4;k++) t+=`<path d="M${bx} ${(top+k*(yb-top)/4).toFixed(1)}H${bx+bw}" ${S1}/>`;
  return t+`<path d="M${bx+8} ${top}V${yb}M${bx+bw-8} ${top}V${yb}" ${S1}/>`; };
 const barrel=(x,y,w,h,yb)=>{ const bx=x-12,bw=w+24,top=y-16;
  return `<path d="M${bx+6} ${top}H${bx+bw-6}Q${bx+bw+6} ${(top+yb)/2} ${bx+bw-6} ${yb}H${bx+6}Q${bx-6} ${(top+yb)/2} ${bx+6} ${top}Z" fill="${P.copper}" ${S2}/><path d="M${bx+1} ${top+14}H${bx+bw-1}M${bx+1} ${yb-14}H${bx+bw-1}" stroke="${L}" stroke-width="3"/><ellipse cx="${bx+bw/2}" cy="${top}" rx="${bw/2-6}" ry="6" fill="${P.kraft}" ${S1}/>`; };
 const LOOK={L1:["jar","gin",P.kraft],L2:["tin",P.red,P.paper],L3:["box",P.kraft,P.red],L4:["jar",P.red,P.red],L5:["jar",P.copper,P.amber],L6:["tin",P.teal,P.paper],L7:["box",P.cream,P.teal],L8:["jar",P.teal,P.kraft],L9:["tin",P.teal,P.amber],L10:["box",P.red,P.amber],L11:["bin"],L12:["sack"],
  R1:["jar",P.red,P.kraft],R2:["box",P.teal,P.red],R3:["tin",P.cream,P.red],R4:["jar","gin",P.amber],R5:["tin",P.red,P.paper],R6:["jar",P.teal,P.red],R7:["jar",P.copper,P.kraft],R8:["tin",P.teal,P.paper],R9:["box",P.kraft,P.teal],R10:["jar","gin",P.teal],R11:["crate"],R13:["barrel"]};
 for(const sl of slots){ const [sid,x,y,w,h]=sl; const lk=LOOK[sid]; if(!lk) continue; const yb=baseY(x+w/2,y+h);
  if(lk[0]==="jar") o+=jar(x,y,w,h,yb,lk[1],lk[2]); else if(lk[0]==="tin") o+=tin(x,y,w,h,yb,lk[1],lk[2]); else if(lk[0]==="box") o+=box(x,y,w,h,yb,lk[1],lk[2]);
  else if(lk[0]==="bin") o+=bin(x,y,w,h,yb); else if(lk[0]==="crate") o+=crate(x,y,w,h,yb); else if(lk[0]==="barrel") o+=barrel(x,y,w,h,yb);
  else if(lk[0]==="sack") o+=`<path d="M${x-14} ${yb}L${x-8} ${y-6}Q${x-4} ${y-22} ${x+10} ${y-16}Q${x+w/2} ${y-28} ${x+w-10} ${y-16}Q${x+w+4} ${y-22} ${x+w+8} ${y-6}L${x+w+14} ${yb}Z" fill="${P.cream}" ${S2}/><path d="M${x+10} ${y-16}Q${x+w/2} ${y-6} ${x+w-10} ${y-16}" fill="none" ${S1}/>`; }
 // shelf decor: bottle, gingerbread house, sausages, herbs, honey bottles, holly
 o+=`<path d="M440 236V198Q440 190 446 188V172H454V188Q460 190 460 198V236Z" fill="${P.holly}" ${S1}/><rect x="442" y="206" width="16" height="14" fill="${P.paper}" ${S1}/><rect x="445" y="166" width="10" height="7" fill="${P.red}" ${S1}/>`;
 o+=`<rect x="272" y="572" width="78" height="44" fill="${P.copper}" ${S2}/><path d="M262 578L311 536L360 578Z" fill="${P.copper}" ${S2}/><path d="M266 576L311 539L356 576" fill="none" stroke="#FFFFFF" stroke-width="5" stroke-dasharray="1 7" stroke-linecap="round"/><rect x="303" y="592" width="16" height="24" rx="7" fill="${P.wood2}" ${S1}/><rect x="281" y="584" width="14" height="12" fill="${P.amber}" ${S1}/><rect x="327" y="584" width="14" height="12" fill="${P.amber}" ${S1}/>`;
 o+=`<path d="M292 266H404" ${S1}/>`; for(let i=0;i<5;i++){ const sx=300+i*24; o+=`<path d="M${sx} 266Q${sx-8} 290 ${sx+2} ${306-(i%2)*6}Q${sx+12} ${296-(i%2)*6} ${sx+8} 266Z" fill="${P.copper}" ${S1}/>`; }
 o+=`<path d="M760 286H846" ${S1}/>`; for(let i=0;i<4;i++){ const sx=766+i*24; o+=`<path d="M${sx} 286Q${sx-8} 310 ${sx+2} ${328-(i%2)*6}Q${sx+12} ${318-(i%2)*6} ${sx+8} 286Z" fill="${P.red}" ${S1}/>`; }
 for(const hx of [652,690]) o+=`<path d="M${hx} 474V486" ${S1}/><path d="M${hx} 486L${hx-12} 516M${hx} 486L${hx} 520M${hx} 486L${hx+12} 516" stroke="${P.holly}" stroke-width="4" stroke-linecap="round"/><path d="M${hx-4} 484H${hx+4}" stroke="${P.red}" stroke-width="4"/>`;
 o+=`<path d="M1132 446V404Q1132 396 1138 394V382H1146V394Q1152 396 1152 404V446Z" fill="${P.amber}" ${S1}/><path d="M1160 446V412Q1160 406 1165 404V394H1171V404Q1176 406 1176 412V446Z" fill="${P.red}" ${S1}/>`;
 for(const [hx,hy] of [[576,243],[30,433],[576,623],[630,263],[1170,453],[990,633]]) o+=holly(hx,hy,.75);
 // flour sack (Czech MOUKA), small tree on the floor is replaced by the barrel; tree sits on the sill

 // robots
 const robot=(q)=>{ const {x,y,w,h,hat,sit}=q; const hw=w*.82, hh=q.hh||Math.max(46,h*.6), hx=x+(w-hw)/2, hy=y-hh-8, cx=x+w/2; let g="";
  if(!hat&&!q.noAnt){ g+=`<path d="M${cx} ${hy}V${hy-18}" ${S2}/>`; if(P.dark) g+=`<circle cx="${cx}" cy="${hy-22}" r="26" fill="url(#${id}glow)"/>`; g+=`<circle cx="${cx}" cy="${hy-22}" r="6" fill="${P.amber}" ${S1}/>`; }
  for(const a of (q.arms||[])) g+=`<path d="${a}" fill="none" stroke="${L}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${a}" fill="none" stroke="${P.robot2}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  if(sit){ for(const lx of [x+w*.3,x+w*.7]) g+=`<path d="M${lx} ${y+h-6}V${y+h+38}" stroke="${L}" stroke-width="10" stroke-linecap="round"/><path d="M${lx} ${y+h-6}V${y+h+38}" stroke="${P.robot2}" stroke-width="6" stroke-linecap="round"/><rect x="${lx-9}" y="${y+h+34}" width="18" height="10" rx="5" fill="${P.teal}" ${S1}/>`; }
  else for(const wx of [x+w*.25,x+w*.75]) g+=`<circle cx="${wx}" cy="${y+h+7}" r="9" fill="${P.teal}" ${S2}/><circle cx="${wx}" cy="${y+h+7}" r="3" fill="${P.robot}"/>`;
  g+=`<rect x="${cx-10}" y="${y-12}" width="20" height="14" fill="${P.robot2}" ${S1}/>`;
  g+=`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(18,h*.25)}" fill="${P.robot}" ${S2}/><rect x="${x+w-15}" y="${y+8}" width="8" height="${h-16}" rx="4" fill="url(#${id}h)"/>`;
  g+=`<circle cx="${x+10}" cy="${y+10}" r="2.4" fill="${L}"/><circle cx="${x+w-10}" cy="${y+10}" r="2.4" fill="${L}"/>`;
  g+=`<rect x="${hx}" y="${hy}" width="${hw}" height="${hh}" rx="${hh*.36}" fill="${P.robot}" ${S2}/><circle cx="${hx-3}" cy="${hy+hh/2}" r="6" fill="${P.teal}" ${S1}/><circle cx="${hx+hw+3}" cy="${hy+hh/2}" r="6" fill="${P.teal}" ${S1}/>`;
  g+=`<rect x="${hx+7}" y="${hy+7}" width="${hw-14}" height="${hh-14}" rx="${(hh-14)*.4}" fill="${P.screen}" ${S1}/>`;
  const ey=hy+hh*.46, er=Math.max(4,hh*.11);
  for(const dx of [-.19,.19]) g+=`<circle cx="${cx+hw*dx}" cy="${ey}" r="${er}" fill="${P.eye}"/><circle cx="${cx+hw*dx+er*.35}" cy="${ey-er*.35}" r="${er*.35}" fill="#FFFFFF"/>`;
  g+=`<path d="M${cx-hw*.1} ${ey+er*1.6}Q${cx} ${ey+er*2.7} ${cx+hw*.1} ${ey+er*1.6}" fill="none" stroke="${P.eye}" stroke-width="2.6" stroke-linecap="round"/>`;
  g+=`<ellipse cx="${cx-hw*.3}" cy="${ey+er*1.5}" rx="${er*.8}" ry="${er*.5}" fill="${P.amber}" opacity=".6"/><ellipse cx="${cx+hw*.3}" cy="${ey+er*1.5}" rx="${er*.8}" ry="${er*.5}" fill="${P.amber}" opacity=".6"/>`;
  if(hat) g+=`<path d="M${hx+2} ${hy+12}C${hx+8} ${hy-26} ${hx+hw-6} ${hy-34} ${hx+hw+20} ${hy-6}L${hx+hw-2} ${hy+12}Z" fill="${P.red}" ${S2}/><rect x="${hx-4}" y="${hy+2}" width="${hw+8}" height="14" rx="7" fill="${P.paper}" ${S2}/><circle cx="${hx+hw+20}" cy="${hy-6}" r="8" fill="${P.paper}" ${S2}/>`;
  return g; };
 // sitting robot with a candy cane (middle shelf, left)
 o+=robot({x:166,y:380,w:72,h:46,sit:true,hat:true,arms:["M170 396L150 412","M234 396L252 384"]});
 o+=`<path d="M256 408V360Q256 348 265 348Q274 348 274 357" fill="none" stroke="${L}" stroke-width="9" stroke-linecap="round"/><path d="M256 408V360Q256 348 265 348Q274 348 274 357" fill="none" stroke="${P.paper}" stroke-width="5.5" stroke-linecap="round"/><path d="M256 408V360Q256 348 265 348Q274 348 274 357" fill="none" stroke="${P.red}" stroke-width="5.5" stroke-dasharray="4 5"/>`;
 // Santa-hat robot with a gingerbread man (floor, left); its chest is door L12
 o+=robot({x:290,y:690,w:100,h:46,hh:40,noAnt:true,arms:["M294 704L272 724","M386 702L420 690L432 668"]})+gman(438,664);
 // tall robot helping itself from the cookie jar (floor, right); its chest is the last door
 o+=robot({x:1016,y:616,w:128,h:110,arms:["M1024 640L1006 572L1034 488","M1140 642L1168 690L1172 716"]});
 o+=`<circle cx="1038" cy="480" r="11" fill="${P.kraft}" ${S1}/><circle cx="1034" cy="477" r="1.8" fill="${L}"/><circle cx="1042" cy="483" r="1.8" fill="${L}"/>`;
 // little drone robot carrying a paper star
 o+=`<path d="M880 98V118" stroke="${L}" stroke-width="1.4"/>`+star(880,130,13,P.amber)+`<ellipse cx="880" cy="78" rx="24" ry="20" fill="${P.robot}" ${S2}/><rect x="864" y="70" width="32" height="16" rx="8" fill="${P.screen}" ${S1}/><circle cx="873" cy="78" r="3.5" fill="${P.eye}"/><circle cx="887" cy="78" r="3.5" fill="${P.eye}"/><path d="M880 58V50" ${S2}/><ellipse cx="880" cy="47" rx="26" ry="4" fill="${P.robot2}" ${S1}/>`;
 // night: darken the corners, then the fairy lights glow
 if(P.dark) o+=`<rect width="1200" height="800" fill="url(#${id}vig)"/>`;
 let wire="M0 14"; const bulbs=[];
 for(let i=0;i<4;i++){ const x0=i*300,x1=x0+300,cq=x0+150,cy=72; wire+=`Q${cq} ${cy} ${x1} 14`; for(const tt of [.12,.3,.5,.7,.88]){ bulbs.push([(1-tt)*(1-tt)*x0+2*(1-tt)*tt*cq+tt*tt*x1,(1-tt)*(1-tt)*14+2*(1-tt)*tt*cy+tt*tt*14]); } }
 o+=`<rect x="0" y="0" width="1200" height="12" fill="${P.wood2}" ${S1}/><path d="${wire}" fill="none" stroke="${L}" stroke-width="1.6"/>`;
 const bc=[P.amber,P.teal,P.red,P.bulbW];
 bulbs.forEach(([bx,by],i)=>{ const c=bc[i%4]; if(P.dark) o+=`<circle cx="${bx.toFixed(1)}" cy="${(by+10).toFixed(1)}" r="46" fill="url(#${id}glow)"/>`; o+=`<rect x="${(bx-3).toFixed(1)}" y="${(by-1).toFixed(1)}" width="6" height="5" fill="${L}"/><ellipse cx="${bx.toFixed(1)}" cy="${(by+10).toFixed(1)}" rx="5" ry="7" fill="${c}" ${S1}/>`; });
 return o;
}

export default { slots, draw: (theme, id) => sceneLarder(palette[theme], id) };
