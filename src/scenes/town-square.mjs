// Artwork and door slots from the locked Direction G2 mockup.
const palette = {
  light:{sky1:"#C3D4DF",sky2:"#EEF0EA",moon:"#FBF6E6",moonGlow:"#FFFFFF",hillFar:"#BACAD3",hillNear:"#A9BCC7",castle:"#9CB0BC",castleLine:"#7C909C",line:"#24313D",stone:"#DDD4C2",stone2:"#CDBFA3",spire:"#52646E",gold:"#C9972E",roof:"#B0502E",snow:"#FCFCF8",snowShade:"#D6E0E7",glass:"#A3B8C6",lit:"#F3CF77",litOn:.35,
   hA:"#EAD9B2",hB:"#BFCBA6",hC:"#DDB46A",hD:"#AFC2CF",hE:"#F0E6CF",hF:"#D3BE8C",frame:"#C9B48A",spruce:"#2F6150",spruce2:"#24503F",trunk:"#6B4A2E",st1:"#B0502E",st2:"#F3E9D4",ground:"#F3F5F1",glow:"#FFE7A6",glowOp:.55,flake:"#FFFFFF",flakeLine:"#9DB2C1",dark:false},
  dark:{sky1:"#09131E",sky2:"#1C3146",moon:"#F3EBCF",moonGlow:"#F3EBCF",hillFar:"#18293A",hillNear:"#132231",castle:"#1F3346",castleLine:"#2E4A62",line:"#050A10",stone:"#4A4840",stone2:"#3A3832",spire:"#1F2930",gold:"#E3B04B",roof:"#5B2B1A",snow:"#CBD5DE",snowShade:"#8D9CAA",glass:"#22313E",lit:"#F2C062",litOn:.8,
   hA:"#4F4A3D",hB:"#3E4A3A",hC:"#5B4B2D",hD:"#33434F",hE:"#4E4A42",hF:"#4F4636",frame:"#3A3226",spruce:"#1B3A2F",spruce2:"#142C23",trunk:"#3A2A1C",st1:"#6A2E1B",st2:"#C8BDA7",ground:"#BAC5CE",glow:"#F5C462",glowOp:.6,flake:"#E8EEF3",flakeLine:"#E8EEF3",dark:true}
};
const slots = [
  ["A1",28,214,76,72,"rect",9],["A2",26,330,80,96,"rect",17],["A3",24,590,84,100,"arch",4],
  ["B1",493,214,76,72,"rect",14],["B2",491,330,80,96,"rect",1],["B3",489,590,84,100,"arch",21],
  ["clock",152,186,76,76,"round",7],["belfry",372,186,76,84,"arch",19],["lanL",152,300,76,116,"arch",2],["lanR",372,300,76,116,"arch",11],
  ["rose",258,358,84,84,"round",6],["towerL",152,452,76,76,"arch",24],["portal",256,536,88,154,"arch",25],
  ["C1",636,316,76,76,"rect",13],["C2",634,432,80,92,"rect",5],["C3",632,590,84,100,"arch",16],
  ["D1",781,206,76,76,"round",20],["D2",779,330,80,96,"rect",8],["E1",931,216,76,76,"rect",3],["E2",929,330,80,96,"rect",22],
  ["F1",1087,224,76,76,"rect",10],["F2",1085,336,80,96,"rect",18],["F4",1066,612,118,84,"rect",15],
  ["T1",862,562,76,76,"round",12],["M1",1072,52,76,76,"round",23]
];

function rng(seed){ let x=seed; return ()=>{ x=(x*16807)%2147483647; return (x-1)/2147483646; }; }

function sceneSongs(P,id){
 const L=P.line, S2=`stroke="${L}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`, S1=`stroke="${L}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
 const R=rng(7);
 let o=`<defs>
 <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky1}"/><stop offset=".8" stop-color="${P.sky2}"/></linearGradient>
 <radialGradient id="${id}glow"><stop offset="0" stop-color="${P.glow}" stop-opacity="${P.glowOp}"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>
 <radialGradient id="${id}moon"><stop offset="0" stop-color="${P.moonGlow}" stop-opacity=".55"/><stop offset="1" stop-color="${P.moonGlow}" stop-opacity="0"/></radialGradient>
 <pattern id="${id}h" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="6" stroke="${L}" stroke-width="1.2" opacity=".32"/></pattern>
 <pattern id="${id}dia" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M11 3L19 11L11 19L3 11Z" fill="none" stroke="${L}" stroke-width="1" opacity=".22"/></pattern>
 <pattern id="${id}rust" width="28" height="14" patternUnits="userSpaceOnUse"><path d="M0 .5H28M0 7.5H28M14 .5V7.5M0 7.5V14M28 7.5V14" stroke="${L}" stroke-width="1" opacity=".2" fill="none"/></pattern>
 <pattern id="${id}slate" width="12" height="10" patternUnits="userSpaceOnUse"><path d="M0 10Q3 6 6 10Q9 6 12 10" stroke="${L}" stroke-width="1" opacity=".35" fill="none"/></pattern>
 </defs>`;
 o+=`<rect width="1200" height="800" fill="url(#${id}sky)"/>`;
 if(P.dark){ for(let i=0;i<90;i++){ const x=R()*1200,y=R()*330,r=R()*1.4+.5; o+=`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="#F4EFD9" ${i%5==0?'class="twinkle" style="animation-delay:'+(R()*3).toFixed(2)+'s"':''} opacity="${(.5+R()*.5).toFixed(2)}"/>`; } }
 // moon
 o+=`<circle cx="1110" cy="90" r="110" fill="url(#${id}moon)"/><circle cx="1110" cy="90" r="46" fill="${P.moon}" ${S1}/>`;
 // far hills + pine woods on crags + castle
 o+=`<path d="M0 372 C110 340 210 352 320 330 C420 310 520 336 600 306 C650 288 690 254 750 262 C830 274 900 320 1000 312 C1080 306 1140 328 1200 318 V800 H0Z" fill="${P.hillFar}"/>`;
 let pines=""; for(let i=0;i<46;i++){ const x=560+i*5.5+R()*6; if(x>1200) break; const base=x<750? 306-(x-560)*.24 : 262+(x-750)*.18; const hgt=14+R()*14; pines+=`M${(x-5).toFixed(1)} ${(base+6).toFixed(1)}L${x.toFixed(1)} ${(base-hgt).toFixed(1)}L${(x+5).toFixed(1)} ${(base+6).toFixed(1)}Z`; }
 o+=`<path d="${pines}" fill="${P.hillNear}"/>`;
 o+=`<g fill="${P.castle}" stroke="${P.castleLine}" stroke-width="1.4" stroke-linejoin="round"><path d="M646 262V236H658V230H664V236H676V230H682V236H700V262Z"/><rect x="686" y="196" width="22" height="66"/><path d="M682 196L697 168L712 196Z"/><rect x="718" y="214" width="16" height="48"/><path d="M714 214L726 196L738 214Z"/></g>`;
 if(P.dark) o+=`<rect x="694" y="210" width="5" height="8" fill="${P.lit}"/><rect x="723" y="226" width="4" height="7" fill="${P.lit}"/>`;
 o+=`<path d="M560 330 C620 320 660 300 700 294 C760 292 820 318 900 330 L900 800 L560 800Z" fill="${P.hillNear}" opacity=".55"/>`;

 // ---------- church ----------
 const ch=`fill="${P.stone}" ${S2}`;
 o+=`<path d="M238 690V330L300 250L362 330V690Z" ${ch}/><path d="M238 330L300 250L362 330" fill="none" stroke="${P.snow}" stroke-width="6" stroke-linecap="round" transform="translate(0,-4)"/><path d="M238 330L300 250L362 330" fill="none" ${S1}/>`;
 for(const tx of [142,362]){
  o+=`<rect x="${tx}" y="168" width="96" height="522" fill="${P.stone2}" ${S2}/>`;
  o+=`<rect x="${tx+80}" y="170" width="14" height="518" fill="url(#${id}h)"/>`;
  o+=`<path d="M${tx-4} 168H${tx+100}V180H${tx-4}Z" fill="${P.stone}" ${S1}/>`;
  o+=`<path d="M${tx-4} 166H${tx+100}" stroke="${P.snow}" stroke-width="5" stroke-linecap="round"/>`;
  // main spire + corner turrets
  o+=`<path d="M${tx+14} 166L${tx+48} 34L${tx+82} 166Z" fill="${P.spire}" ${S2}/><path d="M${tx+14} 166L${tx+48} 34L${tx+82} 166Z" fill="url(#${id}slate)"/>`;
  o+=`<path d="M${tx+48} 34L${tx+82} 166" stroke="${P.snow}" stroke-width="3" opacity=".7"/>`;
  for(const cx of [tx+4,tx+92]){ o+=`<path d="M${cx-9} 166L${cx} 108L${cx+9} 166Z" fill="${P.spire}" ${S1}/><circle cx="${cx}" cy="105" r="3.5" fill="${P.gold}" ${S1}/>`; }
  o+=`<circle cx="${tx+48}" cy="30" r="5" fill="${P.gold}" ${S1}/><path d="M${tx+48} 25V12M${tx+43} 17H${tx+53}" ${S1}/>`;
  // slit windows lower
  if(tx!==142) o+=`<path d="M${tx+40} 520V470A8 8 0 0 1 ${tx+56} 470V520Z" fill="${P.dark?P.lit:P.glass}" ${S1}/>`;
  o+=`<path d="M${tx} 600H${tx+96}" ${S1}/>`;
 }
 // nave details: cornice under rose, niche above portal
 o+=`<path d="M238 470H362M238 476H362" ${S1}/><path d="M282 520V500A18 18 0 0 1 318 500V520" fill="none" ${S1}/>`;
 o+=`<rect x="238" y="660" width="124" height="30" fill="url(#${id}h)" opacity=".7"/>`;

 // ---------- houses ----------
 const gable=(g,x,w,T,G)=>{ const a=x,b=x+w,c=x+w/2;
  if(g==="baroque") return `M${a} ${T}C${a} ${T-G*.25} ${a+w*.2} ${T-G*.18} ${a+w*.2} ${T-G*.45}L${a+w*.2} ${T-G*.78}Q${c} ${T-G*1.12} ${b-w*.2} ${T-G*.78}L${b-w*.2} ${T-G*.45}C${b-w*.2} ${T-G*.18} ${b} ${T-G*.25} ${b} ${T}Z`;
  if(g==="stepped") return `M${a} ${T}V${T-G*.4}H${a+w*.12}V${T-G*.75}H${a+w*.22}V${T-G}H${b-w*.22}V${T-G*.75}H${b-w*.12}V${T-G*.4}H${b}V${T}Z`;
  if(g==="bell") return `M${a} ${T}C${a} ${T-G*.3} ${a+w*.18} ${T-G*.25} ${a+w*.18} ${T-G*.45}L${a+w*.18} ${T-G*.7}A${w*.32} ${G*.3} 0 0 1 ${b-w*.18} ${T-G*.7}L${b-w*.18} ${T-G*.45}C${b-w*.18} ${T-G*.25} ${b} ${T-G*.3} ${b} ${T}Z`;
  if(g==="pediment") return `M${a} ${T}Q${a+w*.2} ${T} ${a+w*.2} ${T-G*.4}L${a+w*.2} ${T-G*.78}H${a+w*.12}L${c} ${T-G}L${b-w*.12} ${T-G*.78}H${b-w*.2}V${T-G*.4}Q${b-w*.2} ${T} ${b} ${T}Z`;
  return "";
 };
 const snowTop=(g,x,w,T,G)=>{ const a=x,b=x+w,c=x+w/2, sw=`fill="none" stroke="${P.snow}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"`;
  if(g==="baroque") return `<path d="M${a+w*.2} ${T-G*.78-3}Q${c} ${T-G*1.12-3} ${b-w*.2} ${T-G*.78-3}" ${sw}/><path d="M${a+2} ${T-6}C${a+2} ${T-G*.25} ${a+w*.18} ${T-G*.2} ${a+w*.18} ${T-G*.4}" ${sw}/><path d="M${b-2} ${T-6}C${b-2} ${T-G*.25} ${b-w*.18} ${T-G*.2} ${b-w*.18} ${T-G*.4}" ${sw}/>`;
  if(g==="stepped") return `<path d="M${a-1} ${T-G*.4-3}H${a+w*.12}M${a+w*.12} ${T-G*.75-3}H${a+w*.22}M${a+w*.22} ${T-G-3}H${b-w*.22}M${b-w*.22} ${T-G*.75-3}H${b-w*.12}M${b-w*.12} ${T-G*.4-3}H${b+1}" ${sw}/>`;
  if(g==="bell") return `<path d="M${a+w*.18} ${T-G*.7-3}A${w*.32} ${G*.3} 0 0 1 ${b-w*.18} ${T-G*.7-3}" ${sw}/>`;
  if(g==="pediment") return `<path d="M${a+w*.12} ${T-G*.78-3}L${c} ${T-G-3}L${b-w*.12} ${T-G*.78-3}" ${sw}/>`;
  return "";
 };
 const win=(x,y,w,h,lit)=>{ const f=lit?P.lit:P.glass; let s=`<rect x="${x-3}" y="${y-3}" width="${w+6}" height="${h+6}" fill="${P.frame}" ${S1}/><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" ${S1}/>`;
  s+=`<path d="M${x+w/2} ${y}V${y+h}M${x} ${y+h*.4}H${x+w}" ${S1}/>`;
  if(lit&&P.dark) s=`<circle cx="${x+w/2}" cy="${y+h/2}" r="${w*1.4}" fill="url(#${id}glow)"/>`+s;
  s+=`<path d="M${x-5} ${y+h+4}H${x+w+5}" stroke="${P.snow}" stroke-width="5" stroke-linecap="round"/>`; return s; };
 const frameFor=(sl)=>{ const [,x,y,w,h,shape]=sl; const p=6;
  if(shape==="round") return `<circle cx="${x+w/2}" cy="${y+h/2}" r="${w/2+p}" fill="${P.frame}" ${S2}/>`;
  if(shape==="arch") return `<path d="M${x-p} ${y+h+p}V${y+w/2}A${w/2+p} ${w/2+p} 0 0 1 ${x+w+p} ${y+w/2}V${y+h+p}Z" fill="${P.frame}" ${S2}/><path d="M${x+w/2-6} ${y-p-1}h12l-3 10h-6z" fill="${P.stone}" ${S1}/>`;
  return `<rect x="${x-p}" y="${y-p}" width="${w+p*2}" height="${h+p*2}" fill="${P.frame}" ${S2}/><path d="M${x-p-6} ${y+h+p+3}H${x+w+p+6}" stroke="${L}" stroke-width="5" stroke-linecap="round"/><path d="M${x-p-6} ${y+h+p}H${x+w+p+6}" stroke="${P.snow}" stroke-width="5" stroke-linecap="round"/>`;
 };
 const H=[
  {x:-6,w:144,T:300,G:120,g:"baroque",fill:P.hA,pat:"dia",arc:true,mid:[[6,452],[53,452],[100,452]]},
  {x:462,w:138,T:290,G:110,g:"stepped",fill:P.hB,pat:"rust",arc:true,mid:[[472,452],[516,452],[560,452]]},
  {x:744,w:150,T:300,G:125,g:"bell",fill:P.hD,mid:[[756,452],[850,452]],shop:true},
  {x:894,w:150,T:300,G:110,g:"pediment",fill:P.hE,pat:"dia",mid:[[904,452],[1002,452]],shop:true},
  {x:1044,w:162,T:310,G:100,g:"stepped",fill:P.hF,pat:"rust",arc:true,mid:[[1056,452],[1102,452],[1150,452]]}
 ];
 // roofs behind gables
 for(const h of H){ o+=`<path d="${gable(h.g,h.x-8,h.w+16,h.T+4,h.G*.72)}" fill="${P.roof}" ${S2}/>`; }
 // house C (hip roof + dormer)
 o+=`<path d="M598 402L632 300H716L750 402Z" fill="${P.roof}" ${S2}/><path d="M598 402L632 300H716L750 402Z" fill="url(#${id}slate)"/><path d="M632 298H716" stroke="${P.snow}" stroke-width="8" stroke-linecap="round"/><path d="M604 396L634 306M744 396L714 306" stroke="${P.snow}" stroke-width="4" stroke-linecap="round" opacity=".85"/>`;
 o+=`<rect x="604" y="400" width="140" height="300" fill="${P.hC}" ${S2}/><path d="M598 400H750" stroke="${P.snow}" stroke-width="7" stroke-linecap="round"/>`;
 o+=`<path d="M628 400V312H720V400Z" fill="${P.hC}" ${S2}/><path d="M620 314L674 280L728 314Z" fill="${P.roof}" ${S2}/><path d="M620 312L674 278L728 312" fill="none" stroke="${P.snow}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
 o+=`<path d="M604 572H744" ${S1}/><rect x="604" y="572" width="140" height="128" fill="url(#${id}rust)"/>`;
 for(const h of H){
  o+=`<path d="M${h.x} 700V${h.T}${gable(h.g,h.x,h.w,h.T,h.G).replace(/^M[^A-Z]*/,"").replace(/[ ]*Z$/,"")}V700Z" fill="${h.fill}" ${S2}/>`;
  o+=`<path d="${gable(h.g,h.x,h.w,h.T,h.G)}" fill="${h.fill}" ${S2}/>`;
  o+=`<rect x="${h.x+1}" y="${h.T+1}" width="${h.w-2}" height="${698-h.T}" fill="${h.fill}"/>`;
  o+=`<path d="M${h.x} ${h.T}V700M${h.x+h.w} ${h.T}V700" ${S2}/>`;
  if(h.pat) o+=`<rect x="${h.x+2}" y="440" width="${h.w-4}" height="130" fill="url(#${id}${h.pat})"/>`;
  o+=snowTop(h.g,h.x,h.w,h.T,h.G);
  for(const yy of [h.T,440,572]){ o+=`<path d="M${h.x-4} ${yy}H${h.x+h.w+4}" stroke="${L}" stroke-width="3.2" stroke-linecap="round"/><path d="M${h.x-4} ${yy-3}H${h.x+h.w+4}" stroke="${P.snow}" stroke-width="4" stroke-linecap="round"/>`; }
  if(h.arc) o+=`<rect x="${h.x+2}" y="574" width="${h.w-4}" height="124" fill="url(#${id}rust)"/>`;
  for(const [mx,my] of h.mid){ o+=win(mx,my,30,54,R()<P.litOn); }
  if(h.shop){ o+=`<rect x="${h.x+12}" y="592" width="${h.w-24}" height="92" fill="${P.dark?P.lit:P.glass}" ${S2}/><path d="M${h.x+12} 612H${h.x+h.w-12}" ${S1}/><path d="M${h.x+6} 588H${h.x+h.w-6}" stroke="${P.st1}" stroke-width="8"/>`; if(P.dark) o+=`<circle cx="${h.x+h.w/2}" cy="640" r="90" fill="url(#${id}glow)"/>`; }
 }
 // small windows flanking upper doors on wide houses D/E/F
 o+=win(1170,342,24,50,R()<P.litOn);
 // frames for all door slots (songs)
 for(const sl of slots){ if(sl[0]==="T1"||sl[0]==="M1") continue; o+=frameFor(sl); }
 // window glow behind lit doors in dark
 // ---------- ground ----------
 o+=`<path d="M-10 704C120 690 260 698 400 692C520 688 600 706 720 700C860 694 1000 712 1210 700V810H-10Z" fill="${P.ground}" ${S2}/>`;
 o+=`<path d="M0 760C90 738 200 748 300 770C360 784 420 800 440 810H0Z" fill="${P.snowShade}" opacity=".6"/><path d="M820 800C880 770 980 760 1060 772C1120 780 1170 790 1200 800Z" fill="${P.snowShade}" opacity=".55"/>`;
 o+=`<ellipse cx="900" cy="772" rx="70" ry="8" fill="${P.snowShade}"/><ellipse cx="760" cy="754" rx="24" ry="5" fill="${P.snowShade}"/>`;
 let fp=""; for(let i=0;i<12;i++){ const tt=i/11; const x=300+tt*260+Math.sin(tt*5)*20, y=700+tt*96; fp+=`<ellipse cx="${(x+(i%2?6:-6)).toFixed(1)}" cy="${y.toFixed(1)}" rx="3.2" ry="5.5" fill="${P.snowShade}"/>`; }
 o+=fp;
 // sledge
 o+=`<g ${S1} fill="${P.st1}"><path d="M470 770H540L548 762" fill="none" stroke-width="3"/><rect x="478" y="752" width="56" height="10" rx="2"/><path d="M486 762V770M526 762V770" fill="none"/></g>`;
 // ---------- lamp ----------
 if(P.dark) o+=`<circle cx="760" cy="500" r="80" fill="url(#${id}glow)"/>`;
 o+=`<path d="M760 750V520" stroke="${L}" stroke-width="6"/><path d="M748 752H772" stroke="${L}" stroke-width="8" stroke-linecap="round"/><path d="M746 520H774L768 482H752Z" fill="${P.lit}" ${S2}/><path d="M742 482H778L760 466Z" fill="${L}" ${S1}/><path d="M745 480H775" stroke="${P.snow}" stroke-width="4" stroke-linecap="round"/>`;
 // ---------- tree ----------
 if(P.dark) o+=`<circle cx="900" cy="590" r="170" fill="url(#${id}glow)" opacity=".7"/>`;
 const tiers=[[400,500,50],[455,575,82],[520,650,112],[590,730,136]];
 for(const [ap,ba,hw] of [...tiers].reverse()){
  let sc=""; const n=Math.round(hw/14); for(let i=0;i<n;i++){ const x1=900+hw-(i*2*hw/n), x2=900+hw-((i+1)*2*hw/n); sc+=`Q${((x1+x2)/2).toFixed(1)} ${ba+10} ${x2.toFixed(1)} ${ba}`; }
  o+=`<path d="M900 ${ap}L${900+hw} ${ba}${sc}Z" fill="${P.spruce}" ${S2}/>`;
  o+=`<path d="M900 ${ap+6}L${900+hw-6} ${ba-2}L900 ${ba-2}Z" fill="${P.spruce2}" opacity=".7"/>`;
  o+=`<path d="M900 ${ap+8}L${900-hw*.55} ${ap+(ba-ap)*.55}" stroke="${P.snow}" stroke-width="5" stroke-linecap="round" opacity=".9"/>`;
  for(let i=0;i<5;i++){ const xx=900-hw+10+i*(hw*2-20)/4; o+=`<ellipse cx="${xx.toFixed(1)}" cy="${ba+2}" rx="9" ry="3.5" fill="${P.snow}"/>`; }
 }
 for(const [ap,ba,hw] of tiers){ for(let i=1;i<6;i++){ const yy=ap+(ba-ap)*(i/6); const xx=900-hw*(i/6)*.9+ (i*37%((hw*(i/6))*1.6||1)); o+=`<circle cx="${xx.toFixed(1)}" cy="${(yy+8).toFixed(1)}" r="3.2" fill="${P.lit}" ${P.dark?'':S1}/>`; } }
 o+=`<path d="M900 372L905 386L920 386L908 395L913 410L900 401L887 410L892 395L880 386L895 386Z" fill="${P.gold}" ${S1}/>`;
 o+=`<rect x="890" y="728" width="20" height="18" fill="${P.trunk}" ${S1}/><path d="M868 742H932L926 772H874Z" fill="${P.roof}" ${S2}/><path d="M866 742H934" stroke="${P.snow}" stroke-width="6" stroke-linecap="round"/>`;
 // ---------- stall ----------
 o+=`<rect x="1052" y="600" width="144" height="112" fill="${P.frame}" ${S2}/><path d="M1058 606V722M1190 606V722" stroke="${L}" stroke-width="5"/>`;
 let stripes=""; for(let i=0;i<9;i++){ stripes+=`<path d="M${1046+i*17} 572H${1063+i*17}V600Q${1054.5+i*17} 612 ${1046+i*17} 600Z" fill="${i%2?P.st2:P.st1}" ${S1}/>`; }
 o+=`<path d="M1040 574L1070 548H1180L1206 574Z" fill="${P.st1}" ${S2}/>`+stripes+`<path d="M1044 572L1070 546H1180L1204 572" fill="none" stroke="${P.snow}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`;
 o+=`<rect x="1048" y="696" width="152" height="16" fill="${P.trunk}" ${S1}/><path d="M1048 694H1200" stroke="${P.snow}" stroke-width="4"/>`;
 // door frames for tree bauble & moon
 o+=`<circle cx="900" cy="600" r="43" fill="${P.gold}" ${S2}/><path d="M900 556V548" ${S2}/><rect x="893" y="546" width="14" height="8" rx="2" fill="${P.gold}" ${S1}/>`;
 // ---------- foreground: snowman, people, carp tubs ----------
 o+=`<ellipse cx="170" cy="784" rx="40" ry="7" fill="${P.snowShade}"/><circle cx="170" cy="758" r="27" fill="${P.snow}" ${S2}/><circle cx="170" cy="722" r="19" fill="${P.snow}" ${S2}/><circle cx="170" cy="694" r="13" fill="${P.snow}" ${S2}/>`;
 o+=`<path d="M156 684H184M160 684V666H180V684" fill="${L}" stroke="${L}" stroke-width="2"/><path d="M152 706Q170 714 188 706L190 714Q170 722 150 714Z" fill="${P.st1}" ${S1}/><path d="M184 708L196 736L188 736Z" fill="${P.st1}" ${S1}/><path d="M170 696L184 699L170 700Z" fill="#D9822B" ${S1}/><circle cx="165" cy="690" r="1.8" fill="${L}"/><circle cx="175" cy="690" r="1.8" fill="${L}"/><path d="M152 720L126 704M188 720L212 708" ${S2}/><circle cx="170" cy="722" r="2" fill="${L}"/><circle cx="170" cy="750" r="2" fill="${L}"/>`;
 // parent and child
 const person=(x,y,s,coat,hat)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-10 0L-14 -40Q-14 -52 0 -52Q14 -52 14 -40L10 0Z" fill="${coat}" ${S1}/><circle cx="0" cy="-60" r="9" fill="${P.stone}" ${S1}/><path d="M-10 -63Q0 -78 10 -63Z" fill="${hat}" ${S1}/><path d="M-6 0V10M6 0V10" stroke="${L}" stroke-width="4" stroke-linecap="round"/><path d="M-12 -38L-20 -18" stroke="${coat}" stroke-width="7" stroke-linecap="round"/></g>`;
 o+=`<ellipse cx="672" cy="782" rx="40" ry="6" fill="${P.snowShade}"/>`+person(660,770,1,P.spruce,P.st1)+person(694,772,.68,P.st1,P.hD)+`<path d="M672 738Q680 746 684 748" stroke="${L}" stroke-width="3" fill="none"/>`;
 // carp tubs (Christmas carp sellers)
 for(const [cx,cy] of [[1010,762],[1090,768]]){ o+=`<ellipse cx="${cx}" cy="${cy+26}" rx="46" ry="7" fill="${P.snowShade}"/><path d="M${cx-38} ${cy}L${cx-32} ${cy+26}H${cx+32}L${cx+38} ${cy}Z" fill="${P.trunk}" ${S2}/><path d="M${cx-36} ${cy+9}H${cx+36}M${cx-34} ${cy+18}H${cx+34}" stroke="${L}" stroke-width="1.4"/><ellipse cx="${cx}" cy="${cy}" rx="38" ry="8" fill="${P.dark?'#2D4A5C':'#7FA3B8'}" ${S2}/><path d="M${cx-8} ${cy-1}q8 -10 16 0l6 -5v10l-6 -5" fill="${P.gold}" ${S1}/>`; }
 o+=`<path d="M1132 730V786M1132 730H1172V744H1132" fill="${P.st2}" ${S1}/><text x="1152" y="741" font-family="Fraunces, serif" font-size="9" text-anchor="middle" fill="${L}">KAPR</text>`;
 // ---------- falling flakes ----------
 let fl=""; for(let i=0;i<70;i++){ const x=R()*1200, r=(R()*2.2+1.2).toFixed(2), d=(9+R()*12).toFixed(1), dl=(-R()*20).toFixed(1); fl+=`<circle class="flake" cx="${x.toFixed(1)}" cy="0" r="${r}" fill="${P.flake}" stroke="${P.flakeLine}" stroke-width=".5" style="animation-duration:${d}s;animation-delay:${dl}s"/>`; }
 o+=`<g aria-hidden="true">${fl}</g>`;
 return o;
}

export default { slots, draw: (theme, id) => sceneSongs(palette[theme], id) };
