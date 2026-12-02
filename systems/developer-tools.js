'use strict';

// 테스트 전용 조작은 개발자 모드에서만 작동하며 실제 콘텐츠 파일은 변경하지 않습니다.
function developerReady() {
  return developer.enabled && hasRun && !player.dead;
}
function developerSyncBody() {
  const prior = copy(player.body);
  createBody(player, getStats().hp, [...missingParts()]);
  for (const [id, part] of Object.entries(player.body.parts)) if (prior?.parts[id]) part.hp = Math.min(part.max, prior.parts[id].hp);
  const hero = battle?.actors.find(a => a.player);
  if (hero) {
    hero.body = player.body;
    hero.traits = player.traits;
    hero.states = player.states;
    hero.missing = player.missing;
    hero.statuses = hero.statuses.filter(s => !(s.id === 'pain' && s.permanent));
    const pain = flagValue(hero, 'permanentPain', 0);
    if (pain && !hasFlag(hero, 'painImmune')) hero.statuses.push({
      id: 'pain',
      stacks: pain,
      turns: 999999,
      permanent: true,
      addedRound: battle.round
    });
  }
  clampResources();
}
function developerSetStat(key, value) {
  if (!developerReady() || !(key in BASE_STATS) || !Number.isFinite(value)) return false;
  player.stats[key] = Math.max(0,value);
  developerSyncBody();
  checkDeath('개발자 설정으로 생존 능력치가 0이 되었습니다.');
  return true;
}
function developerSetIdentity(patch) {
  if (!developerReady()) return false;
  const oldDraft = {
    ...newDraft(),
    ...player.appearance,
    traits: [...player.traits]
  };
  const next = {
    ...oldDraft,
    ...patch
  };
  if (!next.races?.length || next.races.some(id => !RACES[id]) || next.traits.some(id => !TRAITS[id])) return false;
  const before = creationBaseStats(oldDraft),
    after = creationBaseStats(next),
    info = raceInfo(next);
  for (const key of Object.keys(BASE_STATS)) player.stats[key] += (after[key] || 0) - (before[key] || 0);
  const previousCongenital = new Set(chosenCongenital(oldDraft));
  player.congenitalMissing = [...new Set([...(player.congenitalMissing || []).filter(part => !previousCongenital.has(part)), ...chosenCongenital(next)])];
  player.traits = [...next.traits];
  player.appearance = copy(next);
  player.raceName = info.name;
  player.lifespan = info.life*(player.traits.includes('longevity')?1.5:1);player.lifespanRules=1;
  player.raceBonus = info.stats;
  player.appearance.height = clamp(player.appearance.height || info.min, info.min, info.max);
  player.knownArts = [...new Set([...player.knownArts, ...(info.racialArts || [])])];
  reconcileSizeEquipment();
  if (patch.job && JOBS[patch.job]) forceJob(patch.job);
  const oldMissing = new Set(chosenMissing(oldDraft));
  for (const part of [...new Set([...chosenMissing(next), ...chosenCongenital(next)])]) if (!oldMissing.has(part) && player.body.parts[part]) damagePart(player, part, player.body.parts[part].hp);
  developerSyncBody();
  reconcileSkills();
  checkDeath('개발자 특성 변경으로 생존 능력치를 잃었습니다.');
  return true;
}
function developerChangeStatus(kind, id, remove = false, stacks = 1, turns = 3, part = 'torso', extra = {}) {
  if (!developerReady()) return false;
  if (kind === 'world' && WORLD_STATUSES[id]) {
    if (remove) {
      if (id==='wanted' || id==='bounty') clearLocalWarrant(id);
      player.states = player.states.filter(s => s !== id);
      delete player.worldStatusStacks[id];
      delete player.worldStatusHours[id];
      if (id === 'disease') player.diseaseStacks = 0;
    } else gainWorldState(id, stacks);
    const hero = battle?.actors.find(a => a.player);
    if (hero) hero.states = player.states;
  } else if (kind === 'battle' && BATTLE_STATUSES[id] && battle) {
    const hero = battle.actors.find(a => a.player);
    if (remove) hero.statuses = hero.statuses.filter(s => s.id !== id);else addStatus(hero, {
      ...extra,
      id,
      stacks,
      turns,
      part,
      chance: 1
    });
  } else return false;
  clampResources();
  checkDeath('개발자 상태 변경으로 생존 능력치를 잃었습니다.');
  return true;
}
function developerEndEncounter() {
  const previousAllies = battle?.actors.filter(a => a.side === 'ally' && !a.player) || null;
  if (battle) rememberNamed(battle.actors);
  if (battle) for (const [i, a] of battle.actors.filter(a => a.side === 'ally' && !a.player).entries()) if (player.allies[i]) saveCompanion(i, a);
  if (combatTimer !== null) clearTimeout(combatTimer);
  combatTimer = null;
  battle = null;
  pendingLoot = [];
  choiceResult = null;
  encounterShop = null;
  player.travel = null;
  typeToken = '';
  if (previousAllies) {
    const recovered = finishCompanions(previousAllies);
    for (const id of recovered) addGood(id);
  }
}
function developerTeleport(region, area = 'gate') {
  if (!developerReady() || !REGIONS[region]) return false;
  const resolved = resolveAreaId(region, area);
  if (!resolved) return false;
  developerEndEncounter();
  const country=jurisdiction();
  movePlayerToRegion(region);
  player.prison=null;player.arena=null;player.gateEntry=null;
  syncLocalWarrants(country);
  player.location = resolved;
  mapContinent = REGIONS[region].continent;
  if (!player.visited.includes(region)) player.visited.push(region);
  if (!player.openContinents.includes(mapContinent)) player.openContinents.push(mapContinent);
  markService(resolved);
  currentEvent = 'camp';
  developer.forcing = true;
  try {
    enterFacility(resolved);
  } finally {
    developer.forcing = false;
  }
  return true;
}
function developerBattle(enemy, count = 1) {
  if (!developerReady() || !ENEMIES[enemy] || !Number.isInteger(count) || count < 1 || count > 50) return false;
  developerEndEncounter();
  startBattle(Array(enemy.startsWith('named:') ? 1 : count).fill(enemy), {
    notice: `개발자 도구로 ${ENEMIES[enemy].name} ${count}명과의 전투를 준비했습니다.`
  });
  return !!battle;
}
function developerSelect(options, selected) {
  const select = document.createElement('select');
  for (const [id, name] of options) {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = name;
    select.append(option);
  }
  select.value = selected ?? options[0]?.[0] ?? '';
  return select;
}
function developerInput(value, min = 0, max = null) {
  const input = document.createElement('input');
  input.type = 'number';
  input.step = 'any';
  input.min = min;
  if (max !== null) input.max = max;
  input.value = value;
  return input;
}
function developerSection(root, title) {
  const section = document.createElement('section');
  section.className = 'developer-section';
  const h = document.createElement('h3');
  h.textContent = title;
  section.append(h);
  root.append(section);
  return section;
}
// 개발자 패널 화면은 developer-console.js에서 분류별로 구성합니다.
function renderDeveloperCharacter(root) {
  renderDeveloperConsole(root);
}
