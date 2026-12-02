/* ---------- Claude as the enemy commander (missions; only in the artifact on claude.ai) ---------- */
// On "Start mission" — the player's own click — the page asks Claude once for the enemy's battle plan: who carries the
// charge and by which route, where an ambush lies silent, where a feint makes noise, who is the bait, who hunts and how
// boldly. The hunter engine (06n) then fights the battle by that plan. While Claude thinks the game stays paused; the
// player can skip and play the game's own AI. The plan is secret until the debrief. Everything Claude sends is checked:
// unknown groups or buildings are ignored, and anything missing falls back to the game's own choices.
var CPLAN={st:'off'};
const CP_TASKS=['carrier','ambush','bait','feint','overwatch','hunter','reserve','escort'];
function cpRel(x,y){const O=S.obj;return[Math.round((x-O.x)/5)*5,Math.round((y-O.y)/5)*5];}
function cplanPrompt(){const O=S.obj,A=S.enemies.filter(e=>e.kind==='army'),N=NAT_S(),lang=HE?'Hebrew':EN?'English':'Russian';
  const me=cpRel(S.enBase.x,S.enBase.y),them=cpRel(S.ourBase.x,S.ourBase.y);
  const bl=BL.filter(b=>!S.destroyed[b.n]).map(b=>({b,d:Math.hypot(b.cx-O.x,b.cy-O.y),r:Math.abs((b.cx-S.ourBase.x)*(O.y-S.ourBase.y)-(b.cy-S.ourBase.y)*(O.x-S.ourBase.x))/(Math.hypot(O.x-S.ourBase.x,O.y-S.ourBase.y)||1)}))
    .filter(o=>o.d<260||o.r<70&&Math.hypot(o.b.cx-S.ourBase.x,o.b.cy-S.ourBase.y)<Math.hypot(O.x-S.ourBase.x,O.y-S.ourBase.y)).sort((a,b)=>a.d-b.d).slice(0,45)
    .map(o=>{const [x,y]=cpRel(o.b.cx,o.b.cy);return`${o.b.n}:(${x},${y})`;}).join(' ');
  const grp=A.map(e=>{const R=ENU[e.rt],c=CH[e.rt]||[];return`${e.id}: ${L2(R.n)}, ${e.men} men, fire ${c[0]}, resilience ${c[1]}, stealth ${c[2]}, speed ${c[3]}, assault ${c[4]}, recon ${c[6]}${e.veh?', VEHICLES (fast, vulnerable while riding)':''}${e.sap?', SAPPERS (plant in 40 s)':''}`;}).join('\n');
  const opp=infs().map(u=>`${L2(TUX(u.tt).n)} (${u.men})`).join(', ');
  return`You command the enemy force in a tactical night battle game: ${L2(N.gen)}. Plan the battle so the enemy is clever, non-linear and wants to destroy the opponent, not just race. Your plan is secret from the player.
MAP (meters; x grows east, y grows SOUTH; the OBJECTIVE is at (0,0)): your start (${me[0]},${me[1]}); the opponent starts at (${them[0]},${them[1]}) and will come from there. Buildings near the objective and along the opponent's likely route, as number:(x,y): ${bl}
RULES: whoever plants a charge at the objective and holds it 5 minutes wins (planting takes 60 s, sappers 40 s; impossible while an opponent team is within 70 m of the objective). Destroying or driving off all opponent teams also wins. Teams inside buildings are hidden from drones and fight better. Each side has one reconnaissance drone that sees streets, not inside buildings. The opponent is one team per your group, an elite modern infantry company: ${opp}.
YOUR DOCTRINE: ${L2(tacTxt())}
YOUR GROUPS:
${grp}
TASKS you can give (one per group): carrier (exactly one group; it plants the charge), ambush (needs "building": hide silent inside, open fire only at close range; best beside the opponent's route), bait (shows itself near the ambush building and falls back past it when fired on), feint (needs "side": east or west; makes noise on that flank to draw the opponent), overwatch (needs "building": holds it and fires), hunter (stays free and attacks any opponent team seen alone, battered or in the open), reserve (held back, joins later), escort (moves with the carrier).
Reply with ONLY a JSON object like:
{"intent":"two short sentences in ${lang}: your idea of the battle","carrierRoute":"direct|east|west","huntAggression":"low|medium|high","tasks":[{"group":"a0","task":"carrier"},{"group":"a1","task":"ambush","building":53},{"group":"a2","task":"feint","side":"east"}]}`;}
function cplanFail(why){CPLAN={st:'failed',why};S.cplan=null;cpOverlay();}
async function cplanRequest(){CPLAN={st:'wait',t0:performance.now()};S.cplan=null;cpOverlay();
  let sample=null;try{sample=window.claude&&window.claude.use?await window.claude.use('sample'):null;}catch(e){sample=null;}
  if(CPLAN.st!=='wait')return;if(!sample){cplanFail('unavailable');return;}
  const ctl=new AbortController();CPLAN.ctl=ctl;
  try{const plan=await sample.json(cplanPrompt(),{signal:ctl.signal,cache:false});if(CPLAN.st!=='wait')return;cplanApply(plan);}
  catch(e){if(CPLAN.st==='wait')cplanFail((e&&e.code)||'error');}}
// check and keep only what makes sense
function cplanApply(p){const A=S.enemies.filter(e=>e.kind==='army'),ids=new Set(A.map(e=>e.id)),bOk=n=>Number.isInteger(n)&&n>=1&&n<=BL.length&&!S.destroyed[n];
  const out={intent:String((p&&p.intent)||'').slice(0,400),route:['east','west','direct'].includes(p&&p.carrierRoute)?p.carrierRoute:'direct',aggr:['low','medium','high'].includes(p&&p.huntAggression)?p.huntAggression:'medium',tasks:{}};
  let carriers=0;for(const t of (p&&Array.isArray(p.tasks)?p.tasks:[])){const g=String(t&&t.group||''),k=String(t&&t.task||'');if(!ids.has(g)||!CP_TASKS.includes(k)||out.tasks[g])continue;
    const b=Number(t.building);if((k==='ambush'||k==='overwatch')&&!bOk(b))continue;if(k==='carrier'){if(carriers)continue;carriers++;}
    out.tasks[g]={task:k,b:bOk(b)?b:0,side:t.side==='east'||t.side==='west'?t.side:(Math.random()<.5?'east':'west')};}
  S.cplan=out;CPLAN={st:'ready'};cpOverlay();}
function cplanSkip(){if(CPLAN.ctl)try{CPLAN.ctl.abort();}catch(e){}cplanFail('skipped');}
// the "thinking" card over the map
function cpOverlay(){let el=document.getElementById('cpOv');if(!el){el=document.createElement('div');el.id='cpOv';$('#mapwrap').appendChild(el);}
  const we=OCP.st==='wait',they=CPLAN.st==='wait';if(!we&&!they){el.hidden=true;el.innerHTML='';return;}el.hidden=false;
  el.innerHTML=`<b>${esc(we&&they?T3('Claude против Claude','Claude נגד Claude','Claude vs Claude'):we?T3('Наш командир — Claude','המפקד שלנו — Claude','Our commander — Claude'):T3('Командир противника — Claude','מפקד האויב — Claude','Enemy commander — Claude'))}</b><div>${esc(T3('Обдумывает замысел боя… Игра на паузе.','חושב על תוכנית הקרב… המשחק מושהה.','Thinking out the battle plan… The game is paused.'))} <span id="cpSec"></span></div><button id="cpSkip">${esc(T3('Играть без Claude','לשחק בלי Claude','Play without Claude'))}</button>`;
  $('#cpSkip').onclick=()=>{if(CPLAN.st==='wait')cplanSkip();if(OCP.st==='wait')ocpSkip();};}
function cplanTick(){const w=CPLAN.st==='wait'?CPLAN:OCP.st==='wait'?OCP:null;if(!w)return;if(S.speed>0){S.speed=0;setSpeedUI();}const s=document.getElementById('cpSec');if(s)s.textContent=Math.round((performance.now()-w.t0)/1000)+' '+T3('с','ש׳','s');}
// what the debrief says about the enemy commander
function cplanNote(){if(S.cmdr!=='claude')return'';if(S.cplan)return T3(`Командир противника — Claude. Его замысел: ${S.cplan.intent||'—'}`,`מפקד האויב — Claude. התוכנית שלו: ${S.cplan.intent||'—'}`,`Enemy commander — Claude. Its plan: ${S.cplan.intent||'—'}`);
  return T3(`Командир противника — ИИ игры (Claude ${CPLAN.why==='skipped'?'пропущен':'недоступен'}).`,`מפקד האויב — הבינה של המשחק (Claude ${CPLAN.why==='skipped'?'דולג':'לא זמין'}).`,`Enemy commander — the game's AI (Claude ${CPLAN.why==='skipped'?'skipped':'unavailable'}).`);}
// the plan in the hunter's hands (called once, when the race has named a carrier)
function hpInitClaude(A){const P=S.cplan,O=S.obj,H=S.hp={plan:'claude',t0:S.t,iso:{},hunts:0};
  H.huntMin={low:3,medium:2,high:2}[P.aggr];H.huntSup={low:1.8,medium:1.5,high:1.2}[P.aggr];
  const dx=S.enBase.x-O.x,dy=S.enBase.y-O.y,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;
  const sideP=(side,r,fw)=>{let px=-uy,py=ux;if((side==='east')!==(px>0)){px=-px;py=-py;}return{x:O.x+px*r+ux*fw,y:O.y+py*r+uy*fw};};
  if(P.route!=='direct')H.via=sideP(P.route,150,60);
  let amb=null;
  for(const e of A){const t=P.tasks[e.id];if(!t)continue;
    if(t.task==='carrier'&&e.role!=='carrier'){const old=A.find(x=>x.role==='carrier');if(old)old.role='';e.role='carrier';}
    else if(t.task==='ambush'){const B=BN(t.b);armyGoTo(e,B.cx,B.cy,'ambush');e.ambB=t.b;amb=amb||B;}
    else if(t.task==='overwatch'){const B=BN(t.b);armyGoTo(e,B.cx,B.cy,'post');e.postB=t.b;e.postT=S.t;}
    else if(t.task==='feint'){const p=sideP(t.side,150,40);armyGoTo(e,p.x,p.y,'feint');}
    else if(t.task==='hunter'){e.hunterPref=1;if(e.role==='carrier')e.role='';}}
  for(const e of A){const t=P.tasks[e.id];if(!t||t.task!=='bait')continue;const B=amb;if(!B){continue;}
    const vx=S.ourBase.x-B.cx,vy=S.ourBase.y-B.cy,vl=Math.hypot(vx,vy)||1;e.baitP={x:B.cx+vx/vl*70,y:B.cy+vy/vl*70};e.baitBack={x:B.cx-vx/vl*90,y:B.cy-vy/vl*90};armyGoTo(e,e.baitP.x,e.baitP.y,'bait');}
  if(!A.some(e=>e.role==='carrier')){const c=A.find(e=>!['ambush','bait','feint','post'].includes(e.role));if(c)c.role='carrier';}}
