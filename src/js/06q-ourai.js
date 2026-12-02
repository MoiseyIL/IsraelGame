/* ---------- the AI in command of OUR side (missions): watch the enemy's behaviour battle after battle ---------- */
// It knows only what our side knows: our own teams, the targets reported on the radio (S.tg) and what the Hawk finds.
// It gives the same orders a player gives (they go to the journal as Cobra-6's orders), answers the red cards, and writes
// every decision to the journal as "AI: ..." with a short reason, so the log shows not only what happened but why.
// Three styles:
//   careful — gathers the teams short of the town, scans first, takes the ring of houses round the objective, sends the
//             charge only when the ring is held and the circle has been clear for 20 s, helps a team in trouble;
//   normal  — goes straight for the ring, plants after 8 s of a clear circle, helps; sometimes leaves one team alone on a flank;
//   hasty   — everyone at once, plants at the first chance, does not help, often leaves a team alone, always pushes through.
const OAI_ST={
  careful:{stage:1,clear:20,scan:120,bat:.5,help:1,slip:0,back:0},
  normal:{stage:0,clear:8,scan:180,bat:.4,help:1,slip:.35,back:1},
  hasty:{stage:0,clear:0,scan:240,bat:.25,help:0,slip:.7,back:1}};
const OAI_N={careful:['осторожный','זהיר','careful'],normal:['обычный','רגיל','normal'],hasty:['торопыга','נמהר','hasty']};
const oaiOn=()=>!!(S.mission&&OAI_ST[S.ourAI]&&S.started&&!S.over);
function oaiNote(t){deliverHidden({from:T3('ИИ','בינה','AI'),out:true,text:t,chips:[],ai:true});}
// the targets our side has reported in the last `age` seconds (and that are still in the fight)
function oaiEn(age){const T=S.tg,R=[];if(!T)return R;for(const id in T.by){const r=T.by[id];if(r.t<-1e8||S.t-r.t>age)continue;
    const e=S.enemies.find(x=>x.id===id);if(!e||e.gone||e.men<=0)continue;R.push({id,no:r.no,x:r.x,y:r.y,men:e.men});}return R;}
const oaiD=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function oaiOrd(u,kind,x,y,b,why){const m=S.marks.own[u.id];if(m)S.marks.ord[u.id]={fx:m.x,fy:m.y,x,y};
  const txt={move:T3(`Выдвигайся: ${placeTxt(x,y)}`,`לנוע אל: ${placeTxt(x,y)}`,`Move to: ${placeTxt(x,y)}`),
    occupy:T3(`Занять здание ${b}, квадрат ${cell(x,y)}: первый этаж, без зачистки. Держать позицию`,`לתפוס את מבנה ${b}, משבצת ${cell(x,y)}: קומת הקרקע, בלי טיהור. להחזיק עמדה`,`Occupy building ${b}, grid ${cell(x,y)}: ground floor, no clearing. Hold the position`),
    retreat:T3(`Отходи: ${placeTxt(x,y)}`,`לסגת אל: ${placeTxt(x,y)}`,`Withdraw to: ${placeTxt(x,y)}`)}[kind];
  hq(T3(`${u.call}, я Кобра-6. ${txt}. Приём.`,`${u.call}, כאן צפע. ${txt}. עבור.`,`${u.call}, this is Cobra-6. ${txt}. Over.`),{k:'order',uid:u.id,kind,x,y,b,method:u.sap?'sapper':'door'});
  u.oai=u.oai||{};if(kind!=='retreat')u.oai.goal={kind,x,y,b};u.oai.ordT=S.t;if(why)oaiNote(`${u.call} — ${why}`);}
function oaiAct(u,k,why){u.oai=u.oai||{};u.oai.ordT=S.t;
  hq(k==='mplant'?T3(`${u.call}, я Кобра-6. Установить заряд на объекте. Приём.`,`${u.call}, כאן צפע. להציב מטען ביעד. עבור.`,`${u.call}, this is Cobra-6. Plant the charge at the objective. Over.`)
    :T3(`${u.call}, я Кобра-6. Обезвредить заряд противника. Приём.`,`${u.call}, כאן צפע. לנטרל את מטען האויב. עבור.`,`${u.call}, this is Cobra-6. Defuse the enemy charge. Over.`),{k,uid:u.id});
  if(why)oaiNote(`${u.call} — ${why}`);}
// the ring: free houses within the objective's reach, nearest first
function oaiRing(){const O=S.obj;return BL.filter(b=>!S.destroyed[b.n]&&Math.hypot(b.cx-O.x,b.cy-O.y)<HOLD_R+40).sort((a,b)=>Math.hypot(a.cx-O.x,a.cy-O.y)-Math.hypot(b.cx-O.x,b.cy-O.y));}
function oaiStart(U,P){const O=S.obj,A={t0:S.t,phase:P.stage?'stage':'ring',clear0:null},C=S.ourAI==='claude'&&S.ocp;
  if(C){const c=Object.keys(C.tasks).find(id=>C.tasks[id].task==='carrier');if(c&&U_(c)&&U_(c).men>0)A.car=c;
    if(C.route!=='direct'){const B=S.ourBase,dx=B.x-O.x,dy=B.y-O.y,l=Math.hypot(dx,dy)||1,ux=dx/l,uy=dy/l;let px=-uy,py=ux;if((C.route==='east')!==(px>0)){px=-px;py=-py;}A.via={x:O.x+px*150+ux*60,y:O.y+py*150+uy*60};}
    if(C.intent)oaiNote(T3('Замысел Claude: ','התוכנית של Claude: ','Claude\'s plan: ')+C.intent);}
  if(!A.car)A.car=(U.find(u=>u.sap&&!u.veh)||U.filter(u=>!u.veh).sort((a,b)=>b.men-a.men)[0]||U[0]).id;
  oaiNote(T3(`Командую нашей стороной (${OAI_N[S.ourAI][0]}). Заряд несёт ${U_(A.car).call}.`,`מפקד על הצד שלנו (${OAI_N[S.ourAI][1]}). את המטען נושא ${U_(A.car).call}.`,`In command of our side (${OAI_N[S.ourAI][2]}). ${U_(A.car).call} carries the charge.`));
  if(P.stage){const B=S.ourBase,dx=B.x-O.x,dy=B.y-O.y,l=Math.hypot(dx,dy)||1;A.stage={x:O.x+dx/l*260,y:O.y+dy/l*260};
    U.forEach((u,i)=>oaiOrd(u,'move',A.stage.x+(i-(U.length-1)/2)*16,A.stage.y,0,i?'':T3('сбор всех отрядов перед городом, сначала смотрим Ястребом','כינוס כל הצוותים לפני העיר, קודם סורקים עם זיק','all teams gather short of the town; the Hawk looks first')));}
  else oaiRingGo(U,P,A);return A;}
function oaiRingGo(U,P,A){const O=S.obj,R=oaiRing();let bi=0;A.phase='ring';A.ringT=S.t;
  let rest=U.filter(u=>u.id!==A.car);const C=S.ourAI==='claude'&&S.ocp;
  if(C){const used=new Set();rest=rest.filter(u=>{const t=C.tasks[u.id];if(!t)return true;
      if(t.task==='occupy'||t.task==='overwatch'){const B=BN(t.b);used.add(t.b);oaiOrd(u,'occupy',B.cx,B.cy,t.b,t.task==='overwatch'?T3(`прикрытие с фланга, здание ${t.b}`,`חיפוי מהאגף, מבנה ${t.b}`,`flank cover, building ${t.b}`):'');return false;}
      if(t.task==='reserve'){u.oai.reserve=1;oaiNote(`${u.call} — ${T3('в резерве','בעתודה','in reserve')}`);return false;}
      if(t.task==='escort'){u.oai.escort=1;return false;}return true;});
    for(let i=R.length-1;i>=0;i--)if(used.has(R[i].n))R.splice(i,1);}
  // a team sent alone to a flank: the mistake a hunter is waiting for
  let slip=null;if(rest.length>=3&&Math.random()<P.slip){const s=Math.random()<.5?1:-1,dx=S.ourBase.x-O.x,dy=S.ourBase.y-O.y,l=Math.hypot(dx,dy)||1,px=-dy/l*s,py=dx/l*s;
    const fb=BL.filter(b=>!S.destroyed[b.n]).map(b=>({b,d:Math.hypot(b.cx-(O.x+px*150),b.cy-(O.y+py*150))})).sort((a,b)=>a.d-b.d)[0];
    if(fb&&fb.d<70){slip=rest[rest.length-1];oaiOrd(slip,'occupy',fb.b.cx,fb.b.cy,fb.b.n,T3(`один на фланг, здание ${fb.b.n}: прикрывает ${s*px>0?'восток':'запад'}`,`לבד לאגף, מבנה ${fb.b.n}: מחפה על ה${s*px>0?'מזרח':'מערב'}`,`alone to the flank, building ${fb.b.n}: covers the ${s*px>0?'east':'west'}`));}}
  rest.filter(u=>u!==slip).forEach((u,i)=>{const b=R[bi];
    if(!u.veh&&b){bi++;oaiOrd(u,'occupy',b.cx,b.cy,b.n,i?'':T3('занимаем кольцо домов вокруг объекта','תופסים את טבעת הבתים סביב היעד','we take the ring of houses round the objective'));}
    else if(u.veh){u.oai.carWait={x:O.x+(i-1)*16,y:O.y+HOLD_R-10};oaiNote(`${u.call} — ${T3('машина ждёт, пока пешие подойдут к кольцу','הרכב מחכה עד שהרגליים יגיעו לטבעת','the car waits until the foot teams reach the ring')}`);}
    else oaiOrd(u,'move',O.x+(i-1)*16,O.y+HOLD_R-10);});
  if(!P.stage)oaiCarGo(A,'');}
// nothing going on round the team: no fight, no decision on a card in force, no fresh order or card
function oaiCalm(u,s){const o=u.oai||{};return!u.cont.length&&!u.ftMode&&!critPending(u.id)&&S.t-(o.ordT||-1e9)>s&&S.t-(o.cardT||-1e9)>90&&S.t-(u.contT||-1e9)>45;}
function oaiCarGo(A,why){const u=U_(A.car),O=S.obj;if(!u||u.men<=1)return;A.carGo=S.t;for(const x of infs())x.carry=x===u&&!S.charge.us;const v=A.via&&!A.viaDone?A.via:null,p=v||{x:O.x,y:O.y+8};
  oaiOrd(u,'move',p.x,p.y,0,v?(why?why+'; ':'')+T3('в обход, через ','בעקיפה, דרך ','round the flank, via ')+cell(v.x,v.y):why);
  for(const e of infs())if(e.oai&&e.oai.escort&&e.men>1&&e!==u)oaiOrd(e,'move',p.x+14,p.y+14,0,'');}
// someone else carries the charge now
function oaiNewCar(A,U){const O=S.obj,c=U.filter(u=>u.men>=3&&!u.veh&&u.st!=='retreat').sort((a,b)=>oaiD(a,O)-oaiD(b,O))[0];if(!c)return;const old=U_(A.car);if(old)old.carry=false;A.car=c.id;A.carGo=0;
  oaiNote(T3(`${old?old.call+' выбит, ':''}заряд теперь у ${c.call}`,`${old?old.call+' נפגע, ':''}המטען עכשיו אצל ${c.call}`,`${old?old.call+' is knocked out, ':''}${c.call} has the charge now`));}
function oaiTick(){if(!oaiOn()||S.t<(S.oaiT||0)||OCP.st==='wait')return;S.oaiT=S.t+5;const P=oaiP(),O=S.obj,U=infs().filter(u=>u.men>0);if(!U.length)return;
  U.forEach(u=>{u.oai=u.oai||{};u.max0=u.max0||u.men+u.wounded;if(S.charge.us)u.carry=false;});
  const A=S.oai||(S.oai=oaiStart(U,P));while(CRIT.length&&CRIT[0])oaiCard(CRIT[0]);
  const E=oaiEn(120),inC=E.filter(k=>oaiD(k,O)<HOLD_R+10);
  // the Hawk: where the danger is, else the objective; on a battery change the careful one asks for the satellite
  if(S.t-(A.scanT||-1e9)>P.scan&&!(S.uav&&S.uav.scan)){A.scanT=S.t;const near=E.filter(k=>U.some(u=>oaiD(u,k)<250)).sort((a,b)=>b.men-a.men)[0],p=near||O;
    if(uavUp())hq(T3(`Ястреб, я Кобра-6. Просканировать район: квадрат ${cell(p.x,p.y)}. Цели на карте — подтвердить или снять, новые — доложить. Приём.`,`זיק, כאן צפע. סרוק את האזור: משבצת ${cell(p.x,p.y)}. את המטרות במפה — לאמת או להוריד, חדשות — לדווח. עבור.`,`Hawk, this is Cobra-6. Scan the area: grid ${cell(p.x,p.y)}. Confirm or clear the targets on the map, report new ones. Over.`),{k:'scan',x:p.x,y:p.y});
    else if(P.stage&&S.t-(A.satT||-1e9)>300){A.satT=S.t;hq(T3(`Разведка, я Кобра-6. Ястреб на смене батареи. Прошу снимок со спутника: квадрат ${cell(p.x,p.y)}. Приём.`,`מודיעין, כאן צפע. זיק בהחלפת סוללה. מבקש צילום לוויין: משבצת ${cell(p.x,p.y)}. עבור.`,`Intel, this is Cobra-6. Hawk is changing its battery. Request a satellite picture: grid ${cell(p.x,p.y)}. Over.`),{k:'sat',x:p.x,y:p.y});}}
  // the careful one: everyone at the gathering point (or 2.5 minutes), then the ring
  if(A.phase==='stage'){if(U.every(u=>oaiD(u,A.stage)<70)||S.t-A.t0>150){oaiNote(T3('все собраны, идём к кольцу домов','כולם התכנסו, נעים לטבעת הבתים','all gathered, on to the ring of houses'));oaiRingGo(U,P,A);}return;}
  {const c=U_(A.car);if(A.via&&!A.viaDone&&c&&oaiD(c,A.via)<45){A.viaDone=1;oaiCarGo(A,'');}}
  let car=U_(A.car);if(!car||car.men<=1||car.st==='retreat'&&!S.charge.us){oaiNewCar(A,U);car=U_(A.car);}
  // the charge: the careful one waits until most of the ring is held
  if(car&&!S.charge.us&&!A.carGo){const held=U.filter(u=>u!==car&&u.oai.goal&&u.st==='hold'&&oaiD(u,u.oai.goal)<40).length;
    if(held>=Math.ceil((U.length-1)/2)||S.t-A.ringT>240)oaiCarGo(A,T3('кольцо держим, несёт заряд к объекту','הטבעת בידינו, מביא את המטען ליעד','the ring is held; taking the charge to the objective'));}
  if(car&&!S.charge.us&&!S.charge.them&&car.st==='hold'&&oaiD(car,O)<40){
    if(inC.length){A.clear0=null;}else{if(A.clear0==null)A.clear0=S.t;
      if(S.t-A.clear0>=P.clear&&S.t-(A.plantT||-1e9)>30){A.plantT=S.t;oaiAct(car,'mplant',P.clear?T3(`в круге чисто ${P.clear} с — ставим заряд`,`העיגול נקי ${P.clear} שנ׳ — מציבים מטען`,`the circle has been clear for ${P.clear} s — planting`):T3('ставим заряд сразу','מציבים מטען מיד','planting at once'));}}}
  else if(car&&!S.charge.us&&A.carGo&&car.st==='hold'&&oaiD(car,O)>=40&&oaiCalm(car,60))oaiCarGo(A,'');
  else if(car&&!S.charge.us&&A.carGo&&(car.occupy||car.st==='assault')&&oaiD(car,O)>=40&&!car.cont.length&&!critPending(car.id)&&S.t-(car.oai.ordT||0)>20)oaiCarGo(A,T3('носитель отвлёкся — назад к объекту','נושא המטען הוסח — חזרה ליעד','the carrier was drawn away — back to the objective')); // stopped on the way: go on
  // the enemy's charge: the nearest fit team defuses, one more into the circle
  if(S.charge.them){const df=U_(A.df);if(!df||df.men<=1||df.st==='retreat'){const c=U.filter(u=>u.men>=3&&u.st!=='retreat').sort((a,b)=>oaiD(a,O)-oaiD(b,O));
      if(c[0]){A.df=c[0].id;oaiAct(c[0],'mdefuse',T3('заряд противника на объекте — обезвреживаем','מטען האויב ביעד — מנטרלים','the enemy charge is on the objective — defusing'));
        if(c[1]&&oaiD(c[1],O)>HOLD_R)oaiOrd(c[1],'move',O.x+12,O.y+12,0,T3('в круг, прикрыть обезвреживание','לעיגול, לחפות על הנטרול','into the circle, to cover the defusing'));}}}else A.df=null;
  // known enemy in the circle and none of ours there: the nearest free team goes in
  if(inC.length&&!U.some(u=>oaiD(u,O)<HOLD_R)&&S.t-(A.circT||-1e9)>30){const c=U.filter(u=>u.men>=3&&u.st!=='retreat'&&u.id!==A.car).sort((a,b)=>oaiD(a,O)-oaiD(b,O))[0];
    if(c){A.circT=S.t;oaiOrd(c,'move',O.x,O.y+10,0,T3(`в круге противник (цель ${inC[0].no}), выбить`,`בעיגול יש אויב (מטרה ${inC[0].no}), לפנות אותו`,`enemy in the circle (target ${inC[0].no}): drive it out`));}}
  {const foot=U.filter(u=>!u.veh&&u.oai.goal&&!u.oai.reserve),at=foot.filter(u=>oaiD(u,u.oai.goal)<80).length;
    for(const u of U)if(u.oai.carWait&&(at>=Math.ceil(foot.length/2)||S.t-A.ringT>240)){const p=u.oai.carWait;u.oai.carWait=null;oaiOrd(u,'move',p.x,p.y,0,T3('пешие у кольца — машина выдвигается','הרגליים בטבעת — הרכב יוצא','the foot teams are at the ring — the car moves up'));}}
  for(const u of U){const o=u.oai,mx=u.max0;
    // battered in a fight: pull back towards the start line (the game itself asks who covers)
    if(!o.wd&&u.st!=='retreat'&&u.cont.length&&u.men<=mx*P.bat&&u.id!==A.df){o.wd=S.t;const B=S.ourBase,d=Math.hypot(B.x-u.x,B.y-u.y)||1;
      oaiOrd(u,'retreat',u.x+(B.x-u.x)/d*150,u.y+(B.y-u.y)/d*150,0,T3(`потери (в строю ${u.men} из ${mx}) — отходит`,`אבדות (כשירים ${u.men} מתוך ${mx}) — נסוג`,`losses (${u.men} of ${mx} fit) — pulling back`));continue;}
    // back into the fight after two quiet minutes
    if(o.wd&&P.back&&!u.cont.length&&S.t-o.wd>120&&u.men>=Math.max(3,mx*.5)&&u.wounded<=1&&o.goal&&u.st==='hold'){o.wd=0;oaiOrd(u,o.goal.kind,o.goal.x,o.goal.y,o.goal.b,T3('отдышались — назад на позицию','התאוששו — חזרה לעמדה','caught its breath — back to its position'));continue;}
    if(o.wd)continue;
    // a team in trouble: a free team nearby comes to help
    if(P.help&&u.cont.length&&S.t-(o.helpT||-1e9)>90){const foe=E.filter(k=>oaiD(k,u)<160).reduce((s,k)=>s+k.men,0);
      if(foe>u.men*1.3){const h=U.filter(x=>x!==u&&x.id!==A.car&&x.id!==A.df&&!x.cont.length&&!x.oai.wd&&x.men>=4&&x.st==='hold'&&(x.oai.reserve||oaiD(x,u)<350)).sort((a,b)=>(b.oai.reserve?1:0)-(a.oai.reserve?1:0)||oaiD(a,u)-oaiD(b,u))[0];
        if(h){o.helpT=S.t;h.oai.reserve=0;const d=oaiD(h,u)||1;oaiOrd(h,'move',u.x+(h.x-u.x)/d*40,u.y+(h.y-u.y)/d*40,0,T3(`на помощь ${u.call}: против них около ${foe}`,`לעזרת ${u.call}: מולם בערך ${foe}`,`to help ${u.call}: about ${foe} against them`));}}}
    // stopped short of its place with nothing going on: go on
    if(o.goal&&!o.reserve&&u.st==='hold'&&oaiD(u,o.goal)>60&&oaiCalm(u,60)&&u.id!==A.car)oaiOrd(u,o.goal.kind,o.goal.x,o.goal.y,o.goal.b,'');}}
// a red card: the answer by the style
function oaiPick(r){const k=r.key||'',h=!!oaiP().bold,n=r.btns.length;let i=r.def||0;
  if(k==='pl')i=0;else if(k.startsWith('wdx'))i=h?1:0;else if(k.startsWith('an'))i=h?1:0;
  else if(k.startsWith('ft')||k.startsWith('st')||k.startsWith('at'))i=h?0:i;
  return Math.min(i,n-1);}
function oaiCard(r){const i=oaiPick(r),b=r.btns[i],u=r.uid&&U_(r.uid);if(u){u.oai=u.oai||{};u.oai.cardT=S.t;}oaiNote(`${r.from||''}: «${b?b.t:'—'}»`);critAnswer(r,i);}
// on screen a card stays a moment so the one watching can read it
function oaiCards(rdt){if(!oaiOn()||!CRIT.length)return;const r=CRIT[0];r.aiW=(r.aiW||0)+rdt;if(r.aiW>=1.5)oaiCard(r);}
function oaiLine(){if(S.ourAI==='claude')return S.over?ocpNote():T3('Нашей стороной командует Claude (замысел — в журнале).','בצד שלנו מפקד Claude (התוכנית ביומן).','Our side is commanded by Claude (the plan is in the journal).');return OAI_ST[S.ourAI]?T3(`Нашей стороной командовал ИИ (${OAI_N[S.ourAI][0]}).`,`בצד שלנו פיקדה הבינה (${OAI_N[S.ourAI][1]}).`,`Our side was commanded by the AI (${OAI_N[S.ourAI][2]}).`):'';}
/* ---------- Claude in command of OUR side: "Claude vs Claude" when Claude also commands the enemy ---------- */
// On "Start mission" (the player's click) the page asks Claude for our battle plan, at the same moment as the enemy's plan
// and with no knowledge of it. The plan sets who carries the charge and by which route, which houses each team takes, who
// covers a flank, who stays in reserve, whether to gather first, how long the circle must be clear before planting, whether
// teams help each other and how boldly to answer the red cards. The AI above then fights by it. Checked like the enemy's plan.
var OCP={st:'off'};
OAI_ST.claude={stage:0,clear:8,scan:180,bat:.4,help:1,slip:0,back:1};OAI_N.claude=['Claude','Claude','Claude'];
OAI_ST.hasty.bold=1;
const OCP_TASKS=['carrier','occupy','overwatch','escort','reserve'];
function ocpPrompt(){const O=S.obj,lang=HE?'Hebrew':EN?'English':'Russian',me=cpRel(S.ourBase.x,S.ourBase.y),them=cpRel(S.enBase.x,S.enBase.y);
  const bl=BL.filter(b=>!S.destroyed[b.n]).map(b=>({b,d:Math.hypot(b.cx-O.x,b.cy-O.y),r:Math.abs((b.cx-S.ourBase.x)*(O.y-S.ourBase.y)-(b.cy-S.ourBase.y)*(O.x-S.ourBase.x))/(Math.hypot(O.x-S.ourBase.x,O.y-S.ourBase.y)||1)}))
    .filter(o=>o.d<260||o.r<70&&Math.hypot(o.b.cx-S.ourBase.x,o.b.cy-S.ourBase.y)<Math.hypot(O.x-S.ourBase.x,O.y-S.ourBase.y)).sort((a,b)=>a.d-b.d).slice(0,45)
    .map(o=>{const [x,y]=cpRel(o.b.cx,o.b.cy);return`${o.b.n}:(${x},${y})`;}).join(' ');
  const grp=infs().map(u=>{const c=CH[u.tt]||[];return`${u.id}: ${L2(TUX(u.tt).n)}, ${u.men} men, fire ${c[0]}, resilience ${c[1]}, stealth ${c[2]}, speed ${c[3]}, assault ${c[4]}, recon ${c[6]}${u.veh?', A CAR (fast, vulnerable while riding, cannot occupy a house)':''}${u.sap?', SAPPERS (plant in 40 s)':''}`;}).join('\n');
  const opp=(S.enOrder||[]).map(t=>L2(ENU[t].n)).join(', ');
  return`You command OUR side in a tactical night battle game (an IDF-style radio commander). Plan the battle so our side wins and loses as few men as possible. The enemy is commanded by another planner who wants to destroy us, not only to race; expect ambushes in houses beside our route, a feint on one flank and hunters that attack a team left alone, battered or in the open.
MAP (meters; x grows east, y grows SOUTH; the OBJECTIVE is at (0,0)): our start (${me[0]},${me[1]}); the enemy starts at (${them[0]},${them[1]}). Buildings near the objective and along our likely route, as number:(x,y): ${bl}
RULES: whoever plants a charge at the objective and holds it 5 minutes wins (planting takes 60 s, sappers 40 s; impossible while an enemy team is within 70 m of the objective). Destroying or driving off all enemy teams also wins. Teams inside buildings are hidden from drones and fight better. We have one reconnaissance drone (Hawk) that sees streets, not inside buildings; the enemy has one too. The enemy force (from Intel): ${L2(NAT_S().gen)}: ${opp}.
OUR TEAMS:
${grp}
TASKS (one per team): carrier (exactly one team; it plants the charge), occupy (needs "building": take the house and hold it — best a ring of houses within 100 m of the objective), overwatch (needs "building": hold a house on a flank and fire), escort (moves with the carrier), reserve (waits at the start line and goes to help a team in trouble).
Reply with ONLY a JSON object like:
{"intent":"two short sentences in ${lang}: your idea of the battle","approach":"gather|direct","carrierRoute":"direct|east|west","plantAfter":10,"help":true,"cards":"careful|bold","tasks":[{"team":"${(infs()[0]||{}).id}","task":"occupy","building":53}]}
approach: gather = all teams gather short of the town while the drone looks first; plantAfter = seconds (0-30) the circle must be free of known enemies before planting; cards = how to answer "the enemy blocks our way" questions (careful = as the team advises, bold = always fight through).`;}
function ocpFail(why){OCP={st:'failed',why};S.ocp=null;cpOverlay();}
async function ocpRequest(){OCP={st:'wait',t0:performance.now()};S.ocp=null;cpOverlay();
  let sample=null;try{sample=window.claude&&window.claude.use?await window.claude.use('sample'):null;}catch(e){sample=null;}
  if(OCP.st!=='wait')return;if(!sample){ocpFail('unavailable');return;}
  const ctl=new AbortController();OCP.ctl=ctl;
  try{const plan=await sample.json(ocpPrompt(),{signal:ctl.signal,cache:false});if(OCP.st!=='wait')return;ocpApply(plan);}
  catch(e){if(OCP.st==='wait')ocpFail((e&&e.code)||'error');}}
function ocpApply(p){const ids=new Set(infs().map(u=>u.id)),bOk=n=>Number.isInteger(n)&&n>=1&&n<=BL.length&&!S.destroyed[n];
  const out={intent:String((p&&p.intent)||'').slice(0,400),approach:p&&p.approach==='gather'?'gather':'direct',route:['east','west','direct'].includes(p&&p.carrierRoute)?p.carrierRoute:'direct',
    clear:Math.max(0,Math.min(30,Math.round(+(p&&p.plantAfter))||0)),help:!(p&&p.help===false),bold:p&&p.cards==='bold'?1:0,tasks:{}};
  let car=0;for(const t of (p&&Array.isArray(p.tasks)?p.tasks:[])){const g=String(t&&(t.team||t.group)||''),k=String(t&&t.task||'');if(!ids.has(g)||!OCP_TASKS.includes(k)||out.tasks[g])continue;
    const b=Number(t.building);if((k==='occupy'||k==='overwatch')&&(!bOk(b)||U_(g).veh))continue;if(k==='carrier'){if(car)continue;car++;}
    out.tasks[g]={task:k,b:bOk(b)?b:0};}
  S.ocp=out;OCP={st:'ready'};cpOverlay();}
function ocpSkip(){if(OCP.ctl)try{OCP.ctl.abort();}catch(e){}ocpFail('skipped');}
// the style in force: Claude's plan sets the numbers, without a plan Claude's seat is played as "normal"
function oaiP(){if(S.ourAI!=='claude')return OAI_ST[S.ourAI];const P=S.ocp;if(!P)return OAI_ST.normal;
  return{stage:P.approach==='gather'?1:0,clear:P.clear,scan:180,bat:.4,help:P.help?1:0,slip:0,back:1,bold:P.bold};}
function ocpNote(){if(S.ourAI!=='claude')return'';if(S.ocp)return T3(`Нашей стороной командовал Claude. Его замысел: ${S.ocp.intent||'—'}`,`בצד שלנו פיקד Claude. התוכנית שלו: ${S.ocp.intent||'—'}`,`Our side was commanded by Claude. Its plan: ${S.ocp.intent||'—'}`);
  return T3(`Нашей стороной командовал ИИ игры (Claude ${OCP.why==='skipped'?'пропущен':'недоступен'}).`,`בצד שלנו פיקדה הבינה של המשחק (Claude ${OCP.why==='skipped'?'דולג':'לא זמין'}).`,`Our side was commanded by the game AI (Claude ${OCP.why==='skipped'?'skipped':'unavailable'}).`);}
