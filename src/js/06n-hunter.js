/* ---------- the enemy as a hunter: it wants to destroy you, not only to plant a charge ---------- */
// Every command cycle (8 s) the enemy looks at what it KNOWS about our teams (S.ek: what its groups and its drone saw,
// and who fired at it) and looks for a mistake to punish: a team alone, a battered or pinned team, a team in the open or
// in a car. When it finds one and has enough men nearby, 2–3 groups converge on it from different sides; a team inside a
// building is stormed. On top of that each battle has a plan, picked at random with the country's own leanings:
//   feint — one group makes noise on one flank while the charge carrier comes round the other side;
//   trap  — a group lies silent in a house beside your likely route and opens fire only at close range; in front of it a
//           bait group shows itself in the street and, when fired on, falls back past the house;
//   none  — the plain race.
// It also learns within a battle: the more often it sees your teams alone, the readier it is to hunt.
// The plan is never announced; a hunt is intercepted by Intel only sometimes (a chance for an attentive commander).
const HUNT_ROLES=['hunt','ambush','feint','bait'];
const PLAN_W={ru:{feint:.4,trap:.25,none:.35},za:{trap:.5,feint:.25,none:.25},ua:{trap:.35,feint:.35,none:.3}};
function pickPlan(){const w=PLAN_W[S.nation]||PLAN_W.ru;let r=Math.random(),acc=0;for(const k in w){acc+=w[k];if(r<acc)return k;}return'none';}
// a building beside our likely route: the line from our start line to the objective, about half way
function trapSite(from){const O=S.obj,B=from||S.ourBase;if(!B)return null;const px=B.x+(O.x-B.x)*.72,py=B.y+(O.y-B.y)*.72,dx=O.x-B.x,dy=O.y-B.y,l=Math.hypot(dx,dy)||1;
  let best=null;for(const b of BL){if(S.destroyed[b.n]||S.enemies.some(e=>!e.gone&&e.bld===b.n))continue;const d=Math.hypot(b.cx-px,b.cy-py);if(d>140)continue;
    const off=Math.abs((b.cx-B.x)*dy-(b.cy-B.y)*dx)/l;if(off<18||off>70)continue;
    if((b.cx-O.x)*(S.ourBase.x-O.x)+(b.cy-O.y)*(S.ourBase.y-O.y)<=0)continue; /* beyond the objective: nobody of ours comes that way */
    const sc=d+Math.abs(off-35);if(!best||sc<best.sc)best={b,sc};}
  return best&&best.b;}
function hpInit(A){const H=S.hp={plan:pickPlan(),t0:S.t,iso:{},hunts:0};const O=S.obj,T=tacOf();
  const pool=A.filter(e=>e.role!=='carrier'&&e.role!=='defuse');if(!pool.length){H.plan='none';return;}
  const dx=S.enBase.x-O.x,dy=S.enBase.y-O.y,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l,s=Math.random()<.5?1:-1;
  if(H.plan==='feint'){const g=pool.find(e=>T.lead.includes(e.rt))||pool.reduce((a,e)=>!a||e.men<a.men?e:a,null);
    armyGoTo(g,O.x-uy*s*150+ux*40,O.y+ux*s*150+uy*40,'feint');H.via={x:O.x+uy*s*150+ux*60,y:O.y-ux*s*150+uy*60};}
  else if(H.plan==='trap'){const site=trapSite();if(!site){H.plan='none';return;}H.site=site.n;
    const amb=pool.filter(e=>!e.veh).sort((a,b)=>b.men-a.men)[0];if(!amb){H.plan='none';return;}armyGoTo(amb,site.cx,site.cy,'ambush');amb.ambB=site.n;
    const rest=pool.filter(e=>e!==amb&&!e.veh);if(rest.length>=2){const bait=rest.reduce((a,e)=>!a||e.men<a.men?e:a,null);
      // the bait stands in the street 70 m in front of the house, on our side; when fired on it runs back past the house
      const B=S.ourBase,vx=B.x-site.cx,vy=B.y-site.cy,vl=Math.hypot(vx,vy)||1;bait.baitP={x:site.cx+vx/vl*70,y:site.cy+vy/vl*70};bait.baitBack={x:site.cx-vx/vl*90,y:site.cy-vy/vl*90};
      armyGoTo(bait,bait.baitP.x,bait.baitP.y,'bait');}}}
// the carrier of a feint plan goes round the other flank first
function hpVia(c){const H=S.hp;if(!H||!H.via||c.viaDone)return null;if(Math.hypot(c.x-H.via.x,c.y-H.via.y)<45){c.viaDone=1;return null;}return H.via;}
// returns the groups busy with hunting or with the plan; the race logic leaves them alone
function hunterCommand(A,free){const SP=new Set();if(!S.obj)return SP;const T=tacOf();
  if(!S.hp){if(S.t-T0<8||!A.some(e=>e.role==='carrier'))return SP;if(S.cplan)hpInitClaude(A);else hpInit(A);}const H=S.hp;
  for(const e of A){
    if(e.role==='ambush'){SP.add(e);
      // sprung long ago, or nobody came for 7 minutes: it becomes a hunter of whoever it fought, or moves its trap to the route we take now
      if(e.sprung&&S.t-e.sprung>120){e.role='hunt';e.huntU=e.cont[0]||e.sprungU;e.huntT=S.t;e.huntGo=0;}
      else if(!e.sprung&&S.t-(e.ambT||(e.ambT=S.t))>420&&free(e)){const k=ekList(240).sort((a,b)=>b.t-a.t)[0];
        // we are already at the objective: nobody will walk into this trap any more, the group joins the fight
        if(k&&Math.hypot(k.x-S.obj.x,k.y-S.obj.y)<200){e.role='';e.ambB=0;SP.delete(e);continue;}
        const site=trapSite(k);if(site&&site.n!==e.ambB){armyGoTo(e,site.cx,site.cy,'ambush');e.ambB=site.n;}e.ambT=S.t;}}
    else if(e.role==='bait'){SP.add(e);if(e.cont.length&&!e.baitRun&&e.baitBack){e.baitRun=S.t;armyGoTo(e,e.baitBack.x,e.baitBack.y,'bait');}
      else if(e.baitRun&&S.t-e.baitRun>90&&free(e)){e.role='';}}
    else if(e.role==='post'){SP.add(e);if(S.t-(e.postT||0)>480&&!e.cont.length)e.role='';} // Claude's overwatch post: held for 8 minutes
    else if(e.role==='feint'){SP.add(e);if(H.via&&A.some(c=>c.role==='carrier'&&c.viaDone)&&S.t-(e.feT||(e.feT=S.t))>240)e.role='';}
    else if(e.role==='hunt'){const k=(S.ek||{})[e.huntU];
      if(!k||S.t-k.t>150||S.t-e.huntT>300){e.role='';e.huntU=null;continue;} // lost the scent
      SP.add(e);if(free(e)&&e.mode==='hold'&&S.t-(e.huntGo||0)>20){const p=k.b?BN(k.b):null;armyGoTo(e,p?p.cx:k.x,p?p.cy:k.y,'hunt');e.huntGo=S.t;}}}
  if(S.t-T0<60)return SP;
  // what it has learned: teams seen alone
  const K=ekList(90);for(const k of K)if(!K.some(o=>o!==k&&Math.hypot(o.x-k.x,o.y-k.y)<180))H.iso[k.id]=S.t;
  const habit=Object.keys(H.iso).length;
  const busy=A.filter(e=>e.role==='hunt').length;if(busy>=Math.max(2,Math.ceil(A.length/2)))return SP;
  let best=null;
  for(const k of K){if(A.some(e=>e.role==='hunt'&&e.huntU===k.id))continue;
    const iso=!K.some(o=>o!==k&&Math.hypot(o.x-k.x,o.y-k.y)<180),weak=k.men<=4||(k.sup||0)>60,open=!k.b;
    const sc=(iso?2:0)+(weak?2:0)+(open?1:0)+(k.veh?1:0)+(T.droneHunt&&k.src==='uav'?1:0)+(habit>=3?1:0);
    if(sc>=(H.huntMin||T.huntMin||2)&&(!best||sc>best.sc))best={k,sc};}
  if(!best)return SP;const k=best.k;
  const pool=A.filter(e=>free(e)&&!SP.has(e)&&e.role!=='carrier'&&e.role!=='defuse'&&e.men>=e.max*.5&&Math.hypot(e.x-k.x,e.y-k.y)<520)
    .sort((a,b)=>(b.hunterPref?1:0)-(a.hunterPref?1:0)||Math.hypot(a.x-k.x,a.y-k.y)-Math.hypot(b.x-k.x,b.y-k.y));
  const sup=H.huntSup||T.huntSup||1.6;let men=0;const team=[];for(const e of pool){team.push(e);men+=e.men;if(men>=k.men*sup||team.length>=3)break;}
  if(!team.length||men<k.men*sup)return SP; // not enough men to win this fight: wait for a better chance
  const p=k.b?BN(k.b):null,tx=p?p.cx:k.x,ty=p?p.cy:k.y;
  // from different sides: each group comes from its own side, the second and third swing wider (a pincer)
  team.forEach((e,i)=>{const a=Math.atan2(e.y-ty,e.x-tx)+[0,1.1,-1.1][i];const r=p?28:55;armyGoTo(e,tx+Math.cos(a)*r,ty+Math.sin(a)*r,'hunt');e.huntU=k.id;e.huntT=S.t;e.huntGo=S.t;SP.add(e);});
  H.hunts++;
  if(team.length>=2&&Math.random()<.4)say(INTEL(),T3(`Кобра-6, я Разведка. Перехват: противник стягивает несколько групп к квадрату ${cell(tx,ty)}. Приём.`,`צפע, כאן מודיעין. יירוט: האויב מרכז כמה חוליות לעבר משבצת ${cell(tx,ty)}. עבור.`,`Cobra-6, this is Intel. Intercept: the enemy is moving several groups towards grid ${cell(tx,ty)}. Over.`),[],{urgent:true});
  return SP;}
