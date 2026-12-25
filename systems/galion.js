'use strict';

const GALION_REGION='poliden_city_3';
const GALION_EVENTS=new Set(['galionGate','galionHall','galionBasementGate','galionPrison','galionStore','galionLibrary','galionLab','galionGuardFight']);
const LOCK_SPELLS=['unlock','opening'];

function neutralSpell(skill) {return skill.neutral===true;}
function combatSpellAllowed(actor,skill) {
  if (LOCK_SPELLS.some(id=>MAGIC[id]===skill)) return false;
  const target=actor.side==='ally' ? battle?.actors.find(a=>a.id===battle.targetId) : living('ally')[0];
  if (skill===MAGIC.telekinesis) return actor.side==='ally' ? !!target && target.position==='back' : living('ally').some(a=>a.position==='back');
  return true;
}
function castDelay(skill,kind,actor=heroBody()) {return kind==='magic' ? hasFlag(actor,'skipChant')?0:1 : skill?.castTurns || 0;}
function castBodyPart(skill,kind,actor=null) {const part=skill.castPart || (kind==='magic'?'neck':'torso');return actor&&!actor.body?.parts[part]?'torso':part;}
function startSpellCast(actor,target,kind,id) {
  const skill=(kind==='magic'?MAGIC:ARTS)[id];
  if (!target || target.current.hp<=0 || actor.current.hp<=0 || !canPrepareCast(actor,skill,kind) || !usable(actor,kind,id)) return false;
  if (!(devFlag('freeAP') && devPartyActor(actor))) actor.ap-=spellActionCost(actor,skill,kind);
  if(spellLedger(actor).chargePenalty&&(skill.castTurns||['열핵 폭발','폭화구','신체 재구성'].includes(skill.name)))spellLedger(actor).chargePenalty=false;
  actor.guarding=false;actor.guardProfile=null;
  actor.waitedRound=battle.round;
  actor.pendingCast={kind,id,targetId:target.id,row:skill.area==="row"?spellRow(target):null,side:target.side,targetPart:battle.bodyTargets?.[target.id],part:castBodyPart(skill,kind,actor),round:battle.round+castDelay(skill,kind,actor)};
  actionNotice(actor,skill.name+(kind==='magic'?" / 영창":" / 시전 준비"));
  log(actorName(actor)+" / "+skill.name+' '+(kind==='magic'?'영창':'시전 준비')+" / "+BODY_PARTS[actor.pendingCast.part]);
  return true;
}
function resolveDueMagic(state) {
  for (const a of state.actors) {
    if (a.pendingCast?.kind==='magic' && (a.current.hp<=0 || blocked(a) || hasStatus(a,'silence') || hasStatus(a,'control') || customStatusFlag(a,'blockMagic'))) {
      delete a.pendingCast;
      a.waitedRound=state.round;
      actionNotice(a,'영창 취소');
      log(actorName(a)+" / 영창 취소");
    }
  }
  const due=state.actors.filter(a=>a.pendingCast?.kind==='magic' && a.pendingCast.round<=state.round);
  // 동시에 발동하는 경우 안티 매직이 먼저 주문을 끊습니다.
  due.sort((a,b)=>Number(b.pendingCast.id==='antiMagic')-Number(a.pendingCast.id==='antiMagic') || b.ap-a.ap);
  const actor=due[0];
  if (!actor) return false;
  const pending=actor.pendingCast;
  delete actor.pendingCast;
  actor.waitedRound=state.round;
  let target=state.actors.find(a=>spellAlive(a)&&(pending.row?a.side===pending.side&&spellRow(a)===pending.row:a.id===pending.targetId));
  // 전체 대상 주문은 영창 중 최초 지정 대상이 쓰러져도 같은 편의 생존자에게 발동한다.
  if(!target&&MAGIC[pending.id]?.area==='all'){
    const side=pending.side??state.actors.find(a=>a.id===pending.targetId)?.side;
    target=state.actors.find(a=>a.side===side&&spellAlive(a));
  }
  const part=target?.body.parts[pending.targetPart]?.hp>0 ? pending.targetPart : target && Object.keys(target.body.parts).find(key=>target.body.parts[key].hp>0);
  if (!target || actor.current.hp<=0 || towerFrozen(actor) || hasStatus(actor,'control') ||
      !usable(actor,'magic',pending.id,true) || doAction(actor,target,'magic',pending.id,MAGIC[pending.id].action==='attack'?part:null,true)===false) {
    actionNotice(actor,'영창 취소');
    log(actorName(actor)+" / 영창 취소");
  }
  return true;
}
function resolveGalionCombatSpell(id,actor,target) {
  if (id==='antiMagic') {
    const active=target?.pendingCast?.kind==='magic';
    if (active) {delete target.pendingCast;target.waitedRound=battle.round;}
    log(actorName(actor)+" / 안티 매직 -> "+(active?actorName(target)+'의 영창 취소':'취소할 영창 없음'));
  } else if (id==='telekinesis') {
    target.position='front';
    log(actorName(actor)+" / "+actorName(target)+'을 전열로 끌어옵니다.');
  } else if (id==='manaDrain') {
    const drained=Math.min(target.current.mp,Math.floor(effective(target).mp*.15),Math.max(0,effective(actor).mp-actor.current.mp));
    target.current.mp-=drained;actor.current.mp+=drained;
    log(actorName(actor)+" / 마나 드레인 -> MP "+drained+' 흡수');
  } else return false;
  return true;
}
function magicScholarQualified() {
  const known=new Set(player.knownMagic);
  const spells=Object.entries(CONTENT_DATA.tables.magic).filter(([id,spell])=>spell.schoolMagic);
  if (spells.filter(([id,spell])=>spell.element==='none' && known.has(id)).length>=20) return true;
  return Object.keys(ELEMENTS).filter(id=>id!=='none').some(element=>{
    const group=spells.filter(([,spell])=>spell.element===element);
    return group.length>0 && group.every(([id])=>known.has(id));
  });
}
function sabraScale(actor) {
  const peers=battle.actors.filter(a=>a!==actor && a.side===actor.side && a.current.hp>0);
  if (!peers.length) return .5;
  const deficit=peers.reduce((n,p)=>{
    const current=p.player ? player.current.sanity : p.current.sanity ?? p.stats.sanity ?? BASE_STATS.sanity;
    const maximum=p.player ? getStats().sanity : p.stats.sanity ?? BASE_STATS.sanity;
    return n+1-clamp(current/Math.max(1,maximum),0,1);
  },0)/peers.length;
  const afraid=peers.filter(p=>hasStatus(p,'fear'));
  const fear=afraid.reduce((sum,p)=>sum+stateStacks(p,'fear'),0);
  return clamp(.5+deficit+afraid.length*.12+fear*.08,.5,2);
}

function galionGo(event) {
  if (battle || player.dead || player.region!==GALION_REGION) return false;
  const ok=arrive(event,{keepLocation:true});
  render();
  return ok && currentEvent===event;
}
function identityCredentials() {
  return player.importantItems.identityCard ? {name:player.name,social:player.social,job:player.job} : null;
}
function isGalionScholar() {return identityCredentials()?.job==='magicScholar';}
function galionInfiltrate(destination) {
  if(isIntoxicated())return;
  if (battle || player.dead || !['galionGate','galionBasementGate'].includes(currentEvent)) return;
  if (getStats().magicPower===0 && player.current.mp===0 && Math.random()<.12) galionGo(destination);
  else galionFight(destination);
}
function galionFight(destination) {
  if (!galionGo('galionGuardFight')) return;
  player.galion.afterFight=destination;
  startBattle(['galionGuard','galionGuard'],{notice:currentEventNarration()});
  render();
}
function finishGalionScene() {arrive('camp');render();}
function galionUnlock(id,callback) {
  if (battle || player.dead || player.magicSealed || !player.knownMagic.includes(id) || player.current.mp<MAGIC[id].cost) return;
  player.current.mp-=MAGIC[id].cost;
  callback();
}
function unlockChoice(root,id,text,callback) {
  if (player.knownMagic.includes(id)) root.append(button(text,()=>galionUnlock(id,callback),player.magicSealed || player.current.mp<MAGIC[id].cost));
}
function renderGalion(root) {
  if (!GALION_EVENTS.has(currentEvent)) return false;
  disableWorldActions();
  const go=(name,event)=>root.append(button(name,()=>galionGo(event)));
  const leave=()=>root.append(button('탑 떠나기',finishGalionScene));
  if (currentEvent==='galionGate' || currentEvent==='galionBasementGate') {
    const cellar=currentEvent==='galionBasementGate';
    const inside=cellar?'galionPrison':'galionHall';
    if (!cellar) root.append(button('신분증 보여 주기',()=>{
      if (isGalionScholar()) galionGo(inside);
      else {appendEventStory('response',"경비가 신분증을 돌려줍니다. \"마법학자만 출입할 수 있습니다.\"");render();}
    },!player.importantItems.identityCard));
    root.append(button('숨어서 잠입하기',()=>galionInfiltrate(inside)),button('경비 마법사와 전투하기',()=>galionFight(inside)));
    if (cellar) go('회랑으로 돌아가기','galionHall');else leave();
  } else if (currentEvent==='galionGuardFight') {
    const next=player.galion.afterFight;
    if (hasBattleAftermath() && next) go('경비 구역 통과하기',next);
    leave();
  } else if (currentEvent==='galionHall') {
    go('지하 감옥으로 가기','galionBasementGate');
    go('창고로 가기','galionStore');
    go('서재로 가기','galionLibrary');
    go('연구실로 가기','galionLab');
    leave();
  } else if (currentEvent==='galionPrison') {
    renderSabra(root);
    go('회랑으로 돌아가기','galionHall');
  } else {
    if (currentEvent==='galionStore') {renderGalionStore(root);if (player.galion.chestCaught) return true;}
    if (currentEvent==='galionLibrary') renderGalionLibrary(root);
    if (currentEvent==='galionLab') renderGalionLab(root);
    go('회랑으로 돌아가기','galionHall');
  }
  return true;
}
function renderSabra(root) {
  if (namedJoined('sabra') || namedDead('sabra')) {
    root.append(paragraph('감방이 비어 있습니다.'));
    return;
  }
  const g=player.galion;
  const free=g.sabraReturnAt>player.elapsedHours;
  const freed=()=>{
    if (g.sabraReturnAt && g.sabraReturnAt<=player.elapsedHours) appendEventStory('response',"\"다시 잡혔습니다. 문을 잠그는 건 저 사람들 전문이더군요. 이번에는 같이 나가 주실래요?\"");
    else appendEventStory('response',"\"저는 사브라입니다. 멀쩡한 사람이 겁에 질릴 때 왜 마력이 달라지는지 연구했습니다. 경비가 보고서를 읽고는 제 방부터 잠갔지요.\"");
    g.sabraReturnAt=player.elapsedHours+20*24;
    recordNamedMeeting('sabra');
    render();
  };
  if (!free) {
    if (g.sabraReturnAt) root.append(paragraph("사브라가 다시 철창 안에 있습니다. \"이번에는 제가 세어 봤어요. 탑 밖에서 스무 날을 버텼더군요.\""));
    root.append(paragraph('간수 책상에 감방 열쇠가 놓여 있습니다. 철창에는 물리 자물쇠가 달려 있습니다.'));
    root.append(button('감방 열쇠로 풀어 주기',freed));
    unlockChoice(root,'spell_metal_4_3','자물쇠 변형으로 감방 열기',freed);
    return;
  }
  root.append(paragraph('사브라가 열린 감방 문가에서 당신의 대답을 기다립니다.'));
  root.append(button('사브라를 동료로 받아들이기',()=>{
    if (joinNamed('sabra')) {appendEventStory('response','사브라는 경비 책상에서 연구 노트를 챙겨 당신을 따라 나섭니다.');render();}
  },player.allies.length>=MAX_COMPANIONS || playerFlag('loneWalker',false)));
  root.append(button('사브라만 풀어 주고 떠나기',()=>galionGo('galionHall')));
}
function renderGalionStore(root) {
  const g=player.galion;
  if (isGalionScholar()) {
    const box=g.box || (g.box={});
    const total=Object.values(box).reduce((sum,n)=>sum+n,0);
    root.append(paragraph("내 상자 / "+total+'/20개'));
    for (const id of Object.keys(player.inventory).filter(id=>genuineCount(id) && GOODS[id])) {
      root.append(button(GOODS[id].name+' 넣기',()=>{
        if (!isGalionScholar() || !genuineCount(id) || Object.values(box).reduce((s,n)=>s+n,0)>=20) return;
        addGood(id,-1);box[id]=(box[id]||0)+1;render();
      },total>=20));
    }
    for (const [id,n] of Object.entries(box)) root.append(button(GOODS[id].name+" 꺼내기 / "+n+'개',()=>{
      if (!isGalionScholar() || !box[id] || inventoryCount()>=limits().inventory) return;
      if (!--box[id]) delete box[id];
      addGood(id);render();
    },inventoryCount()>=limits().inventory));
  }
  if (!g.otherChestOpened) unlockChoice(root,'spell_metal_4_3','자물쇠 변형으로 다른 학자의 상자 열기',()=>{
    g.otherChestOpened=true;
    offerLoot(['healthPotion_g3','book_magicMissile','book_manaDrain']);
    if (Math.random()<.5) {
      g.chestCaught=true;
      appendEventStory('response','걸쇠가 풀리는 소리에 경비가 고개를 돌립니다. 들켰습니다.');
    } else appendEventStory('response','걸쇠가 조용히 풀립니다. 아무도 이쪽을 보지 않습니다.');
    render();
  });
  if (g.chestCaught) root.append(button('들이닥친 경비와 맞서기',()=>{delete g.chestCaught;galionFight('galionHall');}));
}
function renderGalionLibrary(root) {
  root.append(button('네라스 기록 열람하기',()=>galionGo('galionRecords')));
  for (const [element,label] of Object.entries(ELEMENTS)) {
    const group=document.createElement('details');
    const heading=document.createElement('summary');heading.textContent=label;group.append(heading);
    for (const [id,spell] of Object.entries(CONTENT_DATA.tables.magic).filter(([,s])=>s.schoolMagic && s.element===element && s.grade>=3 && s.grade<=5)) {
      const known=player.knownMagic.includes(id);
      group.append(button(spell.name+" / "+spell.grade+'급'+(known?" / 습득함":''),()=>{
        appendEventStory('response',spell.name+" - "+spell.description);
        if(!known){const book='book_'+id;if(genuineCount(book))readSchoolBook(book);else appendEventStory('response',GOODS[book].name+' 필요');}
        render();
      }));
    }
    root.append(group);
  }
}

function researchSources() {
  return player.knownMagic.filter(id=>MAGIC[id] && !MAGIC[id].requiredNamed &&
    !id.startsWith('research_') && !LOCK_SPELLS.includes(id) && !['towerStop','towerCurse','antiMagic','manaDrain','telekinesis'].includes(id));
}
function researchValues(id) {
  const spell=MAGIC[id];
  return {damage:spell.action==='attack'?spell.damage||0:0,
    healing:spell.action==='heal'?spell.damage||0:0,
    statuses:spell.statuses || []};
}
function researchSpell(name,base,power,condition,healing='') {
  const source=MAGIC[base], offense=power?MAGIC[power]:source, status=condition?MAGIC[condition]:source;
  if (!source || !offense || !status || source.element!==offense.element || source.element!==status.element ||
      source.action!==offense.action || !['attack','heal','buff','guard'].includes(source.action)) return null;
  const values=researchValues(power||base);
  const statuses=researchValues(condition||base).statuses;
  const damage=values.damage+values.healing;
  const recovery=healing ? MAGIC[healing] : null;
  if (healing && (!recovery || recovery.element!==source.element || recovery.action!=='heal' || source.action!=='attack')) return null;
  const selfHeal=recovery?.damage || 0;
  const hits=Math.max(1,Math.min(5,source.hits||1));
  const statusPower=statuses.reduce((sum,s)=>sum+5*(s.stacks||1)*(s.turns||1)*(s.chance??1),0);
  const guardPower=(source.guardProfile?.block||0)*20+(source.guardProfile?.magicBlock||0)*20;
  const strength=damage*hits*(source.area==='all'?1.8:source.area==='row'?1.35:1)+statusPower+guardPower+selfHeal*1.25;
  const cost=Math.ceil(7+strength*.32+strength**1.4*.018);
  return {name,description:'갈리온 탑에서 연구한 마법입니다.',element:source.element,action:source.action,
    target:source.target,area:source.area||'single',attackRange:source.attackRange||'ranged',damage,hits,
    statuses:copy(statuses),cost,complexity:Math.max(1,Math.min(8,Math.ceil(cost/20))),grade:Math.max(1,Math.min(5,6-Math.ceil(cost/16))),
    ...(selfHeal?{researchSelfHeal:selfHeal}:{}),...(source.guardProfile?{guardProfile:copy(source.guardProfile)}:{}),...(neutralSpell(source)?{neutral:true}:{})};
}
function installCraftedMagic(records) {
  if (!records || Array.isArray(records) || typeof records!=='object' || Object.keys(records).length>50) throw Error('연구 마법 기록 오류');
  const installed={};
  for (const [id,r] of Object.entries(records)) {
    if (!/^research_[1-9][0-9]?$/.test(id) || !r || typeof r.name!=='string' || !r.name.trim() || r.name.length>32 ||
        !Number.isSafeInteger(r.leakAt) || r.leakAt<0 || typeof r.leaked!=='boolean' ||
        [r.base,r.power,r.condition,r.healing ?? ''].some(s=>typeof s!=='string' || s.startsWith('research_') || (s && !MAGIC[s]))) throw Error('연구 마법 기록 오류');
    const spell=researchSpell(r.name,r.base,r.power,r.condition,r.healing);
    if (!spell) throw Error('연구 마법 구성 오류');
    installed[id]=spell;
  }
  for (const id of Object.keys(MAGIC)) if (id.startsWith('research_')) delete MAGIC[id];
  Object.assign(MAGIC,installed);
}
function validateGalionState(g) {
  if (!g || typeof g!=='object' || Array.isArray(g) || (g.box && (typeof g.box!=='object' || Array.isArray(g.box) ||
      Object.entries(g.box).some(([id,n])=>!GOODS[id] || !Number.isSafeInteger(n) || n<1) ||
      Object.values(g.box).reduce((s,n)=>s+n,0)>20)) ||
      (g.afterFight && !['galionHall','galionPrison'].includes(g.afterFight)) ||
      (g.sabraReturnAt!==undefined && (!Number.isFinite(g.sabraReturnAt) || g.sabraReturnAt<0))) throw Error('갈리온 탑 기록 오류');
}
function createResearchSpell(name,base,power=base,condition=base,healing='') {
  name=name.trim();
  const known=researchSources();
  if (currentEvent!=='galionLab' || player.dead || battle || !name || name.length>32 ||
      [base,power,condition].some(id=>!known.includes(id)) || healing && !known.includes(healing) ||
      Object.keys(player.craftedMagic).length>=50 || player.knownMagic.some(id=>MAGIC[id]?.name===name)) return false;
  const spell=researchSpell(name,base,power,condition,healing);
  if (!spell) return false;
  const id='research_'+(Object.keys(player.craftedMagic).length+1);
  const delay=20+Math.floor(Math.random()*31);
  const leaked=Math.random()<clamp(.025+spell.cost*.0005,.025,.09);
  player.craftedMagic[id]={name,base,power,condition,healing,leakAt:Math.floor(player.elapsedHours+delay*24),leaked};
  MAGIC[id]=spell;
  player.knownMagic.push(id);
  recordJourney("마법 연구 / "+name);
  return true;
}
function renderGalionLab(root) {
  const sources=researchSources();
  if (!sources.length) {root.append(paragraph('연구에 쓸 마법을 먼저 익혀야 합니다.'));return;}
  const name=document.createElement('input');name.maxLength=32;name.placeholder='새 마법 이름';name.setAttribute('aria-label','새 마법 이름');
  const select=label=>{const el=document.createElement('select');el.setAttribute('aria-label',label);return el;};
  const base=select('기본 마법'),power=select('위력 또는 회복량'),condition=select('부여 상태이상'),healing=select('명중 시 자기 회복');
  const options=(el,ids)=>{
    el.replaceChildren(...ids.map(id=>{const option=document.createElement('option');option.value=id;option.textContent=id ? MAGIC[id].name : '없음';return option;}));
    el.value=ids[0];
  };
  options(base,sources);
  const preview=paragraph('');
  const update=()=>{
    const spell=researchSpell(name.value,base.value,power.value,condition.value,healing.value);
    preview.textContent=spell ? [ELEMENTS[spell.element],'MP '+spell.cost,"위력 / 회복 "+spell.damage,...(spell.researchSelfHeal?['명중 시 자기 회복 '+spell.researchSelfHeal]:[]),'상태 '+(spell.statuses.map(s=>BATTLE_STATUSES[s.id]?.name||s.id).join(', ')||'없음')].join(" / ") : '';
  };
  const updateSources=()=>{
    const source=MAGIC[base.value];
    const compatible=sources.filter(id=>MAGIC[id].element===source.element);
    options(power,compatible.filter(id=>MAGIC[id].action===source.action));
    options(condition,compatible);
    options(healing,['',...compatible.filter(id=>source.action==='attack' && MAGIC[id].action==='heal')]);
    update();
  };
  base.addEventListener('change',updateSources);
  power.addEventListener('change',update);condition.addEventListener('change',update);healing.addEventListener('change',update);
  updateSources();
  for (const [label,el] of [['새 마법 이름',name],['기본 마법',base],["위력 / 회복량",power],['부여 상태이상',condition],['명중 시 자기 회복',healing]]) {
    const field=document.createElement('label');field.append(paragraph(label),el);root.append(field);
  }
  root.append(preview,button('마법 완성하기',()=>{
    if (!createResearchSpell(name.value,base.value,power.value,condition.value,healing.value)) return notify('마법 이름과 연구 재료를 확인하세요.');
    appendEventStory('response',name.value.trim()+'의 마법식을 완성했습니다.');render();
  }));
}
function assignLeakedMagic(enemies) {
  const available=Object.entries(player.craftedMagic).filter(([id,r])=>MAGIC[id] && r.leaked && r.leakAt<=player.elapsedHours);
  if (!available.length) return;
  for (const actor of enemies) {
    if (actor.namedId || !actor.magic.length || Math.random()>=.25) continue;
    const list=available.filter(([id])=>MAGIC[id].cost<=actor.current.mp && hasElementTalent(actor,MAGIC[id].element));
    if (!list.length) continue;
    list.sort(([a],[b])=>MAGIC[b].cost-MAGIC[a].cost);
    const id=list[0][0];
    actor.magic=[...new Set([...actor.magic,id])];
    actor.knownMagic=[...new Set([...actor.knownMagic,id])];
  }
}
