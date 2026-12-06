'use strict';

// 통합 종족: 일반/혼혈의 아종은 부모 스탯을 더하지 않고 자기 정의만 사용합니다.
function raceChildren(id) {
  return Object.entries(RACES).filter(([, r]) => r.raceType === 'subspecies' && r.parentRace === id);
}
// 정의된 혼혈 조합을 먼저 찾고, 없으면 선택한 부모 종족의 평균으로 생성합니다.
// 자동 혼혈은 원본 RACES를 변경하지 않으므로 편집 앱의 종족 목록을 오염시키지 않습니다.
function mixedRaceDefinition(ids) {
  const parents = ids.map(id => RACES[id]);
  const mean = key => Math.round(parents.reduce((n, r) => n + (r[key] || 0), 0) / parents.length);
  const keys = [...new Set(parents.flatMap(r => Object.keys(r.stats || {})))];
  return {
    name: parents.map(r => r.name).join(" / ") + ' 혼혈',
    raceType: 'hybrid',
    ingredients: ids,
    mixCount: ids.length,
    stats: Object.fromEntries(keys.map(key => [key, Math.round(parents.reduce((n, r) => n + (r.stats?.[key] || 0), 0) / parents.length)])),
    min: mean('min'),
    max: mean('max'),
    life: mean('life'),
    cost: mean('cost'),
    hasTail: parents.some(r => r.hasTail),
    abilities: [],
    flags: {},
    statusResistance: {},
    physicalResistance: 1,
    resist: {},
    description: parents.map(r => r.name).join(' + ') + "의 혼혈입니다. 별도 조합 정의가 없어 부모 종족의 능력치 보너스 / 키 범위 / 수명 / 비용 평균을 반올림해 적용합니다. 편집 앱에 같은 조합을 등록하면 그 설정이 우선합니다."
  };
}
function selectedRaceParents(d={}) {
 const roots=[...new Set(d.races?.length?d.races:['human'])].filter(id=>RACES[id]);
 return (roots.length?roots:['human']).flatMap(root=>{
  const children=raceChildren(root);if(!children.length)return [root];
  const selected=[...new Set(d.subraceSelections?.[root]||[])].filter(id=>children.some(([child])=>child===id));if(selected.length)return selected;
  return children.find(([id])=>id===d.subraces?.[root])?.[0] || children.find(([id])=>id===d.subrace)?.[0] || children.find(([,v])=>[v.shortName,v.name].some(n=>n&&[d.beast,d.undead].includes(n)))?.[0] || children[0][0];
 });
}
function resolveRace(d) {
 const ids=[...new Set(d.races?.length?d.races:['human'])].filter(id=>RACES[id]);if(!ids.length)ids.push('human');
 const parents=selectedRaceParents(d);
 const matches=Object.keys(RACES).filter(id=>RACES[id].raceType==='hybrid'&&RACES[id].ingredients?.length===ids.length&&RACES[id].ingredients.slice().sort().join('|')===ids.slice().sort().join('|'));
 const requestedParent=RACES[d.subrace]?.parentRace||matches.find(id=>d.subraces?.[id]);
 const match=ids.length===1?ids[0]:matches.find(id=>id===requestedParent)||matches[0];
 const rootId=match||'mixed:'+ids.slice().sort().join('+');
 if(ids.length===1&&parents.length===1)return {id:parents[0],rootId,definition:RACES[parents[0]],root:RACES[rootId]};
 const averaged=mixedRaceDefinition(parents),base=parents.some((id,i)=>id!==ids[i])?averaged:(RACES[match]||averaged);
 const root={...base,flags:{...(ids.length===1?RACES[ids[0]].flags:{}),...base.flags},min:averaged.min,max:averaged.max};
 const child=raceChildren(rootId).find(([id])=>id===d.subraces?.[rootId]||id===d.subrace);
 return child?{id:child[0],rootId,definition:{...child[1],min:averaged.min,max:averaged.max},root}:{id:rootId,rootId,definition:root,root};
}
// 생성 시 종족별 출발 지역. 혼혈은 데이터의 우선순위로 결정되며 모든 대륙을 열지 않습니다.
function startingRegion(d) {
  if(d.startingRegion&&REGIONS[d.startingRegion])return d.startingRegion;
  const ids = d.races || ['human'],
    info = raceInfo(d);
  if (REGIONS[info.startRegion]) return info.startRegion;
  for (const race of CONTENT_DATA.settings.raceStartPriority || ['beast', 'human']) {
    if (ids.some(id => raceHasAncestor(id, race)) || raceHasAncestor(info.id, race)) {
      const region = CONTENT_DATA.settings.raceStartRegions?.[race];
      if (REGIONS[region]) return region;
    }
  }
  return 'central_town';
}
function raceInfo(d) {
  const {
    id,
    rootId,
    definition: r,
    root
  } = resolveRace(d);
  return {
    id,
    rootId,
    name: r.name,
    flags: {
      ...(root.flags || {}),
      ...(r.flags || {})
    },
    abilities: r.abilities ?? root.abilities ?? [],
    racialArts: r.racialArts ?? root.racialArts ?? [],
    physicalResistance: r.physicalResistance ?? root.physicalResistance ?? 1,
    statusResistance: r.statusResistance ?? root.statusResistance ?? {},
    mechanicsDescription: r.mechanicsDescription || root.mechanicsDescription || '',
    shortDescription: r.shortDescription || root.shortDescription || '',
    elementAffinity: r.elementAffinity || root.elementAffinity || null,
    startRegion: r.startRegion || root.startRegion,
    min: r.min ?? root.min ?? 140,
    max: r.max ?? root.max ?? 210,
    life: r.life ?? root.life ?? 80,
    cost: r.cost ?? root.cost ?? 0,
    stats: {
      ...(r.stats || {})
    },
    resist: {
      ...(r.resist || {})
    },
    hasTail: !!r.hasTail,
    description: r.description || (root.ingredients || []).map(id => RACES[id]?.description || '').join('\n')
  };
}
function goalMet(goal) {
  return !!goal && (typeof goal.test === 'function' ? goal.test(player) : meets(goal.conditions || {}));
}
// 저항은 받는 속성 피해 배율입니다. 0은 면역이며 여러 출처는 곱합니다.
function actorResistance(actor, element) {
  const sources = equippedItems(actor).map(id=>GOODS[id].resist||{});
  if (actor.player) {
    sources.push(CONTENT_DATA.settings.playerResist || {}, player.resist || {}, raceInfo(player.appearance.races?.length ? player.appearance : newDraft()).resist, GOALS[player.goal]?.resist || {}, ...player.sideGoals.map(id => SIDE_GOALS[id]?.resist || {}));
  } else sources.push(actor.resist || {}, actorRaceInfo(actor).resist || {});
  sources.push(...(actor.player ? player.traits : actor.traits || []).map(id => TRAITS[id]?.resist || {}), ...equippedItems(actor).map(id => GOODS[id]?.resist || {}));
  return Math.max(0, sources.reduce((n, r) => n * (r[element] ?? 1), 1));
}
function resistanceText(actor) {
  return Object.keys(ELEMENTS).map(id => `${ELEMENTS[id]} ${Math.round(actorResistance(actor, id) * 100)}%`).join(" / ");
}
function rollPossessions(template) {
  const result={...(template.inventory||{})};
  for(const id of rollItemTable(template.possessions))result[id]=(result[id]||0)+1;
  return result;
}

function bagItems(bag = {}, includeCoins=true) {
  return Object.entries(bag).filter(([id])=>includeCoins||!COIN_TICKS[id]).sort(([a],[b])=>compareGoods(a,b)).flatMap(([id, n]) => Array(Math.max(0, Math.floor(n))).fill(id));
}
// 네임드 참조 ID는 named:고유ID입니다. 한 생애의 인스턴스 기록을 공유합니다.
const NAMED = CONTENT_DATA.tables.named;
for (const [id, def] of Object.entries(NAMED)) for (const table of [ALLIES, ENEMIES]) Object.defineProperty(table, 'named:' + id, {
  enumerable: false,
  get: () => ({
    ...(id === 'moriel' ? morielTemplate(def) : def),
    namedId: id
  })
});
function namedRecord(id) {
  return player.namedState[id] || (player.namedState[id] = {
    dead: false,
    joined: false,
    snapshot: null,
    affinity: initialAffinity()
  });
}
function namedDead(id) {
  return !!player.namedState[id]?.dead;
}
function namedJoined(id) {
  return player.allies.includes('named:' + id);
}
function joinNamed(id) {
  if (playerFlag('loneWalker', false)) return false;
  if (!NAMED[id] || namedDead(id) || namedJoined(id) || player.allies.length >= MAX_COMPANIONS) return false;
  namedRecord(id).affinity=id==='lukanta' ? NAMED_AFFINITY.recruit : Math.max(NAMED_AFFINITY.recruit,affinity(id));
  player.allies.push('named:' + id);
  namedRecord(id).joined = true;
  if (id==='thomas') delete player.thomas.due;
  recordNamedMeeting(id);
  recordJourney("동료 합류 / "+NAMED[id].name);
  return true;
}
function killNamed(actor) {
  if (!actor.namedId) return;
  const record = namedRecord(actor.namedId);
  record.dead = true;
  record.joined = false;
  record.snapshot = packCompanion(actor);
  record.snapshot.equipped = [];
  record.snapshot.inventory = {};
}
function rememberNamed(actors) {
  for (const actor of actors) {
    if (!actor.namedId) continue;
    if (actor.current.hp <= 0 || DEATH_STATS.some(k => effective(actor)[k] <= 0)) killNamed(actor);else namedRecord(actor.namedId).snapshot = packCompanion(actor);
  }
}
function resurrectNamed(id) {
  if (!NAMED[id] || !namedDead(id)) return false;
  const r = namedRecord(id);
  r.dead = false;
  r.joined = false;
  if (r.snapshot) {
    r.snapshot.missing = [];
    r.snapshot.congenitalMissing = [];
    const dummy = makeActor({
      ...NAMED[id],
      namedId: null,
      inventory: {},
      possessions: []
    }, 'ally', 0);
    r.snapshot.stats = copy(dummy.stats);
    r.snapshot.body = copy(dummy.body);
    r.snapshot.sp = dummy.current.sp;
    r.snapshot.mp = dummy.current.mp;
  }
  return true;
}
function applyActorSnapshot(actor, saved) {
  if (!saved) return actor;
  for (const key of ['garmentWetness','regrowthDue','thermalExposure','drugTolerance','bleedingWounds', 'soulDebt', 'race', 'physicalResistance', 'stats', 'states', 'missing', 'congenitalMissing', 'equipped', 'arts', 'magic', 'traits', 'resist', 'inventory', 'knownMagic', 'knownArts', 'worldStatusStacks', 'worldStatusHours']) if (saved[key] !== undefined) actor[key] = copy(saved[key]);
  actor.body = copy(saved.body);
  actor.current = {
    hp: 0,
    sp: saved.sp,
    sanity:saved.sanity??100,
    mp: saved.mp
  };
  actor.awardedLevel = saved.awardedLevel || 0;
  actor.statPoints = saved.statPoints || 0;
  actor.xp = saved.xp || 0;
  attachBodyHP(actor);
  return actor;
}
function outcomeFor(choice,inspired=false) {
  if (developer.enabled && developer.forcedOutcome !== null) return choice.outcomes?.[developer.forcedOutcome] || null;
  const candidates = (choice.outcomes || []).filter(o => branchConditionsMet(o) && canPay(mergeChoiceEffects(choice.effects, o.effects)) && (o.weight ?? 1) > 0);
  if (!choice.outcomes?.length) return {};
  if (!candidates.length) return null;
  if (inspired && inspiredChoices().includes(choice)) return candidates.find(outcome=>outcomeSentiment(outcome)>0) || null;
  let roll = Math.random() * candidates.reduce((n, o) => n + outcomeWeight(choice,o), 0);
  return candidates.find(o => (roll -= outcomeWeight(choice,o)) < 0) || candidates.at(-1);
}
function questProofId(active = player.guild.active) {
  return active?.quest.proofItem || 'questProof';
}
function questProofCount(active = player.guild.active) {
  return active?.quest.proofCount || 1;
}
function questProofName(active = player.guild.active) {
  return IMPORTANT_GOODS[questProofId(active)]?.name || '수행 증표';
}
function hasQuestProof(active = player.guild.active) {
  return !!active?.proof && (player.importantItems[questProofId(active)] || 0) >= questProofCount(active);
}
function statusAPAdd(actor) {
  return actorStatusEffects(actor).reduce((n, s) => n + (s.effects.apGainAdd || 0) * s.stacks, 0);
}
function tickResourceRules(actor, effects, stacks, phase) {
  const changes = effects[phase === 'turn' ? 'resourcePerTurn' : 'resourcePerPeriod'] || {},
    percent = effects[phase === 'turn' ? 'resourcePercentPerTurn' : 'resourcePercentPerPeriod'] || {},
    multipliers = effects[phase === 'turn' ? 'resourceMultipliersPerTurn' : 'resourceMultipliersPerPeriod'] || {};
  const stats = effective(actor),
    keys = new Set([...Object.keys(changes), ...Object.keys(percent), ...Object.keys(multipliers)]);
  for (const key of keys) {
    const delta = (changes[key] || 0) * stacks + (stats[key] || 0) * (percent[key] || 0) / 100 * stacks;
    changeStatusResources(actor, {
      [key]: delta
    });
    if (multipliers[key] !== undefined) {
      const mult = Math.pow(multipliers[key], stacks);
      if (key === 'hp') {
        for (const [part, p] of Object.entries(actor.body.parts)) if (p.hp > 0) {
          const next = clamp(Math.floor(p.hp * mult), 0, p.max);
          if (next < p.hp) damagePart(actor, part, p.hp - next);else p.hp = next;
        }
      } else if (['sp', 'mp'].includes(key)) actor.current[key] = clamp(Math.floor(actor.current[key] * mult), 0, stats[key]);
    }
  }
}
function damageWithStatusRules(actor, effects, stacks, part, phase) {
  const fixed = effects[phase === 'turn' ? 'damagePerTurn' : 'damagePerPeriod'] || 0,
    percent = effects[phase === 'turn' ? 'damagePercentPerTurn' : 'damagePercentPerPeriod'] || 0;
  const max = actor.body?.parts[part]?.max || 0;
  const amount = Math.max(0, (fixed + max * percent / 100) * stacks);
  if (amount) damagePart(actor, part, amount);
}
function actorAPMax(actor) {
  return Math.max(0, Math.floor((100 + effective(actor).agi * 15 + actorStatusEffects(actor).reduce((n, s) => n + (s.effects.apMaxAdd || 0) * s.stacks, 0)) * actorStatusEffects(actor).reduce((n, s) => n * Math.pow(s.effects.apMaxMultiplier ?? 1, s.stacks), 1)));
}
function tickStatusStats(actor, effects, stacks, phase) {
  const base = actor.player ? player.stats : actor.stats,
    flat = effects[phase === 'turn' ? 'statPerTurn' : 'statPerPeriod'] || {},
    percent = effects[phase === 'turn' ? 'statPercentPerTurn' : 'statPercentPerPeriod'] || {},
    mult = effects[phase === 'turn' ? 'statMultipliersPerTurn' : 'statMultipliersPerPeriod'] || {};
  for (const key of new Set([...Object.keys(flat), ...Object.keys(percent), ...Object.keys(mult)])) if (key in base) {
    const next = Math.floor((base[key] + (flat[key] || 0) * stacks + base[key] * (percent[key] || 0) / 100 * stacks) * Math.pow(mult[key] ?? 1, stacks));
    const delta = next - base[key];
    base[key] += actor.player && delta > 0 ? growthAmount(key, delta) : delta;
  }
}
function mergeChoiceEffects(base = {}, extra = {}) {
  const result = {
    ...base,
    ...extra
  };
  for (const key of ['gold', 'fame', 'timeHours', 'fatigue']) if (base[key] !== undefined || extra[key] !== undefined) result[key] = (base[key] || 0) + (extra[key] || 0);
  for (const key of ['stats', 'goods', 'important', 'restore']) {
    result[key] = {
      ...base[key]
    };
    for (const [id, n] of Object.entries(extra[key] || {})) result[key][id] = (result[key][id] || 0) + n;
  }
  if (base.foundGoods || extra.foundGoods) result.foundGoods = [...(base.foundGoods || []), ...(extra.foundGoods || [])];
  for (const key of ['addStates', 'removeStates', 'learnMagic', 'learnArts', 'resurrectNamed','eventFlags']) if (base[key] || extra[key]) result[key] = [...new Set([...(base[key] || []), ...(extra[key] || [])])];
  return result;
}
function reconcileCompanionSkills(a) {
  for (const kind of ['magic', 'art']) {
    const db = kind === 'magic' ? MAGIC : ARTS,
      key = kind === 'magic' ? 'magic' : 'arts',
      cap = actorLimits(a);
    let complexity = 0;
    a[key] = (a[key] || []).filter(id => {
      const t = db[id];
      if (!t || (kind === 'magic' ? !hasElementTalent(a, t.element) : !weaponAllowed(a, t)) || t.action === 'heal' && t.requiredNamed!=='wanderingDoctor' && t!==ARTS.lilyBreadArt && t!==ARTS.lukantaBreath && !phaseHealingAllowed(a)) return false;
      if (complexity + t.complexity > cap[kind + 'Complexity']) return false;
      complexity += t.complexity;
      return true;
    }).slice(0, cap[kind]);
  }
}
function raceHasAncestor(id, target, seen = new Set()) {
  if (id === target) return true;
  if (seen.has(id) || !RACES[id]) return false;
  seen.add(id);
  const r = RACES[id];
  return r.parentRace ? raceHasAncestor(r.parentRace, target, seen) : (r.ingredients || []).some(x => raceHasAncestor(x, target, seen));
}

// 실행 상태는 종족 ID로 보관하며 이전 데이터의 표시 이름도 읽습니다.
function raceIdOf(value) {
  const legacy={"퍼리 / 족형":'beast',"퍼리 / 수인형":'demihuman','수인':'beast','아인':'demihuman','퍼리':'beast','웅족':'beast_bear','웅인':'demihuman_bear'};if(legacy[value])return legacy[value];
  return RACES[value] ? value : Object.keys(RACES).find(id => RACES[id].name === value || RACES[id].shortName === value) || 'human';
}
function actorRaceInfo(actor) {
  if (actor?.player || actor === player) return raceInfo(player.appearance.races?.length ? player.appearance : newDraft());
  return raceInfo({
    races: [raceIdOf(actor?.race)],
    subrace: actor?.subrace || null
  });
}
const RACIAL_ABILITIES = {
  fly: '비행',
  phase: '위상 통과',
  swim: '수영',
  keenSenses: '예민한 감각',
  nightVision: '야간 시야',
  aquaticSenses: '수중 감각',
  coldBlooded: '변온성',
  venom: '선천적 독'
};
function actorAbilities(actor = heroBody()) {
  const values = new Set(actorRaceInfo(actor).abilities || []);
  const traits = actor?.player || actor === player ? player.traits : actor?.traits || [];
  for (const id of traits) {
    if (TRAITS[id]?.flags?.swim) values.add('swim');
    if (TRAITS[id]?.ability) values.add(TRAITS[id].ability);
  }
  return values;
}
function racialStatusMultiplier(actor, id) {
  return Math.max(0, actorRaceInfo(actor).statusResistance?.[id] ?? 1);
}
function actorPhysicalResistance(actor) {
  return Math.max(0, actorRaceInfo(actor).physicalResistance ?? 1) * Math.max(0, actor.physicalResistance ?? 1);
}
// residentsはID配列、residentWeightsは相対比率です。旧表示名配列も読み込めます。
function residentRacePool(region) {
  return [...new Set((region.residents || []).map(value => raceIdOf(value)))];
}
function rollResidentRace(region = currentRegion(), foreign = false) {
  const locals = residentRacePool(region);
  const pool = foreign ? Object.keys(RACES).filter(id => !raceChildren(id).length && !locals.includes(id)) : locals;
  if (!pool.length) return locals[0] || 'human';
  const weight = id => foreign ? 1 : Math.max(0, region.residentWeights?.[id] ?? region.residentWeights?.[RACES[id].name] ?? 1);
  let roll = Math.random() * pool.reduce((n, id) => n + weight(id), 0);
  return pool.find(id => (roll -= weight(id)) < 0) || pool.at(-1);
}

// 동료에게 물품으로 부여하는 일반 상태도 종족 면역과 확률 저항을 거칩니다.
function racialWorldStateAllowed(actor, id) {
  return developer.forceStatus || !isImmune(actor, id) && (racialStatusMultiplier(actor, id) >= 1 || Math.random() < racialStatusMultiplier(actor, id));
}

function compareGoods(a,b) {
  const x=GOODS[a]||{},y=GOODS[b]||{};
  const key=t=>[t.category||t.kind||'',t.weaponCategory||'',(t.slots||[]).join(','),String(t.grade||5),t.name||''].join('|');
  return key(x).localeCompare(key(y),'ko');
}
