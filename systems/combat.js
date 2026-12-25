"use strict";

// systems/combat.js: 관련 기능을 한 곳에 모아 관리합니다.
function clampActor(a) {
  trimAccessoryEquipment(a);
  if (zakdDisabled(a)) a.ap=0;
  const s = effective(a);
  if (a.body && (a.namedId==='sabra'||a.lifeAmplified||spellState(a,'생명 증폭')) && a.body.maxTotal!==s.hp) {
    a.lifeAmplified=!!spellState(a,'생명 증폭');
    const ratios=Object.fromEntries(Object.entries(a.body.parts).map(([id,p])=>[id,p.hp/p.max]));
    syncBodyMax(a,s.hp);
    for(const [id,p] of Object.entries(a.body.parts)) if (ratios[id]>0) p.hp=Math.min(p.max,Math.max(.01,p.max*ratios[id]));
  } else if (a.body) syncBodyMax(a, s.hp);
  const necrosis=spellState(a,'괴사');
  if(necrosis?.part){const p=a.body.parts[necrosis.part];p.max=necrosis.max*.9;p.hp=Math.min(p.max,p.hp);}
  for (const k of ["sp", "mp"]) a.current[k] = clamp(a.current[k], 0, s[k]);
}
function actorName(actor) {
  return actor.player ? player.name || '여행자' : actor.name;
}
function randomStat(value) {
  if (!Array.isArray(value)) return value;
  const [minimum, maximum] = value;
  if (minimum === maximum) return minimum;
  if (!Number.isInteger(minimum) || !Number.isInteger(maximum)) return minimum + Math.random() * (maximum - minimum);
  return minimum + Math.floor(Math.random() * (maximum - minimum + 1));
}
function makeActor(template, side, index) {
  template=npcActorTemplate(template,side);
  const harvestProfile=template.harvestProfile,bodySize=template.bodySize||raceBodySize(raceIdOf(template.race)),sourceName=template.name;
  if (template.mirrorHero) {
    const hero=heroBody(), source=getStats();
    const stats=Object.fromEntries(Object.keys(BASE_STATS).map(key=>[key,
      key==='def' || key==='up' ? source[key] : Math.max(key==='magicPower'?0:1,Math.floor(source[key]*.9))
    ]));
    const arts=[...new Set([...(template.arts || ['basic']), ...player.activeArts])]
      .filter(id=>ARTS[id] && !['loadPowder','loadBullet'].includes(ARTS[id].action));
    const mirrorDefense=Object.fromEntries(Object.keys(BODY_PARTS).map(part=>[part,partDefense(hero,part)]));
    template={...template,stats,arts,knownArts:arts,mirrorDefense};
  }
  const stats = {
    ...BASE_STATS
  };
  const race = actorRaceInfo({
    race: template.race,
    subrace: template.subrace
  });
  for (const [k, v] of Object.entries(template.stats || {})) stats[k] = randomStat(v);
  if (template.applyRaceStats) for (const [k, v] of Object.entries(race.stats)) stats[k] = (stats[k] || 0) + v;
  const actor = {
    id: `${side}-${index}`,
    side,
    position: template.position || 'front',
    name: template.name,anatomy:template.anatomy,job:template.job,generatedIdentity:template.generatedIdentity,
    race: race.id,
    physicalResistance: template.physicalResistance,
    player: false,
    stats,
    current: {
      hp: stats.hp,
      sp: stats.sp,
      mp: stats.mp
    },
    innateImmuneStatuses:[...(template.innateImmuneStatuses||[])],
    donorSpecies:template.donorSpecies || (!template.race && template.templateId ? 'enemy:'+template.templateId : null),
    bodyPlan:template.bodyPlan || (template.templateId==='seaSerpent'?'fish':['phoenix','griffin','caveBat','caveSwarm'].includes(template.templateId)?'bird':'humanoid'),
    limbCount:template.limbCount,
    bodySize,harvestProfile,harvestSource:harvestProfile?{...(template.templateId==='lanternFoot'?{enemyId:template.templateId}:{}),name:sourceName,bodySize,stats:{...stats},traits:[...(template.traits||[])],immuneStatuses:[...(template.innateImmuneStatuses||[])],naturalStatuses:[...new Set((template.arts||[]).flatMap(id=>(ARTS[id]?.statuses||[]).map(s=>s.id)))],resist:{...template.resist},physicalResistance:template.physicalResistance??1}:null,
    namedId: template.namedId || null,
    arenaStyle: template.arenaStyle,
    ...(template.namedId === 'moriel' ? {craftKnowledge:template.craftKnowledge, morielWeaponId:template.morielWeaponId} : {}),
    inventory: rollPossessions(template),
    knownMagic: [...(template.knownMagic || template.magic || [])],
    knownArts: [...new Set([...(template.knownArts || template.arts || ["basic"]), ...(race.racialArts || [])])],
    xp: 0,
    statPoints: template.statPoints || 0,
    statuses: [],
    states: [...(template.states || [])],
    missing: [...(template.missing || [])],
    congenitalMissing: template.congenitalMissing ? [...template.congenitalMissing] : undefined,
    ap: 0,
    guarding: false,
    freezeStreak: {},
    traits: template.traits || [],
    equipped: resolveEquipmentLoadout(template),
    lootTable:copy(template.loot||[]),
    arts: template.arts || template.skills || ["basic"],
    magic: template.magic || [],
    resist: template.resist || {},
    reward: template.reward || null,
    ...(template.mirrorDefense ? {mirrorDefense:template.mirrorDefense} : {}),
    templateId: template.templateId
  };
  actor.congenitalMissing = [...congenitalParts(actor)];
  actor.missing = [...new Set([...actor.missing, ...actor.congenitalMissing, ...(actor.traits || []).map(id => TRAITS[id]?.flags?.missingPart).filter(Boolean)])];
  const actorRace = RACES[template.race] || Object.values(RACES).find(r => r.name === template.race);
  actor.tail = template.tail ?? !!actorRace?.hasTail;
  if (side==='enemy' && (template.templateId==='bandit' || template.smithRaider && template.race) && player.banditSmithGear.length && Math.random()<.35) {
    const index=player.banditSmithGear.findIndex(id=>equipmentFits(actor,id));
    if (index>=0) {
      const id=player.banditSmithGear.splice(index,1)[0];
      actor.equipped=actor.equipped.filter(other=>!equipmentSlotsOverlap(GOODS[id],GOODS[other]));
      actor.equipped.push(id);
      actor.smithSoldGear=id;
    }
  }
  const originalGear = [...actor.equipped];
  actor.equipped = validEquipment(actor.equipped, actor);
  const kept = [...actor.equipped];
  for (const id of originalGear) {
    const i = kept.indexOf(id);
    if (i >= 0) kept.splice(i, 1);else actor.inventory[id] = (actor.inventory[id] || 0) + 1;
  }
  createBody(actor, actorEquippedStats(actor).hp, actor.missing);
  if (actor.namedId && !template.ignoreNamedInjuries) {
    const record = namedRecord(actor.namedId);
    if (record.snapshot) {
      if (actor.namedId === 'moriel' && side === 'enemy') {
        const prior = record.snapshot;
        const original = [...actor.equipped];
        actor.missing = [...(prior.missing || [])];
        actor.equipped = validEquipment(actor.equipped, actor);
        for (const id of original) if (!actor.equipped.includes(id)) actor.inventory[id] = (actor.inventory[id] || 0) + 1;
        createBody(actor, actorEquippedStats(actor).hp, actor.missing);
        for (const [part, value] of Object.entries(actor.body.parts)) {
          const old = prior.body.parts[part];
          if (old?.max) value.hp = Math.min(value.max, Math.ceil(value.max * old.hp / old.max));
        }
        actor.current.sp = Math.min(actor.current.sp, prior.sp);
        actor.current.mp = Math.min(actor.current.mp, prior.mp);
      } else applyActorSnapshot(actor, record.snapshot);
    } else record.snapshot = packCompanion(actor);
  }
  return initializeStrangeCreature(actor);
}
function living(side) {
  return battle ? battle.actors.filter(a => a.side === side && a.current.hp > 0) : [];
}
function startBattle(ids, options = {}) {
  ids = (Array.isArray(ids) ? ids : [ids]).filter(id => ENEMIES[id] && (!id.startsWith('named:') || !namedDead(id.slice(6)) && !namedJoined(id.slice(6))));
  ids = ids.filter((id, i) => !id.startsWith('named:') || ids.indexOf(id) === i);
  if (!ids.length) return false;
  settleCounterfeits();
  encounterShop = null;
  const hero = {
    id: "hero",
    side: "ally",
    player: true,
    name: player.name,
    current: player.current,
    statuses: [],
    missing: player.missing,
    states: player.states,
    ap: 0,
    guarding: false,
    freezeStreak: {},
    traits: player.traits
  };
  hero.body = player.body;
  hero.position = player.positions?.[0] || "front";
  const allies = (options.solo ? [] : player.allies).map((id, i) => makeActor(ALLIES[id], "ally", i));
  allies.forEach((a, i) => a.position = player.positions?.[i + 1] || "front");
  // 동료의 부위 피해와 결손은 전투가 끝나도 보존합니다.
  allies.forEach((a, i) => {
    const saved = player.allyData?.[i];
    if (!saved) return;
    delete a.current.__bodyBound;
    Object.defineProperty(a.current, "hp", {
      value: 0,
      writable: true,
      configurable: true,
      enumerable: true
    });
    a.body = copy(saved.body);
    a.stats = saved.stats ? copy(saved.stats) : a.stats;
    a.equipped = [...(saved.equipped || [])];
    a.arts = [...(saved.arts || a.arts)];
    a.magic = [...(saved.magic || a.magic)];
    a.traits = [...(saved.traits || a.traits)];
    a.states = [...(saved.states || [])];
    applyActorSnapshot(a, saved);
    a.missing = [...saved.missing];
    a.current.sp = saved.sp;
    a.current.mp = saved.mp;
    attachBodyHP(a);
  });
  for (const ally of allies) reconcileCompanionSkills(ally);
  const enemies = ids.map((id, i) => makeActor({
    ...ENEMIES[id],
    ...options.enemyTemplate,
    ignoreNamedInjuries:options.ignoreNamedInjuries,
    smithRaider:!!options.ambush,
    templateId: id
  }, "enemy", i));
  battle = {
    dropLoot: [],
    towerMode:options.towerMode || null,
    caravanRescue:!!options.caravanRescue,
    fraudster:!!options.fraudster, revengeId:options.revengeId || null,
    sparring:!!options.sparring,
    arena:!!options.arena, arenaWeapon:options.arenaWeapon || null, capture:!!options.capture || ids.some(id=>['gatekeeper','gateGuard'].includes(id)),
    prisonGuard:!!options.prisonGuard,
    eventLoot:copy(options.loot||[]),
    eventLootRolled:false,
    narrativeId: Date.now() + '-' + Math.random(),
    actors: [hero, ...allies, ...enemies],
    round: 0,
    waiting: false,
    log: [`${enemies.length}명의 적과 전투가 시작되었습니다.`],
    roundActive: false,
    targetId: enemies[0].id,
    allyTargetId: "hero",
    encounterPower: enemies.reduce((n, a) => n + combatPower(a.stats), 0)
  };
  addRescueGuest(options);
  addRebellionAllies(options);
  if(options.addictDrug){enemies[0].drugEffects={[options.addictDrug]:true};}
  if(options.injuredGuard){battle.injuredGuard=true;for(const p of Object.values(enemies[0].body.parts))p.hp=Math.max(1,Math.floor(p.max*.4));}
  if(options.woundedBeast)for(const p of Object.values(enemies[0].body.parts))p.hp=Math.max(1,Math.floor(p.max*.45));
  battle.wildlifeHunt=!!options.wildlifeHunt;battle.pickpocketBoss=!!options.pickpocketBoss;
  assignLeakedMagic(enemies);
  for (const a of battle.actors) {
    const pain = flagValue(a, "permanentPain", 0);
    if (pain && !hasFlag(a, "painImmune")) a.statuses.push({
      id: "pain",
      stacks: pain,
      turns: 999999,
      permanent: true,
      addedRound: 0
    });
  }
  if (traitOn('adventurerInstinct') && ids.some(id=>!player.seenEnemies.includes(id))) hero.psycheScale=1.2;
  if (traitOn('intimidating')) for(const enemy of enemies) if(combatPower(effective(enemy),enemy)<combatPower()) enemy.psycheScale=.9;
  for(const id of ids) if(!player.seenEnemies.includes(id)) player.seenEnemies.push(id);
  applyLukantaBattleState(allies);
  configureHuntBattle(options,enemies,allies);
  applyMealBattleState(hero);
  applyIntoxicatedBattle(hero);
  const pendingStatuses = player.nextBattleStatuses || {};
  delete player.nextBattleStatuses;
  for (const [id, stacks] of Object.entries(pendingStatuses)) {
    addStatus(hero, {id, stacks, permanent: id === 'battleBlessed' || id === 'battleCurse'});
  }
  applyRoadsideBattleState(hero,allies);
  ucusSnapshot();
  if (options.ambush && !traitOn("thirdEye") && Math.random() >= clamp((getStats().agi - 5) * .03, 0, .8)) {
    for (const a of enemies) a.ap = 100;
    log("기습! 적이 행동력 100을 먼저 얻었습니다.");
  } else if (options.ambush) log("기습을 피했습니다.");
  if (options.playerAmbush) {
    hero.ap = 100;
    log("은밀한 접근으로 행동력 100을 먼저 얻었습니다.");
  }
  battle.started = false;
  battle.questId = options.questId || null;
  if (options.shortcutEvent) battle.shortcutEvent=options.shortcutEvent;
  battle.ambush = !!(options.ambush || options.huntFirst);
  battle.notice = options.notice ?? (options.ambush ? '기습을 당했습니다.' : currentEventNarration());
  typeToken = '';
  announceStrangeCreatures();
}
function canPrepareCast(actor, skill, kind) {
  return !castDelay(skill,kind,actor) || actor.body.parts[castBodyPart(skill,kind,actor)]?.hp > 0;
}
function blocked(a) {
  if(spellState(a,"차원 격리")||spellState(a,"수정 관"))return true;
  if (zakdDisabled(a)) return true;
  if (devFlag('ignoreStatus') && devPartyActor(a)) return false;
  return customStatusFlag(a, 'skipAction') || a.asleep || ["stun", "fear"].some(id => hasStatus(a, id)) || a.statuses.some(s => s.id === "burning" && s.stacks > 0 && s.turns > 0);
}
function activeSkills(actor, kind) {
  if(actor.swallowedBy)return kind==='art'?['escapeMouth']:[];
  if (devFlag('allSkills') && devPartyActor(actor)) return Object.keys(kind === 'magic' ? MAGIC : ARTS);
  if (battle?.arena && kind==='magic') return [];
  const ids = actor.player ? skillConfig(kind).active : kind === 'magic' ? actor.magic || [] : actor.arts || ['basic'];
  if (kind === 'magic') return ids;
  if (actor.namedId==='lukanta' && lukantaRestored(actor)) return [...new Set([...ids,...LUKANTA_MONK_ARTS])];
  const weapons = equippedItems(actor).map(id => GOODS[id]).filter(item => item?.weaponType && !item.slots.some(slot => slotBlocked(slot, actor)));
  const known = actor.player ? skillConfig('art').known : actor.knownArts || [];
  const compatible = [...ids, ...known].some(id => ARTS[id]?.requiredWeaponType &&
    !id.startsWith('improvised_') && !['musket_0','musket_1'].includes(id) && weaponAllowed(actor, ARTS[id]));
  const improvised = compatible ? [] : weapons.map(item => 'improvised_' + item.weaponType);
  const loading = weapons.some(item => item.weaponType === 'musket') ? ['musket_0','musket_1'] : [];
  const innate=actor.player?['basic','bodyRush','kick']:(!ids.some(id=>ARTS[id]?.action==='attack'&&anatomicalSkillAllowed(actor,ARTS[id]))?['bodyRush']:[]);
  const available = [...new Set([...ids, ...innate,...loading, ...improvised, ...(battle?.arena ? ['basic','guard'] : [])])];
  return battle?.arena ? available.filter(id=>weaponAllowed(actor,ARTS[id])) : available;
}
function beginRound() {
  devProtectVitals();
  battle.round++;
  spellStartRound();
  tickStrangeCreatures();
  if(!battle)return;
  advanceHuntCombat();
  if (!battle || battle.interruption) return;
  if (forcedFlight()) return;
  battle.roundActive = true;
  towerTimeRound();
  for (const a of [...battle.actors]) {
    if (!battle || a.current.hp <= 0) continue;
    if (towerFrozen(a)||spellState(a,'차원 격리')||spellState(a,'수정 관')) continue;
    a.magicSnapshot={hp:a.current.hp,mp:a.current.mp,sp:a.current.sp};
    if (!bodyRecoveryBlocked(a)) tickPhoenix(a);
    if (isZakd(a)) zakdRoundRecovery(a);
    applyWithdrawal(a);
    clampActor(a);
    a.asleep = false;
    const regeneration = flagValue(a, 'battleRegeneration', 0);
    if (regeneration) healBody(a, regeneration);
    for (const s of a.statuses) {
      if (["bleeding", "poison", "burning"].includes(s.id)) {
        if (s.limbOnly && !(a.body?.parts[s.part]?.hp>0)) continue;
        const dmg=s.id==='poison'?spellPoisonDamage(a,s):s.stacks;
        const blessed=spellState(a,'성수 축성');
        if(blessed&&s.id==='poison'){blessed.left=0;s.turns--;continue;}
        const veil=spellState(a,'세류');
        if(veil&&s.id==='bleeding'){veil.left=0;s.turns--;continue;}
        const actualLoss=damageWithCause({kind:'status',status:STATE_LABELS[s.id]||s.id,stacks:s.stacks,source:s.sourceName},()=>damagePart(a, s.part || "torso", dmg));
        if(s.id==='poison')spellPoisonHit(a,actualLoss);
        if(s.id==='bleeding'&&actualLoss&&spellState(a,'혈독')){s.turns--;damagePart(a,'torso',Math.floor(actualLoss*.2));}
        const painCurse=spellState(a,'고통의 저주');
        if(actualLoss&&painCurse){
         if(painCurse.last!==battle.round){painCurse.last=battle.round;painCurse.count=0;}
         const fraction=Math.min(.1-painCurse.count,actualLoss*.1/(effective(a).sanity||100));
         painCurse.count+=fraction;spellMind(a,-fraction);painCurse.mindLoss=(painCurse.mindLoss||0)+fraction;
        }
        if(s.id==='burning'&&actualLoss&&spellState(a,'잿빛 대지'))spellLedger(a).ashAt=battle.round+1;
        if(s.id==='burning'&&s.sourceId&&spellActor(s.sourceId))spellLedger(spellActor(s.sourceId)).burn+=actualLoss||0;
        if (battle.interruption) return;
        if (a.player && a.body.fatal && s.sourceName) battle.lethalAttacker=s.sourceName;
        log(`${actorName(a)} ${STATE_LABELS[s.id]} ${BODY_PARTS[s.part] || "몸통"} ${dmg} 피해`);
      }
      if (s.id === "pain") a.current.sp = Math.max(0, a.current.sp - s.stacks * flagValue(a, "painMultiplier", 1));
    }
    tickCustomBattleStatuses(a);
    if (a.current.hp <= 0) continue;
    if (!drugBenefitActive(a,'methyl') && !hasFlag(a, "sleepImmune") && Math.random() < flagValue(a, "sleepChance", 0)) {
      a.asleep = true;
      log(`${actorName(a)}: 기면증으로 잠듦 (1턴)`);
    }
    const frozen = frozenParts(a);
    for (const p of Object.keys(a.freezeStreak)) if (!frozen.has(p)) delete a.freezeStreak[p];
    for (const p of frozen) {
      a.freezeStreak[p] = (a.freezeStreak[p] || 0) + 1;
      if (a.freezeStreak[p] >= 20 && !missingParts(a).has(p)) {
        if (a.body?.parts[p]) damagePart(a, p, a.body.parts[p].hp);else a.missing.push(p);
        if (!battle.sparring) log(`${actorName(a)} ${BODY_PARTS[p]} 소실`);
      }
    }
    const s = effective(a);
    const speed=a.arenaStyle==='heavy'?.55:a.arenaStyle==='swift'?1.35:1;
    if (hasStatus(a, "stun") || blocked(a)) a.ap = 0;else a.ap = Math.min(actorAPMax(a), a.ap + Math.max(0, Math.floor(drugAPGain(a,(25 + s.agi * 4 + s.dex + statusAPAdd(a)) * statusAPMultiplier(a) * spellAPFactor(a) * speed))));
  }
}
function finishRound() {
  spellTick("end");
  if(!battle||battle.interruption)return;
  for (const a of battle.actors) {
    expireUcusBlessings(a);
    if (towerFrozen(a)||spellState(a,'차원 격리')||spellState(a,'수정 관')) continue;
    for (const s of a.statuses) {
      if(spellState(a,'시간 정체'))continue;
      if (s.permanent || s.addedRound >= battle.round) continue;
      if (!BATTLE_STATUSES[s.id]?.builtin) s.stacks = Math.max(0, s.stacks - (BATTLE_STATUSES[s.id]?.stackDecay || 0));
      if (s.id === "frozen") s.stacks--;else if (s.id === "burning") {
        s.stacks--;
        s.turns = Math.max(0, s.turns - 1);
      } else s.turns--;
    }
    const burnExpired=a.statuses.some(x=>x.id==='burning'&&!x.permanent&&x.stacks<=0);
    a.statuses = a.statuses.filter(s => s.permanent || s.stacks > 0 && (["frozen", "burning"].includes(s.id) || s.turns > 0));
    if(burnExpired)spellBurnEnded(a,true);
    clampActor(a);
  }
  battle.roundActive = false;
}
function resolveBattleOutcome() {
  if (!battle) return true;
  const hero = battle.actors.find(a => a.player);
  rememberNamed(battle.actors);
  for (const a of battle.actors) if (!a.player && towerPatternOf(a)!=='apex' && !(devFlag('god') && devPartyActor(a)) && DEATH_STATS.some(k => (k !== 'mp' || a.stats.mp > 0) && effective(a)[k] <= 0)) a.current.hp = 0;
  processStrangeCreatureDeaths();
  if (!(devFlag('god') && !developer.forceDeath) && (hero.current.hp <= 0 || DEATH_STATS.some(k => effective(hero)[k] <= 0))) {
    die("전투에서 목숨을 잃었습니다.");
    return true;
  }
  for (const a of battle.actors) if (a.side === "enemy" && a.current.hp <= 0 && !a.rewarded) {
    a.rewarded = true;
    if (a.captured) continue;
    const coins=Object.fromEntries(Object.keys(COIN_TICKS).filter(id=>a.inventory?.[id]>0).map(id=>[id,a.inventory[id]]));
    giveCoins(coins);for(const id of Object.keys(coins))delete a.inventory[id];
    const trophy=monsterRewardItem(a);
    if(trophy)battle.dropLoot.push(trophy);else player.gold += a.reward?.gold || 0;
    const levels=gainExperience(player, a.reward?.xp || 0);
    player.kills++;
    if (!battle.socialLoot) battle.dropLoot.push(...bagItems(a.inventory,false), ...(a.equipped || []).map(id=>a.namedId?id:basicWeaponRoll(id)),...harvestMonster(a),...rollWeaponBatch(rollItemTable(a.lootTable,{unique:true})));
    const foodLoot=ENEMIES[a.templateId]?.foodLoot;
    if(foodLoot&&!battle.wildlifeHunt&&!traitOn('cannibal'))battle.dropLoot.push(...Array(foodLoot.count).fill(foodLoot.item));
    if (a.templateId==='phoenix') battle.dropLoot.push('phoenixBrightFeather');
    if (a.smithSoldGear) (battle.smithRecovered ||= []).push(GOODS[a.smithSoldGear].name);
    if (a.namedId) killNamed(a);
    if (battle.fraudster) player.fraudsterCaught=true;
    if (battle.revengeId) player.revengeQueue=player.revengeQueue.filter(entry=>entry.id!==battle.revengeId);
    for (const ally of battle.actors.filter(x => x.side === 'ally' && !x.player)) {
      const allyLevels=gainExperience(ally,a.reward?.xp || 0);
      if (allyLevels) log(`${actorName(ally)} / 레벨 +${allyLevels} -> 스탯 배분 포인트 +${allyLevels*STAT_POINTS_PER_LEVEL}`);
    }
    log(`${a.name} 처치: ${a.reward?.gold || 0}G / 경험치 ${a.reward?.xp || 0}`);
    if (levels) log(`${player.name} / 레벨 +${levels} -> 스탯 배분 포인트 +${levels*STAT_POINTS_PER_LEVEL}`);
  }
  updateGoals();
  if (living("enemy").length || battle.huntReinforcements) return false;
  player.missing = [...new Set(hero.missing)];
  if (currentEvent==='inheritanceFight') player.gold+=200;
  if (currentEvent==='pigeonRaid') {player.gold+=65;player.stats.up=Math.max(0,player.stats.up-8);changeFame(12);}
  appendBattleVictory(battle);
  if (battle.smithRecovered?.length) appendEventStory('response',"쓰러뜨린 적이 당신의 대장간에서 팔린 장비를 쓰고 있었습니다. / "+battle.smithRecovered.join(', '));
  if (battle.shortcutEvent && player.travel?.shortcutEvent===battle.shortcutEvent) {
    const saved=shortenTravel(player.travel);
    if (saved) appendEventStory('response', "지름길을 통과했습니다. 남은 이동 이벤트 -"+saved);
  }
  const encounter=battle;
  finishRebellion(encounter);
  finishNewLifeBattle(encounter);
  battle = null;
  finishDrugEffects(encounter);
  if (!player.dead && currentEvent!=='sanityReturn') finishHuntVictory(encounter);
  if (!player.dead && currentEvent!=='sanityReturn') zakdReyVictory();
  clampResources();
  checkDeath();
  forceSleep();
  return true;
}
function battleResult() {
  if (!battle) return true;
  const encounter = battle,
    allies = encounter.actors.filter(a => a.side === 'ally' && !a.player);
  syncLostChild(encounter.actors);
  rememberNamed(encounter.actors);
  if (encounter.sparring) {
    const loser=encounter.sparringLoser || encounter.actors.find(actor=>actor.current.hp<=0 || DEATH_STATS.some(k=>effective(actor)[k]<=0))?.side;
    if (!loser) return false;
    if (encounter.towerMode==='exam') {
      battle=null;
      finishDrugEffects(encounter);
      if (player.dead || currentEvent==='sanityReturn') return true;
      if (loser==='enemy') addImportant('towerPermit');
      towerGo(loser==='enemy'?'towerExamWon':'towerExamLost');
    } else finishSparring(loser==='enemy');
    return true;
  }
  const hero=encounter.actors[0];
  if (encounter.arena && (hero.current.hp<=0 || DEATH_STATS.some(k=>effective(hero)[k]<=0) || !living('enemy').length)) {
    finishArenaBout(hero.current.hp>0 && DEATH_STATS.every(k=>effective(hero)[k]>0));
    return true;
  }
  if (encounter.interruption) {
    finishRescueCombat(encounter,false);
    battle=null;
    finishDrugEffects(encounter);
    if (player.dead || currentEvent==='sanityReturn') return true;
    allies.map(packCompanion).forEach((state,i)=>{if(player.allies[i])player.allyData[i]=state;});
    if (encounter.interruption==='capture') arrestPlayer();
    else {
      player.firstAttackSurvived=true;
      player.body.fatal=false;
      player.travel=null; player.gateEntry=null;
      arrive('lastBreath',{keepLocation:true});
    }
    return true;
  }
  if (encounter.prisonGuard && !living('enemy').length) {
    battle=null;finishDrugEffects(encounter);
    if (player.dead || currentEvent==='sanityReturn') return true;
    player.prison.encounters--;arrive('prisonEscape',{keepLocation:true});return true;
  }
  const ended = resolveBattleOutcome();
  if (!ended) return false;
  if (player.dead || currentEvent==='sanityReturn') return true;
  player.allyData = player.allyData || {};
  allies.map(packCompanion).forEach((state, i) => {
    if (player.allies[i]) player.allyData[i] = state;
  });
  clearItemChanges();
  if(!encounter.eventLootRolled){encounter.eventLootRolled=true;encounter.dropLoot.push(...rollWeaponBatch(rollItemTable(encounter.eventLoot,{unique:true})));}
  const recovered = [...finishCompanions(allies), ...thrownRecovery(encounter), ...(encounter.droppedWeapons || []).map(drop => drop.id)];
  if(encounter.guardTreatment){player.battleAftermath=null;arrive('injuredGuardAfter',{keepLocation:true,keepChanges:true});pendingLoot.push(...recovered,...encounter.dropLoot);lootOrigin='field';return true;}
  if (encounter.towerMode) {finishTowerCombat(encounter.towerMode); if(recovered.length){pendingLoot.push(...recovered);lootOrigin='tower';} return true;}
  if (finishRescueCombat(encounter,true)) {
    pendingLoot.push(...recovered);render();return true;
  }
  if (encounter.questId) completeQuestObjective(encounter.questId);
  if (encounter.caravanRescue) caravanOfferVictory();
  if (encounter.socialLoot) receiveSocialLoot([...encounter.socialLoot, ...encounter.dropLoot, ...recovered], encounter.socialType);else if (recovered.length || encounter.dropLoot.length) offerLoot([...recovered, ...encounter.dropLoot]);
  return true;
}
function pickedTarget(actor, skill) {
  if(skill.target === "self") return actor;
  const side = skill.target === 'ally' ? actor.side : actor.side === 'ally' ? 'enemy' : 'ally';
  const all = living(side).filter(target=>!target.swallowedBy).filter(target => !skill.partnerHeal || target!==actor && target.templateId===actor.templateId);
  let list = actor.side === 'enemy' && skill.action === 'attack' ? all.filter(target => attackReachable(actor, target, skill)) : all;
  if(actor.side==='enemy'&&skill.area==='single'&&skill.target==='enemy'){
   const filtered=list.filter(x=>!spellState(x,'잊힌 존재')&&!(skill.element&&spellState(x,'그림자 장막'))&&spellState(actor,'실재의 착각')?.source!==x.id);
   if(filtered.length)list=filtered;
  }
  if (skill===MAGIC.telekinesis && actor.side==='enemy') return list.find(target=>target.position==='back') || actor;
  if (!list.length) return actor;
  if (actor.side === "ally") {
    const id = side===actor.side ? battle.allyTargetId : battle.targetId;
    return list.find(x => x.id === id) || list[0];
  }
  const influenced=spellAIChoice(actor,list,skill);if(influenced)return influenced;
  if (skill.action === "heal") return [...list].sort((a, b) => a.current.hp / effective(a).hp - b.current.hp / effective(b).hp)[0];
  return skill.target === "self" ? actor : weightedTarget(list);
}
function criticalChance(dex, style) {
  return clamp(.01+Math.max(0,dex)*.0008+(style==='critical'?.045:0),0,style==='critical'?.18:.12);
}
function battleNumber(value) {
  return Number(value.toFixed(3));
}
function attackStats(actor, kind, weapon) {
  const stats=effective(actor);
  if (kind==='art') stats.dex=handTechnique(actor,weapon,stats.dex);
  return stats;
}
function dodgeChance(actor, target, skill, part, stats) {
  if(spellState(actor,'해류 감응')&&hasStatus(target,'wet'))return null;
  if (skill.sureHit || devFlag('alwaysHit') && devPartyActor(actor) || hasStatus(target,'bound') || customStatusFlag(target,'disableDodge')) return null;
  const profile=CONTENT_DATA.settings.combatTargeting;
  const base=profile.baseDodge+partMobility(target,part)*profile.mobilityDodge;
  let dodge=base+(effective(target).agi-stats.agi)*.01-(hasStatus(actor,"magicFocus")?.15:0)+(hasStatus(target,"magicEvasion")?.15:0)
    +(target.player && traitOn('quickReflex')?.05:0)-(actor.player && traitOn('quickReflex')?.05:0)
    -(actor.player && traitOn('combatRoutine')?(rememberedAttacks(actor,target)>=20?-.20:.08):0);
  if (drugActive(target,'sensitron')) dodge+=.25*drugPotency(target,'sensitron');
  if (drugActive(actor,'sensitron')) dodge-=.25*drugPotency(actor,'sensitron');
  const history=battle?.spellLedger?.[actor.id];
  if(history){dodge+=history.missBonus||0;if(history.accuracyCurse>battle.round)dodge+=.1;if(history.omen===battle.spellSerial)dodge+=.15;}
  if(spellState(actor,'감각 교란'))dodge+=.1;
  if(skill.name==='광탄'&&spellState(target,'그림자 장막'))dodge-=.15;
  if(spellState(actor,'밝은 시야'))dodge-=.2;
  if(spellState(actor,'빛의 기록')&&battle.spellLedger[actor.id].lastAttacker===target.id)dodge-=.25;
  if(spellState(actor,'절망의 군세'))dodge+=Math.min(.32,spellDead(actor.side).length*.08);
  if(spellState(target,'잔광 추적'))dodge-=battle.spellLedger[target.id].trace||0;
  if(battle?.darkness>battle?.round&&!spellState(actor,'암시야'))dodge+=spellState(actor,'조명')?.1:.2;
  if(spellState(actor,'청광'))dodge=base+(dodge-base)*.5;
  if(spellState(actor,'질풍 보행')&&history?.moved===battle.round)dodge=Math.min(base,dodge);
  if(skill.name==='번개 화살'&&actor.ap>target.ap)dodge-=.2;
  if(spellState(target,'비행')&&!spellState(target,'비행').count&&skill.area==='single'&&skillAttackRange(actor,skill)==='melee')dodge+=.5;
  if(spellState(target,'돌갑옷'))dodge-=.1;
  if(spellState(target,'석화 피부'))dodge-=.2;
  if(spellState(actor,'연마')&&!skill.element)dodge-=.1;
  if(spellState(target,'안개 장막')&&spellRow(target)==='back'&&skill.area==='single'&&skillAttackRange(actor,skill)==='ranged')dodge+=.25;
  dodge=clamp(dodge-evolutionTrackingBonus(actor,target,skill)+(skill.accuracyPenalty||0)+phoenixTailPenalty(actor)-phoenixTailPenalty(target),0,.95);
  if (drugActive(target,'overdron')) dodge=clamp(dodge*(1+2*drugPotency(target,'overdron')),0,.9);
  if (drugActive(actor,'overdron')) dodge=1-Math.min(1,(1-dodge)*(1+2*drugPotency(actor,'overdron')));
  return currentEvent==='mineBattle' && player.mine ? 1-.7*(1-dodge*.7) : dodge;
}
function attackDamageInputs(actor, target, kind, skill, part, stats, weapon, torsoHpLoss=0) {
  const schoolFactor=skill.name==='천공 절단'?1+Math.min(10,battle?.spellLedger?.[target.id]?.moves||0)*.15:
   skill.name==='백열종언'?1+Math.min(8,battle?.spellLedger?.[actor.id]?.flames.length||0)*.25:1;
  const baseDamage=kind==='art' ? weaponAttackPower(actor,skill,weapon) : schoolFactor*((skill.damage+stats.magicPower*(skill.powerScale??2)*(spellState(actor,'마력 감쇄')?.8:1)+magicDamageBonus(actor,target,skill))*(skill.hitScale??1))+(skill.maxMpScale ? effective(target).mp*skill.maxMpScale : 0);
  const ignore=kind==='art' ? Math.max(weapon?.armorIgnore || 0,skill.armorIgnore || 0) : skill.wetPierce&&hasStatus(target,'wet') ? .25 : skill.armorIgnore || 0;
  const localDefense=Math.max(0,partDefense(target,part)*(1-Math.min(1,ignore)*(spellState(target,'강철 피부')?.5:1))-(skill.element==='earth'?battle?.spellLedger?.[target.id]?.defGap||0:0));
  const guardReduction=target.guarding && !skill.ignoreGuard ? baseDamage*(kind==='art' ? target.guardProfile?.block ?? .1 : target.guardProfile?.magicBlock ?? 0) : 0;
  const multiplier=(skill.name==='백염'?1:neutralSpell(skill) ? 1 : skill.element ? actorResistance(target,skill.element) : actorPhysicalResistance(target))*techniqueDamageMultiplier(actor,target,skill)*magicWardMultiplier(target,skill.element);
  const phasePower=multiplier===0 ? 1 : extremeAttackMultiplier(actor,kind,skill,torsoHpLoss);
  const stylePower=actor.arenaStyle==='heavy' ? 1.2 : actor.arenaStyle==='swift' ? .8 : 1;
  const resist=skill.element==='flame'&&spellState(target,'가열')?.25:0;
  const shock=skill.name==='열충격'?['burning','magicCold','frozen'].filter(key=>hasStatus(target,key)).length:0;
  return {baseDamage:baseDamage*spellSpiritPower(actor,target,skill)*spellStonePower(actor,target,skill)*(shock>=2?1+shock*.6:1),localDefense,guardReduction:skill.name==='열선'?0:guardReduction,multiplier:multiplier+resist,phasePower,stylePower};
}
function calculatedAttackDamage({baseDamage,localDefense,guardReduction,multiplier,phasePower,stylePower}, critical=false) {
  return multiplier===0 ? 0 : Math.max(1,Math.floor((baseDamage-(localDefense+guardReduction))*multiplier*phasePower*stylePower*(critical?1.5:1)));
}
function attackDamageFormula({baseDamage,localDefense,guardReduction,multiplier,phasePower,stylePower}, critical=false) {
  if (multiplier===0) return '공격 '+battleNumber(baseDamage)+" x 0";
  const guard=guardReduction ? " - 가드 "+battleNumber(guardReduction) : '';
  const factors=[multiplier,phasePower,stylePower,critical?1.5:1].filter(value=>value!==1).map(battleNumber);
  return '내림((공격 '+battleNumber(baseDamage)+" - 방어 "+battleNumber(localDefense)+guard+')'+(factors.length ? " x "+factors.join(" x ") : '')+'), 최소 1';
}
function attackPreview(actor,target,kind,skill,part) {
  const weapon=kind==='art' ? weaponForSkill(actor,skill) : null;
  const stats=attackStats(actor,kind,weapon);
  const aimed=hasStatus(actor,'weaponFocus') ? {...skill,sureHit:true} : skill;
  const dodge=dodgeChance(actor,target,aimed,part,stats) ?? 0;
  const ignoresBloodCost=devPartyActor(actor) && (devFlag('freeSkills') || devFlag('god'));
  const bloodCost=kind==='magic' && !ignoresBloodCost ? Math.ceil(Math.max(0,skill.cost-actor.current.mp)) : 0;
  const inputs=attackDamageInputs(actor,target,kind,aimed,part,stats,weapon,bloodCost);
  const normal=towerAdjustedDamage(actor,target,skill,part,calculatedAttackDamage(inputs),true);
  const critical=towerAdjustedDamage(actor,target,skill,part,calculatedAttackDamage(inputs,true),true);
  const canStray=!aimed.sureHit && !(devFlag('alwaysHit') && devPartyActor(actor));
  const parry=kind==='art' && skillAttackRange(actor,skill)==='melee' && !skill.ignoreGuard && target.guarding ? target.guardProfile?.parry || 0 : 0;
  return {dodge,normal,critical,parry,stray:canStray ? strayHitChance(actor,target,aimed,part) : 0,formula:attackDamageFormula(inputs)};
}
function doAction(a,target,kind,id,committedPart=null,release=false){return damageWithCause({kind:'attack',attacker:actorName(a),skill:(kind==='magic'?MAGIC:ARTS)[id]?.name||id},()=>performCombatAction(a,target,kind,id,committedPart,release));}
function performCombatAction(a, target, kind, id, committedPart=null, release=false) {
  let skill = (kind === "magic" ? MAGIC : ARTS)[id];
  const shock=kind==='art'&&skill?.action==='attack'&&spellState(a,'신경 교란');
  if(kind==='magic'&&spellState(a,'침묵의 각인')&&spellLedger(a).lastSpell===id)return false;
  if(skill?.schoolMagic&&skill.cost!==spellCost(a,skill))skill={...skill,cost:spellCost(a,skill)};
  if (kind==='magic' && ['towerStop','towerCurse'].includes(id) && a.current.mp<skill?.cost) return false;
  if (!skill || !strangeCreatureSkillAllowed(a,skill) || !release && !(devFlag('freeAP')&&devPartyActor(a)) && a.ap<spellActionCost(a,skill,kind) || !weaponSkillReady(a,skill) || !weaponAllowed(a,skill) || (!(devFlag('freeSkills') && devPartyActor(a)) && !shock && !canFundSkill(a, kind, kind==='art'?spellStaminaCost(a,skill):skill.cost)) || (committedPart ? !(target?.body?.parts[committedPart]?.hp>0) : !hasAttackTarget(a, skill)) || !attackReachable(a, target || pickedTarget(a, skill), skill)) return false;
  if(kind==='magic'&&!spellPrerequisite(a,target,skill)){log(skill.name+' / 시전 조건 미충족');return false;}
  if (a.player && kind==='magic' && player.magicSealed) return false;
  if (a.player && kind==='magic' && traitOn('manaSurge')) {
    if (player.surgeDay===timeInfo().day) {
      player.magicSealed=true;
      if (!release) a.ap-=artAPCost(skill);
      log('마나 회로가 타들어 가 주문을 영구히 잃었습니다.');
      return true;
    }
    if (skill.action==='attack' && Math.random()<.002) {
      player.surgeDay=timeInfo().day;
      skill={...skill,manaBurst:true};
      log("마나 폭주 / 다음 주문이 회로를 파괴합니다.");
    }
  }
  if(shock){
    shock.left=0;
    if(!(devFlag('freeSkills')&&devPartyActor(a))&&!canFundSkill(a,kind,spellStaminaCost(a,skill))){
      const caster=spellActor(shock.source),bonus=caster?spellLedger(caster).shockBonus||0:0;
      if(caster)spellLedger(caster).shockBonus=0;
      if(!release&&!(devFlag('freeAP')&&devPartyActor(a)))a.ap-=spellActionCost(a,skill,kind);
      actionNotice(a,'신경 교란 / SP 부족으로 공격 취소');
      spellTargetStatus(a,'stun',1,1,caster,{paralysis:true,resistanceBonus:bonus+(spellLedger(a).shockWeak ? .2 : 0)});
      return true;
    }
  }
  actionNotice(a,skill.name);
  const usedWeapon=kind==='art' ? weaponForSkill(a,skill) : null;
  if(!a.mirrorDefense && usedWeapon?.weaponCategory==='throwing' && skill.action==='attack')consumeThrown(a,usedWeapon,skill);
  if (!release && !(devFlag('freeAP') && devPartyActor(a))) a.ap -= spellActionCost(a,skill,kind);
  const focused=skill.action==='attack'&&hasStatus(a,'weaponFocus');
  if(focused){skill={...skill,sureHit:true};a.statuses=a.statuses.filter(s=>s.id!=='weaponFocus');}
  let landed=false;const affectedOnce=new Set();
  a.guarding = false;
  a.guardProfile = null;
  if (!(devFlag('freeSkills') && devPartyActor(a))) payExtremeSkill(a, kind, kind==='art'?spellStaminaCost(a,skill):skill.cost);
  if(creatureCombatAction(a,target,skill))return true;
  if (kind==='magic' && resolveGalionCombatSpell(id,a,target)) return true;
  if (kind==='magic' && ['towerStop','towerCurse'].includes(id)) {applyTowerSpell(a,id);return true;}
  if (skill.action === 'loadPowder' || skill.action === 'loadBullet') { performMusketLoad(a, skill); return true; }
  if (skill.musketStage === 2) a.musketState = {stage:0,lastRound:battle?.round};
  let actual = skill.target === "self" ? a : target || pickedTarget(a, skill);
  if (Math.random() < Math.min(1, stateStacks(a, "confusion") * .05)) {
    const reverse = living(actual.side === a.side ? a.side === "ally" ? "enemy" : "ally" : a.side);
    actual = reverse[Math.floor(Math.random() * reverse.length)] || actual;
    log("혼란으로 대상 반전");
  }
  const friendlyFire=Math.max(flagValue(a,"friendlyFire",0),drugActive(a,'berserkin')?.5:drugActive(a,'agresin')?.3:0);
  if (skill.action === "attack" && Math.random() < friendlyFire) {
    const allies = living(a.side).filter(actor=>actor!==a);
    actual = allies[Math.floor(Math.random() * allies.length)] || a;
    log("조준 실수로 아군을 향합니다.");
  }
  if (a.player && kind==='art' && skill.action==='attack' && actual.side==='enemy' && traitOn('overflow') && effective(a).str>=effective(a).hp*2) log("오버플로우 / 타격 시 반동");
  if (a.player && skill.action==='attack' && actual.side==='enemy') {
    (a.fightAttacks ||= {})[actual.id]=(a.fightAttacks[actual.id]||0)+1;
    const key=attackMemoryKey(actual);
    player.attackMemory[key]=(player.attackMemory[key]||0)+1;
  }
  skill=spellSkyAction(a,skill,kind);
  if(kind==='art'&&skill.action==='attack'&&spellLedger(a).skipAttack){spellLedger(a).skipAttack=false;log('마비 전격 / 공격 취소');return true;}
  battle.spellSerial=(battle.spellSerial||0)+1;
  skill=spellFateAction(a,actual,skill,kind);
  actual=spellPreAction(a,actual,skill,kind);
  const visual=spellState(a,'시각 왜곡');
  if(visual&&skill.area==='row'&&skill.action==='attack'&&spellRedirectAllowed(a)){
   visual.left=0;actual=living(actual.side).find(x=>spellRow(x)!==spellRow(actual))||actual;
  }
  spellSpiritAction(a,actual,skill,kind,id);
  if(kind==='art'&&skill.action==='attack')spellLedger(a).lastWeapon=weaponAttackPower(a,skill,usedWeapon);
  actual=spellStoneAction(a,actual,skill,kind);
  skill=spellHeatAction(a,skill,id,kind);
  if(!spellAlive(a))return true;
  spellRecordCast(a,actual,id,kind,skill);
  if(kind==='magic'&&spellResolve(a,actual,id,skill))return true;
  const ice=spellState(a,'동결');
  if(ice){ice.left=0;if(kind==='art'){if(!spellBoss(a)){log('동결 / 무기술 취소');return true;}skill={...skill,frozenPenalty:true};}}
  if(skill.name==='빙하 붕괴'){
   const key=actual.side+spellRow(actual);
   skill={...skill,hitScale:skill.hitScale*(1+Math.min(10,battle.iceBreaks?.[key]||0)*.15)};
   if(battle.iceBreaks)battle.iceBreaks[key]=0;
  }
  if(skill.name==='화룡의 숨결'){
   const front=living(actual.side).find(inFrontLine);
   if(front)actual=front;else skill={...skill,hitScale:skill.hitScale*.6};
  }
  if(skill.name==='불꽃비'){actual=living(actual.side).find(x=>spellRow(x)==='back');if(!actual)return true;}
  if(spellLedger(a).limitedUntil>=battle.round&&skill.hits>2)skill={...skill,hits:2};
  const frost=kind==='art'&&skill.hits>1&&spellState(a,'서리');
  if(frost)frost.left=0;
  const affected = skill.area === 'all' ? living(actual.side).filter(t => attackReachable(a, t, skill)) : skill.area === 'row' ? living(actual.side).filter(t => t.position === actual.position && attackReachable(a, t, skill)) : [actual];
  for (const victim of affected) {
    actual = victim;
    let damageDealt = 0,hitsLanded=0;
    combatFlash(a, actual);
    if (skill.action === "attack" && !skill.sureHit && !(devFlag('alwaysHit') && devPartyActor(a)) && Math.random() < flagValue(a, "autoMiss", 0)) {
      log(`${actorName(a)}: 조준 실수로 공격 전체 빗나감`);
      return;
    }
    const s=attackStats(a,kind,usedWeapon);
    if(skill.action==='attack'&&kind==='magic'&&spellState(a,'집중'))spellState(a,'집중').left=0;
    if (skill.action === "guard") {
      if(spellLedger(a).guardTax)spellLedger(a).guardTax=false;
      actual.guarding = true;
      actual.guardProfile = {...(skill.guardProfile || {block:.1,parry:.05,counter:0})};
      actual.guardWeaponId=usedWeapon ? goodId(usedWeapon) : null;
      finishTechnique(a,skill);
      const block=battleNumber((actual.guardProfile.block ?? .1)*100);
      const parry=battleNumber((actual.guardProfile.parry || 0)*100);
      log(`${actorName(a)} / 물리 피해 경감 ${block}% + 패링 확률 ${parry}% -> ${actorName(actual)} 방어 자세`);
      return;
    }
    if (skill.action === "heal") {
      const preferred = a.side === "ally" && (battle.bodyTargets?.[actual.id] || battle.bodyTargets?.[target?.id]);
      const bread=skill===ARTS.lilyBreadArt;
      const breath=skill===ARTS.lukantaBreath;
      const amount = breath ? lukantaBreathAmount(a,s) : skill.damage + (bread?0:s.wis);
      if (isZakd(actual)) {
        zakdHarmedByHealing(actual,a,skill===MAGIC.soulLoan ? soulLoanMissingHP(actual) : amount,typeof preferred==='string'?preferred:null);
        continue;
      }
      if (skill===MAGIC.soulLoan) {performSoulLoan(a,actual);continue;}
      const hpBefore=actual.current.hp;
      const mpBefore=actual.current.mp;
      if (bread) actual.current.mp=Math.min(effective(actual).mp,actual.current.mp+(skill.manaRestore||0));
      if (!bodyRecoveryBlocked(actual) && !bread && preferred && actual.body?.parts[preferred]?.hp > 0) {
        const p = actual.body.parts[preferred];
        p.hp = Math.min(p.max, p.hp + amount);
      } else healBody(actual, amount);
      const mana=bread ? ` / MP +${(skill.manaRestore||0)}` : '';
      const manaRestored=bread ? ` / MP +${actual.current.mp-mpBefore}` : '';
      log(`${actorName(a)} / ${skill.name} / 회복량 ${breath ? amount : skill.damage}${bread || breath ? '' : ' + 지혜 '+s.wis}${mana} -> ${actorName(actual)} HP +${actual.current.hp-hpBefore}${manaRestored}`);
      if(skill.area==="all")continue;return;
    }
    if (skill.action === "buff") {
      if(skill.overhaulEffect)magicCombatEffect(a,actual,skill);
      for (const st of skill.statuses || []) addStatus(actual, st, a);
      finishTechnique(a,skill);
      continue;
    }
    for (let hit = 0; hit < skill.hits && actual.current.hp > 0; hit++) {
      if(skill.name==='불꽃 폭주'){
       if(hit&&Math.random()<.3)break;
       a.current.sp=Math.max(0,a.current.sp-Math.ceil(effective(a).sp*.03));
      }
      const available = Object.entries(actual.body?.parts || {}).filter(([part,p]) => p.hp > 0 && (!skill.targetParts || skill.targetParts.includes(part))).map(([part]) => part);
      if (skill.targetParts && !available.length) break;
      const preferred = !spellState(a,'맹목')&&a.side === "ally" && (committedPart || battle.bodyTargets?.[actual.id] || battle.bodyTargets?.[target?.id]);
      const initial=preferred&&available.includes(preferred)?preferred:weightedBodyPart(actual,available);
      const part=resolveAttackPart(a,actual,frost&&hit?{...skill,accuracyPenalty:(skill.accuracyPenalty||0)+.15}:skill,initial,s,available);
      if(spellState(actual,'비행')&&skill.area==='single'&&skillAttackRange(a,skill)==='melee')spellState(actual,'비행').count=1;
      const warp=spellState(actual,'공간 왜곡');
      if(part&&warp&&skill.area==='single'&&skillAttackRange(a,skill)==='ranged'){
       warp.left=0;
       if(Math.random()<Math.min(.95,(dodgeChance(a,actual,skill,part,s)||0)+.2))continue;
      }
      if(!part){
       if(skill.name==='화염 채찍'&&hit===0)skill={...skill,hits:2,hitScale:.4};
       continue;
      }
      const weapon=usedWeapon;
      if (kind === 'art' && skillAttackRange(a,skill) === 'melee' && !skill.ignoreGuard && actual.guarding && Math.random() < (actual.guardProfile?.parry || 0)) {
        const counter = (actual.guardProfile?.counter||0)+Math.floor((actual.guardProfile?.counterScale||0)*effective(actual).dex);
        addStatus(actual,{id:'parryMomentum',stacks:1,turns:4,chance:1});
        if (counter > 0) {
          const counterWeapon = GOODS[actual.guardWeaponId];
          healFromAttack(actual, counterWeapon, damageWithCause({kind:'attack',attacker:actorName(actual),skill:'방어 후 반격'},()=>damagePart(a, 'torso', counter)) || 0);
          if (a.player && actual.side==='enemy') {
            battle.lastHostileHit=actorName(actual);
            if (a.body.fatal) battle.lethalAttacker=battle.lastHostileHit;
          }
        }
        log(`${actorName(actual)}: 패링 성공${counter ? " / 반격 "+counter+' 피해' : ''}`);
        if(a.current.hp<=0) break;
        continue;
      }
      const inputs=attackDamageInputs(a,actual,kind,skill,part,s,weapon);
      inputs.phasePower*=spellLedger(a).actionFactor||1;
      if(skill.blend)inputs.multiplier=(inputs.multiplier+actorResistance(actual,skill.blend))*.5;
      if(kind==='art'&&spellState(a,'무장 해제')?.fixed)inputs.phasePower*=.8;
      if(skill.frozenPenalty)inputs.phasePower*=.7;
      if(skill.name==='천공 절단')spellLedger(actual).moves=0;
      if(skill.name==='백열종언')spellLedger(a).flames=[];
      if(['water','ice'].includes(skill.element))spellLedger(actual).waterHit=battle.round;
      const crit=!(spellState(a,'연기 생성')&&skill.area==='single')&&inputs.multiplier>0 && spellCritical(a,actual,skill,actionCrit(a,actual,s)+(skill.critStep||0)*hit+(skill.name==='얼음 창'&&hasStatus(actual,'frozen')?.3:0));
      if(spellState(a,'고통 초월')&&kind==='art')inputs.baseDamage+=Math.max(0,((a.player?player.stats:a.stats).str-effective(a).str)*.8);
      if(!crit&&battle.reverseArmor>battle.round)inputs.localDefense=Math.max(0,inputs.localDefense-partDefense(actual,part)*.15);
      let damage=towerAdjustedDamage(a,actual,skill,part,calculatedAttackDamage(inputs,crit)*(skill.manaBurst?10:1));
      if(skill.name==='수압포'&&spellLedger(actual).lastShield)spellLedger(actual).shield=Math.floor((spellLedger(actual).shield||0)/2);
      if(!hit&&skill.heatBonus)damage+=skill.heatBonus;
      if(skill.element==='earth')spellLedger(actual).defGap=0;
      if(skill.element==='thunder'&&spellState(actual,'강철 피부'))damage=Math.floor(damage*1.15);
      if(skill.hits>1&&spellState(a,'모래폭풍')&&inputs.baseDamage<=inputs.localDefense+inputs.guardReduction)damage=0;
      if(skill.extraNerve&&hit===skill.hits-1)damage=spellState(actual,'공간 확장')&&skill.area!=='single'?0:Math.floor(damage*.5);
      if(skill.name==='질풍 연격'&&hit===3&&hitsLanded===3)damage*=2;
      const charge=spellState(a,'전하 축적');
      if(skill.element==='thunder'&&skill.hits===1&&charge?.count){
       if(crit)damage=Math.floor(damage*(1+charge.count*.2));charge.count=0;spellLedger(a).chargeUsed=battle.round;
      }
      damage=spellExtraProtection(a,actual,skill,kind,hit,damage);
      damage=spellFateDamage(a,actual,skill,hit,damage,crit);
      if(skill.element==='poison'&&spellState(actual,'백독불침'))damage=0;
      damage=spellSpiritDamage(a,actual,skill,kind,damage,crit);
      damage=spellSkyDamage(a,actual,skill,kind,damage,crit);
      damage=spellStoneDefense(a,actual,skill,kind,damage,crit);
      damage=spellDamageTaken(a,actual,skill,kind,hit,damage);
      const veil=spellState(actual,'수막'),clone=spellState(actual,'환영 분신');
      if(veil&&damage&&['fire','flame'].includes(skill.element)){
       veil.left=0;spellLedger(actual).blocked+=Math.floor(damage/2);damage=Math.ceil(damage/2);
       spellTargetStatus(actual,'wet',1,1,a);
      }
      if(clone&&skill.area==='all'&&skill.name!=='광검'&&!spellState(actual,'진실의 광역')){
       const blocked=Math.max(0,Math.min(Math.floor(damage*.3),Math.floor(effective(actual).hp*.2)-clone.count));
       clone.count+=blocked;damage-=blocked;spellLedger(actual).blocked+=blocked;
      }
      if(skill.name==='만물의 부식')damage+=Math.floor(Math.min(spellLedger(actual).blocked*.25,effective(actual).hp*.2));
      const dealt=damageWithCause({kind:'attack',attacker:actorName(a),skill:skill.name},()=>damagePart(actual,part,damage,false,severingAttack(kind,skill,weapon))) || 0;
      damageDealt += dealt;
      if(dealt){
       const targetLog=spellLedger(actual);
       targetLog.trace=0;targetLog.lastAttacker=a.id;targetLog.lastElement=skill.element;targetLog.lastName=skill.name;
       const blessedWeapon=spellState(a,'축복받은 무장');
       if(kind==='art'&&blessedWeapon&&blessedWeapon.last!==battle.round){
        const bad=spellBuffs(a,true).filter(x=>x.sourceId===actual.id);
        if(bad.length){a.statuses.splice(a.statuses.indexOf(pick(bad)),1);blessedWeapon.last=battle.round;}
       }
       if(!spellAlive(actual)&&spellState(a,'영혼 수확')){spellMind(a,.1);spellLedger(a).harvest=Math.min(3,(spellLedger(a).harvest||0)+1);}
      }
      if(dealt){
       hitsLanded++;
       if(['water','ice'].includes(skill.element))for(const q of battle.spellQueue||[])if(q.name==='열핵 폭발'&&q.source===actual.id)q.left=0;
      }
      if (dealt && a.side==='enemy' && drugActive(actual,'sensitron') && !drugImmunity(actual,'pain')) addSensitronPain(actual,part);
      if (a.player && kind==='art' && dealt>0 && traitOn('overflow') && s.str>=s.hp*2) {
        const hand=usedWeapon?.slots.includes('leftHand')?'leftHand':'rightHand';
        damageWithCause({kind:'recoil',skill:"오버플로우 / "+skill.name},()=>damagePart(a,hand,Math.ceil(dealt*.15)));
      }
      if (a.player && dealt>0 && actual.current.hp<=0 && traitOn('pacifist')) {
        changeSanity(-20);
        if (!battle) return true;
      }
      if (damage>0 && actual.player && a.side==='enemy') {
        battle.lastHostileHit=actorName(a);
        if (actual.body.fatal) battle.lethalAttacker=battle.lastHostileHit;
      }
      const attackLabel=skill.name+(kind==='magic' ? '['+ELEMENTS[skill.element]+']' : '');
      const formula=attackDamageFormula(inputs,crit);
      const outcome=inputs.multiplier===0 ? '피해 면역' : `${damage} 피해${dealt!==damage ? " / 실제 HP -"+dealt : ''}`;
      log(`${actorName(a)} [${ATTACK_RANGES[skillAttackRange(a, skill)]}] ${attackLabel} / ${formula} -> ${actorName(actual)} ${BODY_PARTS[part] || '몸통'} ${outcome}`);
      if (battle.interruption || battle.sparringLoser) return true;
      if (crit) log(actorName(a)+" / 치명타!");
      if (a.arenaStyle==='debuff' && damage>0 && hit===0) addStatus(actual,{id:'stat',key:'dex',amount:-2,turns:2,chance:.45});
      if(damage>0)landed=true;
      for (const st of (skill.extraNerve&&hit===skill.hits-1?[]:[...(skill.statuses || []), ...spellWeaponEffects(a,weapon)])) addStatus(actual, {
        ...st,
        ...(skill.targetParts && st.id==='bleeding' ? {limbOnly:true} : {}),
        sourceName: a.side==='enemy' ? actorName(a) : undefined,
        part: ["frozen", "bleeding", "poison", "burning"].includes(st.id) ? part : st.part
      });
      if (!battle) return;
      if (kind === "art" && flagValue(a, "artBleed", 0)) addStatus(actual, {
        id: "bleeding",
        sourceName: a.side==='enemy' ? actorName(a) : undefined,
        part,
        stacks: flagValue(a, "artBleed", 0),
        turns: 3
      });
      if (!battle) return;
    }
    if (damageDealt>0 && a.namedId==='lukanta' && LUKANTA_MONK_ARTS.includes(id) && lukantaRestored(a)) {
      const hpBefore=a.current.hp;
      healBody(a,Math.ceil(damageDealt*.25));
      if (a.current.hp>hpBefore) log(actorName(a)+" / 몽크 호흡으로 HP +"+(a.current.hp-hpBefore));
    }
    spellAfterAttack(a,actual,kind,damageDealt,skill);
    if(landed&&!affectedOnce.has(actual.id)){hitTechniqueEffects(a,actual,skill);healFromAttack(a,usedWeapon,damageDealt);if(skill.overhaulEffect&&damageDealt>0&&!spellOnHit(a,actual,skill,damageDealt,hitsLanded))magicCombatEffect(a,actual,skill,damageDealt);if(!spellState(actual,"신경 정지")&&skill.name!=="폭압"&&hasStatus(actual,"magicReflect")&&damageDealt>0)damagePart(a,"torso",Math.floor(damageDealt*.15));affectedOnce.add(actual.id);}
  }
  if (landed && skill.researchSelfHeal) {
    const hpBefore=a.current.hp;
    healBody(a,skill.researchSelfHeal);
    if (a.current.hp>hpBefore) log(actorName(a)+" / "+skill.name+" -> HP +"+(a.current.hp-hpBefore));
  }
  if (landed && skill.recoil) {
    const recoil=Math.max(0,skill.recoil-partDefense(a,'torso'));
    const dealt=recoil ? damageWithCause({kind:'recoil',skill:skill.name},()=>damagePart(a,'torso',recoil,true)) || 0 : 0;
    log(actorName(a)+" / 몸통박치기 반동 "+dealt+' 피해');
  }
  if(skill.action==='attack')for(const name of ['섬광','밝은 시야','맹목'])if(spellState(a,name))spellState(a,name).left=0;
  if(kind==='art'&&skill.action==='attack'){
   for(const name of ['연마','모래 뿌리기'])if(spellState(a,name))spellState(a,name).left=0;
   if(!landed&&skillAttackRange(a,skill)==='melee'){
    const army=battle.spellQueue?.find(q=>q.name==='암석 군단'&&q.side===a.side&&q.left&&q.last!==battle.round&&q.count<3);
    const targets=living(actual.side).filter(inFrontLine);
    if(army&&targets.length){army.count++;army.last=battle.round;spellHarm(a,pick(targets),MAGIC[army.id],army.power);}
   }
  }
  if(kind==='art'&&skill.action==='attack'){
   const follow=spellState(a,'속행');
   if(follow&&spellExtraAction(a)){follow.left=0;a.ap=Math.min(actorAPMax(a),a.ap+100);spellLedger(a).apLoss=.5;}
   const swirl=spellState(a,'선회풍');
   if(!landed&&swirl&&spellCanFollow(a,actual)&&swirl.last!==battle.round&&skillAttackRange(a,skill)==='ranged'&&!spellState(a,'신경 정지')){
    const pool=spellGroup(actual);if(pool.length){swirl.last=battle.round;spellHarm(a,pick(pool),MAGIC[swirl.id],weaponAttackPower(a,skill,usedWeapon)*.5,true);}
   }
   const dance=battle.spellQueue?.find(q=>q.name==='폭풍 군무'&&q.side===a.side&&q.left);
   if(dance){
    dance.sequence??=[];
    if(!landed||dance.sequence.includes(actual.id))dance.sequence=[];
    if(landed) dance.sequence.push(actual.id);
    if(dance.sequence.length===3){dance.sequence=[];if(spellCanFollow(a,actual))spellHarm(a,actual,MAGIC[dance.id],dance.power);}
   }
  }
  const refund=spellState(a,'수류 조작');
  if(!landed&&kind==='art'&&refund&&refund.last!==battle.round){refund.last=battle.round;a.current.sp=Math.min(effective(a).sp,a.current.sp+Math.floor(skill.cost/2));}
  if(kind==='art'&&!landed&&usedWeapon&&spellState(a,'철쇄'))spellLedger(a).chainPenalty=true;
  if(skill.element==='water'&&skill.area==='single'&&spellState(a,'물길 개척'))spellState(a,'물길 개척').left=0;
  spellFateEnd(a,actual,skill,kind,landed);
  finishTechnique(a,skill,landed);
}
function mindControl(a) {
  if(a.swallowedBy){doAction(a,a,'art','escapeMouth');return;}
  a.ap -= 100;
  a.guarding = false;
  const friends = living(a.side),
    enemies = living(a.side === "ally" ? "enemy" : "ally");
  if (Math.random() < .5 || !enemies.length) {
    const victim = friends[Math.floor(Math.random() * friends.length)] || a;
    const damage = Math.max(1, Math.floor(effective(a).str * 2));
    healFromAttack(a, null, damagePart(victim, "torso", damage) || 0);
    log(`${actorName(a)}: 정신 지배로 ${actorName(victim)}에게 ${damage} 피해`);
  } else {
    const target = enemies[Math.floor(Math.random() * enemies.length)];
    addStatus(target, {
      id: "stat",
      key: "str",
      amount: 2,
      stacks: 1,
      turns: 1
    });
    log(`${actorName(a)}: 정신 지배로 적 강화`);
  }
}
function combatFlash(actor, target) {
  if (!battle) return;
  battle.animation = {
    actor: actor?.id,
    target: null,
    nonce: Date.now() + Math.random()
  };
}
function pumpBattle() {
  if (settingsOpen || !battle || !battle.started || battle.waiting) return;
  const state = battle;
  if (combatTimer) clearTimeout(combatTimer);
  combatTimer = setTimeout(() => {
    combatTimer = null;
    if (settingsOpen || battle !== state) return;
    advanceBattleTick(state);
  }, devFlag('fastCombat') ? 50 : 350);
}
// 일반 진행과 개발자의 한 단계 실행에서 같은 전투 처리를 사용합니다.
function advanceBattleTick(state = battle) {
  if (!state || battle !== state) return;
  state.animation = null;
  if (battleResult()) {
    render();
    return;
  }
  if (!state.roundActive) {
    if (state.round >= 2000) {
      if (state.towerMode==='exam') {battle=null;finishDrugEffects(state);if (!player.dead && currentEvent!=='sanityReturn') towerGo('towerExamLost');return;}
      if (state.sparring) {finishSparring(false);render();return;}
      if (state.arena) {finishArenaBout(false);render();return;}
      if (state.prisonGuard) {battle=null;finishDrugEffects(state);if (!player.dead && currentEvent!=='sanityReturn') arrestPlayer();render();return;}
      finishRescueCombat(state,false);
      const recover=thrownRecovery(state);
      battle = null;
      finishDrugEffects(state);
      if (player.dead || currentEvent==='sanityReturn') {render();return;}
      if(recover.length)offerLoot(recover);
      if (currentEvent==='mineBattle' && player.mine) arrive('abandonedMine',{keepLocation:true});
      else if (!pendingLoot.length) arrive('camp',{keepChanges:true});
      render();
      notify('전투가 길어져 양측이 물러났습니다.');
      return;
    }
    beginRound();
    if (!battle || battleResult()) {
      render();
      return;
    }
  }
  if (resolveDueMagic(state)) {render();pumpBattle();return;}
  const ready = state.actors.filter(a => a.current.hp > 0 && !towerFrozen(a) && a.ap >= 100 && a.waitedRound !== state.round).sort((a, b) => spellPriority(b)-spellPriority(a));
  if (!ready.length) {
    finishRound();
    render();
    pumpBattle();
    return;
  }
  const a = ready[0];
  if (blocked(a)) {
    if(a.pendingCast){delete a.pendingCast;actionNotice(a,'시전 중단');}
    a.ap = 0;
    render();
    pumpBattle();
    return;
  }
  if (hasStatus(a, 'control')) {
    combatFlash(a, a);
    mindControl(a);
    render();
    pumpBattle();
    return;
  }
  if (a.pendingCast?.kind==='magic') {
    a.waitedRound=state.round;
    pumpBattle();
    return;
  }
  if (a.pendingCast) {
    const pending=a.pendingCast;
    if (state.round<pending.round) a.waitedRound=state.round;
    else {
      delete a.pendingCast;
      const target=state.actors.find(t=>t.id===pending.targetId && t.current.hp>0);
      if (!target || blocked(a) || !usable(a,pending.kind,pending.id) ||
          doAction(a,target,pending.kind,pending.id,pending.targetPart)===false) {
        a.waitedRound=state.round;
        actionNotice(a,'시전 취소');
      }
    }
    render();
    pumpBattle();
    return;
  }
  if(a.swallowedBy&&(a.autoRescue||a.autoBattleAlly)){doAction(a,a,'art','escapeMouth');render();pumpBattle();return;}
  if (a.autoRescue || a.autoBattleAlly) {rescueGuestTurn(a);render();pumpBattle();return;}
  if (a.side === 'ally') {
    state.activeId = a.id;
    state.waiting = true;
    render();
    return;
  }
  if (a.arenaStyle==='monk' && a.current.hp<effective(a).hp*.65 && state.round>=(a.nextArenaHeal||0)) {
    a.ap-=100; a.nextArenaHeal=state.round+3;
    healBody(a,Math.max(15,Math.floor(effective(a).hp*.12)));
    actionNotice(a,'호흡을 가다듬기');log(actorName(a)+" / 체력 회복");
    render();pumpBattle();return;
  }
  if (towerEnemyTurn(a)) { render();pumpBattle();return; }
  if (!state.arena && useEnemyCombatItem(a)) {
    render();
    pumpBattle();
    return;
  }
  const options = [...activeSkills(a, 'art').map(id => ({
    kind: 'art',
    id
  })), ...activeSkills(a, 'magic').map(id => ({
    kind: 'magic',
    id
  }))].filter(x => {
    const skill = (x.kind === 'magic' ? MAGIC : ARTS)[x.id];
    if(x.kind==='magic'&&skill.schoolMagic&&!living(skill.target==='enemy'?'ally':a.side).some(t=>spellPrerequisite(a,t,skill)))return false;
    return (skill.action!=='attack' || living('ally').some(target=>attackReachable(a,target,skill))) && (!skill.needsWound || living(a.side).some(target=>Object.values(target.body.parts).some(p=>p.hp>0 && p.hp<p.max))) && (!skill.partnerHeal || living(a.side).some(target=>target!==a && target.templateId===a.templateId && target.current.hp<effective(target).hp)) && usable(a, x.kind, x.id) && weaponSkillReady(a, skill) && a.ap >= spellActionCost(a,skill,x.kind) && canPrepareCast(a, skill,x.kind);
  });
  if (a.position==='back' && !options.some(x=>(x.kind==='magic'?MAGIC:ARTS)[x.id].action==='attack') &&
      (activeSkills(a,'art').some(id=>ARTS[id]?.action==='attack' && skillAttackRange(a,ARTS[id])==='melee') ||
       activeSkills(a,'magic').some(id=>MAGIC[id]?.action==='attack' && skillAttackRange(a,MAGIC[id])==='melee')) &&
      changeBattleFormation(a,'front')) {
    render();
    pumpBattle();
    return;
  }
  if (options.length) {
    const combo=a.templateId==='bloatWorm' && options.find(option=>option.id===(effective(a).def>=ARTS.monster_bodySlam.recoil?'monster_bodySlam':'monster_inflate'));
    const x = combo || spellAIPreference(a,options) || options[Math.floor(Math.random() * options.length)],
      skill = (x.kind === 'magic' ? MAGIC : ARTS)[x.id];
    let chosen=pickedTarget(a,skill);
    if(skill.schoolMagic&&!spellPrerequisite(a,chosen,skill))chosen=living(chosen.side).find(t=>spellPrerequisite(a,t,skill));
    if(!chosen||(castDelay(skill,x.kind,a)?startSpellCast(a,chosen,x.kind,x.id):doAction(a,chosen,x.kind,x.id))===false)a.waitedRound=state.round;
  } else {
    a.waitedRound = state.round;
    log(a.name + " 대기 / 행동력 보존");
  }
  render();
  pumpBattle();
}
function playerAction(kind, id) {
  if (!battle?.waiting || player.dead) return;
  const a = battle.actors.find(x => x.id === battle.activeId && x.side === 'ally');
  if (!a || a.ap < 100) return;
  if (kind === 'wait') {
    a.waitedRound = battle.round;
    actionNotice(a,'대기');
    a.guarding = false;
    log(`${actorName(a)}: 대기 / 행동력 보존`);
  } else {
    if (!usable(a, kind, id)) return notify("자원 / 무기 / 상태 조건으로 사용할 수 없습니다.");
    const skill = (kind === 'magic' ? MAGIC : ARTS)[id];
    if (!attackReachable(a,pickedTarget(a,skill),skill)) return notify("현재 전열 / 후열 배치에서는 이 공격이 닿지 않습니다.");
    if (!hasAttackTarget(a, skill)) return notify('부위 미선택.');
    const target=pickedTarget(a,skill);
    if(!spellPrerequisite(a,target,skill))return notify('마법 발동 조건이 충족되지 않았습니다.');
    if (castDelay(skill,kind,a)) {
      if (!startSpellCast(a,target,kind,id)) return notify('영창에 필요한 신체 부위를 사용할 수 없습니다.');
    } else doAction(a,target,kind,id);
  }
  if (battle) battle.waiting = false;
  pumpBattle();
  render();
}
function escapeChance(){
 if(!battle||battle.prisonGuard||battle.actors.some(a=>a.side==='ally'&&a.current.hp>0&&a.swallowedBy))return 0;
 if(battle.towerMode==='exam'||battle.sparring||battle.arena)return 1;
 const average=side=>{const actors=living(side);return actors.reduce((n,a)=>n+effective(a).agi,0)/Math.max(1,actors.length);};
 return clamp(.5+(average('ally')-average('enemy'))*.04,.1,.9);
}
function attemptEscape() {
  if(battle?.actors.some(a=>a.side==='ally'&&a.current.hp>0&&a.swallowedBy))return notify('삼켜진 아군이 구강 주머니를 빠져나와야 도주할 수 있습니다.');
  if (!battle?.waiting) return;
  if (battle.towerMode==='exam') {const encounter=battle;battle=null;finishDrugEffects(encounter);if (!player.dead && currentEvent!=='sanityReturn') towerGo('towerExamLost');return;}
  if (battle.sparring) {finishSparring(false);render();return;}
  if (battle.arena) {finishArenaBout(false);render();return;}
  if (battle.prisonGuard) return notify('간수를 쓰러뜨려야 탈옥할 수 있습니다.');
  const chance=escapeChance();
  if (Math.random() < chance) {
    preserveBattleBleeding(battle);
    const recovery = [...finishCompanions(battle.actors.filter(a => a.side === 'ally' && !a.player)),...thrownRecovery(battle), ...(battle.droppedWeapons || []).filter(drop => battle.actors.some(a => a.id === drop.actorId && a.side === "ally")).map(drop => drop.id)];
    questBattleEscaped(battle.questId);
    if (player.gateEntry?.origin) {
      const country=jurisdiction();
      movePlayerToRegion(player.gateEntry.origin);
      player.location='gate';player.travel=null;player.gateEntry=null;
      syncLocalWarrants(country);
    }
    rememberNamed(battle.actors);
    const encounter=battle;
    battle = null;
    finishRescueCombat(encounter,false);
    finishDrugEffects(encounter);
    if (player.dead || currentEvent==='sanityReturn') {render();return;}
    if (currentEvent==='mineBattle' && player.mine) {
      arrive('abandonedMine',{keepLocation:true});
      if (recovery.length) {pendingLoot.push(...recovery);lootOrigin='field';}
    } else {
      if (recovery.length) offerLoot(recovery);
      if (!pendingLoot.length) arrive('camp',{keepChanges:true});
    }
    notify('도주에 성공했습니다.');
    render();
  } else {
    log('도주 실패');
    if (currentEvent==='cultFight') {changeSanity(-10);if (!battle || player.dead) {render();return;}}
    const a = battle.actors.find(x => x.id === battle.activeId);
    if (a) a.ap -= 100;
    battle.waiting = false;
    pumpBattle();
    render();
  }
}
function weightedTarget(list) {
  const front = list.filter(x => x.position === 'front'),
    back = list.filter(x => x.position !== 'front');
  const group = front.length && back.length ? Math.random() < .7 ? front : back : front.length ? front : back;
  return group[Math.floor(Math.random() * group.length)];
}
function log(text) {
  if (!battle) return;
  battle.log.push(ProseStyle.narrate(currencyText(text)));
  battle.logRevision = (battle.logRevision || 0) + 1;
  if (battle.log.length > 60) battle.log.shift();
}

function partMobility(target,part){
 const mobility=CONTENT_DATA.settings.combatTargeting.mobility;
 let key=part.replace(/^(left|right)/,'');key=key.charAt(0).toLowerCase()+key.slice(1);key=key.replace(/\d+$/,'');
 const value=mobility[part]??mobility[key]??.5;
 return frozenParts(target).has(part)||hasStatus(target,'bound')||customStatusFlag(target,'disableDodge')?0:value;
}
function bodyPartVolume(target,part){return Math.max(.01,bodyPlanDefinition(target).weights[part]||target.body?.parts[part]?.max||1);}
function strayHitChance(actor,target,skill,part){
 if(skill.sureHit||devFlag('alwaysHit')&&devPartyActor(actor))return 0;
 const largest=Math.max(...Object.keys(target.body?.parts||{}).map(id=>bodyPartVolume(target,id)));
 return clamp(COMBAT_RULES.strayHitChance*Math.sqrt(largest/bodyPartVolume(target,part)),0,CONTENT_DATA.settings.combatTargeting.maxStray);
}
function weightedBodyPart(target,parts){
 if(!parts.length)return null;
 let remaining=Math.random()*parts.reduce((n,id)=>n+bodyPartVolume(target,id),0);
 for(const id of parts){remaining-=bodyPartVolume(target,id);if(remaining<0)return id;}
 return parts.at(-1);
}
function resolveAttackPart(actor,target,skill,initial,stats,available){
 const visited=new Set();let part=initial;
 while(part){
  visited.add(part);
  const dodge=dodgeChance(actor,target,skill,part,stats),roll=spellDodgeRoll(actor,target,skill,part,stats,dodge);
  if(roll<dodge){log(actorName(actor)+" / 회피 판정 "+battleNumber(roll*100)+'% < '+battleNumber(dodge*100)+"% -> "+actorName(target)+' '+BODY_PARTS[part]+' 회피');return null;}
  const stray=strayHitChance(actor,target,skill,part);
  if(!stray||Math.random()>=stray)return part;
  const next=weightedBodyPart(target,available.filter(id=>!visited.has(id)));
  log(actorName(actor)+'의 공격이 '+BODY_PARTS[part]+'을 빗나갔습니다.'+(next?" -> "+BODY_PARTS[next]+' 재판정':" -> 명중하지 못했습니다."));
  part=next;
 }
 return null;
}
