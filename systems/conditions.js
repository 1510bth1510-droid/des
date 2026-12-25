"use strict";

// systems/conditions.js: 관련 기능을 한 곳에 모아 관리합니다.
function range(value, r = {}) {
  return (r.min === undefined || value >= r.min) && (r.max === undefined || value <= r.max);
}
function branchConditionsMet(branch) {
  return !excludedBy(branch.excludeConditions) &&
    (!branch.anyConditions?.length || branch.anyConditions.some(meets)) &&
    (branch.conditionMode === 'always' ||
      (branch.conditionMode === 'forbid' ? !meets(branch.conditions) : meets(branch.conditions)));
}
function choiceAllowed(c) {
  if(c?.forcedProgress)return true;
  if(traitOn('greed')&&!wealthChoice(c))return false;
  if(traitOn('anosmia')&&(c.conditions?.canSmell||/냄새.*맡|향을 맡|후각/.test(c.text||'')))return false;
  if(!speaksLocalLanguage()&&(c.conditions?.localLanguage||spokenAction(c.text||'')))return false;
  if(c.requiresPatience&&traitOn('impatient'))return false;
  if (intoxicatedChoiceBlocked(c)) return false;
  const choices=EVENTS[currentEvent]?.choices || [];
  const violent=choice=>!!(EVENTS[choice.nextEvent]?.enemy || EVENTS[choice.nextEvent]?.enemies?.length || /습격|전투|공격|싸우/.test(choice.text||''));
  const peaceful=choice=>/대화|설득|협상|이야기/.test(choice.text||'');
  if (choices.some(violent) && choices.some(peaceful) && (traitOn('battleManiac') && !violent(c) || traitOn('coward') && violent(c))) return false;
  if (traitOn('merciless') && /살려|용서|풀어 주/.test(c.text||'')) return false;
  if (traitOn('pettyCitizen') && /지도자|대장이 되|지휘를 맡/.test(c.text||'')) return false;
  if (c.effects?.joinNamed) {
    updateAffinityMilestones();
    if (affinity(c.effects.joinNamed)<NAMED_AFFINITY.recruit) return false;
  }
  if (player.allies.length >= MAX_COMPANIONS && [c.effects,...(c.outcomes||[]).map(o=>o.effects)].some(e=>e && (e.ally||e.joinNamed))) return false;
  if (developer.enabled && developer.forceChoice) return true;
  if (c.nextEvent==='counterAmbush' && c.conditions?.traits?.includes('unnoticed') && stealthBonus()>0) return true;
  return branchConditionsMet(c);
}
function canPay(e = {}) {
  if ((e.ally || e.joinNamed) && player.allies.length >= MAX_COMPANIONS) return false;
  if ((e.ally || e.joinNamed) && playerFlag('loneWalker', false)) return false;
  const recruit = e.joinNamed || (e.ally?.startsWith('named:') ? e.ally.slice(6) : null);
  if (recruit && (!NAMED[recruit] || namedDead(recruit) && !(e.resurrectNamed || []).includes(recruit) || namedJoined(recruit) || player.allies.length >= MAX_COMPANIONS)) return false;
  if ((e.cureCongenital || []).some(part => !congenitalParts(player).has(part) || !canRestoreLimb(heroBody(), part, true))) return false;
  const inv = {
    ...player.inventory
  };
  for (const [id, n] of Object.entries(e.goods || {})) {
    if ((inv[id] || 0) + n < 0) return false;
    inv[id] = (inv[id] || 0) + n;
    if (!inv[id]) delete inv[id];
  }
  return Object.entries(e.important || {}).every(([id, n]) => (player.importantItems[id] || 0) + n >= 0) && inventoryCount(inv) <= limits().inventory && player.gold + (e.gold || 0) >= 0 && Object.entries(e.restore || {}).every(([k, n]) => n >= 0 || player.current[k] + n >= 0);
}
// 제외 그룹 안의 조건은 모두 충족(AND), 그룹끼리는 하나만 충족해도 제외(OR)합니다.
// 빈 배열·빈 객체는 제외 조건 없음입니다. 이벤트와 선택지에서 같은 문법을 씁니다.
function excludedBy(groups) {
  if (!groups) return false;
  const list = Array.isArray(groups) ? groups : [groups];
  return list.some(group => group && Object.keys(group).length > 0 && meets(group));
}
function meets(c = {}) {
  if(c.localLanguage&&!speaksLocalLanguage()||c.language&&!(Array.isArray(c.language)?c.language:[c.language]).some(knowsLanguage)||c.canSmell&&traitOn('anosmia'))return false;
  if(!matchesEventIdentity(c))return false;
  if (soberConditionBlocked(c)) return false;
  if (c.affinity && Object.entries(c.affinity).some(([id,score])=>affinity(id)<score)) return false;
  if ((c.abilities || []).some(id => !actorAbilities().has(id))) return false;
  if (c.hasCongenital && !congenitalParts(player).size) return false;
  if ((c.congenitalRestorable || []).some(part => !congenitalParts(player).has(part) || !canRestoreLimb(heroBody(), part, true))) return false;
  if (c.backgrounds && !c.backgrounds.includes(player.background)) return false;
  if (c.kills && !range(player.kills, c.kills) || c.elapsedDays && !range(player.elapsedHours / 24, c.elapsedDays)) return false;
  if ((c.namedJoined || []).some(id => !namedJoined(id)) || (c.namedNotJoined || []).some(id => namedJoined(id)) || (c.namedDead || []).some(id => !namedDead(id)) || (c.namedAlive || []).some(id => namedDead(id))) return false;
  if (c.races && !c.races.some(id => (player.appearance.races || []).includes(id) || selectedRaceParents(player.appearance).includes(id) || raceInfo(player.appearance).id === id || raceInfo(player.appearance).rootId === id)) return false;
  if (c.eventCount && !range(player.eventCount, c.eventCount)) return false;
  if (c.important && !Object.entries(c.important).every(([id, n]) => (player.importantItems[id] || 0) >= n)) return false;
  if (c.anyElementTalent && !Object.keys(ELEMENTS).some(id => traitOn("element_" + id))) return false;
  if (c.height && !range(player.appearance.height, c.height)) return false;
  if (c.regions?.length && !c.regions.includes(player.region)) return false;
  if (c.morielTrade && !range(player.morielTrade?.total || 0, c.morielTrade)) return false;
  if (c.continents && !c.continents.includes(currentRegion().continent)) return false;
  const s = getStats(),
    t = timeInfo();
  return (!c.jobs || c.jobs.includes(identityCredentials()?.job)) && (!c.social || c.social.includes(identityCredentials()?.social)) && (!c.up || range(s.up, c.up)) && (!c.power || combatPower() >= (c.power.min || 0)) && (!c.fame || range(player.fame, c.fame)) && (!c.fatigue || range(player.fatigue, c.fatigue)) && Object.entries(c.stats || {}).every(([k, r]) => range(s[k], r)) && Object.entries(c.goods || {}).every(([id, n]) => (player.inventory[id] || 0) + player.equipped.filter(x => x === id).length >= n) && (c.magic || []).every(x => player.knownMagic.includes(x)) && (c.arts || []).every(x => player.knownArts.includes(x)) && (c.activeMagic || []).every(x => player.activeMagic.includes(x)) && (c.activeArts || []).every(x => player.activeArts.includes(x)) && (c.traits || []).every(x => traitOn(x)) && (c.statesAll || []).every(x => player.states.includes(x) || (battle?.actors[0].statuses || []).some(st => st.id === x)) && (c.statesNone || []).every(x => !player.states.includes(x) && !(battle?.actors[0].statuses || []).some(st => st.id === x)) && (!c.gold || range(player.gold, c.gold)) && (!c.time || (!c.time.periods || c.time.periods.includes(t.period)) && (!c.time.hours || c.time.hours.includes(t.hour)) && (!c.time.days || range(t.day, c.time.days)));
}
function applyEffects(e = {}) {
  if(e.sadisticTorment)tormentPleasure();
  for(const id of e.eventFlags||[])approachState().flags[id]={region:player.region,eventCount:player.eventCount,sourceEvent:currentEvent};
  if (e.imaginaryTalk && REGIONS[player.region]?.settlementType) changeFame(-2);
  if (e.sanity && !thomasTakeChoiceLoss('sanity',e.sanity)) { const event=currentEvent; changeSanity(e.sanity,e.sanitySource); if(player.dead || currentEvent!==event && currentEvent==='sanityReturn')return; }

  learnCraftKnowledge(e);
  if (e.towerTalent && TRAITS['element_'+e.towerTalent] && !player.traits.includes('element_'+e.towerTalent)) player.traits.push('element_'+e.towerTalent);
  for (const part of e.cureCongenital || []) if (congenitalParts(player).has(part)) restoreBodyPart(heroBody(), part, true);
  for (const id of e.resurrectNamed || []) resurrectNamed(id);
  if (e.joinNamed && affinity(e.joinNamed)>=NAMED_AFFINITY.recruit) joinNamed(e.joinNamed);
  if (e.resist) for (const [key, n] of Object.entries(e.resist)) player.resist[key] = n;
  if (e.job && JOBS[e.job]) acquireJob(e.job,true);
  player.gold += e.gold || 0;
  if (e.loseAllGold) player.gold = 0;
  if (e.betPayout !== undefined && player.shellBet > 0) {
    player.gold += Math.floor(player.shellBet * e.betPayout);
    delete player.shellBet;
  }
  for (const [part, amount] of Object.entries(e.partDamage || {})) {
    if (player.body?.parts[part]?.hp > 0) damagePart(player, part, amount);
  }
  if (e.nextBattleStatuses) {
    const pending = player.nextBattleStatuses ||= {};
    for (const [id, stacks] of Object.entries(e.nextBattleStatuses)) {
      if (!BATTLE_STATUSES[id] || !Number.isInteger(stacks) || stacks < 1) continue;
      if (id === 'battleBlessed') delete pending.battleCurse;
      if (id === 'battleCurse') delete pending.battleBlessed;
      pending[id] = Math.min(BATTLE_STATUSES[id].maxStacks || 999, Math.max(pending[id] || 0, stacks));
    }
  }
  // Sheltered sleep uses the usual sleep recovery without rolling outdoor incidents.
  if (e.protectedSleepHours) spendTime(e.protectedSleepHours, 0, 'sleep');
  changeFame(e.fame || 0);
  for (const [k, n] of Object.entries(e.stats || {})) if (!thomasTakeChoiceLoss(k,n,true)) player.stats[k] = k === "up" ? Math.max(0,player.stats[k] + n) : player.stats[k] + growthAmount(k, n);
  for (const [k, n] of Object.entries(e.restore || {})) if (!thomasTakeChoiceLoss(k,n)) player.current[k] += k==='sp' ? staminaDrugGain(heroBody(),n) : k==='hp' && bodyRecoveryBlocked(heroBody()) && n>0 ? 0 : n;
  for (const [id, n] of Object.entries(e.goods || {})) addGood(id, n);
  if (e.foundGoods?.length) offerLoot(rollWeaponBatch(rollItemTable(e.foundGoods)));
  for (const [id, n] of Object.entries(e.important || {})) addImportant(id, n);
  for (const id of e.addStates || []) gainWorldState(id);
  for (const id of e.removeStates || []) {
    if (id==='bounty' || id==='wanted') { clearLocalWarrant(id); continue; }
    player.states = player.states.filter(x => x !== id);
    if (id === "disease") player.diseaseStacks = 0;
    delete player.worldStatusStacks[id];
    delete player.worldStatusHours[id];
  }
  for (const part of e.missing || []) {
    const bodyPart = player.body?.parts[part];
    if (bodyPart?.hp>0 && thomasTakeDamage(player,part,bodyPart.hp,false)) continue;
    if (!player.missing.includes(part)) player.missing.push(part);
    if (bodyPart?.hp>0) damagePart(player,part,bodyPart.hp,true);
  }
  for(const id of e.learnMagic||[]){if(MAGIC[id]?.schoolMagic)addGood('book_'+id,1);else if(MAGIC[id]&&!MAGIC[id].npcMagic&&hasElementTalent(heroBody(),MAGIC[id].element)&&!player.knownMagic.includes(id))player.knownMagic.push(id);}
  player.knownArts = [...new Set([...player.knownArts, ...(e.learnArts || [])])];
  if (e.ally?.startsWith('named:')) joinNamed(e.ally.slice(6));else if (e.ally && !playerFlag('loneWalker', false) && ALLIES[e.ally] && player.allies.length < MAX_COMPANIONS) player.allies.push(e.ally);
  for (const id of e.discoverAreas || []) if (!player.visitedServices.includes(id)) player.visitedServices.push(id);
  checkDeath();
  clampResources();
  updateGoals();
}
function validateData() {
  validateStatusDefinitions();
  if (!EVENTS[CONTENT_DATA.settings.startEvent] || !Number.isFinite(CONTENT_DATA.settings.enemyPointPowerFactor) || CONTENT_DATA.settings.enemyPointPowerFactor < 0) throw Error('시작 이벤트 또는 몹 포인트 배율 오류');
  for (const [id, r] of Object.entries(RACES)) {
    if (!(r.life > 18) || !(r.min > 0) || r.max < r.min) throw Error("종족 수명 / 키 / 규격 오류: " + id);
    if (r.startRegion && !REGIONS[r.startRegion]) throw Error('종족 시작 지역 오류: ' + id);
    if ((r.racialArts || []).some(id => !ARTS[id])) throw Error('종족 전투술 오류: ' + id);
    if ((r.flags?.immuneStatuses || []).some(id => !BATTLE_STATUSES[id] && !WORLD_STATUSES[id])) throw Error('종족 면역 상태 오류: ' + id);
  }
  for (const [id, enemy] of Object.entries(ENEMIES)) if (!Number.isFinite(enemy.points) || enemy.points < 0) throw Error('몹 포인트 오류: ' + id);
  for (const template of [...Object.values(ENEMIES), ...Object.values(ALLIES)]) for (const id of template.equipped || []) if (GOODS[id]?.kind !== 'equipment') throw Error('착용 장비 ID 오류: ' + id);
  for (const category of ['enemies','allies','named','npcs','events']) for (const [id,template] of Object.entries(CONTENT_DATA.tables[category]||{})) {
    for (const key of ['equipmentLoadout','possessions','loot']) {
      if (template[key]===undefined) continue;
      if (!Array.isArray(template[key])) throw Error('물품 목록 형식 오류: '+category+'.'+id+'.'+key);
      for (const spec of template[key]) {
        const errors=ItemSpecRules.errors(CONTENT_DATA,spec,{equipment:key==='equipmentLoadout',table:key!=='equipmentLoadout'});
        if(errors.length)throw Error(category+'.'+id+'.'+key+': '+errors.join(' / '));
      }
    }
  }
  for(const [id,item]of Object.entries(CONTENT_DATA.tables.goods))if(item.defaultMaterial&&!ItemSpecRules.materials(CONTENT_DATA,id).includes(item.defaultMaterial))throw Error('장비 기본 소재 오류: '+id);
  for (const [regionId, region] of Object.entries(REGIONS)) {
    for (const id of region.residents || []) if (!RACES[id] && !Object.values(RACES).some(r => r.name === id)) throw Error('주민 종족 오류: ' + regionId);
    for (const [id, n] of Object.entries(region.residentWeights || {})) if (!RACES[id] && !Object.values(RACES).some(r => r.name === id) || !Number.isFinite(n) || n <= 0) throw Error('주민 비중 오류: ' + regionId);
    if (!region.areas || !Object.values(region.areas).some(a => a.kind === 'gate')) throw Error('지역 입구가 없습니다: ' + regionId);
    for (const [areaId, area] of Object.entries(region.areas)) {
      if (!Number.isInteger(area.position) || area.position < 0 || !['gate', 'shop', 'market', 'guild', 'inn', 'event'].includes(area.kind)) throw Error('세부 지역 수치 오류: ' + regionId + ':' + areaId);
      if (area.kind === 'shop' && !SHOPS[area.shopId]) throw Error('세부 상점 ID 오류: ' + areaId);
      if (area.event && !EVENTS[area.event]) throw Error('세부 이벤트 ID 오류: ' + areaId);
    }
  }
  for (const [id, g] of Object.entries(GOODS)) {
    if(g.weaponType && (!Number.isFinite(g.weaponPower)||g.weaponPower<0))throw Error('무기 위력 오류: '+id);
    for(const key of ['blockRate','parryRate','armorIgnore'])if(g[key]!==undefined && (!Number.isFinite(g[key])||g[key]<0||g[key]>1))throw Error('무기 비율 오류: '+id);
    if((g.automaticArts||[]).some(id=>!ARTS[id]))throw Error('기본 전투술 오류: '+id);
    if((g.innateStatuses||[]).some(st=>!BATTLE_STATUSES[st.id]))throw Error('무기 기본 상태 효과 오류: '+id);
    if (g.weaponCategory && !WEAPON_CATEGORIES[g.weaponCategory]) throw Error('무기 분류 오류: ' + id);
    if (g.defenseParts && !g.defenseParts.every(part => BODY_PARTS[part])) throw Error('방어 부위 오류: ' + id);
    if (!GRADES[g.grade] || !Number.isInteger(g.price*2) || g.price < 0) throw Error("물품 오류: " + id);
    if (g.kind === "equipment" && (!g.slots?.length || new Set(g.slots).size !== g.slots.length || g.slots.some(s => !SLOTS[s]))) throw Error("장비 부위 오류: " + id);
  }
  for (const shop of Object.values(SHOPS)) for (const tier of shop.stockTiers) {
    if (tier.cash < 0) throw Error("상점 현금 오류");
    for (const id of tier.offers ? tier.offers.map(o => o.id) : tier.stock || []) if (!GOODS[id]) throw Error("상점 물품 오류: " + id);
  }
  for (const [id, e] of Object.entries(EVENTS)) {
    if ((e.timeHours || 0) < 0) throw Error("이벤트 시간 오류: " + id);
    if (e.enemyCount && (!Array.isArray(e.enemyCount) || e.enemyCount.length !== 2 || !e.enemyCount.every(n => Number.isInteger(n) && n >= 1) || e.enemyCount[1] < e.enemyCount[0])) throw Error('적 인원 범위 오류: ' + id);
    if (e.powerMultiplier !== undefined && (!Number.isFinite(e.powerMultiplier) || e.powerMultiplier < 0)) throw Error('전투력 배율 오류: ' + id);
    for (const enemy of [...(e.enemies || []), ...(e.enemyPool || [])]) if (!ENEMIES[enemy]) throw Error('적 명단 ID 오류: ' + enemy);
    for(const group of e.enemyGroups||[])if(!ENEMIES[group.id])throw Error('혼합 적 명단 ID 오류: '+id);
    if (e.enemy && !ENEMIES[e.enemy]) throw Error("적 ID 오류");
    for (const choice of [...e.choices, ...(e.victoryChoices || [])]) {
      for (const branch of [choice, ...(choice.outcomes || [])]) {
        if (branch.nextEvent && !EVENTS[branch.nextEvent]) throw Error('이벤트 ID 오류: ' + branch.nextEvent);
        const items = branch.effects?.foundGoods;
        if (items !== undefined && (!Array.isArray(items) || items.some(spec => ItemSpecRules.errors(CONTENT_DATA, spec, {table:true}).length))) {
          throw Error('발견 물품 오류: ' + id);
        }
      }
    }
  }
  const weaponTypes = new Set(Object.values(GOODS).map(g => g.weaponType).filter(Boolean));
  weaponTypes.add('unarmed');
  for (const db of [MAGIC, ARTS]) for (const [id, t] of Object.entries(db)) {
    if(t.requiredNamed && !NAMED[t.requiredNamed])throw Error('기술 전용 인물 오류: '+id);
    if(t.requiredWeaponType && !weaponTypes.has(t.requiredWeaponType))throw Error('전용 무기 오류: '+id);
    if (t.element && !Object.hasOwn(ELEMENTS,t.element)) throw Error('기술 속성 오류: ' + id);
    if (t.castPart && !BODY_PARTS[t.castPart]) throw Error('시전 준비 부위 오류: ' + id);
    if (t.complexity < 0 || t.cost < 0 || t.hits < 1) throw Error("기술 오류: " + id);
    for (const st of t.statuses) if (!BATTLE_STATUSES[st.id] || st.id === "frozen" && !BODY_PARTS[st.part]) throw Error("기술 상태 오류: " + id);
  }
}
