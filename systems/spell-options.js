'use strict';
function spellInventory(x){return x.player?player.inventory:x.inventory;}
function spellItems(x){
 return Object.keys(spellInventory(x)||{}).filter(id=>{
  const g=GOODS[id],r=g?.effects?.restore;
  return (x.player?genuineCount(id):x.inventory[id])>0&&g?.kind==='item'&&r&&Object.keys(g.effects).length===1&&Object.keys(r).every(k=>['hp','mp','sp'].includes(k)&&r[k]>0);
 });
}
function spellOptions(a,t,s){
 const other=living(t.side).filter(x=>x!==t),options=[];
 const addActors=(key,label,pool)=>options.push({key,label,values:pool.map(x=>[x.id,actorName(x)])});
 if(['예감','쓰이지 않은 결말'].includes(s.name))options.push({key:'mode',label:'다음 판정',values:[['use',s.name==='예감'?'방어':'확정 성공 후 두 번 실패'],['pass','그대로 진행']]});
 if(['가면','평행 위상','의지의 전승','인과의 매듭','신성한 맹약','빛의 공명','차원 투영','허공의 주머니','생명의 저울'].includes(s.name))
  addActors('partner','두 번째 대상',s.name==='생명의 저울'?[...other,...living(t.side==='ally'?'enemy':'ally')]:other);
 if(['망자의 잔향','생명의 기적','사령 소환'].includes(s.name))addActors('corpse','전투 불능 아군',spellDead(a.side).filter(x=>s.name==='망자의 잔향'?!spellLedger(x).echoUsed:s.name==='사령 소환'?!!spellLedger(x).lastWeapon:!x.rewarded&&!bodyRecoveryBlocked(x)&&!hasStatus(x,'noRevive')));
 if(['공간 주머니','허공의 주머니'].includes(s.name))options.push({key:'item',label:'보관 물품',values:spellItems(t).map(id=>[id,GOODS[id].name])});
 if(['혼성','기억 위장'].includes(s.name)){
  const elements=s.name==='혼성'?magicKnown(t).map(id=>MAGIC[id]?.element):battle.actors.map(x=>spellLedger(x).lastElement);
  options.push({key:'element',label:'속성',values:[...new Set(elements.filter(Boolean))].map(el=>[el,ELEMENTS[el]])});
 }
 if(['용융','무구 파쇄','장비 침식'].includes(s.name)){
  const gear=s.name==='장비 침식'?equippedItems(t).map(id=>GOODS[id]):spellMetal(t);
  options.push({key:'gear',label:'장비',values:gear.filter(Boolean).map(g=>[equippedItems(t).find(k=>GOODS[k]===g),g.name])});
 }
 if(['시간 연장','시간 단축','효과 희석','뒤틀린 축복'].includes(s.name)){
  const statuses=spellBuffs(t,s.name==='시간 단축').filter(x=>!['효과 희석','뒤틀린 축복'].includes(s.name)||x.id==='stat');
  options.push({key:'effect',label:'상태',values:statuses.map(x=>[String(t.statuses.indexOf(x)),(STATE_LABELS[x.id]||x.id)+' '+(x.key||'')+' '+x.turns+'턴'])});
 }
 if(['합금 개질','금속 재구성'].includes(s.name))options.push({key:'form',label:'물리 유형',values:[['slash','베기'],['pierce','찌르기'],['blunt','둔기']]});
 if(s.name==='기상의 지배')options.push({key:'weather',label:'제거할 효과',values:[...new Set((battle.spellQueue||[]).filter(x=>x.left&&['연기 생성','안개 장막','독무'].includes(x.name)).map(x=>x.name))].map(n=>[n,n])});
 if(s.name==='신체 재구성')options.push({key:'part',label:'재생 부위',values:Object.keys(t.body.parts).filter(k=>canRestoreLimb(t,k)).map(k=>[k,BODY_PARTS[k]])});
 return options;
}
function spellSelectOptions(root,a,t,s){
 const choices=battle.spellChoices??={};
 const k=[a.id,s.name,t.id].join(':');
 const selected=choices[k]??={};
 let valid=true;
 for(const {key,label,values} of spellOptions(a,t,s)){
  if(!values.length){root.append(paragraph(label+' 없음'));valid=false;continue;}
  if(!values.some(([v])=>v===selected[key]))selected[key]=values[0][0];
  const row=document.createElement('label'),select=document.createElement('select');
  row.textContent=label+' ';
  for(const [v,text] of values){
   const opt=document.createElement('option');opt.value=v;opt.textContent=text;select.append(opt);
  }
  select.value=selected[key];select.addEventListener('change',()=>{selected[key]=select.value;});
  row.append(select);root.append(row);
 }
 return valid;
}
function spellChoices(a,t,s){return battle?.spellChoices?.[[a.id,s.name,t.id].join(':')]||{};}
function spellPartner(a,t,s){
 const id=spellChoices(a,t,s).partner;
 return battle.actors.find(x=>x.id===id&&x!==t&&spellAlive(x))||living(t.side).find(x=>x!==t);
}
function spellCorpse(a,t,s){
 const ids=spellOptions(a,t,s).find(x=>x.key==='corpse')?.values||[];
 const id=spellChoices(a,t,s).corpse;
 return spellActor(ids.some(([v])=>v===id)?id:ids[0]?.[0]);
}
function spellPocketConsume(q,t,recipient){
 if(!spellAlive(t)||!spellAlive(recipient)||!spellItems(t).includes(q.item))return false;
 const transfer=recipient!==t;
 if(transfer&&inventoryCount(spellInventory(recipient))>=(recipient.player?limits():actorLimits(recipient)).inventory)return false;
 if(t.player)addGood(q.item,-1);else if(--t.inventory[q.item]===0)delete t.inventory[q.item];
 if(transfer){
  if(recipient.player)addGood(q.item,1);else recipient.inventory[q.item]=(recipient.inventory[q.item]||0)+1;
 }else changeStatusResources(t,GOODS[q.item].effects.restore);
 log(actorName(recipient)+' / '+GOODS[q.item].name+(transfer?' 전달':' 사용'));q.left=0;return true;
}
function spellItemActions(root,a){
 const q=spellState(a,'공간 주머니');
 if(q&&spellItems(a).includes(q.item))root.append(button(GOODS[q.item].name+' / 공간 주머니에서 사용',()=>{
  if(battle?.waiting&&battle.activeId===a.id&&q.left&&spellPocketConsume(q,a,a))render();
 }));
}
function spellResolveGear(a,t,id,s){
 const opt=spellChoices(a,t,s);
 switch(s.name){
  case '공간 주머니':case '허공의 주머니':{
   const q=spellPlan(a,t,id,s,s.name==='공간 주머니'?3:2);
   q.item=opt.item||spellItems(t)[0];q.partner=spellPartner(a,t,s)?.id;return true;
  }
  case '합금 개질':case '금속 재구성':{
   const q=spellPlan(a,t,id,s,3);q.form=opt.form||'slash';return true;
  }
  case '공간 인장':spellPlan(a,t,id,s,2);return true;
  case '금속 접합':{
   const locked=t.statuses.find(x=>x.id==='magicDisarm'||x.id==='brokenWeapon');
   if(locked){const q=spellPlan(a,t,id,s,3);q.original=copy(locked);t.statuses.splice(t.statuses.indexOf(locked),1);}
   return true;
  }
  case '무장 해제':{
   if(!spellState(t,'불괴의 무장')){
    if(spellMetal(t).some(x=>x.weaponPower)&&!isImmune(t,'magicDisarm'))spellPlan(a,t,id,s,1);
    else spellPlan(a,t,id,s,1).fixed=true;
   }return true;
  }
 }
 return false;
}
function spellPhysicalForm(a,s,weapon){
 const form=spellState(a,'금속 재구성')?.form;
 return form||s.damageType||(/spear|rapier|bow|dagger/.test(weapon?.weaponType)?'pierce':/sword|axe/.test(weapon?.weaponType)?'slash':'blunt');
}
function spellExtraProtection(a,t,s,kind,hit,n){
 const l=spellLedger(t),alloy=spellState(t,'합금 개질');
 if(alloy&&kind==='art'){
  const form=spellPhysicalForm(a,s,weaponForSkill(a,s));
  if(form===alloy.form)n*=.65;else if(form===({slash:'pierce',pierce:'blunt',blunt:'slash'})[alloy.form])n*=1.15;
 }
 if(s.name==='강철 폭우'&&hit>=2&&l.shield){
  const extra=Math.min(l.shield,n);l.shield-=extra;l.blocked+=extra;
 }
 if(s.name==='홍염창'&&l.shield)n+=Math.min(l.shield,n*.5);
 if(s.name==='공간 절단'&&spellState(t,'유동의 방벽'))n+=Math.min(n*.3,(s.damage+effective(a).magicPower*2)*.5);
 const exit=battle.spellQueue?.find(q=>q.name==='세계의 바깥'&&q.side===t.side&&q.left);
 if(exit&&s.area!=='single'&&!battle.escapeUsed){
  const group=living(t.side).filter(x=>s.area==='all'||spellRow(x)===spellRow(t));
  if(group.length===living(t.side).length&&group.every(x=>x.current.hp<=n)){
   const saved=group.sort((x,y)=>x.current.hp/effective(x).hp-y.current.hp/effective(y).hp)[0];
   battle.escapeUsed=true;exit.left=0;battle.escapeHit={serial:battle.spellSerial,id:saved.id};
  }
 }
 if(battle.escapeHit?.serial===battle.spellSerial&&battle.escapeHit.id===t.id)return 0;
 return n;
}
