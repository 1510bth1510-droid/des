'use strict';

// 사용자 정의 상태는 임의 코드 없이 이 공통 실행기로 적용합니다. 기존 고유 상태는 원래 처리도 유지합니다.
function worldStatusCount(actor, id) {
  const owner = actor?.player || actor === player ? player : actor;
  if (!(owner?.states || []).includes(id)) return 0;
  return id === 'disease' && owner.diseaseStacks ? owner.diseaseStacks : owner.worldStatusStacks?.[id] || 1;
}
function modifyStatusStats(stats, effects = {}, stacks = 1) {
  for (const [key, value] of Object.entries(effects.statModifiers || {})) if (key in stats) stats[key] += value * stacks;
  for (const [key, value] of Object.entries(effects.statMultipliers || {})) if (key in stats) stats[key] = Math.floor(stats[key] * Math.pow(value, stacks));
  return stats;
}
function applyWorldStatusStats(stats, actor) {
  const owner = actor?.player || actor === player ? player : actor;
  for (const id of owner?.states || []) modifyStatusStats(stats, zakdEffects(owner,WORLD_STATUSES[id]?.effects), worldStatusCount(owner, id));
}
function applyBattleStatusStats(stats, actor) {
  for (const state of actor.statuses || []) modifyStatusStats(stats, zakdEffects(actor,BATTLE_STATUSES[state.id]?.effects), state.stacks);
}
function actorStatusEffects(actor) {
  const world = (actor.player ? player.states : actor.states || []).map(id => ({
    effects: zakdEffects(actor,WORLD_STATUSES[id]?.effects) || {},
    stacks: worldStatusCount(actor, id)
  }));
  return [...world, ...(actor.statuses || []).map(s => ({
    effects: zakdEffects(actor,BATTLE_STATUSES[s.id]?.effects) || {},
    stacks: s.stacks
  }))];
}
function customStatusFlag(actor, key) {
  return actorStatusEffects(actor).some(s => s.stacks > 0 && s.effects[key]);
}
function statusAPMultiplier(actor) {
  const solo = hasFlag(actor, 'loneWalker') && !(battle?.actors || []).some(a => a.side === actor.side && a !== actor && a.current.hp > 0) ? 1.5 : 1;
  return thermalAPMultiplier(actor) * materialAPMultiplier(actor) * solo * actorStatusEffects(actor).reduce((value, s) => value * Math.pow(s.effects.apGainMultiplier ?? 1, s.stacks) * Math.max(0, 1 + (s.effects.apGainPercent || 0) * s.stacks / 100), 1);
}
function changeStatusResources(actor, changes = {}, stacks = 1) {
  const stats = effective(actor);
  for (const [key, amount] of Object.entries(changes)) {
    if (key === 'hp') {
      if (amount < 0) damagePart(actor, 'torso', -amount * stacks);else if (amount > 0) healBody(actor, amount * stacks);
    } else if (['sp', 'mp'].includes(key)) actor.current[key] = clamp(actor.current[key] + spellResourceDelta(actor,key,key==='sp' ? staminaDrugGain(actor,amount*stacks) : amount*stacks), 0, stats[key]);
  }
}
function tickCustomBattleStatuses(actor) {
  for (const state of actor.statuses || []) {
    const effects = zakdEffects(actor,BATTLE_STATUSES[state.id]?.effects) || {};
    if (effects.damagePerTurn > 0) {
      const part = state.part || effects.damagePart || 'torso';
      damagePart(actor, part, effects.damagePerTurn * state.stacks);
      log(`${actorName(actor)}: ${STATE_LABELS[state.id]} / ${BODY_PARTS[part]} ${effects.damagePerTurn * state.stacks} 피해`);
    }
    if (actor.current.hp <= 0) break;
    tickResourceRules(actor, effects, state.stacks, 'turn');
    tickStatusStats(actor, effects, state.stacks, 'turn');
    if (effects.damagePercentPerTurn) damageWithStatusRules(actor, {
      damagePercentPerTurn: effects.damagePercentPerTurn
    }, state.stacks, state.part || effects.damagePart || 'torso', 'turn');
    actor.ap = Math.max(0, actor.ap + (effects.apPerTurn || 0) * state.stacks + actorAPMax(actor) * (effects.apPercentPerTurn || 0) / 100 * state.stacks);
  }
}
function tickCustomWorldStatuses() {
  for (const id of [...player.states]) {
    const def = WORLD_STATUSES[id],
      period = def?.periodHours || 0;
    if (period <= 0) continue;
    player.worldStatusHours[id] = (player.worldStatusHours[id] || 0) + 1;
    if (player.worldStatusHours[id] < period) continue;
    player.worldStatusHours[id] -= period;
    const effects = def.effects || {},
      stacks = worldStatusCount(player, id);
    for (const [key, amount] of Object.entries(effects.statPerPeriod || {})) if (key in player.stats) player.stats[key] += growthAmount(key, amount * stacks);
    if (effects.randomStatLoss > 0) {
      const keys = Object.keys(STAT_DEFS),
        key = keys[Math.floor(Math.random() * keys.length)];
      player.stats[key] -= effects.randomStatLoss * stacks;
    }
    const actor = battle?.actors.find(a => a.player) || heroBody();
    if (effects.damagePerPeriod > 0) damagePart(actor, effects.damagePart || 'torso', effects.damagePerPeriod * stacks);
    if (effects.damagePercentPerPeriod) damageWithStatusRules(actor, {
      damagePercentPerPeriod: effects.damagePercentPerPeriod
    }, stacks, effects.damagePart || 'torso', 'period');
    if (!player.dead) {
      tickResourceRules(actor, effects, stacks, 'period');
      tickStatusStats(actor, {
        statPercentPerPeriod: effects.statPercentPerPeriod,
        statMultipliersPerPeriod: effects.statMultipliersPerPeriod
      }, stacks, 'period');
    }
    worldNotes.push(`${def.name}: 주기 효과 발생`);
  }
}

// 불러온 콘텐츠의 효과 값은 실행 전에 확인합니다. 실행 가능한 코드는 받지 않습니다.
function validateStatusDefinitions() {
  for (const [kind, table] of [['battle', BATTLE_STATUSES], ['world', WORLD_STATUSES]]) for (const [id, def] of Object.entries(table)) {
    if (!def.name || !Number.isFinite(def.maxStacks) || def.maxStacks < 1) throw Error('상태 정의 오류: ' + id);
    if (kind === 'battle' && (!Number.isFinite(def.duration) || def.duration < 0)) throw Error('상태 지속 시간 오류: ' + id);
    if (kind === 'world' && (!Number.isFinite(def.periodHours) || def.periodHours < 0)) throw Error('상태 주기 오류: ' + id);
    if (kind === 'battle' && WORLD_STATUSES[id]) throw Error('상태 ID 중복: ' + id);
    for (const key of ['damagePerTurn', 'damagePerPeriod', 'randomStatLoss', 'apGainMultiplier', 'apMaxMultiplier', 'damagePercentPerTurn', 'damagePercentPerPeriod']) if (def.effects?.[key] !== undefined && (!Number.isFinite(def.effects[key]) || def.effects[key] < 0)) throw Error('상태 효과 수치 오류: ' + id + ':' + key);
    for (const key of ['statModifiers', 'statMultipliers', 'statPerPeriod', 'resourcePerTurn', 'resourcePerPeriod', 'statPerTurn', 'statPercentPerTurn', 'statPercentPerPeriod', 'statMultipliersPerTurn', 'statMultipliersPerPeriod', 'resourcePercentPerTurn', 'resourcePercentPerPeriod', 'resourceMultipliersPerTurn', 'resourceMultipliersPerPeriod']) for (const value of Object.values(def.effects?.[key] || {})) if (!Number.isFinite(value)) throw Error('상태 스탯 효과 오류: ' + id);
  }
}
