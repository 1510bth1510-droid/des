'use strict';

// 개발자 패널의 실행 도구. 모든 조작은 현재 실행 상태만 수정하며 콘텐츠 원본을 쓰지 않습니다.
let devTab = 'party',
  devTarget = 'hero',
  devUndoState = null,
  devMessage = '',
  devHistory = [];
const DEV_TABS = {
  party: "동료 / 네임드",
  actor: "캐릭터 / 신체",
  inventory: "물품 / 장비",
  skills: "기술 / 특성",
  world: "세계 / 길드",
  customers: '식당 손님',
  combat: '전투 실험',
  cheats: '테스트 옵션',
  backup: "백업 / 진단"
};
const DEV_CHEATS = {
  god: "아군 무적 / 사망 방지",
  freeSkills: "아군 기술 SP / MP 소모 없음",
  freeAP: '아군 기술 행동력 소모 없음',
  alwaysHit: "아군 명중 확정 / 부위 빗맞음 없음",
  noFatigue: "피로도 증가 / 강제 수면 방지",
  freezeTime: '이벤트 시간 진행 정지',
  freezeAging: '노화 감소 정지',
  loadout: "가방 / 기술 칸 / 복잡도 한도 해제",
  requirements: "아군 무기 / 속성 재능 조건 무시",
  allSkills: '아군의 모든 기술 사용 목록 표시',
  ignoreStatus: "아군의 행동 / 기술 상태 제한 무시",
  fastText: '서술 즉시 출력',
  fastCombat: '전투 연출 간격 단축',
  showPower: '적 전투력 공개'
};
function devFlag(key) {
  return !!(developer.enabled && developer.cheats?.[key]);
}
function devPartyActor(actor) {
  return !!actor && (actor.player || actor === player || actor.side === 'ally');
}
function devAdjustLimits(limits) {
  return devFlag('loadout') ? {
    ...limits,
    inventory: 99999,
    magic: 999,
    art: 999,
    magicComplexity: 99999,
    artComplexity: 99999
  } : limits;
}
function devAllowed() {
  return developer.enabled && hasRun;
}
function devOptions() {
  return [['hero', player.name || '플레이어'], ...player.allies.map((id, i) => ['ally:' + i, `${i + 1}. ${ALLIES[id]?.name || id}`]), ...(battle?.actors.filter(a => a.side === 'enemy').map(a => ['enemy:' + a.id, "적 / " + actorName(a)]) || [])];
}
function devActor(target = devTarget) {
  if (target === 'hero') return heroBody();
  if (target.startsWith('ally:')) return companionActor(Number(target.slice(5)));
  if (target.startsWith('enemy:')) return battle?.actors.find(a => a.id === target.slice(6) && a.side === 'enemy') || null;
  return null;
}
function devPersist(actor, target = devTarget) {
  if (!actor) return;
  if (actor.player || actor === player) {
    player.body = actor.body;
    player.missing = actor.missing || player.missing;
    player.states = actor.states || player.states;
    clampResources();
  } else {
    clampActor(actor);
    if (target.startsWith('ally:')) saveCompanion(Number(target.slice(5)), actor);
  }
  if (actor.namedId) {
    if (actor.current.hp <= 0) killNamed(actor);else namedRecord(actor.namedId).snapshot = packCompanion(actor);
  }
}
function devAct(label, fn) {
  if (!developer.enabled) return false;
  let before = null;
  try {
    if (hasRun) before = devCapture(true);
    const result = fn();
    if (result === false) {
      devMessage = "적용하지 못했습니다. 대상 / 수량 / 현재 상태를 확인하세요.";
      return false;
    }
    if (before) devUndoState = before;
    devMessage = label + ' 완료';
    devHistory.unshift(`${timeInfo().day}일 ${timeInfo().hour}시 / ${label}`);
    devHistory = devHistory.slice(0, 40);
    return true;
  } catch (error) {
    devMessage = '오류: ' + error.message;
    return false;
  } finally {
    if (settingsOpen) renderSettings();
  }
}
function devUndo() {
  if (!devAllowed() || !devUndoState) return false;
  const previous = devUndoState,
    current = devCapture(true);
  devRestore(previous);
  if (previous.undoOptions) {
    developer.cheats = {};
    for (const [key, on] of Object.entries(previous.undoOptions.cheats || {})) if (key in DEV_CHEATS) developer.cheats[key] = !!on;
    developer.showHidden = !!previous.undoOptions.showHidden;
    developer.freezeRandom = !!previous.undoOptions.freezeRandom;
  }
  devUndoState = current;
  devMessage = '직전 조작을 되돌렸습니다. 다시 누르면 재적용합니다.';
  return true;
}
function devSetCheat(key, on) {
  if (!developer.enabled || !(key in DEV_CHEATS)) return false;
  developer.cheats[key] = !!on;
  return true;
}
function devRecover(target = devTarget, restoreMissing = false) {
  if (!devAllowed()) return false;
  const actor = devActor(target);
  if (!actor || actor.namedId && namedDead(actor.namedId) && actor.current.hp <= 0) return false;
  if (actor.player || actor === player) {
    if (player.dead) return devRevivePlayer();
    if (restoreMissing) {
      player.missing = [];
      player.congenitalMissing = [];
    }
    const missing = restoreMissing ? [] : [...missingParts()];
    createBody(player, Math.max(1, getStats().hp), missing);
    if (battle) {
      const hero = battle.actors.find(a => a.player);
      hero.body = player.body;
      hero.missing = player.missing;
    }
  } else {
    if (restoreMissing) {
      actor.missing = [];
      actor.congenitalMissing = [];
    }
    createBody(actor, Math.max(1, effective(actor).hp), restoreMissing ? [] : [...missingParts(actor)]);
  }
  const stats = effective(actor);
  actor.current.sp = stats.sp;
  actor.current.mp = stats.mp;
  actor.guarding = false;
  devPersist(actor, target);
  return true;
}
function devRevivePlayer() {
  if (!devAllowed()) return false;
  developerEndEncounter();
  player.dead = false;
  for (const key of DEATH_STATS) player.stats[key] = Math.max(BASE_STATS[key], player.stats[key] || 0);
  player.states = [];
  player.worldStatusStacks = {};
  player.worldStatusHours = {};
  player.diseaseStacks = 0;
  player.missing = [];
  player.congenitalMissing = [];
  player.fatigue = 0;
  // 일시 디버프가 제거된 기본 스탯으로 신체를 재구성합니다. 사망 잔여 인과 지급 기록은 지우지 않습니다.
  for (const key of DEATH_STATS) if (getStats()[key] <= 0) player.stats[key] += 1 - getStats()[key];
  createBody(player, getStats().hp, []);
  player.current.sp = getStats().sp;
  player.current.mp = getStats().mp;
  currentEvent = 'camp';
  settingsReturn = 'game-screen';
  return true;
}
function devClearStatuses(target = devTarget) {
  if (!devAllowed()) return false;
  const a = devActor(target);
  if (!a) return false;
  a.statuses = [];
  a.states = [];
  a.worldStatusStacks = {};
  a.worldStatusHours = {};
  if (a.player || a === player) {
    player.states = [];
    delete player.crimeRecords[jurisdiction()];
    player.worldStatusStacks = {};
    player.worldStatusHours = {};
    player.diseaseStacks = 0;
    player.chronicHours = {
      disease: 0,
      curse: 0
    };
    player.chronicDebt = {
      disease: 0,
      curse: 0
    };
  }
  devPersist(a, target);
  return true;
}
function devSetActorStat(key, value, target = devTarget) {
  if (!devAllowed() || !Number.isFinite(value) || !(key in BASE_STATS)) return false;
  const a = devActor(target);
  if (!a) return false;
  if (a.player || a === player) return developerSetStat(key, value);
  a.stats[key] = Math.max(0,value);
  clampActor(a);
  devPersist(a, target);
  return true;
}
function devSetResource(key, value, target = devTarget) {
  if (!devAllowed() || !Number.isFinite(value)) return false;
  const a = devActor(target);
  if (!a || !['sp', 'mp', 'ap'].includes(key)) return false;
  if (key === 'ap') {
    if (!battle) return false;
    a.ap = clamp(value, 0, actorAPMax(a));
  } else a.current[key] = clamp(value, 0, effective(a)[key]);
  devPersist(a, target);
  return true;
}
function devSetPart(part, value, target = devTarget) {
  if (!devAllowed() || !Number.isFinite(value)) return false;
  const a = devActor(target),
    p = a?.body?.parts[part];
  if (!p || a.namedId && namedDead(a.namedId) && value > p.hp) return false;
  let next = clamp(value, 0, p.max);
  if (devFlag('god') && devPartyActor(a) && vitalParts(a).includes(part) && next <= 0) next = Math.min(1, p.max);
  if (next < p.hp) {
    const god = developer.cheats.god;
    developer.cheats.god = false;
    try {
      damagePart(a, part, p.hp - next);
    } finally {
      developer.cheats.god = god;
    }
  } else {
    if(p.hp===0&&part.endsWith('Arm')&&a.body.parts[part.replace('Arm','Shoulder')]?.hp<=0)return false;
    if (p.hp === 0 && part.endsWith('Hand') && a.body.parts[part.replace('Hand', 'Arm')]?.hp <= 0) return false;
    if (p.hp === 0 && part.endsWith('Foot') && a.body.parts[part.replace('Foot', 'Leg')]?.hp <= 0) return false;
    p.hp = next;
    if (next > 0) {
      a.missing = (a.missing || []).filter(x => x !== part);
      const owner = a.player ? player : a;
      owner.congenitalMissing = [...congenitalParts(a)].filter(id => id !== part);
    }
  }
  a.missing = Object.entries(a.body.parts).filter(([id, p]) => !vitalParts(a).includes(id) && p.hp <= 0).map(([id]) => id);
  a.body.fatal = hasFatalBodyDamage(a);
  devPersist(a, target);
  if (a.player || a === player) checkDeath('개발자 신체 조작으로 사망했습니다.');
  return true;
}
function devAddCompanion(id, count = 1, revive = false) {
  if (playerFlag('loneWalker', false)) return false;
  if (!developerReady() || battle || !ALLIES[id] || !Number.isInteger(count) || count < 1) return false;
  if (player.allies.length >= MAX_COMPANIONS) return false;
  if (id.startsWith('named:')) {
    const named = id.slice(6);
    if (revive && namedDead(named)) resurrectNamed(named);
    if (!joinNamed(named)) return false;
    companionActor(player.allies.length - 1);
    return true;
  }
  const n = Math.min(count, MAX_COMPANIONS - player.allies.length);
  if (n < 1) return false;
  for (let i = 0; i < n; i++) {
    player.allies.push(id);
    player.positions[player.allies.length] = 'front';
    companionActor(player.allies.length - 1);
  }
  return true;
}
function devRemoveCompanion(index, kill = false) {
  if (!developerReady() || battle || !player.allies[index]) return false;
  const a = companionActor(index);
  if (a.namedId) {
    const r = namedRecord(a.namedId);
    r.joined = false;
    r.snapshot = packCompanion(a);
    if (kill) killNamed(a);
    else if (a.namedId==='thomas') scheduleThomasDeparture();
  }
  if (kill) for (const good of [...a.equipped, ...bagItems(a.inventory)]) addGood(good);
  player.allies.splice(index, 1);
  const states = {};
  for (let i = 0; i < player.allies.length; i++) states[i] = player.allyData[i < index ? i : i + 1];
  player.allyData = states;
  player.positions.splice(index + 1, 1);
  while (player.positions.length < MAX_COMPANIONS+1) player.positions.push('front');
  if (devTarget === 'ally:' + index) devTarget = 'hero';
  return true;
}
function devNamedAction(id, action) {
  if (!devAllowed() || !NAMED[id] || battle) return false;
  if (action === 'revive') return resurrectNamed(id);
  if (action === 'join') return devAddCompanion('named:' + id, 1, false);
  const index = player.allies.indexOf('named:' + id);
  if (index >= 0) return devRemoveCompanion(index, action === 'kill');
  if (action === 'kill') {
    if (namedDead(id)) return false;
    const a = makeActor({
      ...NAMED[id],
      namedId: id
    }, 'enemy', 0);
    a.current.hp = 0;
    killNamed(a);
    return true;
  }
  return false;
}
function devSetValue(key, value) {
  if (!devAllowed()) return false;
  if (key === 'name') {
    player.name = String(value).trim().slice(0, 20) || '여행자';
    if (battle) battle.actors.find(a => a.player).name = player.name;
    return true;
  }
  const bounds = {
    gold: [0, 1e12],
    xp: [0, 1e9],
    statPoints: [0, 1e6],
    fame: [-1000, 1000],
    fatigue: [0, 100],
    lifespan: [1, 1e6],
    age: [18, 1e6],
    metaPoints: [0, 1e9]
  };
  if (!bounds[key] || !Number.isFinite(value)) return false;
  value = clamp(value, ...bounds[key]);
  if (key === 'age') {
    if (battle) return false;
    player.elapsedHours = Math.round((value - 18) * HOURS_PER_YEAR);
    player.agingCounter = 0;
    player.agingTier = agingRule().tier;
  } else if (key === 'metaPoints') {
    meta.bank = Math.floor(value);
    saveMeta();
  } else player[key] = value;
  updateGoals();
  return true;
}
function devGrantGood(id, quantity = 1, target = devTarget) {
  if (!developerReady() || !GOODS[id] || !Number.isInteger(quantity) || quantity === 0 || Math.abs(quantity) > 10000) return false;
  const a = devActor(target);
  if (!a) return false;
  const bag = a.player || a === player ? player.inventory : a.inventory,
    old = bag[id] || 0,
    next = Math.max(0, old + quantity);
  if (next > 100000) return false;
  if (next) bag[id] = next;else delete bag[id];
  announceItem(id, next - old);
  devPersist(a, target);
  return next !== old;
}
function devGrantImportant(id, quantity = 1) {
  if (!developerReady() || !IMPORTANT_GOODS[id] || !Number.isInteger(quantity)) return false;
  addImportant(id, quantity);
  return true;
}
function devClearBag(target = devTarget) {
  if (!developerReady()) return false;
  const a = devActor(target);
  if (!a) return false;
  const bag = a.player || a === player ? player.inventory : a.inventory;
  for (const id of Object.keys(bag)) delete bag[id];
  devPersist(a, target);
  return true;
}
function devEquip(id, target = devTarget, remove = false) {
  if (!developerReady() || battle || GOODS[id]?.kind !== 'equipment') return false;
  const a = devActor(target);
  if (!a) return false;
  const equipment = a.player || a === player ? player.equipped : a.equipped,
    bag = a.player || a === player ? player.inventory : a.inventory,
    item = GOODS[id];
  if (remove) {
    const index = equipment.indexOf(id);
    if (index < 0) return false;
    equipment.splice(index, 1);
    bag[id] = (bag[id] || 0) + 1;
  } else {
    if (!equipmentFits(a, id) || item.prosthetic && !canWearProsthetic(a, item.prosthetic) || item.slots.some(slot => slotBlocked(slot, a))) return false;
    if (isAccessory(id) && equipment.filter(isAccessory).length >= accessoryCapacity(a)) return false;
    if (!isAccessory(id)) {
      for (const old of [...equipment]) if (!isAccessory(old) && equipmentSlotsOverlap(GOODS[old],item)) {
        equipment.splice(equipment.indexOf(old), 1);
        bag[old] = (bag[old] || 0) + 1;
      }
    }
    if (bag[id] > 0) {
      bag[id]--;
      if (!bag[id]) delete bag[id];
    }
    equipment.push(id);
  }
  if (a.player || a === player) {
    player.accessorySlots = {};
    const accessories = equipment.filter(isAccessory);
    for (let i = 0; i < accessories.length; i++) player.accessorySlots['accessory' + (i + 1)] = accessories[i];
    developerSyncBody();
    reconcileSkills();
  } else {
    clampActor(a);
    reconcileCompanionSkills(a);
  }
  devPersist(a, target);
  return true;
}
function devSkill(kind, id, action, target = devTarget) {
  if (!developerReady() || battle) return false;
  const a = devActor(target),
    db = kind === 'magic' ? MAGIC : ARTS;
  if (!a || !db[id]) return false;
  const hero = a.player || a === player,
    knownKey = kind === 'magic' ? 'knownMagic' : 'knownArts',
    activeKey = hero ? kind === 'magic' ? 'activeMagic' : 'activeArts' : kind === 'magic' ? 'magic' : 'arts',
    owner = hero ? player : a;
  if (action === 'forget') {
    owner[knownKey] = owner[knownKey].filter(x => x !== id);
    owner[activeKey] = owner[activeKey].filter(x => x !== id);
  } else {
    if (action === 'equip') {
      const cap = hero ? limits() : actorLimits(a);
      if (owner[activeKey].length >= cap[kind] || owner[activeKey].reduce((n, k) => n + db[k].complexity, 0) + db[id].complexity > cap[kind + 'Complexity'] || kind === 'magic' && !hasElementTalent(a, db[id].element) || kind === 'art' && !weaponAllowed(a, db[id])) return false;
      if (!owner[activeKey].includes(id)) owner[activeKey].push(id);
    }
    if (!owner[knownKey].includes(id)) owner[knownKey].push(id);
    if (action === 'unequip') owner[activeKey] = owner[activeKey].filter(x => x !== id);
  }
  devPersist(a, target);
  return true;
}
function devAllSkills(kind, target = devTarget) {
  if (!developerReady()) return false;
  const a = devActor(target);
  if (!a) return false;
  const key = kind === 'magic' ? 'knownMagic' : 'knownArts';
  (a.player || a === player ? player : a)[key] = Object.keys(kind === 'magic' ? MAGIC : ARTS);
  devPersist(a, target);
  return true;
}
function devActorTrait(id, add = true, target = devTarget) {
  if (!developerReady() || !TRAITS[id]) return false;
  const a = devActor(target);
  if (!a) return false;
  if (a.player || a === player) return developerSetIdentity({
    traits: add ? [...new Set([...player.traits, id])] : player.traits.filter(x => x !== id)
  });
  const before = [...a.traits],
    after = add ? [...new Set([...before, id])] : before.filter(x => x !== id);
  if (before.includes(id) === add) return false;
  for (const [k, n] of Object.entries(TRAITS[id].stats || {})) a.stats[k] = (a.stats[k] || 0) + (add ? n : -n);
  a.traits = after;
  const congenital = TRAITS[id].flags?.congenitalPart;
  if (congenital) {
    const parts = new Set(a.congenitalMissing || []);
    const linked = [congenital];
    if (congenital.endsWith('Arm')) linked.push(congenital.replace('Arm', 'Hand'));
    if (congenital.endsWith('Leg')) linked.push(congenital.replace('Leg', 'Foot'));
    for (const part of linked) {
      if (add) parts.add(part);else parts.delete(part);
    }
    a.congenitalMissing = [...parts];
    if (add && a.body.parts[congenital]?.hp > 0) damagePart(a, congenital, a.body.parts[congenital].hp);
  }
  clampActor(a);
  devPersist(a, target);
  return true;
}
function devStatus(kind, id, remove, stacks, turns, part, target = devTarget, force = false, extra = {}) {
  if (!developerReady() || !Number.isFinite(stacks) || stacks < 1 || !Number.isFinite(turns) || turns < 1 || !BODY_PARTS[part] || id === 'stat' && !remove && (!STAT_DEFS[extra.key] || !Number.isFinite(extra.amount))) return false;
  const a = devActor(target);
  if (!a) return false;
  developer.forceStatus = force;
  try {
    if (a.player || a === player) return developerChangeStatus(kind, id, remove, stacks, turns, part, extra);
    if (kind === 'battle') {
      if (!battle || !BATTLE_STATUSES[id]) return false;
      if (remove) a.statuses = a.statuses.filter(s => s.id !== id);else addStatus(a, {
        ...extra,
        id,
        stacks,
        turns,
        part,
        chance: 1
      });
    } else {
      if (!WORLD_STATUSES[id] || !remove && !force && isImmune(a, id)) return false;
      if (remove) {
        a.states = a.states.filter(x => x !== id);
        delete (a.worldStatusStacks || {})[id];
      } else {
        a.states = [...new Set([...a.states, id])];
        a.worldStatusStacks = a.worldStatusStacks || {};
        a.worldStatusStacks[id] = WORLD_STATUSES[id].stackable ? Math.min(WORLD_STATUSES[id].maxStacks, (a.worldStatusStacks[id] || 0) + stacks) : 1;
      }
    }
    devPersist(a, target);
    return true;
  } finally {
    developer.forceStatus = false;
  }
}
function devDiscoverAll(permanent = true) {
  if (!developerReady()) return false;
  if (permanent) {
    player.openContinents = Object.keys(CONTINENTS);
    player.visited = Object.keys(REGIONS);
    player.visitedServices = Object.entries(REGIONS).flatMap(([id, r]) => Object.keys(r.areas).map(a => id + ':' + a));
  } else {
    player.openContinents = [currentRegion().continent];
    player.visited = [player.region];
    player.visitedServices = [player.region + ':' + player.location];
  }
  return true;
}
function devAdvance(hours, simulate = true) {
  if (!developerReady() || battle || !Number.isInteger(hours) || Math.abs(hours) > 87600) return false;
  if (simulate) {
    if (hours < 0) return false;
    const freeze = developer.cheats.freezeTime;
    developer.cheats.freezeTime = false;
    try {
      advanceHours(hours);
    } finally {
      developer.cheats.freezeTime = freeze;
    }
  } else {
    player.elapsedHours = Math.max(0, player.elapsedHours + hours);
    player.agingCounter = 0;
    player.agingTier = agingRule().tier;
  }
  return true;
}
function devGuild(action, value = 0) {
  if (!developerReady() || battle) return false;
  if (action === 'merit' && !Number.isFinite(value)) return false;
  if (action === 'register') {
    player.guild.registered = true;
    if (!player.importantItems.guildCard) addImportant('guildCard');
    guildBoard();
  } else if (action === 'merit') {
    player.guild.registered = true;
    player.guild.merit = Math.max(0, Math.floor(value));
    if (!player.importantItems.guildCard) addImportant('guildCard');
  } else if (action === 'board') {
    player.guild.boards[player.region] = [];
    for (let i = 0; i < GUILD_RULES.boardSlots; i++) player.guild.boards[player.region].push(drawQuest(player.region, i));
  } else if (action === 'complete') {
    const a = player.guild.active;
    if (!a) return false;
    completeQuestObjective(a.instanceId);
  } else if (action === 'proof') {
    if (!player.guild.active) return false;
    addImportant(questProofId(), Math.max(0, questProofCount() - (player.importantItems[questProofId()] || 0)));
  } else if (action === 'return') {
    const a = player.guild.active;
    if (!a) return false;
    return developerTeleport(a.originRegion, a.originArea || 'guild');
  } else if (action === 'cancel') {
    player.guild.active = null;
    if (player.travel?.kind === 'quest') player.travel = null;
    currentEvent = 'camp';
  } else return false;
  return true;
}
function devGoals(goal, sides = []) {
  if (!developerReady() || !GOALS[goal] || sides.some(id => !SIDE_GOALS[id])) return false;
  player.goal = goal;
  player.sideGoals = [...sides];
  player.completedGoals = player.completedGoals.filter(id => id === goal);
  player.completedSides = player.completedSides.filter(id => sides.includes(id));
  updateGoals();
  return true;
}
function devCombat(action, enemy = null, count = 1) {
  if (!developerReady() || !battle) return false;
  if (action === 'cancel') {
    developerEndEncounter();
    currentEvent = 'camp';
    return true;
  }
  if (action === 'victory') {
    for (const a of battle.actors.filter(a => a.side === 'enemy')) damagePart(a, 'head', a.body.parts.head.hp);
    battleResult();
    return true;
  }
  if (action === 'defeat') {
    developer.forceDeath = true;
    try {
      die('개발자 도구로 패배를 판정했습니다.');
    } finally {
      developer.forceDeath = false;
    }
    return true;
  }
  if (action === 'round') {
    if (battle.roundActive) finishRound();
    battle.started = true;
    battle.waiting = false;
    beginRound();
    battleResult();
    return true;
  }
  if (action === 'step') {
    battle.started = true;
    if (battle.waiting) {
      const a = battle.actors.find(a => a.id === battle.activeId);
      if (a) a.waitedRound = battle.round;
      battle.waiting = false;
    }
    advanceBattleTick(battle);
    return true;
  }
  if (action === 'turn') {
    const a = devActor();
    if (!a || a.side !== 'ally' || a.current.hp <= 0) return false;
    battle.started = true;
    battle.roundActive = true;
    battle.activeId = a.id;
    battle.waiting = true;
    a.ap = Math.max(a.ap, 100);
    a.waitedRound = -1;
    return true;
  }
  if (action === 'log') {
    battle.log = [];
    return true;
  }
  if (action === 'spawn') {
    if (!ENEMIES[enemy] || !Number.isInteger(count) || count < 1 || count > 50 || battle.actors.length + count > 100) return false;
    if (enemy.startsWith('named:')) {
      count = 1;
      if (namedDead(enemy.slice(6)) || namedJoined(enemy.slice(6)) || battle.actors.some(a => a.namedId === enemy.slice(6))) return false;
    }
    let index = 1 + Math.max(-1, ...battle.actors.filter(a => a.side === 'enemy').map(a => Number(a.id.split('-').at(-1)) || 0));
    for (let i = 0; i < count; i++) battle.actors.push(makeActor({
      ...ENEMIES[enemy],
      templateId: enemy
    }, 'enemy', index++));
    return true;
  }
  return false;
}

// 백업은 JSON 데이터만 받습니다. 임의 코드 실행 없이 검증을 마친 다음 원자적으로 복원합니다.
function devCapture(includeOptions = false) {
  if(hasRun)residenceRegionChanged(player.region);
  return {
    ...(includeOptions ? {
      undoOptions: {
        cheats: copy(developer.cheats),
        showHidden: developer.showHidden,
        freezeRandom: developer.freezeRandom
      }
    } : {}),
    format: 'eldria-dev-state-v1',
    savedAt: new Date().toISOString(),
    player: copy(player),
    currentEvent,
    eventText: EVENTS[currentEvent]?.text || '',
    battle: battle ? copy(battle) : null,
    encounterShop: encounterShop ? copy(encounterShop) : null,
    pendingLoot: [...pendingLoot],
    lootOrigin,
    choiceResult: choiceResult ? copy(choiceResult) : null,
    itemChanges: copy(itemChanges),
    worldNotes: [...worldNotes],
    encounterRace,
    mapContinent,
    sleepShelter
  };
}
function devParseSnapshot(text) {
  if (typeof text !== 'string' || text.length > 2e6) throw Error('백업은 2MB 이하 JSON이어야 합니다.');
  return JSON.parse(text, (key, value) => {
    if (['__proto__', 'prototype', 'constructor'].includes(key)) throw Error('사용할 수 없는 키가 있습니다.');
    return value;
  });
}
function devValidateSnapshot(s) {
  const fail = message => {
      throw Error('백업 오류: ' + message);
    },
    number = n => typeof n === 'number' && Number.isFinite(n),
    list = (values, table) => Array.isArray(values) && values.length <= 10000 && values.every(id => typeof id === 'string' && !!table[id]);
  const walk = (value, depth = 0) => {
    if (depth > 50) fail('중첩이 너무 깊습니다.');
    if (value && typeof value === 'object') {
      if (Object.keys(value).length > 50000) fail('항목이 너무 많습니다.');
      for (const [key, v] of Object.entries(value)) {
        if (['__proto__', 'prototype', 'constructor'].includes(key)) fail('예약 키');
        walk(v, depth + 1);
      }
    } else if (typeof value === 'number' && !number(value)) fail('유효하지 않은 수치');
  };
  walk(s);
  if (s?.format !== 'eldria-dev-state-v1' || !s.player || !EVENTS[s.currentEvent]) fail('형식 또는 이벤트');
  const stats = x => {
    if (!x || DEATH_STATS.some(k => !number(x[k])) || Object.values(x).some(n => !number(n))) fail('능력치');
  };
  const bag = x => {
    if (!x || Array.isArray(x) || Object.entries(x).some(([id, n]) => !GOODS[id] || !Number.isInteger(n) || n < 0 || n > (isStackableGood(id)?1e12:100000))) fail('가방');
  };
  const debt = x => {
    if (x.soulDebt!==undefined && (!number(x.soulDebt) || x.soulDebt<0)) fail('영혼 대출 기록');
  };
  const body = x => {
    if (!x?.parts || !x.parts.torso || typeof x.fatal !== 'boolean') fail('신체');
    for (const [id, p] of Object.entries(x.parts)) if (!BODY_PARTS[id] || !number(p.max) || p.max < 0 || !number(p.hp) || p.hp < 0 || p.hp > p.max) fail('부위 체력');
  };
  const actor = a => {
    if (!a) fail('인물');
    if (a.reward && ['gold', 'xp'].some(k => a.reward[k] !== undefined && (!number(a.reward[k]) || a.reward[k] < 0))) fail('인물 보상');
    stats(a.stats);
    debt(a);
    body(a.body);
    bag(a.inventory || {});
    if (!list(a.equipped || [], GOODS) || (a.equipped || []).some(id => GOODS[id]?.kind !== 'equipment') || !list(a.arts || [], ARTS) || !list(a.magic || [], MAGIC) || !list(a.knownArts || a.arts || [], ARTS) || !list(a.knownMagic || a.magic || [], MAGIC) || !list(a.traits || [], TRAITS) || !list(a.states || [], WORLD_STATUSES)) fail('인물 참조');
    if (a.race && !RACES[a.race] && !Object.values(RACES).some(r => r.name === a.race)) fail('종족');
    if (a.physicalResistance !== undefined && (!number(a.physicalResistance) || a.physicalResistance < 0)) fail('물리 저항');
    if (a.namedId && !NAMED[a.namedId]) fail('네임드');
    if ((a.missing || []).some(id => !BODY_PARTS[id]) || a.congenitalMissing !== undefined && (!Array.isArray(a.congenitalMissing) || a.congenitalMissing.some(id => !BODY_PARTS[id] || ['head','torso','neck'].includes(id)))) fail('결손');
  };
  const p = s.player;
  if(!validResidenceTraits(p))fail('지역 체류 기록');
  if(!validShopTheft(p))fail('상점 절도 기록');
  if(p.nutrition){const n=p.nutrition;if(['hunger','hours','intake','under','over','balanced','nextPrompt'].some(k=>!number(n[k])||n[k]<0)||!Array.isArray(n.history)||n.history.length>7||n.history.some(v=>!number(v)||v<0))fail("허기 / 영양 기록");}
  if(p.languages){const l=p.languages;if(!CONTENT_DATA.settings.languages.names[l.native]||!l.read||Object.entries(l.read).some(([lang,ids])=>!CONTENT_DATA.settings.languages.names[lang]||!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.some(id=>GOODS[id]?.bookLanguage!==lang)))fail('언어 학습 기록');}

  if (p.tower!==undefined && (!p.tower || !Number.isInteger(p.tower.cleared) || p.tower.cleared<0 || p.tower.cleared>200 || typeof p.tower.guardsDefeated!=='boolean' || typeof p.tower.rewarded!=='boolean')) fail('마탑 진행도');
  if (p.tower?.steps!==undefined && (!Number.isInteger(p.tower.steps) || p.tower.steps<0 || p.tower.steps>=10)) fail('마탑 방 진행도');
  if (p.tower?.routes!==undefined && (!Array.isArray(p.tower.routes) || p.tower.routes.length!==3 ||
      p.tower.routes.some(id=>!Object.hasOwn(TOWER_ROOMS,id)))) fail('마탑 갈림길');
  for (const school of [p.knightSchool,p.magicSchool]) if (school!==undefined && (!school || typeof school.enrolled!=='boolean' || typeof school.expelled!=='boolean' ||
      (school.enrolled ? !number(school.nextTuition) || school.nextTuition<=p.elapsedHours : school.nextTuition!==null))) fail('기사 학교 학적');
  if (p.smithXP!==undefined && (!number(p.smithXP) || p.smithXP<0) ||
      p.smithFame!==undefined && (!number(p.smithFame) || Math.abs(p.smithFame)>1000)) fail('대장장이 성장');
  if (p.banditSmithGear!==undefined && !list(p.banditSmithGear,GOODS)) fail('도적의 장비');
  if (p.smithMarks!==undefined && (!Array.isArray(p.smithMarks) ||
      p.smithMarks.some(mark=>!mark || !GOODS[mark.id] || !number(mark.personality) || !number(mark.day)))) fail('각인 장부');
  if (p.smithApprenticeship && !REGIONS[p.smithApprenticeship]) fail('대장간 제자');
  if (p.smithApplicationDays!==undefined && (!p.smithApplicationDays || typeof p.smithApplicationDays!=='object' ||
      Array.isArray(p.smithApplicationDays) || Object.entries(p.smithApplicationDays).some(([region,day])=>
        !REGIONS[region] || !Number.isSafeInteger(day) || day<1))) fail('제자 신청 기록');
  if (p.smithShift) {
    const shift=p.smithShift;
    if (!SMITH_SHIFT_EVENTS.includes(s.currentEvent) || shift.region!==p.region || shift.location!==p.location ||
        !Number.isInteger(shift.remaining) || shift.remaining<0 || shift.remaining>4 || typeof shift.result!=='string' ||
        shift.remaining>0 && (!shift.repair || !GOODS[shift.repair.id] || !number(shift.repair.reward))) fail('대장간 작업 기록');
  }
  if (p.nextSmithExpedition!==undefined && (!number(p.nextSmithExpedition) || p.nextSmithExpedition<0)) fail('원정대 의뢰');
  for (const [key,contract] of Object.entries(p.smithContracts || {})) {
    if (!SMITH_CONTRACTS[key] || !contract || !REGIONS[contract.region] || !number(contract.due)) fail('납품 계약');
    if (contract.manifest===undefined) {
      if (key==='expedition' || !Number.isInteger(contract.stored) || contract.stored<0 || contract.stored>(key==='royal'?3:2)) fail('납품 계약');
    } else if (typeof contract.customer!=='string' || !Array.isArray(contract.manifest) || !contract.manifest.length ||
        contract.manifest.some(line=>!line || !allCraftRecipes()[line.type] || !Number.isInteger(line.quantity) ||
          line.quantity<1 || !list(line.items,GOODS) || line.items.length>line.quantity)) fail('납품 목록');
  }
  if (p.guildMaterialOrders!==undefined && (!Array.isArray(p.guildMaterialOrders) ||
      p.guildMaterialOrders.some(order=>!order || !GOODS[order.id] || !REGIONS[order.region] || !number(order.due)))) fail('소재 조달 의뢰');
  if (p.homes!==undefined && !list(p.homes,REGIONS)) fail('주택');
  if (p.nextJobChange!==undefined && (!number(p.nextJobChange) || p.nextJobChange<0)) fail('성당 전직 기록');
  if (p.caravanGift!==undefined && !list(p.caravanGift,GOODS)) fail('상단 답례품');
  for (const [region,shop] of Object.entries(p.workshops || {})) {
    if (!REGIONS[region]?.areas.workshop || !shop || !list(shop.displays,GOODS) ||
        shop.saleOffer && !list(shop.saleOffer.items,GOODS) || shop.pickups && !list(shop.pickups,GOODS) ||
        !number(shop.lastDay) || !number(shop.rentedUntil) || !number(shop.racks) || !number(shop.tools) ||
        !Array.isArray(shop.orders) || [...shop.orders,...(shop.offer?[shop.offer]:[])].some(order=>!order || !GOODS[order.id] ||
          !GOODS[order.input] || !number(order.reward) || !number(order.due))) fail('대장간');
  }
  if (p.grafts!==undefined && (!p.grafts || typeof p.grafts!=='object' || Array.isArray(p.grafts) ||
      Object.entries(p.grafts).some(([part,race])=>part==='head' || !Object.hasOwn(BODY_PARTS,part) || typeof race!=='string' || !donorSpecies(race)))) fail('신체 이식');
  if (p.revengeQueue!==undefined && (!Array.isArray(p.revengeQueue) ||
      p.revengeQueue.some(entry=>!entry || !Number.isSafeInteger(entry.id) || entry.id<1 || !number(entry.due) || !entry.template ||
        typeof entry.name!=='string' || typeof entry.templateId!=='string' || entry.namedId && !NAMED[entry.namedId]))) fail('복수 기록');
  if (p.revengeSerial!==undefined && (!Number.isSafeInteger(p.revengeSerial) || p.revengeSerial<0)) fail('복수 기록 번호');
  if (p.fenceOrder && !GOODS[p.fenceOrder.id]) fail('장물 조달 의뢰');
  if (s.encounterShop?.counterfeits && Object.entries(s.encounterShop.counterfeits).some(([id,n])=>!GOODS[id] || !Number.isSafeInteger(n) || n<1 || n>(p.inventory?.[id] || 0))) fail('보부상 구매 기록');
  if (p.journal!==undefined) {
    const journal=p.journal;
    const entry=e=>e && typeof e.name==='string' && typeof e.description==='string' && number(e.day) && !!REGIONS[e.region] && (e.detail===undefined || typeof e.detail==='string');
    if (!journal || typeof journal.notes!=='string' || journal.notes.length>20000 || !Array.isArray(journal.records) ||
        journal.records.length>200 || journal.records.some(e=>!e || typeof e.text!=='string' || !number(e.day) || !REGIONS[e.region]) ||
        ['items','enemies','named'].some(key=>!journal[key] || Array.isArray(journal[key]) || typeof journal[key]!=='object' ||
          Object.keys(journal[key]).length>2000 || Object.values(journal[key]).some(e=>!entry(e)))) fail('모험 일지');
  }
  if (p.lastAutosaveBucket!==undefined && (!Number.isSafeInteger(p.lastAutosaveBucket) || p.lastAutosaveBucket<0)) fail('자동 저장 주기');

  if (p.congenitalMissing !== undefined && (!Array.isArray(p.congenitalMissing) || p.congenitalMissing.some(id => !BODY_PARTS[id] || ['head','torso','neck'].includes(id)))) fail('선천 결손');
  if (p.background !== undefined && !CONTENT_DATA.tables.backgrounds[p.background]) fail('출신 배경');
  if(p.eventApproaches!==undefined){const v=p.eventApproaches;if(!v||typeof v!=='object'||!v.used||!v.flags||Array.isArray(v.used)||Array.isArray(v.flags)||Object.keys(v.used).length>5000||Object.keys(v.flags).length>5000||Object.entries(v.used).some(([k,n])=>k.length>180||n!==true)||Object.entries(v.flags).some(([k,n])=>k.length>120||!n||!REGIONS[n.region]||!Number.isSafeInteger(n.eventCount)||n.eventCount<0||n.sourceEvent!==undefined&&(typeof n.sourceEvent!=='string'||n.sourceEvent.length>120)))fail('이벤트 선택 기록');}
  stats(p.stats);
  debt(p);
  body(p.body);
  bag(p.inventory);
  if (!p.current || !number(p.current.sp) || !number(p.current.mp) || p.current.sp < 0 || p.current.mp < 0) fail('자원');
  if (!REGIONS[p.region] || !REGIONS[p.region].areas[p.location] && p.location !== 'quest' || !JOBS[p.job] || !SOCIALS[p.social] || !GOALS[p.goal] || !list(p.sideGoals, SIDE_GOALS) || !list(p.traits, TRAITS) || !list(p.knownMagic, MAGIC) || !list(p.activeMagic, MAGIC) || !list(p.knownArts, ARTS) || !list(p.activeArts, ARTS) || !list(p.equipped, GOODS) || p.equipped.some(id => GOODS[id]?.kind !== 'equipment') || !list(p.states, WORLD_STATUSES) || !list(p.allies, ALLIES) || p.allies.length > MAX_COMPANIONS || !p.appearance?.races?.length || !list(p.appearance.races, RACES)) fail('캐릭터 참조');
  if (!p.runId || typeof p.runId !== 'string' || typeof p.name !== 'string' || p.name.length > 100 || typeof p.dead !== 'boolean' || !number(p.gold) || p.gold < 0 || !number(p.elapsedHours) || p.elapsedHours < 0 || !number(p.fatigue) || p.fatigue < 0 || p.fatigue > 100) fail('캐릭터 값');
  if (!p.guild || typeof p.guild.registered !== 'boolean' || !number(p.guild.merit) || p.guild.merit < 0 || !number(p.guild.serial) || p.guild.serial < 0 || !Array.isArray(p.positions) || !Array.isArray(p.visited) || !Array.isArray(p.visitedServices) || !Array.isArray(p.openContinents) || !Array.isArray(p.completedGoals) || !Array.isArray(p.completedSides)) fail('진행 정보');
  if (!p.chronicHours || !p.chronicDebt || ['disease', 'curse'].some(id => !number(p.chronicHours[id]) || p.chronicHours[id] < 0 || !number(p.chronicDebt[id]) || p.chronicDebt[id] < 0) || !p.worldStatusHours || !p.worldStatusStacks || Object.values(p.worldStatusHours).some(n => !number(n) || n < 0) || Object.values(p.worldStatusStacks).some(n => !number(n) || n < 0)) fail('상태 주기');
  if (p.positions.some(v => !['front', 'back'].includes(v)) || !list(p.visited, REGIONS) || !list(p.openContinents, CONTINENTS) || !list(p.completedGoals, GOALS) || !list(p.completedSides, SIDE_GOALS)) fail('기록 참조');
  for (const [slot, id] of Object.entries(p.accessorySlots || {})) if (!/^accessory[1-9][0-9]*$/.test(slot) || !GOODS[id] || !isAccessory(id) || !p.equipped.includes(id)) fail('악세사리 위치');
  if (Object.entries(p.importantItems || {}).some(([id, n]) => !IMPORTANT_GOODS[id] || !Number.isInteger(n) || n < 0)) fail('중요 물품');
  for (const [index, a] of Object.entries(p.allyData || {})) {
    if (!p.allies[Number(index)]) fail('동료 번호');
    actor(a);
    if (!number(a.sp) || !number(a.mp)) fail('동료 자원');
  }
  if (p.allies.some((id, i) => id.startsWith('named:') && p.allies.indexOf(id) !== i)) fail('네임드 중복');
  for (const [id, r] of Object.entries(p.namedState || {})) {
    if (!NAMED[id] || typeof r.dead !== 'boolean' || typeof r.joined !== 'boolean') fail('네임드 기록');
    if (r.snapshot) actor(r.snapshot);
    if (r.dead && !p.dead && !s.battle && p.allies.includes('named:' + id)) fail('사망 네임드가 파티에 있습니다.');
  }
  if (p.orientation!=null && !Object.hasOwn(ORIENTATIONS,p.orientation)) fail('성적 지향');
  if (p.drugDoses!==undefined && (!p.drugDoses || typeof p.drugDoses!=='object' || Array.isArray(p.drugDoses) ||
      Object.entries(p.drugDoses).some(([id,count])=>!GOODS['drug_'+id] || !Number.isSafeInteger(count) || count<0))) fail('복용 기록');
  if (p.medicineRecipes!==undefined && (!Array.isArray(p.medicineRecipes) ||
      p.medicineRecipes.some(id=>!GOODS['formula_'+id]))) fail('약제법');
  if (p.fenceTrade!==undefined && !number(p.fenceTrade)) fail('장물아비 거래 기록');
  if (p.arena && (!(p.arena.weapon ? p.arena.venue==='lien_city_1' && KNIGHT_WEAPONS.includes(p.arena.weapon) : arenaVenue(p.arena.venue)) || !Number.isInteger(p.arena.round) || !ARENA_ROUNDS[p.arena.round] || !number(p.arena.readyAt))) fail('무투회');
  validateEscortRecruitment(p);
  if (p.prison && (!REGIONS[p.prison.town]?.areas.prison || !number(p.prison.releaseAt) ||
      !p.prison.stash?.inventory || !list(p.prison.stash.equipped, GOODS))) fail('수감 기록');
  if (p.meals !== undefined) {
    const m = p.meals;
    const dayNumber = value => Number.isSafeInteger(value) && value >= 0;
    if (!m || !dayNumber(m.day) || !dayNumber(m.marketGiftDay) ||
        !Array.isArray(m.hours) || m.hours.length>24 ||
        !m.hours.every(n=>Number.isInteger(n)&&n>=0&&n<24) || !dayNumber(m.served) ||
        typeof m.followup !== 'boolean' || m.firstFood !== null && !isFood(m.firstFood)) fail('끼니 기록');
  }
  if (p.lily && (!number(p.lily.donated) || !number(p.lily.purchased) || p.lily.metAt!==null && !number(p.lily.metAt))) fail('릴리 기록');
  if (p.travel && (!REGIONS[p.travel.destination] || !number(p.travel.remaining) || !number(p.travel.total))) fail('이동');
  if (p.guild.active) {
    const a = p.guild.active;
    if (!QUESTS[a.templateId] || !a.quest || !REGIONS[a.originRegion] || !REGIONS[a.region] || !a.quest.reward || !Number.isInteger(a.slot) || a.slot < 0 || a.slot >= GUILD_RULES.boardSlots) fail('의뢰');
    for (const id of a.quest.enemies || []) if (!ENEMIES[id]) fail('의뢰 적');
    if (a.quest.proofItem && !IMPORTANT_GOODS[a.quest.proofItem]) fail('증표');
  }
  for (const [region, board] of Object.entries(p.guild.boards || {})) {
    if (!REGIONS[region] || !Array.isArray(board)) fail('게시판');
    for (const a of board) if (a && !QUESTS[a.templateId]) fail('게시판 의뢰');
  }
  if (!Array.isArray(s.itemChanges || []) || (s.itemChanges || []).some(c => !Number.isFinite(c.n) || !(c.important ? IMPORTANT_GOODS[c.id] : GOODS[c.id]))) fail('물품 알림');
  if (!Array.isArray(s.worldNotes || []) || (s.worldNotes || []).some(x => typeof x !== 'string')) fail('진행 알림');
  if (!list(s.pendingLoot || [], GOODS)) fail('전리품');
  if (s.choiceResult?.nextEvent && !EVENTS[s.choiceResult.nextEvent]) fail('결과 이벤트');
  if (s.encounterShop && (!SHOPS[s.encounterShop.id] || !list(s.encounterShop.stock, GOODS) || !number(s.encounterShop.cash))) fail('상점');
  if (s.battle) {
    const b = s.battle;
    validateStrangeCreatureBattle(b);
    if (!Array.isArray(b.actors) || b.actors.length < 2 || b.actors.length > 100 || b.actors.filter(a => a.player).length !== 1 || new Set(b.actors.map(a => a.id)).size !== b.actors.length || !Number.isInteger(b.round) || b.round < 0 || !Array.isArray(b.log) || b.log.some(x => typeof x !== 'string')) fail('전투');
    if (b.droppedWeapons !== undefined && (!Array.isArray(b.droppedWeapons) ||
      b.droppedWeapons.some(drop => !GOODS[drop?.id]?.weaponType || !b.actors.some(actor => actor.id === drop.actorId)))) fail('떨어진 무기');
    for (const a of b.actors) {
      if (!['ally', 'enemy'].includes(a.side) || typeof a.id !== 'string' || !number(a.ap) || !a.current || !number(a.current.sp) || !number(a.current.mp) || !Array.isArray(a.statuses) || a.statuses.some(st => !BATTLE_STATUSES[st.id] || !number(st.stacks) || !number(st.turns) || st.part && !BODY_PARTS[st.part])) fail('전투 인물');
      if (!a.player) actor(a);
    }
  }
  return s;
}
function devRestore(input) {
  if (!developer.enabled) return false;
  return restoreGameSnapshot(input);
}
function restoreGameSnapshot(input, {display=true, migrate=true}={}) {
  const incoming = ItemSpecRules.mergeMagicStats(migrateCraftedEquipmentIds(migrateEquipmentSizes(migrateMeatState(migrate ? migrateWeaponIds(migrateContentIds(input)) : input))));
  if(incoming?.player&&incoming.currentEvent==='companion'){incoming.currentEvent='road';delete incoming.eventText;incoming.player.eventStory=null;}
  if (incoming?.format !== 'eldria-dev-state-v1' || !incoming.player || !EVENTS[incoming.currentEvent]) throw Error('저장 데이터의 형식이나 이벤트가 올바르지 않습니다.');
  migrateCurrencyRecords(incoming);
  migrateProgression(incoming.player);
  incoming.player.social = normalizedSocial(incoming.player.social, incoming.player.background);
  if (!JOBS[incoming.player.job]) {
    incoming.player.job='unemployed';
    incoming.player.ownedJobs=['unemployed'];
  }
  const previousGoods={...GOODS};
  const previousMagic={...MAGIC};
  const previousAntiques=player.antiqueItems;
  player.antiqueItems=incoming.player.antiqueItems || {};
  let s;
  try {
    migrateRetiredKitchen(incoming);
    cookingOwner=incoming.player;
    migrateCookingState(incoming.player);
    hydrateWardrobeState(incoming);
    hydrateClothPlacements(incoming.player);
    if(incoming.encounterShop?.coins)validateCoinBag(incoming.encounterShop.coins);
    hydrateMaterialState(incoming.player);

    hydrateBanking(incoming.player);
    installCraftedMagic(incoming.player.craftedMagic || {});
    validateGalionState(incoming.player.galion || {});
    validateHuntState(incoming);
    validateThomasRecord(incoming.player.thomas);
    validateNewLifeState(incoming.player);
    migrateRetiredKitchen(incoming);
    cookingOwner=incoming.player;
    migrateCookingState(incoming.player);
    validateCookingState(incoming.player);
    validateChefState(incoming.player);
    validateCommerceState(incoming.player.commerce);
    validateEnvironment(incoming.player,incoming.battle);
    validateOriginItems(incoming.player);
    validateStoryState(incoming.player);
    const {fieldPocket,fieldWater,fieldRegen}=incoming.player;
    if(fieldPocket!=null&&(typeof fieldPocket!=='string'||!fieldPocketItem(fieldPocket)))throw Error('공간 주머니 기록');
    if(fieldWater!=null&&(!Number.isSafeInteger(fieldWater.day)||fieldWater.day<0||!Number.isSafeInteger(fieldWater.count)||fieldWater.count<0||fieldWater.count>FIELD_WATER_LIMIT))throw Error('청수 생성 횟수');
    if(fieldRegen!=null&&(typeof fieldRegen!=='object'||Array.isArray(fieldRegen)||Object.entries(fieldRegen).some(([k,v])=>!Number.isFinite(v?.until)||v.until<0||!(k==='hero'?v.kind==='hero':/^[0-9]+$/.test(k)&&ALLIES[v.kind]))))throw Error('재생 기록');
    migrateEmptyStudentMagic(incoming.player.teaching);
    validateTeachingState(incoming.player.teaching);
    validateRoadsideRecord(incoming.player.roadside);
    roadsideGoodsOwner=incoming.player;
    try { s=devValidateSnapshot(incoming); } finally { roadsideGoodsOwner=null;cookingOwner=null; }
  } catch (error) {
    cookingOwner=null;
    for (const id of Object.keys(GOODS)) if (!Object.hasOwn(previousGoods,id)) delete GOODS[id];
    Object.assign(GOODS,previousGoods);
    installCraftedMagic({});
    Object.assign(MAGIC,previousMagic);
    player.antiqueItems=previousAntiques;
    throw error;
  }
  if (combatTimer) clearTimeout(combatTimer);
  combatTimer = null;
  stopTypewriter();
  const allowed = new Set([...Object.keys(createPlayerState()), 'player', 'deathReason', 'deathPower', 'deathReward']);
  for (const key of Object.keys(player)) if (!allowed.has(key)) delete player[key];
  delete player.gold;
  Object.assign(player, createPlayerState());
  for (const [key, v] of Object.entries(s.player)) if (allowed.has(key)) player[key] = v;
  player.player = true;
  player.stats={...BASE_STATS,...player.stats};
  if(!player.prison)player.importantItems.identityCard=1;
  player.current.sanity ??= player.stats.sanity;
  syncMageVisit();
  if (player.knightSchool.enrolled) player.knightSchool.tournamentYear ??= timeInfo().year;
  migrateSmithContracts();
  migrateTravelDistance(player.travel);
  player.caravanSelecting=false;
  syncLocalWarrants();
  player.appearance = normalizeAppearance(player.appearance);
  player.raceName = raceInfo(player.appearance).name;
  migrateNewNeeds();
  residenceState();
  bindPhysicalMoney();
  attachBodyHP(player);
  battle = s.battle;
  if (battle) delete battle.distances;
  for (const a of battle?.actors || []) {
    if (a.player) {
      a.current = player.current;
      a.body = player.body;
      a.missing = player.missing;
      a.states = player.states;
      a.traits = player.traits;
    } else {
      a.freezeStreak = a.freezeStreak || {};
      migrateAquaticBody(a);
      attachBodyHP(a);
    }
  }
  currentEvent = s.currentEvent;
  resetGameMessage();
  if (typeof s.eventText === 'string' && currentEvent !== 'inn') EVENTS[currentEvent].text = s.eventText;
  encounterShop = s.encounterShop;
  if(encounterShop)bindShopCoins(encounterShop);
  if (currentEvent === 'inn' && !encounterShop && !battle && !s.player.meals) encounterShop = makeEncounterShop('inn');
  selectedGraft=null;
  pendingLoot = s.pendingLoot || [];
  lootOrigin = s.lootOrigin;
  choiceResult = s.choiceResult;
  itemChanges = s.itemChanges || [];
  worldNotes = s.worldNotes || [];
  encounterRace = s.encounterRace || '인간';
  mapContinent = CONTINENTS[s.mapContinent] ? s.mapContinent : currentRegion().continent;
  sleepShelter = s.sleepShelter || 'outdoors';
  hasRun = true;
  typeToken = '';
  typeFullText = '';
  selectedCompanion = null;
  itemTargetIndex = null;
  itemTargetChosen = false;
  settingsReturn = 'game-screen';
  for (const dialog of document.querySelectorAll('dialog')) if (dialog.open) dialog.close();
  for (const id of ['title-screen', 'creator-screen']) $(id).hidden = true;
  if (display && !settingsOpen) {
    $('game-screen').hidden = false;
    render();
  }
  return true;
}
function devSaveSlot(slot) {
  if (!devAllowed() || ![1, 2, 3].includes(slot)) return false;
  const json = JSON.stringify(devCapture());
  localStorage.setItem('eldria-dev-backup-' + slot, json);
  return true;
}
function devLoadSlot(slot) {
  if (!developer.enabled) return false;
  const text = localStorage.getItem('eldria-dev-backup-' + slot);
  if (!text) throw Error('저장된 테스트 백업이 없습니다.');
  return devRestore(devParseSnapshot(text));
}
function devExport() {
  if (!devAllowed()) return false;
  const url = URL.createObjectURL(new Blob([JSON.stringify(devCapture(), null, 2)], {
      type: 'application/json;charset=utf-8'
    })),
    a = document.createElement('a');
  a.href = url;
  a.download = 'distortio-test-backup.json';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
function devSwapParty(index, direction) {
  if (!developerReady() || battle) return false;
  const next = index + direction;
  if (!player.allies[index] || !player.allies[next]) return false;
  [player.allies[index], player.allies[next]] = [player.allies[next], player.allies[index]];
  [player.allyData[index], player.allyData[next]] = [player.allyData[next], player.allyData[index]];
  [player.positions[index + 1], player.positions[next + 1]] = [player.positions[next + 1], player.positions[index + 1]];
  devTarget = 'hero';
  return true;
}

// 화면 구성은 탭 단위로 나누어 긴 도구 목록에서도 원하는 기능을 찾을 수 있게 합니다.
function devButton(label, fn, disabled = false) {
  return button(label, () => devAct(label, fn), disabled);
}
function devRow(root, label, ...controls) {
  const row = document.createElement('div');
  row.className = 'developer-row';
  const caption = paragraph(label, 'developer-label');
  for (const control of controls) if (['INPUT', 'SELECT', 'TEXTAREA'].includes(control?.tagName)) control.setAttribute('aria-label', label);
  row.append(caption, ...controls);
  root.append(row);
  return row;
}
function devSearch(options, selected) {
  const wrap = document.createElement('div'),
    search = document.createElement('input'),
    select = developerSelect(options, selected);
  wrap.className = 'developer-search';
  search.type = 'search';
  search.placeholder = "이름 / ID 검색";
  search.setAttribute('aria-label', '대상 검색');
  const refill = () => {
    const old = select.value,
      q = search.value.toLowerCase();
    select.replaceChildren();
    const matches = options.filter(([id, name]) => (id + ' ' + name).toLowerCase().includes(q));
    for (const [id, name] of matches) {
      const n = document.createElement('option');
      n.value = id;
      n.textContent = name;
      select.append(n);
    }
    select.value = matches.some(([id]) => id === old) ? old : matches[0]?.[0] || '';
    if (select.value !== old && typeof select.dispatchEvent === 'function' && typeof Event === 'function') select.dispatchEvent(new Event('change'));
  };
  search.addEventListener('input', refill);
  wrap.append(search, select);
  return {
    wrap,
    select
  };
}
function renderDeveloperConsole(root) {
  const summary = document.createElement('div');
  summary.className = 'developer-summary';
  summary.append(paragraph("개발 도구 / 현재 실행 상태만 수정합니다. 콘텐츠 파일은 변경하지 않습니다."), paragraph(hasRun ? `${player.name} / ${player.dead ? '사망' : '생존'} / 동료 ${player.allies.length}/${MAX_COMPANIONS} / ${battle ? '전투 중' : '비전투'}` : '캐릭터를 만든 뒤 테스트 도구를 사용할 수 있습니다.'));
  summary.append(button('직전 조작 되돌리기 / 재적용', () => {
    try {
      devUndo();
    } catch (e) {
      devMessage = e.message;
    }
    renderSettings();
  }, !devUndoState));
  root.append(summary);
  const nav = document.createElement('nav');
  nav.className = 'developer-nav';
  for (const [id, label] of Object.entries(DEV_TABS)) {
    const tab = button(label, () => {
      devTab = id;
      renderSettings();
    });
    tab.setAttribute('aria-pressed', String(devTab === id));
    nav.append(tab);
  }
  root.append(nav);
  const message = paragraph(devMessage, 'developer-message');
  message.setAttribute('role', 'status');
  root.append(message);
  if (!hasRun) {
    if (devTab === 'cheats') renderDevCheats(root);
    if (devTab === 'backup') renderDevBackup(root);
    return;
  }
  const options = devOptions();
  if (!options.some(([id]) => id === devTarget)) devTarget = 'hero';
  const target = developerSelect(options, devTarget);
  target.addEventListener('change', () => {
    devTarget = target.value;
    renderSettings();
  });
  devRow(root, '조작 대상', target);
  root.append(paragraph("대상 선택은 능력치 / 신체 / 가방 / 기술 / 상태 도구에 적용됩니다. 파티 편성은 비전투에서 바꾸며, 네임드는 한 명만 합류합니다."));
  const handlers = {
    party: renderDevParty,
    actor: renderDevActor,
    inventory: renderDevInventory,
    skills: renderDevSkills,
    world: renderDevWorld,
    customers: renderDevChefCustomers,
    combat: renderDevCombat,
    cheats: renderDevCheats,
    backup: renderDevBackup
  };
  handlers[devTab](root);
}
function renderDevParty(root) {
  const group = developerSection(root, '동료 강제 추가');
  const ordinary = devSearch(Object.entries(ALLIES).map(([id, a]) => [id, a.name])),
    count = developerInput(1, 1, MAX_COMPANIONS);
  group.append(ordinary.wrap);
  devRow(group, '추가 인원', count, devButton('일반 동료 강제 추가', () => devAddCompanion(ordinary.select.value, Math.floor(Number(count.value))), !!battle || player.dead));
  const named = devSearch(Object.entries(NAMED).map(([id, n]) => [id, `${n.name} / ${namedDead(id) ? '사망' : namedJoined(id) ? '합류 중' : '생존'}`]));
  group.append(named.wrap);
  devRow(group, '네임드', devButton('네임드 합류', () => devNamedAction(named.select.value, 'join'), !!battle || player.dead), devButton('네임드 부활', () => devNamedAction(named.select.value, 'revive'), !!battle), devButton('부활 후 합류', () => devAddCompanion('named:' + named.select.value, 1, true), !!battle || player.dead), devButton('네임드 사망 처리', () => devNamedAction(named.select.value, 'kill'), !!battle));
  const members = developerSection(root, '현재 파티');
  if (!player.allies.length) members.append(paragraph('동료가 없습니다. 일반 동료는 같은 종류도 여러 명 추가할 수 있습니다.'));
  player.allies.forEach((id, index) => {
    const a = companionActor(index);
    devRow(members, `${index + 1}. ${a.name}${a.namedId ? " / 네임드" : ''}`, button('정보', () => showCompanion(id, index)), devButton('앞으로', () => devSwapParty(index, -1), !!battle || index === 0), devButton('뒤로', () => devSwapParty(index, 1), !!battle || index === player.allies.length - 1), devButton("해산 / 소유물 보존", () => devRemoveCompanion(index), !!battle), devButton("사망 처리 / 물품 회수", () => devRemoveCompanion(index, true), !!battle));
  });
  members.append(devButton('파티 전체 완전 회복', () => {
    for (const [target] of devOptions().filter(([id]) => !id.startsWith('enemy:'))) devRecover(target, true);
    return true;
  }, player.dead));
  const records = developerSection(root, '네임드 기록');
  for (const [id, n] of Object.entries(NAMED)) records.append(paragraph(`${n.name} (${id}): ${namedDead(id) ? '사망' : namedJoined(id) ? '동료 합류' : "생존 / 미합류"}${player.namedState[id]?.snapshot ? " / 인스턴스 보관 중" : ''}`));
}
function renderDevActor(root) {
  const a = devActor();
  if (!a) return;
  const hero = a.player || a === player,
    s = effective(a),
    base = hero ? player.stats : a.stats;
  const values = developerSection(root, "능력치 / 자원 직접 조절");
  for (const [key, value] of Object.entries(base)) {
    const input = developerInput(value);
    devRow(values, `${STAT_DEFS[key]?.label || key} / 실제 ${s[key]}`, input, devButton('스탯 적용', () => devSetActorStat(key, Number(input.value)), player.dead));
  }
  for (const key of ['sp', 'mp', ...(battle ? ['ap'] : [])]) {
    const input = developerInput(key === 'ap' ? a.ap : a.current[key]);
    devRow(values, key.toUpperCase(), input, devButton('자원 적용', () => devSetResource(key, Number(input.value)), player.dead));
  }
  const body = developerSection(root, "신체 부위 HP / 결손");
  for (const [part, p] of Object.entries(a.body.parts)) {
    const input = developerInput(p.hp, 0, p.max);
    devRow(body, `${BODY_PARTS[part]} / ${p.max}`, input, devButton('부위 HP 적용', () => devSetPart(part, Number(input.value)), player.dead));
  }
  body.append(devButton("현존 부위 / SP / MP 완전 회복", () => devRecover()), devButton('결손까지 모두 복구', () => devRecover(devTarget, true)), devButton('모든 상태 제거', () => devClearStatuses()), devButton("플레이어 부활 / 사망 보상 중복 없음", devRevivePlayer, !player.dead));
  const resist = developerSection(root, '속성 저항 직접 설정');
  for (const [id, name] of Object.entries(ELEMENTS)) {
    const owner = hero ? player : a,
      input = developerInput(owner.resist?.[id] ?? 1);
    devRow(resist, `${name} / 최종 ${actorResistance(a, id)}`, input, devButton('저항 적용', () => {
      if (Number(input.value) < 0 || !Number.isFinite(Number(input.value))) return false;
      owner.resist = owner.resist || {};
      owner.resist[id] = Number(input.value);
      devPersist(a);
      return true;
    }, player.dead));
  }
  const state = developerSection(root, "일반 / 전투 상태 추가 / 수정 / 제거");
  const type = developerSelect([['world', '일반 상태'], ['battle', '전투 상태']], 'world'),
    status = developerSelect(Object.entries(WORLD_STATUSES).map(([id, v]) => [id, v.name])),
    stacks = developerInput(1, 1),
    turns = developerInput(3, 1),
    part = developerSelect(Object.entries(BODY_PARTS)),
    force = document.createElement('input');
  force.type = 'checkbox';
  force.setAttribute('aria-label', '면역 무시');
  type.addEventListener('change', () => {
    status.replaceChildren();
    for (const [id, d] of Object.entries(type.value === 'world' ? WORLD_STATUSES : BATTLE_STATUSES)) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = d.name;
      status.append(option);
    }
  });
  devRow(state, "종류 / 상태", type, status);
  devRow(state, "스택 / 턴 / 부위", stacks, turns, part);
  devRow(state, "면역 / 연소 방어 무시", force);
  const statKey = developerSelect(Object.entries(STAT_DEFS).map(([id, d]) => [id, d.label]), 'str'),
    amount = developerInput(-1, -100000, 100000);
  devRow(state, "능력치 변화 상태 전용: 스탯 / 스택당 가감", statKey, amount);
  const extra = () => status.value === 'stat' ? {
    key: statKey.value,
    amount: Number(amount.value)
  } : {};
  state.append(devButton("상태 부여 / 중첩", () => devStatus(type.value, status.value, false, Number(stacks.value), Number(turns.value), part.value, devTarget, force.checked, extra())), devButton("스택 / 턴 덮어쓰기", () => {
    devStatus(type.value, status.value, true, 1, 1, part.value);
    return devStatus(type.value, status.value, false, Number(stacks.value), Number(turns.value), part.value, devTarget, force.checked, extra());
  }), devButton('선택 상태 제거', () => devStatus(type.value, status.value, true, 1, 1, part.value)));
  if (hero) {
    const identity = developerSection(root, "플레이어 이름 / 직업 / 신분 / 종족");
    const name = document.createElement('input');
    name.value = player.name;
    name.maxLength = 20;
    devRow(identity, '이름', name, devButton('이름 적용', () => devSetValue('name', name.value)));
    const look = normalizeAppearance(player.appearance),
      hairStyle = developerSelect(appearanceChoices('hairStyles').map(value => [value, value]), look.hairStyle),
      pupil = developerSelect(appearanceChoices('pupils').map(value => [value, value]), look.pupil);
    devRow(identity, "머리스타일 / 동공", hairStyle, pupil, devButton('외형 적용', () => {
      player.appearance = normalizeAppearance({
        ...player.appearance,
        hairStyle: hairStyle.value,
        pupil: pupil.value
      });
      return true;
    }));
    const job = developerSelect(Object.entries(JOBS).map(([id, d]) => [id, d.name]), player.job),
      social = developerSelect(Object.entries(SOCIALS), player.social);
    devRow(identity, "직업 / 신분", job, social, devButton("직업 / 신분 적용", () => {
      forceJob(job.value);
      player.social = social.value;
      developerSyncBody();
      checkDeath();
      return true;
    }));
    const race = devSearch(Object.entries(RACES).map(([id, d]) => [id, d.name]), raceInfo(player.appearance).id);
    identity.append(race.wrap, devButton("종족 / 아종 / 혼혈 적용", () => developerSetIdentity({
      races: [race.select.value],
      subrace: null
    }), !!battle));
    for (const [key, label] of [['gold', '동화'], ['xp', '경험치'], ['statPoints', '배분 포인트'], ['fame', '명성'], ['fatigue', '피로도'], ['lifespan', '수명'], ['age', '나이'], ['metaPoints', '다음 생 잔여 인과']]) {
      const input = developerInput(key === 'age' ? age() : key === 'metaPoints' ? meta.bank : player[key], key === 'fame' ? -1000 : 0);
      devRow(identity, label, input, devButton(label + ' 설정', () => devSetValue(key, Number(input.value)), key === 'age' && !!battle));
    }
  }
}
function renderDevInventory(root) {
  const group = developerSection(root, "물품 / 장비 지급과 회수");
  const goods = devSearch(Object.entries(GOODS).map(([id, g]) => [id, `[${g.grade}급] ${g.name} / ${id}`])),
    quantity = developerInput(1, 1, 10000);
  group.append(goods.wrap);
  devRow(group, '수량', quantity, devButton('선택 대상에게 지급', () => devGrantGood(goods.select.value, Math.floor(Number(quantity.value)))), devButton('선택 대상에게서 회수', () => devGrantGood(goods.select.value, -Math.floor(Number(quantity.value)))));
  group.append(paragraph("개발자 지급은 가방 칸을 넘겨 넣을 수 있습니다. 일반 플레이의 획득 / 이동에는 원래 용량 제한이 적용됩니다."), devButton("장비 생성 / 장착", () => devEquip(goods.select.value), !!battle), devButton('선택 장비 해제', () => devEquip(goods.select.value, devTarget, true), !!battle), devButton('대상 가방 비우기', () => devClearBag()), devButton("착용 장비 전부 해제 / 가방 회수", () => devUnequipAll(), !!battle), devButton('모든 물품 1개씩 지급', () => {
    for (const id of Object.keys(GOODS)) devGrantGood(id, 1);
    return true;
  }), devButton('미수령 전리품 버리고 계속', () => {
    pendingLoot = [];
    lootOrigin = null;
    if (currentEvent === 'loot') currentEvent = 'camp';
    typeToken = '';
    return true;
  }, !!battle), devButton('선택 물품을 전리품 선택에 추가', () => {
    const n = Math.floor(Number(quantity.value));
    if (!GOODS[goods.select.value] || n < 1 || n > 10000) return false;
    pendingLoot.push(...Array(n).fill(goods.select.value));
    choiceResult = null;
    currentEvent = 'loot';
    typeToken = '';
    return true;
  }, !!battle));
  const important = developerSection(root, "중요 물품 / 의뢰 증표");
  const item = devSearch(Object.entries(IMPORTANT_GOODS).map(([id, g]) => [id, g.name]));
  important.append(item.wrap);
  important.append(devButton('중요 물품 지급', () => devGrantImportant(item.select.value, 1)), devButton('중요 물품 회수', () => devGrantImportant(item.select.value, -1)), devButton('진행 의뢰 증표 보충', () => devGuild('proof'), !!battle));
  const a = devActor(),
    bag = a?.player || a === player ? player.inventory : a?.inventory || {};
  group.append(paragraph('현재 가방: ' + Object.entries(bag).map(([id, n]) => `${GOODS[id]?.name || id} x${n}`).join(" / ")));
}
function renderDevSkills(root) {
  for (const kind of ['magic', 'art']) {
    const db = kind === 'magic' ? MAGIC : ARTS,
      group = developerSection(root, kind === 'magic' ? "마법 학습 / 장착" : "전투술 학습 / 장착"),
      skill = devSearch(Object.entries(db).map(([id, s]) => [id, s.name]));
    group.append(skill.wrap, devButton('기술 학습', () => devSkill(kind, skill.select.value, 'learn'), !!battle), devButton('기술 학습 후 장착', () => devSkill(kind, skill.select.value, 'equip'), !!battle), devButton('장착 해제', () => devSkill(kind, skill.select.value, 'unequip'), !!battle), devButton('기술 잊기', () => devSkill(kind, skill.select.value, 'forget'), !!battle), devButton('이 분류의 모든 기술 학습', () => devAllSkills(kind), !!battle));
  }
  const group = developerSection(root, "특성 강제 추가 / 제거"),
    trait = devSearch(Object.entries(TRAITS).map(([id, t]) => [id, t.name]));
  group.append(trait.wrap, devButton("특성 강제 추가 / 잔여 인과 무시", () => devActorTrait(trait.select.value, true)), devButton('특성 제거', () => devActorTrait(trait.select.value, false)));
  group.append(paragraph("모든 기술 목록 표시 / 재능/무기 무시 / 칸 해제는 테스트 옵션 탭에서 켤 수 있습니다. 옵션을 끄면 원래 조건으로 돌아갑니다."));
}
function renderDevWorld(root) {
  const travel = developerSection(root, '원하는 지역 즉시 이동');
  const region = devSearch(Object.entries(REGIONS).map(([id, r]) => [id, r.name]), player.region),
    area = developerSelect(Object.entries(REGIONS[player.region].areas).map(([id, a]) => [id, a.name]), player.location);
  region.select.addEventListener('change', () => {
    area.replaceChildren();
    for (const [id, a] of Object.entries(REGIONS[region.select.value]?.areas || {})) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = a.name;
      area.append(option);
    }
  });
  travel.append(region.wrap, area, devButton("선택 시설 즉시 이동 / 전투 종료", () => developerTeleport(region.select.value, area.value)), devButton("모든 지역 / 시설을 실제 발견 기록에 추가", () => devDiscoverAll()), devButton('발견 기록을 현재 장소만 남기기', () => devDiscoverAll(false)), devButton('진행 중 이동 취소', () => {
    player.travel = null;
    return true;
  }));
  const time = developerSection(root, "시간 / 휴식 / 노화 실험"),
    hours = developerInput(1, -87600, 87600);
  devRow(time, '변경 시간', hours, devButton("정상 시간 진행 / 질병/노화 적용", () => devAdvance(Math.floor(Number(hours.value)), true), !!battle), devButton("시각만 변경 / 효과 미적용", () => devAdvance(Math.floor(Number(hours.value)), false), !!battle));
  time.append(paragraph("정상 진행은 실제 상태 / 노화 / 일일 회복을 처리합니다. 시각만 변경은 그 효과를 소급 적용하지 않습니다."));
  const guild = developerSection(root, "길드 / 의뢰 제어"),
    merit = developerInput(player.guild.merit || 0);
  guild.append(devButton('등록비 없이 길드 등록', () => devGuild('register'), !!battle));
  devRow(guild, '길드 실적', merit, devButton("실적 / 랭크 적용", () => devGuild('merit', Number(merit.value)), !!battle));
  guild.append(devButton('현재 지역 게시판 다시 추첨', () => devGuild('board'), !!battle), devButton('진행 의뢰 강제 완료', () => devGuild('complete'), !!battle), devButton('증표 보충', () => devGuild('proof'), !!battle), devButton('수락한 길드로 즉시 귀환', () => devGuild('return'), !!battle), devButton('진행 의뢰 취소', () => devGuild('cancel'), !!battle));
  const shop = developerSection(root, "상점 방문 / 재고 테스트"),
    shopId = developerSelect(Object.entries(SHOPS).map(([id, d]) => [id, d.name])),
    grade = developerSelect([['', '전투력 자동'], ...[1, 2, 3, 4, 5].map(n => [String(n), n + '급'])]);
  devRow(shop, "상점 / 등급", shopId, grade, devButton('상점 테스트 열기', () => {
    if (battle) return false;
    const tier = shopTier(shopId.value, grade.value ? Number(grade.value) : null);
    if (!tier) return false;
    developerEndEncounter();
    currentEvent = 'shop_' + shopId.value;
    if (!EVENTS[currentEvent]) return false;
    encounterShop = {
      id: shopId.value,
      cash: tier.cash,buybackLimit:tier.buybackLimit??20,soldCount:0,
      stock: reserveUniqueStock(generateShopStock(tier, shopId.value))
    };
    typeToken = '';
    return true;
  }, !!battle), devButton("현재 상점 재고 / 소지금 재추첨", () => {
    if (!encounterShop) return false;
    const tier = shopTier(encounterShop.id, grade.value ? Number(grade.value) : null);
    encounterShop.stock = reserveUniqueStock(generateShopStock(tier, encounterShop.id));
    encounterShop.cash = tier.cash;
    return true;
  }, !!battle));
  const goals = developerSection(root, "목표 / 이벤트 제어"),
    goal = developerSelect(Object.entries(GOALS).map(([id, d]) => [id, d.name]), player.goal);
  devRow(goals, '주목표', goal, devButton('주목표 변경', () => devGoals(goal.value, player.sideGoals)));
  for (const [id, g] of Object.entries(SIDE_GOALS)) goals.append(devButton((player.sideGoals.includes(id) ? "부목표 제거 / " : "부목표 추가 / ") + g.name, () => devGoals(player.goal, player.sideGoals.includes(id) ? player.sideGoals.filter(x => x !== id) : [...player.sideGoals, id])));
  const event = devSearch(Object.entries(EVENTS).map(([id, e]) => [id, e.title]));
  goals.append(event.wrap, devButton('선택 이벤트 강제 진입', () => {
    if (battle) return false;
    developer.forcing = true;
    try {
      return arrive(event.select.value);
    } finally {
      developer.forcing = false;
    }
  }, !!battle), devButton('선택 이벤트 허용 / 차단', () => {
    const id = event.select.value;
    if (developer.disabledEvents.includes(id)) developer.disabledEvents = developer.disabledEvents.filter(x => x !== id);else developer.disabledEvents.push(id);
    return true;
  }), devButton('이벤트 차단 전체 해제', () => {
    developer.disabledEvents = [];
    return true;
  }));
  goals.append(paragraph('차단 중: ' + (developer.disabledEvents.join(', ') || '없음')));
  const choice = developerSelect((EVENTS[currentEvent]?.choices || []).map((c, i) => [String(i), c.text])),
    outcome = developerSelect([['', '결과 무작위']]);
  const refreshOutcomes = () => {
    outcome.replaceChildren();
    const entries = [['', '결과 무작위'], ...(EVENTS[currentEvent]?.choices[Number(choice.value)]?.outcomes || []).map((o, i) => [String(i), `결과 ${i + 1} / ${o.resultText || o.nextEvent || '효과 적용'}`])];
    for (const [id, name] of entries) {
      const option = document.createElement('option');
      option.value = id;
      option.textContent = name;
      outcome.append(option);
    }
    outcome.value = '';
  };
  choice.addEventListener('change', refreshOutcomes);
  refreshOutcomes();
  devRow(goals, "현재 이벤트 선택 / 확률 분기", choice, outcome, devButton("조건 무시 선택 / 비용은 실제 소비", () => devChoose(Number(choice.value), outcome.value === '' ? null : Number(outcome.value)), !!battle || !!choiceResult || !EVENTS[currentEvent]?.choices.length));
  goals.append(devButton('선택 결과 문장 넘기기', devContinueChoice, !choiceResult || !!battle), devButton('현재 이벤트를 떠나 대기 장소로', () => {
    if (battle) return false;
    choiceResult = null;
    currentEvent = 'camp';
    typeToken = '';
    return true;
  }, !!battle));
  const definitions = document.createElement('details'),
    summary = document.createElement('summary'),
    pre = document.createElement('pre');
  summary.textContent = "선택 이벤트의 조건 / 효과 JSON";
  pre.textContent = JSON.stringify(EVENTS[event.select.value], null, 2);
  event.select.addEventListener('change', () => {
    pre.textContent = JSON.stringify(EVENTS[event.select.value], null, 2);
  });
  definitions.append(summary, pre);
  goals.append(definitions);
}
function renderDevCombat(root) {
  const start = developerSection(root, "적 지정 전투 / 추가 소환"),
    enemies = devSearch([...Object.entries(ENEMIES).filter(([id]) => id !== 'socialEncounter'), ...Object.entries(NAMED).map(([id, n]) => ['named:' + id, n])].map(([id, n]) => [id, n.name])),
    count = developerInput(1, 1, 50);
  start.append(enemies.wrap);
  devRow(start, '적 인원', count, devButton("새 전투 준비 / 현재 전투 종료", () => developerBattle(enemies.select.value, Math.floor(Number(count.value)))), devButton('현재 전투에 적 추가', () => devCombat('spawn', enemies.select.value, Math.floor(Number(count.value))), !battle));
  const controls = developerSection(root, "전투 단계 / 결과 제어");
  controls.append(paragraph(battle ? `${battle.round}턴 / ${battle.started ? '시작됨' : '준비 중'} / ${battle.waiting ? '아군 입력 대기' : '진행 대기'}` : '진행 중인 전투가 없습니다.'));
  for (const [action, label] of [['step', "한 단계 진행 / 아군 대기는 AP 보존"], ['round', '다음 턴 효과만 적용'], ['turn', '선택 아군의 차례로 전환'], ['victory', "강제 승리 / 실제 보상/전리품"], ['defeat', "강제 패배 / 사망 보상 판정"], ['cancel', "전투 취소 / 보상 없음"], ['log', '전투 로그 지우기']]) controls.append(devButton(label, () => devCombat(action), !battle));
  if (battle) controls.append(paragraph('최근 로그\n' + battle.log.slice(-12).join('\n')));
  root.append(paragraph('설정 화면에서는 자동 전투가 멈춥니다. 한 단계 진행은 실제 전투 처리 함수를 사용하며 아군 입력 대기 상태에서는 대기 처리 후 진행합니다.'));
}
function renderDevCheats(root) {
  const group = developerSection(root, '개발자 모드에서만 적용되는 테스트 옵션');
  for (const [key, label] of Object.entries(DEV_CHEATS)) group.append(button(`${devFlag(key) ? '켜짐' : '꺼짐'} / ${label}`, () => devAct(label, () => devSetCheat(key, !devFlag(key)))));
  group.append(devButton("안전 실험 프리셋 / 무적/자원/피로/칸", () => {
    for (const key of ['god', 'freeSkills', 'noFatigue', 'loadout', 'fastText', 'showPower']) developer.cheats[key] = true;
    return true;
  }), devButton('테스트 옵션 모두 끄기', () => {
    developer.cheats = {};
    return true;
  }));
  group.append(button(`${developer.showHidden ? '켜짐' : '꺼짐'} / 숨겨진 선택지 표시`, () => devAct('숨겨진 선택지 표시', () => {
    developer.showHidden = !developer.showHidden;
    return true;
  })), button(`${developer.freezeRandom ? '켜짐' : '꺼짐'} / 무작위 이벤트 정지`, () => devAct('무작위 이벤트 정지', () => {
    developer.freezeRandom = !developer.freezeRandom;
    return true;
  })));
  group.append(paragraph("옵션은 개발자 모드를 끄면 즉시 비활성화됩니다. 모드를 켜도 직접 바꾼 스탯 / 물품 / 파티는 자동 원상복구되지 않습니다. 정확한 재현에는 백업을 사용하세요."));
}
function renderDevBackup(root) {
  const group = developerSection(root, "테스트 백업 / 복원");
  group.append(paragraph("캐릭터 / 동료 / 네임드 / 가방 / 길드 / 이동 / 전투 / 전리품을 보관합니다. 다음 생 잔여 인과와 사망 지급 기록, 치트 옵션은 덮어쓰지 않습니다. 일반 저장 기능과 별개의 개발자 도구입니다."));
  for (const slot of [1, 2, 3]) {
    let description = '비어 있음';
    try {
      const saved = localStorage.getItem('eldria-dev-backup-' + slot);
      if (saved) {
        const data = devParseSnapshot(saved);
        description = `${data.player.name} / ${data.savedAt || ''}`;
      }
    } catch {
      description = '손상된 백업';
    }
    devRow(group, '슬롯 ' + slot + " / " + description, devButton('슬롯 저장', () => devSaveSlot(slot), !hasRun), devButton('슬롯 복원', () => devLoadSlot(slot)));
  }
  group.append(devButton('테스트 백업 JSON 내보내기', devExport, !hasRun));
  const file = document.createElement('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.setAttribute('aria-label', '테스트 백업 JSON 가져오기');
  file.addEventListener('change', async () => {
    try {
      const f = file.files?.[0];
      if (!f) return;
      if (f.size > 2e6) throw Error('2MB 이하만 가져올 수 있습니다.');
      const data = devParseSnapshot(await f.text());
      devAct('JSON 테스트 백업 복원', () => devRestore(data));
    } catch (error) {
      devMessage = error.message;
      renderSettings();
    }
  });
  group.append(file);
  const diagnostics = developerSection(root, "진단 / 조작 기록");
  const report = {
    currentEvent,
    region: player.region,
    location: player.location,
    travel: player.travel,
    guild: player.guild,
    party: player.allies,
    named: player.namedState,
    battle: battle ? {
      round: battle.round,
      active: battle.activeId,
      actors: battle.actors.map(a => ({
        id: a.id,
        name: actorName(a),
        hp: a.current.hp,
        ap: a.ap,
        statuses: a.statuses
      }))
    } : null,
    bag: inventoryCount() + '/' + limits().inventory,
    cheats: developer.cheats
  };
  const details = document.createElement('details'),
    summary = document.createElement('summary'),
    pre = document.createElement('pre');
  summary.textContent = '현재 상태 JSON 보기';
  pre.textContent = JSON.stringify(report, null, 2);
  details.append(summary, pre);
  diagnostics.append(details, paragraph(devHistory.join('\n') || '아직 조작 기록이 없습니다.'));
}
function devProtectVitals() {
  if (!devFlag('god') || !hasRun || player.dead) return;
  for (const a of battle?.actors.filter(a => a.side === 'ally') || [player]) {
    if (!a.body || a.namedId && namedDead(a.namedId)) continue;
    for (const id of vitalParts(a)) if (a.body.parts[id]?.hp <= 0) a.body.parts[id].hp = a.body.parts[id].max;
    a.body.fatal = false;
  }
}
function devUnequipAll(target = devTarget) {
  if (!developerReady() || battle) return false;
  const a = devActor(target);
  if (!a) return false;
  const equipment = a.player || a === player ? player.equipped : a.equipped,
    bag = a.player || a === player ? player.inventory : a.inventory;
  for (const id of equipment) bag[id] = (bag[id] || 0) + 1;
  equipment.splice(0);
  if (a.player || a === player) {
    player.accessorySlots = {};
    developerSyncBody();
    reconcileSkills();
  } else reconcileCompanionSkills(a);
  devPersist(a, target);
  return true;
}
function devChoose(index, outcome = null) {
  if (!developerReady() || battle || choiceResult) return false;
  const c = EVENTS[currentEvent]?.choices[index];
  if (!c || !canPay(c.effects)) return false;
  if (outcome !== null && (!Number.isInteger(outcome) || !c.outcomes?.[outcome] || !canPay(mergeChoiceEffects(c.effects, c.outcomes[outcome].effects)))) return false;
  developer.forceChoice = true;
  developer.forcedOutcome = outcome;
  try {
    choose(index);
    return true;
  } finally {
    developer.forceChoice = false;
    developer.forcedOutcome = null;
  }
}
function devContinueChoice() {
  if (!developerReady() || battle || !choiceResult) return false;
  return continueEventChoice();
}

function renderDevChefCustomers(root){
 for(const [key,site] of Object.entries(chefState().sites)){
  const group=developerSection(root,key+" / 단골 "+site.regulars.length);
  for(const c of site.customers){group.append(paragraph(c.id+" / "+npcDisplayName(c.person,'손님')+" / 예산 "+c.budget+'동화'));for(const [name,values] of Object.entries(c.traits))group.append(paragraph(name+" / "+values.join(', ')));if(c.avoid)group.append(paragraph("기피 재료 / "+GOODS[c.avoid]?.name));if(c.allergy)group.append(paragraph("알레르기 / "+GOODS[c.allergy]?.name));}
 }
}
