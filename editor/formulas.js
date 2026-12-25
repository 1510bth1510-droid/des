"use strict";
// tools/build-formulas.cjs가 실제 게임 함수에서 생성합니다.
const FORMULA_DOCS = [
  {
    "title": "화폐와 가격 기준",
    "file": "systems/economy.js",
    "description": "1동화=1,000원, 1은화=100동화, 1금화=10,000동화. 동방 화폐는 1문=0.5동화, 1냥=500동화를 유지합니다.",
    "source": "function formatMoney(amount,region=null){\n if(!Number.isFinite(amount))return '0동화';\n const sign=amount<0?'-':'',n=Math.round(Math.abs(amount)*100)/100;\n if(typeof player!=='undefined'&&REGIONS[region||player.region]?.continent==='east'){\n  const ticks=Math.round(n*2*100)/100,nyang=Math.floor(ticks/1000),jeon=Math.floor(ticks%1000/100),mun=ticks%100;\n  const units=[];if(nyang)units.push(nyang+'냥');if(jeon)units.push(jeon+'전');if(mun||!units.length)units.push(mun+'문');return sign+units.join(' ');\n }\n const gold=Math.floor(n/10000),silver=Math.floor((n-gold*10000)/100),copper=Math.round((n-gold*10000-silver*100)*100)/100;\n const units=[];if(gold)units.push(gold+'금화');if(silver)units.push(silver+'은화');if(copper||!units.length)units.push(copper+'동화');return sign+units.join(' ');\n}"
  },
  {
    "title": "제작 견적",
    "file": "systems/crafting.js",
    "description": "소재 수량×단가 + 일수×연료12동화 + 재료비2% 소모품. 의뢰는 일수×숙련 일당120동화×특수 소재 작업 배율을 추가합니다.",
    "source": "function craftQuote(type,material,mode='self'){\n const recipe=allCraftRecipes()[type],mat=craftingMaterial(material);if(!recipe||!mat||!smithCraftMaterials(type).includes(material))return null;\n const out=ensureMaterialOutput(type,material);if(!out)return null;\n const units=recipe.units,days=Math.ceil(recipe.days*mat.days*(mode==='self'?.6:1));\n return {type,material,mode,output:out.id,descriptor:out.descriptor,units,days,input:materialInputId(material),fee:EconomyModel.craftCosts(units,days,mat,mode==='self').fee,canSelf:player.smithKnowledge&&(player.knownRecipes||[]).includes(type)&&(player.knownRefining||[]).includes(mat.harvestKind||material)};\n}"
  },
  {
    "title": "허기와 영양",
    "file": "systems/nutrition-language.js",
    "description": "하루 필요 열량 /24를 매시간 허기에 더합니다. 1200 이상이면 최소12시간 간격으로 식사 이벤트가 가능합니다. 하루 총섭취량이 필요량의70% 미만 또는130% 초과로7일 연속이면 마름·비만이 생기고, 적정섭취7일이면 회복합니다.",
    "source": "function nutritionHour(){const n=nutritionState(),cfg=CONTENT_DATA.settings.nutrition;if(recoveringSanity){n.intake+=cfg.dailyNeed/24;n.hunger=Math.max(0,n.hunger-cfg.dailyNeed/24);}else n.hunger=Math.min(cfg.dailyNeed*4,n.hunger+cfg.dailyNeed/24);n.hours++;\n if(n.hours%24===0){const ratio=n.intake/cfg.dailyNeed;n.history.push(Math.round(n.intake));if(n.history.length>7)n.history.shift();n.under=ratio<cfg.lowRatio?n.under+1:0;n.over=ratio>cfg.highRatio?n.over+1:0;n.balanced=ratio>=cfg.lowRatio&&ratio<=cfg.highRatio?n.balanced+1:0;n.intake=0;\n  const remove=id=>player.traits=player.traits.filter(t=>t!==id);\n  if(n.under>=cfg.traitDays){remove('nutritionObese');if(!traitOn('nutritionThin')){player.traits.push('nutritionThin');worldNotes.push('열량 부족이 이어져 마름 상태가 되었습니다.');}}\n  if(n.over>=cfg.traitDays){remove('nutritionThin');if(!traitOn('nutritionObese')){player.traits.push('nutritionObese');worldNotes.push('열량 과잉이 이어져 비만 상태가 되었습니다.');}}\n  if(n.balanced>=cfg.recoveryDays){remove('nutritionThin');remove('nutritionObese');}\n }syncEnergyHunger();}"
  },
  {
    "title": "언어 습득",
    "file": "systems/nutrition-language.js",
    "description": "출발 지역의 언어는 기본 사용. 각 언어의 서로 다른 책5권, 언어 재능이 있으면3권을 읽으면 습득합니다.",
    "source": "function knowsLanguage(id){const s=languageState();return s.native===id||(s.read[id]?.length||0)>=languageThreshold();}"
  },
  {
    "title": "장수",
    "file": "systems/nutrition-language.js",
    "description": "종족·혼혈 평균 수명에 장수 특성의1.5배를 곱합니다.",
    "source": "function lifespanForDraft(d=draft){return raceInfo(d).life*(d.traits?.includes('longevity')?1.5:1);}"
  },
  {
    "title": "전투력",
    "file": "systems/character.js",
    "description": "HP×0.1 + SP×0.1 + MP×0.1 + 힘×3 + 민첩×2 + 지능×3 + 매력 + 기술×2 + (기본 방어+장비 부위 방어 평균)×3 + 마력×0.3. 내림, 최소 0.",
    "source": "function combatPower(s = getStats(), actor = null) {\n  if (arguments.length === 0) actor = heroBody();\n  return ItemSpecRules.combatPower(s, equipmentDefenseScore(actor));\n}\nconst STAT_POINTS_PER_LEVEL=3;"
  },
  {
    "title": "실제 스탯",
    "file": "systems/character.js",
    "description": "기본·종족·특성 → 직업·장비 → 일반 상태 → 결손 보정 → 전투 상태 보정. 일시 배율 적용 시 내림.",
    "source": "function effective(actor) {\n  const s = actor.player ? getStats(true) : applyMissing(actorEquippedStats(actor), missingParts(actor), false, actor.equipped,actor);\n  for (const st of actor.statuses || []) if (st.id === \"stat\" && st.key in s) s[st.key] += st.amount * st.stacks;\n  applyBattleStatusStats(s, actor);\n  spellAlterEquipment(actor,s);\n  s.hp+=spellState(actor,'생명 증폭')?.amplification||0;\n  if(battle&&battle.spellLedger?.[actor.id]?.suppressAttack>battle.round)for(const st of actor.statuses||[])if(st.id==='stat'&&['str','magicPower'].includes(st.key)&&st.amount>0)s[st.key]-=st.amount*st.stacks;\n  for (const k of Object.keys(STAT_DEFS)) s[k] = Math.max(0, s[k] || 0);\n  applyDrugStats(s,actor);\n  if(!actor.player)applyThermalStats(s,actor);\n  if (actor.psycheScale) for (const k of Object.keys(STAT_DEFS)) if(k!=='up') s[k]*=actor.psycheScale;\n  if (actor.namedId==='sabra' && battle) {\n    const scale=sabraScale(actor);\n    for(const key of Object.keys(STAT_DEFS)) if(key!=='up') s[key]*=scale;\n  }\n  if (isZakd(actor) || devFlag('god') && devPartyActor(actor)) for (const key of DEATH_STATS) s[key] = Math.max(1, s[key]);\n  return survivalStatFloor(lockTraitStats(actor.player ? applyPhaseStats(s, actor) : applySoulDebt(applyPhaseStats(s, actor),actor), actor),actor);\n}"
  },
  {
    "title": "수인 계열과 혼혈",
    "file": "systems/content-runtime.js",
    "description": "일반·아종·혼혈을 통합 정의합니다. 재료 종족 목록이 일치하는 혼혈을 찾고, 아종이 있으면 부모 대신 아종 stats를 사용합니다.",
    "source": "function raceInfo(d) {\n  const {\n    id,\n    rootId,\n    definition: r,\n    root\n  } = resolveRace(d);\n  return {\n    id,\n    rootId,\n    name: r.name,\n    flags: {\n      ...(root.flags || {}),\n      ...(r.flags || {})\n    },\n    abilities: r.abilities ?? root.abilities ?? [],\n    racialArts: r.racialArts ?? root.racialArts ?? [],\n    physicalResistance: r.physicalResistance ?? root.physicalResistance ?? 1,\n    statusResistance: r.statusResistance ?? root.statusResistance ?? {},\n    mechanicsDescription: r.mechanicsDescription || root.mechanicsDescription || '',\n    shortDescription: r.shortDescription || root.shortDescription || '',\n    elementAffinity: r.elementAffinity || root.elementAffinity || null,\n    startRegion: r.startRegion || root.startRegion,\n    min: r.min ?? root.min ?? 140,\n    max: r.max ?? root.max ?? 210,\n    life: r.life ?? root.life ?? 80,\n    cost: r.cost ?? root.cost ?? 0,\n    stats: {\n      ...(r.stats || {})\n    },\n    resist: {\n      ...(r.resist || {})\n    },\n    hasTail: !!r.hasTail,\n    description: r.description || (root.ingredients || []).map(id => RACES[id]?.description || '').join('\\n')\n  };\n}"
  },
  {
    "title": "이벤트 최소 전투력",
    "file": "systems/events.js",
    "description": "등장 몹 포인트 합계 × 전체 배율 × 이벤트 배율. 올림. 전투력 상한 없음.",
    "source": "function encounterMinimumPower(event, ids = []) {\n  const points = ids.reduce((sum, id) => sum + (ENEMIES[id]?.points || 0), 0);\n  return Math.ceil(points * CONTENT_DATA.settings.enemyPointPowerFactor * (event.powerMultiplier ?? 1));\n}"
  },
  {
    "title": "전열·후열 공격",
    "file": "systems/attack-range.js",
    "description": "전열 공격은 전열에서만 사용할 수 있습니다. 적 전열이 비면 적 후열에도 닿습니다. 전열·후열 공격은 어느 열에서든 사용할 수 있습니다.",
    "source": "function attackReachable(actor,target,skill) {\n  if(battle&&(actor.swallowedBy||target?.swallowedBy))return skill.creatureAction==='escapeMouth'&&actor===target;\n  if(target&&actor.side!==target.side&&skill.area==='single'&&spellState(target,'도달할 수 없는 거리'))return false;\n  if(target&&actor.side!==target.side&&!inFrontLine(target)&&!skill.element&&spellState(actor,'모래 뿌리기')&&skillAttackRange(actor,skill)==='ranged')return false;\n  if(target&&spellState(target,'차원 격리'))return false;\n  if(target?.statuses?.some(s=>s.id==='magicIsolation')&&skill.overhaulEffect!=='isolateBurst')return false;\n  if (!target || !battle || skill.action!=='attack') return true;\n  if (skill.targetParts && !skill.targetParts.some(part=>target.body?.parts[part]?.hp>0)) return false;\n  if (target.side===actor.side || skillAttackRange(actor,skill)==='ranged') return true;\n  if(spellState(actor,'거리 단축')||spellState(actor,'대공간 전이'))return true;\n  return inFrontLine(actor) && (inFrontLine(target) || !living(target.side).some(inFrontLine));\n}"
  },
  {
    "title": "피해·회피·방어",
    "file": "systems/combat.js",
    "description": "무기별 위력·능력치 계수·소재 효과를 계산합니다. 흑요석은 능력치 계수를 쓰지 않습니다. 부위 회피율에 민첩 차이를 더하고 명중 보정을 적용합니다. 방어와 패링은 기술별 성능을 따릅니다.",
    "source": "function doAction(a,target,kind,id,committedPart=null,release=false){return damageWithCause({kind:'attack',attacker:actorName(a),skill:(kind==='magic'?MAGIC:ARTS)[id]?.name||id},()=>performCombatAction(a,target,kind,id,committedPart,release));}"
  },
  {
    "title": "치명타",
    "file": "systems/combat.js",
    "description": "명중마다 기본 1%에 기술 1당 0.08%p를 더합니다. 일반 최대 12%, 치명타형 선수는 추가 4.5%p와 최대 18%를 적용합니다. 치명타 피해는 1.5배입니다.",
    "source": "function criticalChance(dex, style) {\n  return clamp(.01+Math.max(0,dex)*.0008+(style==='critical'?.045:0),0,style==='critical'?.18:.12);\n}"
  },
  {
    "title": "달력",
    "file": "systems/clock.js",
    "description": "하루 24시간, 한 달 10일, 일 년 120일입니다.",
    "source": "function timeInfo() {\n  const absolute = 8 + player.elapsedHours,\n    hour = Math.floor(absolute % 24),\n    day = Math.floor(absolute / 24) + 1;\n  return {\n    hour,\n    minute:player.clockMinutes || 0,\n    day,\n    year: Math.floor((day-1)/DAYS_PER_YEAR)+1,\n    calendarYear: 1487 + Math.floor((day-1)/DAYS_PER_YEAR),\n    month: Math.floor(((day-1)%DAYS_PER_YEAR)/DAYS_PER_MONTH)+1,\n    monthDay: (day-1)%DAYS_PER_MONTH+1,\n    period: daylightPeriod(player.elapsedHours,player.clockMinutes||0)\n  };\n}"
  },
  {
    "title": "행동력·턴 효과",
    "file": "systems/combat.js",
    "description": "턴마다 행동력 25+민첩×4+기술 추가. 최대100+민첩×15. 스택당 apGainAdd를 더한 뒤 apGainMultiplier와 apGainPercent를 적용합니다. 대기는 기존 행동력을 보존합니다.",
    "source": "function beginRound() {\n  devProtectVitals();\n  battle.round++;\n  spellStartRound();\n  tickStrangeCreatures();\n  if(!battle)return;\n  advanceHuntCombat();\n  if (!battle || battle.interruption) return;\n  if (forcedFlight()) return;\n  battle.roundActive = true;\n  towerTimeRound();\n  for (const a of [...battle.actors]) {\n    if (!battle || a.current.hp <= 0) continue;\n    if (towerFrozen(a)||spellState(a,'차원 격리')||spellState(a,'수정 관')) continue;\n    a.magicSnapshot={hp:a.current.hp,mp:a.current.mp,sp:a.current.sp};\n    if (!bodyRecoveryBlocked(a)) tickPhoenix(a);\n    if (isZakd(a)) zakdRoundRecovery(a);\n    applyWithdrawal(a);\n    clampActor(a);\n    a.asleep = false;\n    const regeneration = flagValue(a, 'battleRegeneration', 0);\n    if (regeneration) healBody(a, regeneration);\n    for (const s of a.statuses) {\n      if ([\"bleeding\", \"poison\", \"burning\"].includes(s.id)) {\n        if (s.limbOnly && !(a.body?.parts[s.part]?.hp>0)) continue;\n        const dmg=s.id==='poison'?spellPoisonDamage(a,s):s.stacks;\n        const blessed=spellState(a,'성수 축성');\n        if(blessed&&s.id==='poison'){blessed.left=0;s.turns--;continue;}\n        const veil=spellState(a,'세류');\n        if(veil&&s.id==='bleeding'){veil.left=0;s.turns--;continue;}\n        const actualLoss=damageWithCause({kind:'status',status:STATE_LABELS[s.id]||s.id,stacks:s.stacks,source:s.sourceName},()=>damagePart(a, s.part || \"torso\", dmg));\n        if(s.id==='poison')spellPoisonHit(a,actualLoss);\n        if(s.id==='bleeding'&&actualLoss&&spellState(a,'혈독')){s.turns--;damagePart(a,'torso',Math.floor(actualLoss*.2));}\n        const painCurse=spellState(a,'고통의 저주');\n        if(actualLoss&&painCurse){\n         if(painCurse.last!==battle.round){painCurse.last=battle.round;painCurse.count=0;}\n         const fraction=Math.min(.1-painCurse.count,actualLoss*.1/(effective(a).sanity||100));\n         painCurse.count+=fraction;spellMind(a,-fraction);painCurse.mindLoss=(painCurse.mindLoss||0)+fraction;\n        }\n        if(s.id==='burning'&&actualLoss&&spellState(a,'잿빛 대지'))spellLedger(a).ashAt=battle.round+1;\n        if(s.id==='burning'&&s.sourceId&&spellActor(s.sourceId))spellLedger(spellActor(s.sourceId)).burn+=actualLoss||0;\n        if (battle.interruption) return;\n        if (a.player && a.body.fatal && s.sourceName) battle.lethalAttacker=s.sourceName;\n        log(`${actorName(a)} ${STATE_LABELS[s.id]} ${BODY_PARTS[s.part] || \"몸통\"} ${dmg} 피해`);\n      }\n      if (s.id === \"pain\") a.current.sp = Math.max(0, a.current.sp - s.stacks * flagValue(a, \"painMultiplier\", 1));\n    }\n    tickCustomBattleStatuses(a);\n    if (a.current.hp <= 0) continue;\n    if (!drugBenefitActive(a,'methyl') && !hasFlag(a, \"sleepImmune\") && Math.random() < flagValue(a, \"sleepChance\", 0)) {\n      a.asleep = true;\n      log(`${actorName(a)}: 기면증으로 잠듦 (1턴)`);\n    }\n    const frozen = frozenParts(a);\n    for (const p of Object.keys(a.freezeStreak)) if (!frozen.has(p)) delete a.freezeStreak[p];\n    for (const p of frozen) {\n      a.freezeStreak[p] = (a.freezeStreak[p] || 0) + 1;\n      if (a.freezeStreak[p] >= 20 && !missingParts(a).has(p)) {\n        if (a.body?.parts[p]) damagePart(a, p, a.body.parts[p].hp);else a.missing.push(p);\n        if (!battle.sparring) log(`${actorName(a)} ${BODY_PARTS[p]} 소실`);\n      }\n    }\n    const s = effective(a);\n    const speed=a.arenaStyle==='heavy'?.55:a.arenaStyle==='swift'?1.35:1;\n    if (hasStatus(a, \"stun\") || blocked(a)) a.ap = 0;else a.ap = Math.min(actorAPMax(a), a.ap + Math.max(0, Math.floor(drugAPGain(a,(25 + s.agi * 4 + s.dex + statusAPAdd(a)) * statusAPMultiplier(a) * spellAPFactor(a) * speed))));\n  }\n}"
  },
  {
    "title": "도주",
    "file": "systems/combat.js",
    "description": "기본50% + (아군 평균 민첩−적 평균 민첩)×4%, 최소10%, 최대90%.",
    "source": "function attemptEscape() {\n  if(battle?.actors.some(a=>a.side==='ally'&&a.current.hp>0&&a.swallowedBy))return notify('삼켜진 아군이 구강 주머니를 빠져나와야 도주할 수 있습니다.');\n  if (!battle?.waiting) return;\n  if (battle.towerMode==='exam') {const encounter=battle;battle=null;finishDrugEffects(encounter);if (!player.dead && currentEvent!=='sanityReturn') towerGo('towerExamLost');return;}\n  if (battle.sparring) {finishSparring(false);render();return;}\n  if (battle.arena) {finishArenaBout(false);render();return;}\n  if (battle.prisonGuard) return notify('간수를 쓰러뜨려야 탈옥할 수 있습니다.');\n  const chance=escapeChance();\n  if (Math.random() < chance) {\n    preserveBattleBleeding(battle);\n    const recovery = [...finishCompanions(battle.actors.filter(a => a.side === 'ally' && !a.player)),...thrownRecovery(battle), ...(battle.droppedWeapons || []).filter(drop => battle.actors.some(a => a.id === drop.actorId && a.side === \"ally\")).map(drop => drop.id)];\n    questBattleEscaped(battle.questId);\n    if (player.gateEntry?.origin) {\n      const country=jurisdiction();\n      movePlayerToRegion(player.gateEntry.origin);\n      player.location='gate';player.travel=null;player.gateEntry=null;\n      syncLocalWarrants(country);\n    }\n    rememberNamed(battle.actors);\n    const encounter=battle;\n    battle = null;\n    finishRescueCombat(encounter,false);\n    finishDrugEffects(encounter);\n    if (player.dead || currentEvent==='sanityReturn') {render();return;}\n    if (currentEvent==='mineBattle' && player.mine) {\n      arrive('abandonedMine',{keepLocation:true});\n      if (recovery.length) {pendingLoot.push(...recovery);lootOrigin='field';}\n    } else {\n      if (recovery.length) offerLoot(recovery);\n      if (!pendingLoot.length) arrive('camp',{keepChanges:true});\n    }\n    notify('도주에 성공했습니다.');\n    render();\n  } else {\n    log('도주 실패');\n    if (currentEvent==='cultFight') {changeSanity(-10);if (!battle || player.dead) {render();return;}}\n    const a = battle.actors.find(x => x.id === battle.activeId);\n    if (a) a.ap -= 100;\n    battle.waiting = false;\n    pumpBattle();\n    render();\n  }\n}"
  },
  {
    "title": "전열별 표적 비율",
    "file": "systems/combat.js",
    "description": "양쪽 전열에 생존자가 있으면 전열 전체70%, 후열 전체30%. 같은 전열 내부는 균등 추첨. 한 전열만 남으면 모두 균등.",
    "source": "function weightedTarget(list) {\n  const front = list.filter(x => x.position === 'front'),\n    back = list.filter(x => x.position !== 'front');\n  const group = front.length && back.length ? Math.random() < .7 ? front : back : front.length ? front : back;\n  return group[Math.floor(Math.random() * group.length)];\n}"
  },
  {
    "title": "장비의 부위 방어",
    "file": "systems/equipment.js",
    "description": "기본 방어에 피격 부위를 덮는 장비의 방어 보너스만 합산합니다. 사용 불가 장비는 제외합니다.",
    "source": "function partDefense(actor, part) {\n  if (hasFlag(actor, 'fixedDef')) return 1;\n  if (actor.mirrorDefense && Object.hasOwn(actor.mirrorDefense,part)) {\n    return Math.max(0,actor.mirrorDefense[part]+effective(actor).def-actor.stats.def);\n  }\n  let defense = effective(actor).def;\n  for (const id of equippedItems(actor)) {\n    const item = GOODS[id];\n    if (item && equipmentCoverage(id).includes(part) && !item.slots.some(slot => slotBlocked(slot, actor))) defense += gainAmount((item.bonuses?.def || 0), actor.player ? player.traits : actor.traits || []);\n  }\n  if(spellState(actor,'부식의 안개'))defense-=Math.max(0,defense-effective(actor).def)*Math.min(.25,stateStacks(actor,'magicRot')*.05);\n  const guardWeapon=GOODS[actor.guardWeaponId],mat=materialForGood(guardWeapon);\n  if(actor.guarding && mat)defense=defense*mat.guardDefense+(mat.guardStrength||0)*effective(actor).str;\n  return Math.max(0, defense) * (emptySaintActive(actor) ? 2 : 1);\n}"
  },
  {
    "title": "결손 보정",
    "file": "systems/body.js",
    "description": "팔당 기술45%, 손당40%; 다리당 민첩40%, 발당30%. 팔·다리가 없으면 손·발 중복 감소는 무시. 의수·의족과 양팔·양다리 소실 특례는 코드 참조.",
    "source": "function applyMissing(stats, missing, useProsthetics = false, equipped = null, actor = null) {\n  const beforeMissing={dex:stats.dex,agi:stats.agi};\n  let dexLoss = 0,\n    agiLoss = 0;\n  for (const side of [\"left\", \"right\"]) {\n    dexLoss += missing.has(side + \"Arm\") ? 45 : missing.has(side + \"Hand\") ? 40 : 0;\n    agiLoss += missing.has(side + \"Leg\") ? 40 : missing.has(side + \"Foot\") ? 30 : 0;\n  }\n  if(missing.has(\"waist\"))agiLoss+=50;\n  if(actor){\n   const plan=actorBodyPlan(actor),n=bodyLimbCount(actor);\n   if(plan==='cephalopod'){const lost=[...missing].filter(p=>p.startsWith('tentacle')).length;dexLoss+=70*lost/n;agiLoss+=70*lost/n;}\n   if(plan==='crustacean'){dexLoss+=['leftClaw','rightClaw'].filter(p=>missing.has(p)).length*30;agiLoss+=70*[...missing].filter(p=>p.startsWith('crabLeg')).length/n;}\n   if((plan&&plan!=='humanoid')){if(missing.has('tail'))agiLoss+=60;if(missing.has('tailFin'))agiLoss+=25;if(missing.has('pectoralFin'))agiLoss+=15;}\n  }\n  \n  const heroMissing = typeof player !== \"undefined\" && missingParts();\n  const isHero = useProsthetics && heroMissing && [...missing].every(x => heroMissing.has(x)) && [...heroMissing].every(x => missing.has(x));\n  const prosthetics = (equipped || (isHero ? player.equipped : [])).map(id => GOODS[id]?.prosthetic).filter(Boolean);\n  for (const side of [\"left\", \"right\"]) {\n    if (missing.has(side + \"Arm\") && prosthetics.includes(side + \"Arm\")) dexLoss -= 35;\n    if (missing.has(side + \"Leg\") && prosthetics.includes(side + \"Leg\")) agiLoss -= 30;\n  }\n  stats.dex = missing.has(\"leftArm\") && missing.has(\"rightArm\") && !prosthetics.some(x => x.endsWith(\"Arm\")) ? 1 : Math.max(0, Math.floor(stats.dex * (100 - dexLoss) / 100));\n  stats.agi = missing.has(\"leftLeg\") && missing.has(\"rightLeg\") && !prosthetics.some(x => x.endsWith(\"Leg\")) ? 1 : Math.max(0, Math.floor(stats.agi * (100 - agiLoss) / 100));\n  for(const key of ['dex','agi'])if(beforeMissing[key]>0)stats[key]=Math.max(1,stats[key]);\n  return stats;\n}"
  },
  {
    "title": "마법·전투술·물품 용량",
    "file": "systems/inventory.js",
    "description": "기본 물품1칸, 마법·전투술 장착 수와 복잡도는 MP·SP·기술 및 장비 보너스로 계산합니다.",
    "source": "function limits() {\n  const s = getStats();\n  return devAdjustLimits({\n    inventory: Math.max(1, 5 + s.inventorySlots+(genuineCount('starterPouch')>0?originConfig().pouchCapacity:0)),\n    magic: Math.max(1, 1 + Math.floor(Math.max(0, s.mp - 50) / 50) + s.magicSlots),\n    art: Math.max(2, 2 + Math.floor(Math.max(0, s.sp - 100) / 50) + (s.artSlots || 0)),\n    magicComplexity: Math.max(0, s.wis + s.magicPower),\n    artComplexity: Math.max(0, s.dex)\n  });\n}"
  },
  {
    "title": "노화",
    "file": "systems/character.js",
    "description": "수명30% 초과:100일마다 전스탯−1. 60%:50일마다−1. 90%:5일마다−2. 100%:매일−1. 특성의 노화 방지는 별도 적용.",
    "source": "function agingRule() {\n  const ratio = age() / player.lifespan;\n  return ratio > 1 ? {\n    tier: 4,\n    days: 1,\n    loss: 1\n  } : ratio > .9 ? {\n    tier: 3,\n    days: 5,\n    loss: 2\n  } : ratio > .6 ? {\n    tier: 2,\n    days: 50,\n    loss: 1\n  } : ratio > .3 ? {\n    tier: 1,\n    days: 100,\n    loss: 1\n  } : {\n    tier: 0,\n    days: Infinity,\n    loss: 0\n  };\n}"
  },
  {
    "title": "휴식·수면·피로",
    "file": "systems/clock.js",
    "description": "시간당 휴식 피로−5, 수면−10×수면 효율. 피로 최대100, 강제 수면은60까지 회복.",
    "source": "function spendTime(hours = 0, fatigue = 0, recovery, recoveryMultiplier = 1) {\n  advanceHours(hours);\n  if (player.dead) return;\n  const efficiency = recoveryMultiplier * (recovery === \"sleep\" ? playerFlag(\"sleep\", 1)*(traitOn('nightmares')?.65:1) : 1);\n  player.fatigue = playerFlag(\"noFatigue\", false) ? 0 : clamp(player.fatigue + fatigue - (recovery === \"rest\" ? hours * 5 * efficiency : recovery === \"sleep\" ? hours * 10 * efficiency : 0), 0, 100);\n  if (devFlag('noFatigue')) player.fatigue = 0;\n  if (recovery === 'sleep' && hours > 0 && !player.dead) rerollSleepIdentity();\n  if (recovery) {\n    if (recovery==='sleep') changeSanity(traitOn('nightmares')?-Math.min(hours,8)*.5:Math.min(hours,8)*.5,'sleep');\n    const s = getStats();\n    for (const [k, n] of Object.entries(recovery === \"sleep\" ? {\n      sp: 20,\n      mp: 10\n    } : {\n      sp: 10,\n      mp: 5\n    })) player.current[k] = Math.min(s[k], player.current[k] + hours * n * efficiency);\n  }\n}"
  },
  {
    "title": "이동 거리",
    "file": "systems/travel.js",
    "description": "동일 지역은 시설 상대 위치 차. 다른 지역은 출발 시설 위치+지역·대륙 거리+도착 시설 위치.",
    "source": "function travelCost(from, to, fromService = 'gate', toService = 'gate', transport = null) {\n  const ride=player.newLife.horse&&transport!=='ship'?.5:1;\n  if (from === to) return Math.ceil(Math.abs(facilityPosition(fromService, from) - facilityPosition(toService, to))*(traitOn('badDirection')?1.5:1)*ride);\n  const route=transport && WORLD_ATLAS ? journeyRoute(from,to,transport) : null;\n  const distance=transport && WORLD_ATLAS ? route?.reduce((total,edge)=>total+edge.steps,0) ?? Infinity : regionDistance(from,to);\n  return Math.ceil((facilityPosition(fromService, from) + distance + facilityPosition(toService, to))*(traitOn('badDirection')?1.5:1)*ride);\n}"
  },
  {
    "title": "상태이상 스탯 효과",
    "file": "systems/status-effects.js",
    "description": "가감 보정×스택 수를 더한 후, 배율을 스택 수만큼 거듭제곱해 곱하고 내림합니다.",
    "source": "function modifyStatusStats(stats, effects = {}, stacks = 1) {\n  for (const [key, value] of Object.entries(effects.statModifiers || {})) if (key in stats) stats[key] += value * stacks;\n  for (const [key, value] of Object.entries(effects.statMultipliers || {})) if (key in stats) stats[key] = Math.floor(stats[key] * Math.pow(value, stacks));\n  return stats;\n}"
  },
  {
    "title": "새 전투 상태 효과",
    "file": "systems/status-effects.js",
    "description": "매 턴 damagePerTurn×스택만큼 부위 피해, resourcePerTurn×스택만큼 자원 증감.",
    "source": "function tickCustomBattleStatuses(actor) {\n  for (const state of actor.statuses || []) {\n    const effects = zakdEffects(actor,BATTLE_STATUSES[state.id]?.effects) || {};\n    if (effects.damagePerTurn > 0) {\n      const part = state.part || effects.damagePart || 'torso';\n      damagePart(actor, part, effects.damagePerTurn * state.stacks);\n      log(`${actorName(actor)}: ${STATE_LABELS[state.id]} / ${BODY_PARTS[part]} ${effects.damagePerTurn * state.stacks} 피해`);\n    }\n    if (actor.current.hp <= 0) break;\n    tickResourceRules(actor, effects, state.stacks, 'turn');\n    tickStatusStats(actor, effects, state.stacks, 'turn');\n    if (effects.damagePercentPerTurn) damageWithStatusRules(actor, {\n      damagePercentPerTurn: effects.damagePercentPerTurn\n    }, state.stacks, state.part || effects.damagePart || 'torso', 'turn');\n    actor.ap = Math.max(0, actor.ap + (effects.apPerTurn || 0) * state.stacks + actorAPMax(actor) * (effects.apPercentPerTurn || 0) / 100 * state.stacks);\n  }\n}"
  },
  {
    "title": "새 일반 상태의 주기 효과",
    "file": "systems/status-effects.js",
    "description": "periodHours마다 statPerPeriod·resourcePerPeriod·damagePerPeriod·randomStatLoss를 스택 수만큼 적용합니다.",
    "source": "function tickCustomWorldStatuses() {\n  for (const id of [...player.states]) {\n    const def = WORLD_STATUSES[id],\n      period = def?.periodHours || 0;\n    if (period <= 0) continue;\n    player.worldStatusHours[id] = (player.worldStatusHours[id] || 0) + 1;\n    if (player.worldStatusHours[id] < period) continue;\n    player.worldStatusHours[id] -= period;\n    const effects = def.effects || {},\n      stacks = worldStatusCount(player, id);\n    for (const [key, amount] of Object.entries(effects.statPerPeriod || {})) if (key in player.stats) player.stats[key] += growthAmount(key, amount * stacks);\n    if (effects.randomStatLoss > 0) {\n      const keys = Object.keys(STAT_DEFS),\n        key = keys[Math.floor(Math.random() * keys.length)];\n      player.stats[key] -= effects.randomStatLoss * stacks;\n    }\n    const actor = battle?.actors.find(a => a.player) || heroBody();\n    if (effects.damagePerPeriod > 0) damagePart(actor, effects.damagePart || 'torso', effects.damagePerPeriod * stacks);\n    if (effects.damagePercentPerPeriod) damageWithStatusRules(actor, {\n      damagePercentPerPeriod: effects.damagePercentPerPeriod\n    }, stacks, effects.damagePart || 'torso', 'period');\n    if (!player.dead) {\n      tickResourceRules(actor, effects, stacks, 'period');\n      tickStatusStats(actor, {\n        statPercentPerPeriod: effects.statPercentPerPeriod,\n        statMultipliersPerPeriod: effects.statMultipliersPerPeriod\n      }, stacks, 'period');\n    }\n    worldNotes.push(`${def.name}: 주기 효과 발생`);\n  }\n}\n\n// 불러온 콘텐츠의 효과 값은 실행 전에 확인합니다. 실행 가능한 코드는 받지 않습니다."
  },
  {
    "title": "상점 희귀도·수요",
    "file": "systems/item-helpers.js",
    "description": "제공 확률×희귀도 배율÷수요 배율. 세계 유일 물품은 소유·예약 기록을 추가 확인합니다.",
    "source": "function shopSupplyChance(g){\n if(g.uniqueKey){if(player.uniqueOwned?.[g.uniqueKey])return 0;const reserved=player.uniqueStock?.[g.uniqueKey];if(reserved&&reserved!==player.region)return 0;}\n return Math.min(1,(g.rarity??1)/(g.demand||1));\n}"
  },
  {
    "title": "소재별 장비 계산",
    "file": "systems/material-model.js",
    "description": "기준 장비의 위력·방어·패링·보너스에 공통 소재 계수를 적용합니다. 흑요석은 고정 위력을 사용합니다.",
    "source": "function materialEquipment(base,mat){\n return ItemSpecRules.applyMaterial(base,mat);\n}"
  },
  {
    "title": "생물 소재 품질",
    "file": "systems/material-model.js",
    "description": "처치 개체의 힘·방어·체력과 지능·마나·마력, 특성·면역·저항으로 품질과 특수 효과를 계산합니다.",
    "source": "function buildHarvestMaterial(source,kind){\n const cfg=CONTENT_DATA.settings.crafting.harvest,rule=cfg.kinds[kind];if(!rule)throw Error('지원하지 않는 생물 소재');\n const s=source.stats,physical=(s.str||1)+(s.def||1)*1.4+Math.sqrt(s.hp||1),magic=(s.wis||1)+Math.sqrt(s.mp||1)+(s.magicPower||0)*2;\n const resistance=Math.max(.3,source.physicalResistance??1),traitPower=(source.traits||[]).reduce((n,id)=>n*(TRAITS[id]?.flags?.gainMultiplier||1),1);\n const value=(physical*.65+magic*.35)*traitPower/resistance*(1+(source.immuneStatuses||[]).length*.03);\n const power=Math.round(Math.max(.3,Math.min(3,.25+value/90))*100)/100;\n const mat={sourceEnemyId:source.enemyId || (source.name===ENEMIES.lanternFoot?.name?'lanternFoot':null),name:source.name+'의 '+rule.name,id:'',harvestKind:kind,sourceSize:source.bodySize,power,statScale:Math.min(1.6,.5+power*.4),blockScale:Math.min(1.5,power),parryScale:kind==='tooth'?1.1:Math.min(1.2,power),defenseScale:kind==='scale'?power*1.35:kind==='fur'?power*.65:power,guardDefense:kind==='scale'?1.2:kind==='fur'?.7:1,guardStrength:kind==='bone'?Math.min(.5,(s.str||0)/200):0,mpAttack:magic>30?Math.min(.25,magic/600):0,ap:1,days:Math.max(1,Math.ceil(power*2)),price:Math.ceil(value*16),grade:Math.max(1,6-Math.min(5,Math.ceil(value/30))),innateStatuses:[],description:\"개체 능력치와 특성에서 산출 / \"+cfg.sizeLabels[source.bodySize]+' 원재료'};\n if(kind==='tooth')mat.innateStatuses.push({id:'bleeding',stacks:Math.max(1,Math.floor(power)),turns:3,chance:.25});\n if(kind==='tooth' && source.naturalStatuses?.includes('poison'))mat.innateStatuses.push({id:'poison',stacks:Math.max(1,Math.floor(magic/20)),turns:3,chance:.2});\n if(kind==='scale'||kind==='leather')mat.resist=Object.fromEntries(Object.entries(source.resist||{}).filter(([,n])=>n<1).map(([key,n])=>[key,Math.max(.5,(1+n)/2)]));\n if((source.resist?.fire??1)<.5)mat.bonuses={str:Math.max(1,Math.floor(magic/30))};\n return {name:mat.name,kind:'item',category:\"생물 소재 / \"+rule.name,grade:mat.grade,price:mat.price,stackable:true,effects:{},description:mat.description+\" / 위력 계수 \"+mat.power,materialProfile:mat,harvestSource:source};\n}"
  },
  {
    "title": "재료의 장비 크기 제한",
    "file": "systems/material-model.js",
    "description": "가죽·모피·비늘·뼈는 원재료 크기까지, 이빨은 원재료보다 한 단계 작은 장비까지. 소형이 최저이며 초대형 가죽은 모든 장비 크기를 지원합니다.",
    "source": "function materialFitsEquipment(mat,base){\n if (base.harvestSourceId) return mat?.harvestKind==='leather' && mat.sourceEnemyId===base.harvestSourceId;\n if(!mat?.harvestKind)return true;const rule=CONTENT_DATA.settings.crafting.harvest.kinds[mat.harvestKind];\n return (base.weaponType ? rule.weapons.includes(base.weaponType) : !!rule.armor);\n}"
  }
];
