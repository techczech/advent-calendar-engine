// Artwork and door slots from the locked Direction G2 mockup.
const palette = {
  light:{wall:"#F7F3EA",pat:"#11457E",patOp:.13,line:"#173A63",dresser:"#FBFAF6",dresser2:"#E4E9F0",inside:"#DCE5EF",blue:"#11457E",red:"#D7141A",floor:"#E8E0CF",floor2:"#D9CFBA",cloth:"#FFFFFF",bread:"#D9A55B",tin:"#D7141A",tin2:"#11457E",tin3:"#E9DFC6",glass:"#E1EBEE",sky:"#B9CCDD",snow:"#FFFFFF",plate:"#FFFFFF",dark:false},
  dark:{wall:"#161A20",pat:"#8DB4E8",patOp:.09,line:"#0A0D12",dresser:"#262D36",dresser2:"#1D232B",inside:"#18202A",blue:"#4F7FBF",red:"#D23A34",floor:"#1C2026",floor2:"#181B20",cloth:"#2A3139",bread:"#8A6A3C",tin:"#A8302B",tin2:"#355F96",tin3:"#5A5446",glass:"#1E2A33",sky:"#0E1A27",snow:"#B9C4CD",plate:"#30373F",dark:true}
};
const slots = [
  ["p1",88,106,126,88,"rect",3],["p2",237,106,126,88,"rect",8],["p3",386,106,126,88,"rect",20],
  ["p4",88,216,126,88,"rect",2],["p5",237,216,126,88,"rect",12],["p6",386,216,126,88,"rect",22],
  ["jar",112,384,76,76,"round",13],["bin",346,378,158,80,"rect",9],
  ["dr1",92,482,192,76,"rect",5],["dr2",316,482,192,76,"rect",10],["lo1",92,576,192,150,"rect",23],["lo2",316,576,192,150,"rect",21],
  ["pl1",602,112,76,76,"round",17],["pl2",602,232,76,76,"round",16],
  ["t1",950,88,76,86,"rect",6],["t2",1036,88,76,86,"rect",14],["t3",1116,88,76,86,"rect",11],
  ["s1",954,230,100,78,"rect",7],["s2",1068,230,100,78,"rect",15],["s3",954,320,100,78,"rect",18],["s4",1068,320,100,78,"rect",4],
  ["ctin",662,474,76,76,"round",24],["bask",800,478,120,78,"rect",1],["pjar",968,460,84,92,"rect",19]
];

function sceneFoods(P,id){
 const L=P.line, S2=`stroke="${L}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`, S1=`stroke="${L}" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"`;
 let o=`<defs><pattern id="${id}wp" width="44" height="44" patternUnits="userSpaceOnUse"><g fill="${P.pat}" opacity="${P.patOp}"><circle cx="11" cy="11" r="3"/><path d="M11 3Q14 7 11 8Q8 7 11 3ZM11 19Q14 15 11 14Q8 15 11 19ZM3 11Q7 14 8 11Q7 8 3 11ZM19 11Q15 14 14 11Q15 8 19 11Z"/><circle cx="33" cy="33" r="2"/></g></pattern>
 <pattern id="${id}gin" width="16" height="16" patternUnits="userSpaceOnUse"><rect width="16" height="16" fill="${P.cloth}"/><rect width="8" height="16" fill="${P.blue}" opacity=".35"/><rect width="16" height="8" fill="${P.blue}" opacity=".35"/></pattern>
 <pattern id="${id}tile" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="${P.floor}"/><rect width="20" height="20" fill="${P.floor2}"/><rect x="20" y="20" width="20" height="20" fill="${P.floor2}"/></pattern>
 <linearGradient id="${id}win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky}"/><stop offset="1" stop-color="${P.dark?'#22384C':'#E6EEF4'}"/></linearGradient></defs>`;
 o+=`<rect width="1200" height="800" fill="${P.wall}"/><rect width="1200" height="740" fill="url(#${id}wp)"/>`;
 o+=`<rect x="0" y="740" width="1200" height="60" fill="url(#${id}tile)"/><path d="M0 740H1200" ${S2}/><rect x="0" y="728" width="1200" height="12" fill="${P.dresser2}" ${S1}/>`;
 // kredenc
 o+=`<path d="M46 84H554L540 60H60Z" fill="${P.dresser}" ${S2}/><path d="M40 84H560V96H40Z" fill="${P.dresser}" ${S2}/>`;
 let sc=""; for(let i=0;i<13;i++){ sc+=`<path d="M${60+i*37} 60Q${78+i*37} 44 ${97+i*37} 60" fill="${P.dresser}" ${S1}/>`; } o+=sc;
 o+=`<rect x="66" y="96" width="468" height="226" fill="${P.dresser}" ${S2}/>`;
 for(const cx of [80,229,378]){ o+=`<rect x="${cx}" y="98" width="142" height="216" fill="${P.dresser}" ${S2}/><path d="M${cx+142-8} 200V214" stroke="${L}" stroke-width="4" stroke-linecap="round"/>`; }
 o+=`<rect x="66" y="322" width="468" height="152" fill="${P.inside}" ${S2}/><rect x="66" y="322" width="468" height="152" fill="url(#${id}wp)"/><path d="M60 322H540" stroke="${L}" stroke-width="4"/>`;
 // jar + grinder + mug on worktop
 o+=`<path d="M104 462V368Q104 356 116 356H184Q196 356 196 368V462Z" fill="${P.glass}" ${S2}/><rect x="110" y="344" width="80" height="14" rx="3" fill="${P.red}" ${S1}/>`;
 o+=`<rect x="214" y="400" width="58" height="62" fill="${P.bread}" ${S2}/><path d="M214 400L243 384L272 400" fill="${P.bread}" ${S1}/><path d="M243 384V362H262" fill="none" stroke="${L}" stroke-width="3"/><circle cx="264" cy="362" r="5" fill="${P.red}" ${S1}/>`;
 o+=`<path d="M290 462V420H318V462Z" fill="${P.cloth}" ${S1}/>`; for(let i=0;i<4;i++) o+=`<circle cx="${296+(i%2)*14}" cy="${430+Math.floor(i/2)*16}" r="3.5" fill="${P.red}"/>`;
 o+=`<path d="M336 462V372H514V462Z" fill="${P.tin2}" ${S2}/><path d="M330 372H520" stroke="${L}" stroke-width="5" stroke-linecap="round"/>`;
 o+=`<rect x="60" y="462" width="480" height="14" fill="${P.dresser}" ${S2}/>`;
 o+=`<rect x="66" y="476" width="468" height="252" fill="${P.dresser}" ${S2}/><path d="M66 568H534M300 476V728" ${S1}/>`;
 o+=`<rect x="54" y="726" width="492" height="14" fill="${P.dresser2}" ${S2}/>`;
 // window
 o+=`<rect x="694" y="86" width="232" height="300" fill="${P.dresser}" ${S2}/><rect x="706" y="98" width="208" height="276" fill="url(#${id}win)" ${S1}/>`;
 o+=`<path d="M706 300C760 280 820 290 914 272V374H706Z" fill="${P.snow}" opacity=".85"/><path d="M730 300V250L760 226L790 250V292" fill="${P.dark?'#2A3A4A':'#C9D6E2'}" ${S1}/><rect x="752" y="258" width="14" height="14" fill="${P.dark?'#F2C062':'#F3E3B0'}"/><path d="M840 286V238L880 214V282" fill="${P.dark?'#22323F':'#BCCBD8'}" ${S1}/>`;
 for(let i=0;i<24;i++){ o+=`<circle cx="${712+((i*53)%200)}" cy="${104+((i*37)%180)}" r="${1.5+(i%3)*.6}" fill="${P.snow}"/>`; }
 o+=`<path d="M810 98V374M706 236H914" stroke="${L}" stroke-width="5"/>`;
 o+=`<path d="M688 80Q720 220 700 392H676V80Z" fill="url(#${id}gin)" ${S1}/><path d="M932 80Q900 220 920 392H944V80Z" fill="url(#${id}gin)" ${S1}/><path d="M670 80H950" stroke="${L}" stroke-width="5" stroke-linecap="round"/>`;
 o+=`<rect x="684" y="386" width="252" height="12" fill="${P.dresser}" ${S2}/>`;
 // wall plates
 for(const cy of [150,270]){ o+=`<path d="M640 ${cy-52}L626 ${cy-60}M640 ${cy-52}L654 ${cy-60}" ${S1}/><circle cx="640" cy="${cy}" r="48" fill="${P.plate}" ${S2}/><circle cx="640" cy="${cy}" r="44" fill="none" stroke="${P.blue}" stroke-width="2" stroke-dasharray="2 5"/>`; }
 // shelf + tins
 o+=`<rect x="936" y="176" width="252" height="12" fill="${P.dresser}" ${S2}/><path d="M960 188L960 206L978 188M1164 188L1164 206L1146 188" fill="none" ${S1}/>`;
 const tc=[P.tin,P.tin2,P.tin3]; [944,1030,1110].forEach((x,i)=>{ o+=`<rect x="${x}" y="80" width="88" height="96" rx="4" fill="${tc[i]}" ${S2}/><rect x="${x-3}" y="76" width="94" height="10" rx="3" fill="${tc[i]}" ${S1}/>`; });
 // spice rack
 o+=`<rect x="940" y="214" width="236" height="196" fill="${P.dresser}" ${S2}/><path d="M940 214L958 198H1158L1176 214" fill="${P.dresser}" ${S1}/>`;
 // table
 o+=`<path d="M650 728V600M1180 728V600" stroke="${L}" stroke-width="10"/><path d="M620 560H1196V648Q1100 668 1000 650T800 650T620 648Z" fill="url(#${id}gin)" ${S2}/><path d="M620 560H1196" ${S2}/>`;
 o+=`<path d="M660 560V470H740V560" fill="${P.tin}" ${S2}/><ellipse cx="700" cy="470" rx="40" ry="8" fill="${P.tin}" ${S2}/>`;
 o+=`<path d="M792 560L798 474H922L928 560Z" fill="${P.bread}" ${S2}/><path d="M800 474Q860 420 920 474" fill="none" stroke="${L}" stroke-width="4"/>`;
 o+=`<path d="M960 560V452Q960 444 968 444H1052Q1060 444 1060 452V560Z" fill="${P.glass}" ${S2}/><rect x="966" y="432" width="88" height="14" rx="3" fill="${P.blue}" ${S1}/>`;
 o+=`<path d="M1090 560V520H1130V560Z" fill="${P.cloth}" ${S1}/><path d="M1130 528C1146 528 1146 552 1130 552" fill="none" ${S1}/>`; for(let i=0;i<3;i++) o+=`<circle cx="${1100+i*11}" cy="${532+(i%2)*12}" r="3.5" fill="${P.red}"/>`;
 return o;
}

export default { slots, draw: (theme, id) => sceneFoods(palette[theme], id) };
