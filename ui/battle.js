"use strict";

// ui/battle.js: 관련 기능을 한 곳에 모아 관리합니다.
function battleLogRenderer(actors) {
  const sides=new Map(actors.map(actor=>[actorName(actor),actor.side]));
  const names=[...sides.keys()].sort((a,b)=>b.length-a.length).map(name=>name.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&'));
  if (!names.length) return line=>paragraph(line);
  const pattern=new RegExp('(^|[^\\p{L}\\p{N}_])('+names.join('|')+')','gu');
  return line=>{
    const entry=paragraph('');
    const text=formatCharacterText(line);
    let cursor=0;
    for (const match of text.matchAll(pattern)) {
      const name=match[2];
      const start=match.index+match[1].length;
      const label=document.createElement('span');
      label.className='log-'+sides.get(name);
      label.textContent=name;
      entry.append(document.createTextNode(text.slice(cursor,start)),label);
      cursor=start+name.length;
    }
    entry.append(document.createTextNode(text.slice(cursor)));
    return entry;
  };
}
let battleSkillSelection=null;
function renderBattle() {
  $('battle-panel').hidden = !battle || !battle.started;
  if (!battle || !battle.started) return;
  const state = battle;
  $('battle-turn').textContent = state.waiting ? `전투 ${state.round}턴 / ${actorName(state.actors.find(a => a.id === state.activeId))}의 차례` : `전투 ${state.round}턴 / 진행 중`;
  const columns = $('battle-actors'),
    old = {};
  for (const side of ['ally', 'enemy']) old[side] = columns.querySelector(`[data-side="${side}"]`)?.scrollTop || 0;
  columns.replaceChildren();
  for (const side of ['ally', 'enemy']) {
    const section = document.createElement('section'),
      h = document.createElement('h4'),
      list = document.createElement('div');
    section.className = 'battle-side';
    h.textContent = side === 'ally' ? '아군' : '적군';
    list.className = 'battle-side-list';
    list.dataset.side = side;
    section.append(h, list);
    for (const a of state.actors.filter(x => x.side === side)) {
      syncThermalStates(a);
      const card = document.createElement('article'),
        selected = (side === 'enemy' ? state.targetId : state.allyTargetId) === a.id;
      card.className = 'fighter-card' + (side === 'enemy' ? ' enemy-card' : '') + (selected ? ' target-selected' : '') + (state.activeId === a.id && state.waiting ? ' active-fighter' : '') + (state.animation?.actor === a.id ? ' acting' : '') + (a.hitUntil>Date.now() ? ' receiving' : '');
      if(a.actionNotice && a.actionNotice.until>Date.now())card.append(paragraph(a.actionNotice.text,'combat-action-notice'));
      if(a.towerWindup)card.append(paragraph(a.towerWindup.clue==='guard'?"예고 / 다음 공격에 방어":"예고 / 머리를 공격해 끊기",'cast-warning'));
      if(a.pendingCast)card.append(paragraph((a.pendingCast.kind==='magic'?'영창 중: ':'시전 중: ')+(a.pendingCast.kind==='magic'?MAGIC:ARTS)[a.pendingCast.id]?.name+" / "+BODY_PARTS[a.pendingCast.part || 'torso']+" / 다음 턴 발동",'cast-warning'));
      const hpmax = Object.values(a.body?.parts || {}).reduce((n, p) => n + p.max, 0),
        ratio = hpmax ? a.current.hp / hpmax : 0;
      if (!a.player || !traitOn('painInsensitivity')) card.classList.add('crack-' + Math.min(8, Math.floor((1 - Math.max(0, Math.min(1, ratio))) * 8)));
      card.tabIndex = a.current.hp > 0 && !a.swallowedBy ? 0 : -1;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-pressed', String(selected));
      card.setAttribute('aria-label', `${actorName(a)} 선택`);
      const select = () => {
        if (!battle || a.current.hp <= 0 || a.swallowedBy) return;
        if (side === 'enemy') battle.targetId = a.id;else battle.allyTargetId = a.id;
        renderBattle();
      };
      card.addEventListener('click', select);
      card.addEventListener('keydown', e => {
        if (e.target === card && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          select();
        }
      });
      const s = effective(a);
      card.append(paragraph(`${actorName(a)} / ${a.position === 'back' ? '후열' : '전열'}${a.captured ? " / 생포됨" : a.current.hp <= 0 ? " / 전투 불능" : ''}`, 'fighter-name'), bodyFigure(a, true), resourceBar('스테미너 SP', a.current.sp, s.sp, 'sp-bar'), resourceBar('마나 MP', a.current.mp, s.mp, 'mp-bar'), paragraph(`행동력 ${Math.floor(a.ap)} / ${actorAPMax(a)}`,'help-text fighter-ap'), paragraph('전투 상태: ' + (a.asleep ? "잠듦 / " : '') + statusesText(a),'help-text fighter-status'));
      const activeSpells=(state.spellQueue||[]).filter(q=>q.left>0&&spellTargets(q).includes(a));
      if(activeSpells.length)card.append(paragraph(activeSpells.map(q=>q.name+' '+(q.due>state.round?q.due+'턴 '+(q.phase==='start'?'시작':'종료'):q.left>90?'발동 대기':q.left+'턴')).join(' / '),'fighter-status'));
      if(a.swallowedBy)card.append(paragraph('갇힌 곳 / '+(state.actors.find(x=>x.id===a.swallowedBy)?.name||'포식자')+'의 구강 주머니','fighter-status'));
      if(a.mouthBrood)card.append(paragraph('입 안 / 새끼 '+a.mouthBrood.young+' + 삼킨 생물 '+creatureMouthOccupants(a).length+' / 5','fighter-status'));
      if(a.creatureGrowth)card.append(paragraph(a.creatureGrowth.grown?'성체':'성장까지 '+Math.max(0,ENEMIES[a.templateId].growth.afterTurns-a.creatureGrowth.turns+1)+'턴','fighter-status'));
      card.append(paragraph(side === 'ally' || traitOn('threatSense') || devFlag('showPower') ? `전투력 ${combatPower(s, a)}` : '전투력 알 수 없음', 'fighter-power'));
      list.append(card);
    }
    columns.append(section);
    list.scrollTop = old[side];
  }
  const active = state.actors.find(a => a.id === state.activeId && a.side === 'ally');
  $('battle-targets').replaceChildren();
  $('battle-actions').replaceChildren();
  $('battle-skill-details').replaceChildren(paragraph('기술 정보'));
  if(battleSkillSelection?.actor!==state.activeId)battleSkillSelection=null;
  if (active && state.waiting) {
    const actions = $('battle-actions');
    const menu = state.actionMenu;
    const open = tab => { state.actionMenu = tab; renderBattle(); };
    const tabs = document.createElement('div');
    tabs.className = 'battle-menu';
    if(active.swallowedBy)actions.append(paragraph('삼켜져 있습니다. 몸부림쳐 탈출하거나 동료가 포식자를 쓰러뜨려야 합니다.'),button(ARTS.escapeMouth.name,()=>playerAction('art','escapeMouth'),!usable(active,'art','escapeMouth')));
    const escape=button(Math.round(escapeChance()*100)+'%',attemptEscape,escapeChance()===0);escape.setAttribute('aria-label','도주 성공 확률 '+Math.round(escapeChance()*100)+'%');tabs.append(escape);
    for (const [tab, label] of [['item','물품'],['art','전투술'],['magic','마법']]) {
      const control = button(label, () => {if(tab==='item'){state.actionMenu=null;inventoryTab='item';renderInventory();$('inventory-dialog').showModal();}else open(menu === tab ? null : tab);},!!active.swallowedBy&&tab!=='art');
      control.setAttribute('aria-pressed', String(menu === tab));
      tabs.append(control);
    }
    tabs.append(button('대기', () => playerAction('wait')));
    actions.append(tabs);
    spellItemActions(actions,active);
    renderUcusActions(actions,active);
    if(battle.injuredGuard)actions.append(button('경비병을 죽이지 않고 제압하기',injuredGuardCapture,!living('enemy').some(a=>a.current.hp<=effective(a).hp*.3||hasStatus(a,'stun'))));
    for (const enemy of captureCandidates()) actions.append(button(actorName(enemy)+" / 경비병에게 넘기기",()=>captureEnemy(enemy.id)));
    {
      (state.droppedWeapons || []).forEach((drop, index) => {
        if (drop.actorId !== active.id) return;
        const weapon = GOODS[drop.id];
        if (!weapon) return;
        for (const hand of weapon.slots.length === 1 ? ['leftHand','rightHand'] : ['rightHand']) {
          const id = hand === 'leftHand' ? 'leftHeld_' + drop.id : drop.id;
          const item = GOODS[id];
          const occupied = item && equippedItems(active).some(old => equipmentSlotsOverlap(GOODS[old],item));
          const handName = weapon.slots.length > 1 ? '양손' : SLOTS[hand];
          actions.append(button(`${weapon.name}을 주워 ${handName}에 장착 / 1행동`,
            () => recoverDroppedWeapon(index, hand), !item || !!equipmentIssue(active,id) || occupied));
        }
      });
    }
    if(menu === 'art' && equippedItems(active).some(id=>GOODS[id].weaponType==='musket')) $('battle-actions').append(paragraph("머스킷 / "+['화약 미투입',"화약 투입 완료 / 탄환 필요","장전 완료 / 발사 가능"][active.musketState?.stage||0]+" / 각 단계는 서로 다른 전투 턴에 수행합니다."));
    const skillList=document.createElement('div');skillList.className='battle-skill-list';
    for(const kind of ['art','magic'].filter(kind=>kind===menu)){
      const db=kind==='magic'?MAGIC:ARTS;
      for(const id of activeSkills(active,kind)){
        const skill=db[id];if(!skill||kind==='art'&&!weaponAllowed(active,skill))continue;
        const control=button(skill.name,()=>{battleSkillSelection={actor:active.id,kind,id};renderBattle();});
        control.setAttribute('aria-pressed',String(battleSkillSelection?.kind===kind&&battleSkillSelection?.id===id));skillList.append(control);
      }
    }
    actions.append(skillList);
    renderBattleSkillDetails(active);
  }

  const logBox = $('battle-log');
  const latest = state.log.at(-1);
  const changed = state.shownLog !== latest || state.shownLogLength !== state.log.length || state.shownLogRevision !== state.logRevision;
  logBox.replaceChildren(...state.log.map(battleLogRenderer(state.actors)));
  if (changed) logBox.scrollTop = logBox.scrollHeight;
  state.shownLogRevision = state.logRevision;
  state.shownLog = latest;
  state.shownLogLength = state.log.length;
}

function renderBattleSkillDetails(actor){
 const root=$('battle-skill-details'),selection=battleSkillSelection;
 if(!selection||selection.actor!==actor.id)return;
 const {kind,id}=selection,skill=(kind==='magic'?MAGIC:ARTS)[id];if(!skill)return;
 const attack=skill.action==='attack',target=pickedTarget(actor,skill),part=battle.bodyTargets?.[target?.id];
 const preview=attack&&target?.body?.parts[part]?.hp>0?attackPreview(actor,target,kind,skill,part):null;
 root.replaceChildren(paragraph(skill.name,'fighter-name'),paragraph(skill.description||''),paragraph((kind==='magic'?'MP ':'SP ')+(kind==='art'?spellStaminaCost(actor,skill):spellCost(actor,skill))+" / 행동력 "+spellActionCost(actor,skill,kind)),paragraph((skill.element?ELEMENTS[skill.element]+" / ":'')+(attack?ATTACK_RANGES[skillAttackRange(actor,skill)]:skill.action==='heal'?'회복':skill.action==='guard'?'방어':'강화')),paragraph('대상 '+(skill.area==='all'?'전체':skill.area==='row'?'같은 열':'단일')+" / "+skill.hits+'타'));
 if(preview){root.append(paragraph(BODY_PARTS[part]+" / 회피 "+battleNumber(preview.dodge*100)+'%'),paragraph('빗맞음 '+battleNumber(preview.stray*100)+'%'),paragraph('1타 피해 '+Math.min(preview.normal,preview.critical)+'~'+Math.max(preview.normal,preview.critical)));if(preview.parry)root.append(paragraph('패링 '+battleNumber(preview.parry*100)+'%'));if(showAttackFormula)root.append(paragraph(preview.formula,'attack-formula'));}
 const selected=kind!=='magic'||!skill.schoolMagic||spellSelectOptions(root,actor,target,skill);
 const ok=selected&&spellPrerequisite(actor,target,skill)&&usable(actor,kind,id)&&hasAttackTarget(actor,skill)&&attackReachable(actor,target,skill);
 if(!ok)root.append(paragraph(attack&&!hasAttackTarget(actor,skill)?'부위 미선택.':'사용 조건 미충족.'));
 for(const st of skill.statuses||[])root.append(paragraph((BATTLE_STATUSES[st.id]?.name||st.id)+" / "+Math.round((st.chance??1)*100)+'%'));
 root.append(button('사용',()=>playerAction(kind,id),!ok));
}
