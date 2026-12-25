"use strict";

// systems/character.js: 관련 기능을 한 곳에 모아 관리합니다.
function traitOn(id) {
  return (player.traits || []).includes(id);
}
function flagValue(actor, key, fallback = 0) {
  const ids = actor?.player ? player.traits : actor?.traits || [];
  const disabled=spellState(actor,'존재 소거')?.passive;
  let values = ids?.filter(id=>id!==disabled).map(id => TRAITS[id]?.flags?.[key]).filter(v => v !== undefined) || [];
  const racial = actorRaceInfo(actor).flags?.[key];
  if (racial !== undefined && !Array.isArray(racial)) values.push(racial);
  if (!values.length) return fallback;
  if (typeof values[0] === "boolean") return values.some(Boolean);
  return values.reduce((a, b) => a * b, 1);
}
function hasFlag(actor, key) {
  return !!flagValue(actor, key, false);
}
function playerFlag(key, fallback = 0) {
  return flagValue({
    player: true
  }, key, fallback);
}
function gainAmount(n, traits = player.traits || []) {
  if (n <= 0) return n;
  const multiplier = traits.reduce((m, id) => m * (TRAITS[id]?.flags.gainMultiplier ?? 1), 1);
  return Math.ceil(n * multiplier);
}
// 머리색(hair)과 머리스타일(hairStyle), 눈색(eyes)과 동공(pupil)은 독립적인 외형 값입니다.
function appearanceChoices(key) {
  const values = CONTENT_DATA.settings.appearanceOptions?.[key];
  return Array.isArray(values) && values.length ? values : key === 'skinColors' ? [...COLORS,'살구색','밝은 살구색'] : key === 'hairStyles' ? ['단발'] : ['원'];
}
function defaultAppearanceValue(key, preferred) {
  const values = appearanceChoices(key);
  return values.includes(preferred) ? preferred : values[0];
}
function normalizeAppearance(appearance = {}) {
  return {
    ...appearance,
    customPortrait: validCustomPortrait(appearance.customPortrait)?appearance.customPortrait:undefined,
    hairStyle: appearanceChoices('hairStyles').includes(appearance.hairStyle) ? appearance.hairStyle : defaultAppearanceValue('hairStyles', '단발'),
    pupil: appearanceChoices('pupils').includes(appearance.pupil) ? appearance.pupil : defaultAppearanceValue('pupils', '원'),
    eyeShape: Object.hasOwn(FaceRig.eyes,appearance.eyeShape)?appearance.eyeShape:'표준'
  };
}
const HANDEDNESS_OPTIONS = ['rightHanded', 'leftHanded', 'ambidextrous'];
function newDraft() {
  return {
    name: '여행자',startingAge:18,startingRegion:null,startItems:{},
    gender: "여성",
    hair: "검정",
    hairStyle: defaultAppearanceValue('hairStyles', '단발'),
    pupil: defaultAppearanceValue('pupils', '원'),
    eyes: "갈색",
    eyeShape: "표준",
    skin: "살구색",
    races: [],
    beast: "고양이",
    subrace: null,
    subraces: {},
    hybridMode: false,
    background: 'common',
    undead: "좀비",
    height: 170,
    traits: [],
    handedness: 'rightHanded',
    orientation:'opposite',
    goal: "hero",
    sideGoals: ["firstBlood"]
  };
}
function draftCost(d = draft) {
  return appearancePointCost(d) + raceInfo(d).cost + (TRAITS[d.handedness]?.cost || 0) + d.traits.reduce((n, id) => n + TRAITS[id].cost, 0) + (CONTENT_DATA.tables.backgrounds?.[d.background]?.cost || 0)-startingAgeBonus(d)+startingItemCost(d);
}
function creationBaseStats(d = draft) {
  const stats = {
    ...BASE_STATS
  };
  const bonuses = [CONTENT_DATA.tables.backgrounds?.[d.background]?.stats || {}, raceInfo(d).stats, ...d.traits.map(id => TRAITS[id].stats)];
  for (const bonus of bonuses) for (const [k, v] of Object.entries(bonus)) stats[k] = (stats[k] || 0) + gainAmount(v, d.traits);
  return lockTraitStats(stats, {traits:d.traits});
}
function draftStats(d = draft) {
  const s = creationBaseStats(d);
  return lockTraitStats(applyPhaseStats(applyMissing(s, new Set(chosenMissing(d))), {traits:d.traits}), {traits:d.traits});
}
function bodyTraitBlocked(id, selected = draft.traits) {
  const [kind, part] = id.split('_');
  if (kind === 'weakPart') return missingParts({missing:chosenMissing({traits:selected})}).has(part);
  if (kind !== 'missing' && kind !== 'congenital') return false;
  const lost = missingParts({missing:[part]});
  return [...VITAL_BODY_PARTS,...selected.filter(key=>key.startsWith('weakPart_')).map(key=>key.slice(9))].some(key=>lost.has(key));
}
function traitConflict(id) {
  const t = TRAITS[id];
  return bodyTraitBlocked(id) || draft.traits.some(x => t.excludes.includes(x) || TRAITS[x].excludes.includes(id) || t.requires.some(parent => TRAITS[parent].excludes.includes(x)));
}
function toggleTrait(id) {
  if (HANDEDNESS_OPTIONS.includes(id)) return;
  if (draft.traits.includes(id)) {
    const remove = new Set([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const [x, t] of Object.entries(TRAITS)) if (!remove.has(x) && t.requires.some(p => remove.has(p))) {
        remove.add(x);
        changed = true;
      }
    }
    draft.traits = draft.traits.filter(x => !remove.has(x));
  } else {
    if (traitConflict(id) || !TRAITS[id].requires.every(x => draft.traits.includes(x))) return;
    draft.traits.push(id);
  }
  renderCreator();
}
function chosenMissing(d) {
  return d.traits.map(id => TRAITS[id]?.flags?.missingPart).filter(Boolean);
}
// 출신 배경은 한 단계만 적용합니다. 상위 단계의 requires는 표시 순서이며 비용 합산이 아닙니다.
function backgroundLineage(id) {
  const ids = [],
    seen = new Set(),
    db = CONTENT_DATA.tables.backgrounds || {};
  while (db[id] && !seen.has(id)) {
    ids.push(id);
    seen.add(id);
    id = db[id].requires;
  }
  return ids;
}
function backgroundVisible(id, d = draft) {
  const b = CONTENT_DATA.tables.backgrounds[id];
  return !b.requires || backgroundLineage(d.background).includes(b.requires);
}
function chosenCongenital(d) {
  const parts = d.traits.map(id => TRAITS[id]?.flags?.congenitalPart).filter(Boolean);
  for (const side of ['left', 'right']) {
    if(parts.includes(side+'Shoulder'))parts.push(side+'Arm');
    if (parts.includes(side + 'Arm')) parts.push(side + 'Hand');
    if (parts.includes(side + 'Leg')) parts.push(side + 'Foot');
  }
  return [...new Set(parts)];
}
function commitCharacter() {
  if(!validStartingAge(draft)||!validStartingPossessions(draft))return;
  if (!draft?.races?.length || libraryScene===LIBRARY_NAME_SCENE || libraryScene===0 || LIBRARY_SCENES[libraryScene] || !draft || !HANDEDNESS_OPTIONS.includes(draft.handedness) || !Object.hasOwn(ORIENTATIONS,draft.orientation) || draft.hybridMode && draft.races.length < 2 || hasRun && !player.dead || meta.bank < draftCost() || DEATH_STATS.some(k => draftStats()[k] <= 0)) return;
  const info = raceInfo(draft),
    stats = creationBaseStats(draft),
    missing = chosenMissing(draft);
  meta.bank = 0;
  const saved = saveMeta();
  // 사용자 데이터 정의는 변경하지 않고, 현재 실행 상태만 새 생으로 교체합니다.
  installCraftedMagic({});
  delete player.gold;
  Object.assign(player, createPlayerState(), {
    stats,
    current: {
      hp: stats.hp,
      sp: stats.sp,
      sanity: stats.sanity,
      mp: stats.mp
    },
    traits: [...draft.traits.filter(id => !HANDEDNESS_OPTIONS.includes(id)), draft.handedness],
    knownArts: [...new Set(['basic', 'guard','bodyRush','kick', ...(info.racialArts || [])])],
    raceName: info.name,
    lifespan: lifespanForDraft(draft),lifespanRules:1,startingAge:draft.startingAge??18,
    raceBonus: info.stats,
    resist: {},
    appearance: normalizeAppearance(copy(draft)),
    orientation:draft.orientation,
    goal: draft.goal,
    sideGoals: [...draft.sideGoals],
    missing,
    congenitalMissing: chosenCongenital(draft),
    background: draft.background || 'common',
    social: CONTENT_DATA.tables.backgrounds?.[draft.background]?.social || 'commoner',
    gold: CONTENT_DATA.tables.backgrounds?.[draft.background]?.gold || 0,
    name: (draft.name || '여행자').trim().slice(0, 20) || '여행자',
    runId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    player: true
  });
  movePlayerToRegion(startingRegion(draft));
  resetResidenceTraits();
  player.languages={native:localLanguage(),read:{west:[],east:[],central:[]}};
  player.visited = [player.region];
  player.openContinents = [REGIONS[player.region].continent];
  player.location = resolveAreaId(player.region, 'gate') || 'gate';
  createBody(player, getStats().hp, missing);
  for(const part of missingParts(player))rememberRegrowth(player,part);
  hasRun = true;
  itemChanges = [];
  currentEvent = CONTENT_DATA.settings.startEvent;
  battle = null;
  encounterShop = null;
  worldNotes = [];
  typeToken = '';
  pendingLoot = [];
  lootOrigin = null;
  choiceResult = null;
  itemTargetIndex = null;
  itemTargetChosen = false;
  encounterRace = '인간';
  mapContinent = REGIONS[player.region].continent;
  installStartingPossessions();
  bindPhysicalMoney();
  arrive(CONTENT_DATA.settings.startEvent);
  $('creator-screen').hidden = true;
  showGame();
  render();
  if (!saved) notify("저장 차단 / 다음 생 잔여 인과 보존 불가.");
}
function age() {
  return (player.startingAge??18) + Math.floor(player.elapsedHours / HOURS_PER_YEAR);
}
function agingRule() {
  const ratio = age() / player.lifespan;
  return ratio > 1 ? {
    tier: 4,
    days: 1,
    loss: 1
  } : ratio > .9 ? {
    tier: 3,
    days: 5,
    loss: 2
  } : ratio > .6 ? {
    tier: 2,
    days: 50,
    loss: 1
  } : ratio > .3 ? {
    tier: 1,
    days: 100,
    loss: 1
  } : {
    tier: 0,
    days: Infinity,
    loss: 0
  };
}
function updateGoals() {
  if (!hasRun || player.dead) return;
  if (goalMet(GOALS[player.goal]) && !player.completedGoals.includes(player.goal)) player.completedGoals.push(player.goal);
  for (const id of player.sideGoals) if (goalMet(SIDE_GOALS[id]) && !player.completedSides.includes(id)) player.completedSides.push(id);
}
function processDay() {
  if (devFlag('freezeAging') || playerFlag('noAgingLoss', false)) return;
  const r = agingRule();
  if (r.tier !== player.agingTier) {
    player.agingTier = r.tier;
    player.agingCounter = 0;
  }
  if (!r.tier) return;
  if (++player.agingCounter < r.days) return;
  player.agingCounter = 0;
  for (const k of Object.keys(STAT_DEFS)) {
    if (playerFlag("ageMuscle", false) && ["str", "agi"].includes(k) || playerFlag("ageBeauty", false) && k === "cha") continue;
    const loss = r.loss * (k === "cha" ? playerFlag("ageChaMultiplier", 1) : 1);
    player.stats[k] -= loss;
    if(DEATH_STATS.includes(k)&&player.stats[k]<=0){player.ageDepletedStats||=[];if(!player.ageDepletedStats.includes(k))player.ageDepletedStats.push(k);}
  }
  worldNotes.push(`노화: 모든 능력치 -${r.loss} (보호 특성 적용)`);
  checkDeath("노화로 생존 능력치를 잃었습니다.");
}
function getStats(skipPhase = false) {
  const stats = {
    ...player.stats
  };
  if (player.importantItems.towerManaReservoir) stats.mp+=8000;
  for (const [key, value] of Object.entries(JOBS[player.job]?.bonuses||{})) stats[key] = (stats[key] || 0) + gainAmount(value);
  const actor = battle?.actors.find(x => x.player);
  for (const id of equippedItems(heroBody())) {
    const item = GOODS[id];
    if (!equipmentFits(heroBody(), id) || item.slots.some(slot => slotBlocked(slot, actor))) continue;
    for (const [key, value] of Object.entries(item.bonuses || {})) if (key !== 'def' || item.category?.startsWith('보석 장신구')) stats[key] = (stats[key] || 0) + gainAmount(value);
  }
  for (const [k,v] of Object.entries(player.sleepStatBonus || {})) stats[k] = (stats[k] || 0) + v;
  applyWorldStatusStats(stats, player);
  applyMissing(stats, missingParts(), true, null, player);
  graftBonuses(stats);
  if (devFlag('god')) for (const key of DEATH_STATS) stats[key] = Math.max(1, stats[key]);
  const cap=growthCap();
  if (cap>0 && Number.isFinite(cap)) for (const k of Object.keys(STAT_DEFS)) if(k!=='up') stats[k]=Math.min(cap,stats[k]);
  if (traitOn('smoker') && player.smoking.day!==timeInfo().day) for(const k of Object.keys(STAT_DEFS)) if(k!=='up') stats[k]*=.9;
  stats.up = Math.max(0,stats.up);
  applyNutritionStats(stats);
  applyThermalStats(stats,player);
  return survivalStatFloor(lockTraitStats(applySoulDebt(skipPhase ? stats : applyPhaseStats(stats, {player:true}),player), {player:true}),player);
}
function effective(actor) {
  const s = actor.player ? getStats(true) : applyMissing(actorEquippedStats(actor), missingParts(actor), false, actor.equipped,actor);
  for (const st of actor.statuses || []) if (st.id === "stat" && st.key in s) s[st.key] += st.amount * st.stacks;
  applyBattleStatusStats(s, actor);
  spellAlterEquipment(actor,s);
  s.hp+=spellState(actor,'생명 증폭')?.amplification||0;
  if(battle&&battle.spellLedger?.[actor.id]?.suppressAttack>battle.round)for(const st of actor.statuses||[])if(st.id==='stat'&&['str','magicPower'].includes(st.key)&&st.amount>0)s[st.key]-=st.amount*st.stacks;
  for (const k of Object.keys(STAT_DEFS)) s[k] = Math.max(0, s[k] || 0);
  applyDrugStats(s,actor);
  if(!actor.player)applyThermalStats(s,actor);
  if (actor.psycheScale) for (const k of Object.keys(STAT_DEFS)) if(k!=='up') s[k]*=actor.psycheScale;
  if (actor.namedId==='sabra' && battle) {
    const scale=sabraScale(actor);
    for(const key of Object.keys(STAT_DEFS)) if(key!=='up') s[key]*=scale;
  }
  if (isZakd(actor) || devFlag('god') && devPartyActor(actor)) for (const key of DEATH_STATS) s[key] = Math.max(1, s[key]);
  return survivalStatFloor(lockTraitStats(actor.player ? applyPhaseStats(s, actor) : applySoulDebt(applyPhaseStats(s, actor),actor), actor),actor);
}
function combatPower(s = getStats(), actor = null) {
  if (arguments.length === 0) actor = heroBody();
  return ItemSpecRules.combatPower(s, equipmentDefenseScore(actor));
}
const STAT_POINTS_PER_LEVEL=3;
function gainExperience(actor, amount) {
  if(actor===player)return grantCareerXP('adventure',amount);
  const before=levelForXP(actor.xp||0,1);actor.xp=Math.min(levelTotal(LEVEL_CAP,1),(actor.xp||0)+Math.max(0,amount));const levels=levelForXP(actor.xp,1)-before;actor.statPoints+=levels*3;return levels;
}
function raiseStat(k) {
  if (battle || player.dead || !STAT_DEFS[k] || player.statPoints <= 0) return;
  if (growthCap()===0 || k!=='up' && player.stats[k]>=growthCap()) return;
  player.stats[k] += growthAmount(k, STAT_DEFS[k].step);
  player.statPoints--;
  render();
}
function checkDeath(reason = "생존 능력치가 0이 되었습니다.") {
  if (devFlag('god') && !developer.forceDeath) return false;
  if (player.body && enforceVitalBody(player) && !player.dead) {
    die(reason);
    return true;
  }
  if (!hasRun || player.dead) return player.dead;
  const actor = battle?.actors.find(a => a.player);
  const s = actor ? effective(actor) : getStats();
  if (player.current.hp > 0 && DEATH_STATS.every(k => s[k] > 0)) return false;
  die(reason);
  return true;
}
function die(reason) {
  if (devFlag('god') && !developer.forceDeath) return;
  if (player.dead) return;
  updateGoals();
  const encounter=battle;
  if (encounter?.drugs?.meth && !encounter.drugsSettled) {
    player.stats.wis=Math.max(0,player.stats.wis-Math.max(1,Math.ceil(player.stats.wis*.05)));
    encounter.drugsSettled=true;
  }
  const actor = battle?.actors.find(a => a.player);
  const power = combatPower(actor ? effective(actor) : getStats());
  player.dead = true;
  reason=detailedDeath(reason);player.deathReason = reason;
  player.deathPower = power;
  const reward = power + (player.completedGoals.includes(player.goal) ? 300 : 0) + player.completedSides.length * 100;
  player.deathReward = reward;
  if (!meta.awarded.includes(player.runId)) {
    meta.bank = Math.max(100,reward);
    meta.lastReward = reward;
    meta.lastRunFame = clamp(player.fame,-1000,1000);
    meta.pointsRule = 3;
    meta.runs++;
    const killer=battle?.lethalAttacker || battle?.lastHostileHit;
    meta.lastDeath=reason.startsWith("노화") ? {kind:"age",reason} : killer ? {kind:"enemy",name:killer,reason} : {kind:"other",reason};
    meta.lastDeath.fame=meta.lastRunFame;
    meta.awarded.push(player.runId);
    saveMeta();
  }
  battle = null;
  encounterShop = null;
  stopTypewriter();
  notify(`사망 / 획득 인과 ${reward} / 다음 생 잔여 인과 ${meta.bank}`);
}
function hasElementTalent(actor, element) {
  if (devFlag('requirements') && devPartyActor(actor)) return true;
  return element === 'none' || !!element && magicRoots(element).every(el=>magicTraits(actor).includes('element_'+el));
}
function prostheticAllowed(part) {
  const miss = missingParts();
  const side = part.startsWith('left') ? 'left' : 'right';
  if(part.endsWith('Arm')&&miss.has(part.replace('Arm','Shoulder')))return false;
  return miss.has(part) && miss.has(side + (part.endsWith('Arm') ? 'Hand' : 'Foot'));
}

// 극단 특성: 고정값은 모든 일시 증감과 장비 계산 뒤에 적용합니다.
function lockTraitStats(stats, actor) {
  if (hasFlag(actor, 'fixedHp')) stats.hp = 1;
  if (hasFlag(actor, 'fixedDef')) stats.def = 1;
  return stats;
}
function growthAmount(key, amount) {
  if (amount>0 && key!=='up') amount=Math.max(0,Math.min(amount,growthCap()-(player.stats[key]||0)));
  if (amount <= 0 || !playerFlag('growthQuarter', false)) return amount<=0 ? amount : Math.min(gainAmount(amount),growthCap()-(player.stats[key]||0));
  player.growthRemainders ||= {};
  const total = (player.growthRemainders[key] || 0) + amount * .25;
  const whole = Math.floor(total);
  player.growthRemainders[key] = total - whole;
  return whole;
}
function emptySaintActive(actor) {
  const owner = actor.player || actor === player ? player : actor;
  return hasFlag(actor, 'emptySaint') && !(owner.equipped || []).length && !Object.values(owner.inventory || {}).some(n => n > 0);
}
function extremeAttackMultiplier(actor, kind, skill, torsoHpLoss=0) {
  let value = 1;
  if (emptySaintActive(actor) && kind === 'art' && !(equippedItems(actor) || []).length) value *= 2;
  const low = threshold => ['head','torso'].every(id => { const p=actor.body?.parts[id];const hp=p?.hp-(id==='torso' ? torsoHpLoss : 0);return p && hp>0 && hp<=p.max*threshold; });
  if(hasFlag(actor,'thirdPhase') && low(.1)) value*=5;
  else if(hasFlag(actor,'deathThreshold') && low(.25)) value*=3;
  return value;
}
function canFundSkill(actor, kind, cost) {
  if (kind !== 'magic') return actor.current.sp >= cost||!!(spellState(actor,'한계 극복')&&!spellState(actor,'한계 극복').count);
  const deficit = Math.max(0, cost - actor.current.mp);
  return deficit === 0 || hasFlag(actor, 'bloodCasting') && actor.body?.parts.torso.hp > deficit;
}
function payExtremeSkill(actor, kind, cost) {
  if (kind !== 'magic') {
   const limit=spellState(actor,'한계 극복');
   if(limit&&cost>actor.current.sp){limit.count=cost;actor.current.sp=0;}else actor.current.sp-=cost;
   return;
  }
  const deficit = Math.max(0, cost - actor.current.mp);
  actor.current.mp = Math.max(0, actor.current.mp - cost);
  if (deficit > 0) {
    damagePart(actor, 'torso', deficit, true);
    addStatus(actor, {id:'bleeding',part:'torso',stacks:1,turns:3});
  }
}
function rerollSleepIdentity() {
  if (!playerFlag('sleepIdentity', false)) { player.sleepStatBonus = {}; return; }
  player.sleepStatBonus = {};
  const base = getStats(), pairs = [];
  for (const plus of Object.keys(STAT_DEFS)) for (const minus of Object.keys(STAT_DEFS)) {
    if (plus === minus) continue;
    const n = ['hp','sp','mp'].includes(minus) ? 30 : 3;
    if (base[minus] - n > 0) pairs.push([plus,minus]);
  }
  if (!pairs.length) return;
  const [plus,minus] = pairs[Math.floor(Math.random() * pairs.length)];
  player.sleepStatBonus = {[plus]: ['hp','sp','mp'].includes(plus) ? 30 : 3, [minus]: ['hp','sp','mp'].includes(minus) ? -30 : -3};
  syncHeroBody();
  worldNotes.push('잠들면 다른 사람: ' + Object.entries(player.sleepStatBonus).map(([k,v]) => STAT_DEFS[k].label + ' ' + (v>0?'+':'') + v).join(" / "));
}

// Final stat multiplier is selected from the highest phase; it never compounds.
function applyPhaseStats(stats, actor) {
 const ratio=hasFlag(actor,'thirdPhase') ? .8 : hasFlag(actor,'deathThreshold') ? .9 : 1;
 if(ratio!==1)for(const key of Object.keys(STAT_DEFS))stats[key]=Math.round(stats[key]*ratio*100)/100;
 return stats;
}

function phaseHealingAllowed(actor) {return magicTraits(actor).includes('element_light') || ['stein','rey'].includes(actor?.namedId) || hasFlag(actor,'deathThreshold') || hasFlag(actor,'thirdPhase') || !!jobFlags(actor).healingMagic;}

function survivalStatFloor(stats,actor){if(actor===player||actor?.player)for(const key of DEATH_STATS){if((player.ageDepletedStats||[]).includes(key)&&player.stats[key]<=0)stats[key]=Math.min(0,stats[key]);else stats[key]=Math.max(1,stats[key]);}else for(const key of DEATH_STATS)if(actor?.stats?.[key]>0)stats[key]=Math.max(1,stats[key]);return stats;}

function startingAgeBonus(d=draft){const c=CONTENT_DATA.settings.startingAge;return Math.max(0,Math.ceil(((d.startingAge??18)-c.freeThrough)/c.yearsPerBonus));}
function validStartingAge(d=draft){const n=d?.startingAge??18;return !!d&&Number.isSafeInteger(n)&&n>=CONTENT_DATA.settings.startingAge.minimum&&n<=Math.floor(lifespanForDraft(d));}
