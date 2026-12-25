"use strict";

// systems/body.js: 관련 기능을 한 곳에 모아 관리합니다.
function hasFatalBodyDamage(entity) {
  if (!entity?.body || isZakd(entity)) return false;
  const missing = missingParts(entity), congenital = congenitalParts(entity);
  if ((entity.player || entity===player) && traitOn('teratoma') && !Object.values(entity.body.parts).some(part=>part.hp>0)) return true;
  return vitalParts(entity).some(id => entity.body.parts[id]?.hp <= 0 || missing.has(id) || congenital.has(id));
}
function enforceVitalBody(entity) {
  if (hasFatalBodyDamage(entity)) entity.body.fatal = true;
  return !!entity?.body?.fatal;
}
function missingParts(actor) {
  const own = actor ? actor.missing : player.missing;
  const parts = new Set(own || []);
  for (const side of ["left", "right"]) {
    if(parts.has(side+"Shoulder"))parts.add(side+"Arm");
    if (parts.has(side + "Arm")) parts.add(side + "Hand");
    if (parts.has(side + "Leg")) parts.add(side + "Foot");
  }
  return parts;
}
function frozenParts(actor){
 const parts=new Set((actor?.statuses||[]).filter(s=>s.id==='frozen'&&s.stacks>0).map(s=>s.part));
 for(const side of ['left','right']){if(parts.has(side+'Shoulder'))parts.add(side+'Arm');if(parts.has(side+'Arm'))parts.add(side+'Hand');if(parts.has(side+'Leg'))parts.add(side+'Foot');}return parts;
}

function slotBlocked(slot, actor = heroBody()) {
  if(slot === 'targeMount') return ['leftArm','rightArm'].every(part=>!actor?.body?.parts[part]||missingParts(actor).has(part)||frozenParts(actor).has(part));
  const missing = missingParts(actor),
    frozen = frozenParts(actor);
  const parts = SLOT_PARTS[slot] || [];
  const absent=p=>actor?.body && !actor.body.parts[p];
  return ["gloves", "shoes","arms","shoulders","legs","socks","legInner"].includes(slot) ? parts.every(p => absent(p) || missing.has(p) || frozen.has(p)) : parts.some(p => absent(p) || missing.has(p) || frozen.has(p));
}
function applyMissing(stats, missing, useProsthetics = false, equipped = null, actor = null) {
  const beforeMissing={dex:stats.dex,agi:stats.agi};
  let dexLoss = 0,
    agiLoss = 0;
  for (const side of ["left", "right"]) {
    dexLoss += missing.has(side + "Arm") ? 45 : missing.has(side + "Hand") ? 40 : 0;
    agiLoss += missing.has(side + "Leg") ? 40 : missing.has(side + "Foot") ? 30 : 0;
  }
  if(missing.has("waist"))agiLoss+=50;
  if(actor){
   const plan=actorBodyPlan(actor),n=bodyLimbCount(actor);
   if(plan==='cephalopod'){const lost=[...missing].filter(p=>p.startsWith('tentacle')).length;dexLoss+=70*lost/n;agiLoss+=70*lost/n;}
   if(plan==='crustacean'){dexLoss+=['leftClaw','rightClaw'].filter(p=>missing.has(p)).length*30;agiLoss+=70*[...missing].filter(p=>p.startsWith('crabLeg')).length/n;}
   if((plan&&plan!=='humanoid')){if(missing.has('tail'))agiLoss+=60;if(missing.has('tailFin'))agiLoss+=25;if(missing.has('pectoralFin'))agiLoss+=15;}
  }
  
  const heroMissing = typeof player !== "undefined" && missingParts();
  const isHero = useProsthetics && heroMissing && [...missing].every(x => heroMissing.has(x)) && [...heroMissing].every(x => missing.has(x));
  const prosthetics = (equipped || (isHero ? player.equipped : [])).map(id => GOODS[id]?.prosthetic).filter(Boolean);
  for (const side of ["left", "right"]) {
    if (missing.has(side + "Arm") && prosthetics.includes(side + "Arm")) dexLoss -= 35;
    if (missing.has(side + "Leg") && prosthetics.includes(side + "Leg")) agiLoss -= 30;
  }
  stats.dex = missing.has("leftArm") && missing.has("rightArm") && !prosthetics.some(x => x.endsWith("Arm")) ? 1 : Math.max(0, Math.floor(stats.dex * (100 - dexLoss) / 100));
  stats.agi = missing.has("leftLeg") && missing.has("rightLeg") && !prosthetics.some(x => x.endsWith("Leg")) ? 1 : Math.max(0, Math.floor(stats.agi * (100 - agiLoss) / 100));
  for(const key of ['dex','agi'])if(beforeMissing[key]>0)stats[key]=Math.max(1,stats[key]);
  return stats;
}
function stateStacks(a, id) {
  return (a.statuses||[]).filter(s => s.id === id).reduce((n, s) => n + s.stacks, 0);
}
function hasStatus(a, id) {
  return stateStacks(a, id) > 0;
}
function hasTail(entity) {
  return entity?.player || entity === player ? !!raceInfo(player.appearance.races?.length ? player.appearance : newDraft()).hasTail : !!entity?.tail;
}
function partMaximums(maxHp, tail, plan, limbCount) {
  const weights=bodyPlanDefinition(plan,limbCount).weights;
  const keys = Object.keys(weights).filter(p => p !== "tail" || tail || (plan&&plan!=='humanoid')),
    total = keys.reduce((n, k) => n + weights[k], 0),
    target = Math.max(.01, Math.round(maxHp));
  if (target < keys.length) {
    let remaining = target;
    return Object.fromEntries(keys.map((p, i) => {
      const n = i === keys.length - 1 ? Math.max(.01, Math.round(remaining * 100) / 100) : Math.max(.01, Math.round(target * weights[p] / total * 100) / 100);
      remaining -= n;
      return [p, n];
    }));
  }
  const entries = keys.map(p => {
    const exact = target * weights[p] / total;
    return {
      p,
      value: Math.max(1, Math.floor(exact)),
      fraction: exact - Math.floor(exact)
    };
  });
  let sum = entries.reduce((n, x) => n + x.value, 0);
  while (sum < target) {
    for (const e of [...entries].sort((a, b) => b.fraction - a.fraction)) {
      if (sum >= target) break;
      e.value++;
      sum++;
    }
  }
  while (sum > target) {
    for (const e of [...entries].sort((a, b) => b.value - a.value)) {
      if (sum <= target) break;
      if (e.value > 1) {
        e.value--;
        sum--;
      }
    }
  }
  return Object.fromEntries(entries.map(e => [e.p, e.value]));
}
function createBody(entity, maxHp, missing = []) {
  missing=[...missingParts({missing})];
  const max = partMaximums(maxHp, hasTail(entity),actorBodyPlan(entity),bodyLimbCount(entity));
  entity.body = {
    maxTotal: maxHp,
    parts: {},
    layoutVersion:2,
    plan:actorBodyPlan(entity),
    limbCount:bodyLimbCount(entity),
    fatal: false
  };
  for (const [p, n] of Object.entries(max)) entity.body.parts[p] = {
    max: n,
    hp: missing.includes(p) ? 0 : n
  };
  for (const side of ["left", "right"]) {
    if (missing.includes(side + "Arm") && entity.body.parts[side + "Hand"]) entity.body.parts[side + "Hand"].hp = 0;
    if (missing.includes(side + "Leg") && entity.body.parts[side + "Foot"]) entity.body.parts[side + "Foot"].hp = 0;
  }
  enforceVitalBody(entity);
  attachBodyHP(entity);
}
function attachBodyHP(entity) {
  if (!entity.body) return;
  if(entity.body.layoutVersion!==2)syncBodyMax(entity,entity.body.maxTotal||entity.stats?.hp||100);
  enforceVitalBody(entity);
  if (entity.current.__bodyBound && Object.getOwnPropertyDescriptor(entity.current, 'hp')?.get) return;
  delete entity.current.__bodyBound;
  Object.defineProperty(entity.current, "hp", {
    configurable: true,
    enumerable: true,
    get() {
      if ((entity.player || entity === player) && typeof setPortraitEmotion === "function") setPortraitEmotion("공포", 5000);
  const body = entity.body;
      return enforceVitalBody(entity) ? 0 : Math.max(isZakd(entity)?1:0,Object.values(body.parts).reduce((n, p) => n + p.hp, 0));
    },
    set(value) {
      const body = entity.body;
      if (body.fatal) return;
      const current = Object.values(body.parts).reduce((n, p) => n + p.hp, 0);
      let delta = Math.round(value - current);
      if (delta < 0) {
        damagePart(entity, "torso", -delta);
      } else if (delta > 0) {
        healBody(entity, delta);
      }
    }
  });
  Object.defineProperty(entity.current, "__bodyBound", {
    value: true,
    configurable: true
  });
}
function syncBodyMax(entity, maxHp) {
  if (!entity.body) return;
  const body = entity.body;
  const migrate=body.layoutVersion!==2 || body.plan!==actorBodyPlan(entity) || body.limbCount!==bodyLimbCount(entity);
  if (body.maxTotal === maxHp && !migrate) { enforceVitalBody(entity); return; }
  const values = partMaximums(Math.max(1, maxHp), hasTail(entity),actorBodyPlan(entity),bodyLimbCount(entity));
  const oldExtra=Object.entries(body.parts).filter(([id])=>!Object.hasOwn(values,id));
  const extraRatio=oldExtra.reduce((sum,[,p])=>sum+p.hp,0)/Math.max(.01,oldExtra.reduce((sum,[,p])=>sum+p.max,0));
  for (const [part, n] of Object.entries(values)) {
    const old = body.parts[part];
    if (!old) {
      body.parts[part] = {
        max: n,
        hp: migrate&&oldExtra.length?n*extraRatio:n
      };
      continue;
    }
    if(migrate&&old.max>0)old.hp=old.hp/old.max*n;
    old.max = n;
    if (old.hp > 0) old.hp = Math.min(old.hp, n);
  }
  for(const id of Object.keys(body.parts))if(!Object.hasOwn(values,id))delete body.parts[id];
  body.plan=actorBodyPlan(entity);body.limbCount=bodyLimbCount(entity);
  body.layoutVersion=2;
  body.maxTotal = maxHp;
  enforceVitalBody(entity);
}
function damagePart(entity, part, damage, redirected = false, severing = false) {
  if(spellState(entity,'차원 격리')||spellState(entity,'수정 관'))return 0;
  const barrier=battle?.spellLedger?.[entity?.id];
  if(barrier?.halo&&damage>0){const n=Math.min(barrier.halo,damage);barrier.halo-=n;damage-=n;barrier.blocked+=n;}
  if(barrier?.shield&&damage>0){
   const n=Math.min(barrier.shield,damage);barrier.shield-=n;damage-=n;barrier.blocked+=n;barrier.lastShield=n;
  }else if(barrier)barrier.lastShield=0;
  const icePrison=spellState(entity,'빙옥');
  if(icePrison&&damage>0){const n=Math.floor(damage*.6);icePrison.count+=n;damage-=n;spellLedger(entity).blocked+=n;}
  if (!redirected && thomasTakeDamage(entity,part,damage,severing)) return 0;
  if (battle?.sparringLoser || towerPatternOf(entity)==='apex' && !entity.towerFinisherHit) return 0;
  if (!redirected && damage > 0 && battle && entity.side === 'ally' && !entity.player) {
    const protector = battle.actors.find(a => a.player && a.current.hp > 0 && !a.body?.fatal && hasFlag(a, 'martyr'));
    if (protector) { const shared = Math.floor(damage * .5); damage -= shared; damagePart(protector, 'torso', shared, true); }
  }
  if (devFlag('god') && devPartyActor(entity) && !developer.forceDeath) return 0;
  if (!entity?.body || entity.body.fatal || damage <= 0) return;
  const body = entity.body;
  let p = body.parts[part];
  if (!p || p.hp <= 0) {
    part = "torso";
    p = body.parts.torso;
  }
  if (!p || p.hp <= 0) return;
  const missingBefore=battle?.ucusOpening && entity.side==='ally' ? ucusLoss(entity) : null;
  let actual = Math.min(p.hp, Math.max(0, Math.ceil(damage)));
  if (battle?.sparring && actual>=p.hp) {
    if (vitalParts(entity).includes(part)) battle.sparringLoser ||= entity.side;
    actual=Math.max(0,p.hp-1);
  }
  if ((entity.player || entity===player) && vitalParts(entity).includes(part) && actual>=p.hp) {
    if (battle?.capture) battle.interruption='capture';
    else if (!battle?.arena && !player.firstAttackSurvived) {
      if (battle) battle.interruption='survive';
      else {
        player.firstAttackSurvived=true;
        actual=Math.max(0,p.hp-1);
        notify('치명상을 입었지만 가까스로 살아남았습니다.');
      }
    }
    if (battle?.interruption) actual=Math.max(0,p.hp-1);
  }
  if (entity.player && battle && !battle.sparring && !battle.arena && !vitalParts(entity).includes(part)) {
    if (actual>=p.hp && traitOn('protagonist') && Math.random()<.025) actual=Math.max(0,p.hp-1);
    if (p.hp-actual<=p.max*.2 && traitOn('extra') && Math.random()<.025) actual=p.hp;
  }
  if(battle)actual=spellSurvive(entity,actual,p,part);
  if(triggerSplendidRescue(entity,part,actual))return 0;
  if(battle&&actual>0&&entity.id){
    const ledger=spellLedger(entity);
    ledger.damage+=actual;ledger.roundDamage+=actual;ledger.timesHit=(ledger.timesHit||0)+1;
    for(const q of battle.spellQueue||[])if(q.name==='폭화구'&&q.source===entity.id)q.count++;
  }
  const hpBefore=p.hp;p.hp -= actual;recordPainExchange(entity,actual,damageCause);rememberInjury(entity,part,actual,hpBefore);
  if(actual>0 && battle){entity.hitUntil=Date.now()+300;if(battle.animation)battle.animation.target=entity.id;else battle.animation={target:entity.id};}
  if (p.hp <= 0 && !ucusProtect(entity,part) && (bodyRecoveryBlocked(entity) || !phoenixDestruction(entity,part))) {
    if (entity.player || entity===player) delete player.grafts[part];
    if (severing && battle && entity.side==='enemy' && !battle.sparring && !battle.arena) registerSeveredPart(entity,part);
    applySpecialBodySplit(entity,part);
    if (isZakd(entity) && vitalParts(entity).includes(part)) entity.ap=0;
    if (vitalParts(entity).includes(part) && !isZakd(entity)) {
      body.fatal = true;
    } else {
      entity.missing = entity.missing || [];
      if (!entity.missing.includes(part)) entity.missing.push(part);
      rememberRegrowth(entity,part);
      for (const side of ["left", "right"]) {
        if(part===side+"Shoulder"){for(const child of [side+"Arm",side+"Hand"]){body.parts[child].hp=0;if(!entity.missing.includes(child))entity.missing.push(child);}}
        if (part === side + "Arm" && body.parts[side + "Hand"]) body.parts[side + "Hand"].hp = 0;
        if (part === side + "Leg" && body.parts[side + "Foot"]) {
          const foot=side+'Foot';
          if (body.parts[foot].hp>0) phoenixDestruction(entity,foot);
          body.parts[foot].hp=0;
        }
      }
    }
  }
  if(p.hp<=0)for(const lost of missingParts(entity))rememberRegrowth(entity,lost);
  phoenixGround(entity);
  if (p.hp<=0) delete (entity.player ? player : entity).bleedingWounds?.[part];
  if (actual >= 1 && entity.pendingCast && part === (entity.pendingCast.part || 'torso')) {
    delete entity.pendingCast;
    actionNotice(entity, '시전 중단');
    log(actorName(entity) + '의 ' + BODY_PARTS[part] + '에 피해를 입혀 시전을 중단했습니다.');
  }
  if (actual>0 && entity.player && battle && p.hp<=0 && missingParts(entity).has(part)) battle.psycheLimbLost=true;
  if (actual > 0) {
    if (entity.player || entity===player) for (const id of Object.keys(player.grafts)) if (body.parts[id]?.hp<=0) delete player.grafts[id];
    dropDisabledWeapons(entity);
    trimAccessoryEquipment(entity);
  }
  if (missingBefore!==null) {
    const losses=battle.ucusOpening.losses ||= {};
    losses[entity.id]=(losses[entity.id]||0)+Math.max(0,ucusLoss(entity)-missingBefore);
  }
  if(barrier?.deferredShield){barrier.shield=(barrier.shield||0)+barrier.deferredShield;barrier.deferredShield=0;}
  const doom=spellState(entity,'죽음의 표식');
  if(doom&&actual&&spellAlive(entity)&&entity.current.hp<=effective(entity).hp*.15){doom.left=0;spellHarm(spellActor(doom.source),entity,MAGIC[doom.id],effective(entity).hp*.05,true);}
  return actual;
}
function healBody(entity, amount) {
  if(spellState(entity,'차원 격리')||spellState(entity,'수정 관')||spellState(entity,'빙옥'))return;
  if(battle&&entity?.id)amount*=1-.04*Math.min(5,stateStacks(entity,'magicRot'));
  if(spellState(entity,'죽음의 문턱')&&entity.current.hp<=effective(entity).hp*.1)amount*=1.5;
  const ledger=battle?.spellLedger?.[entity?.id];
  if(ledger?.healCut&&amount>0){amount*=1-ledger.healCut;ledger.healCut=0;}
  if (!entity?.body || isZakd(entity) || bodyRecoveryBlocked(entity) || enforceVitalBody(entity)) return;
  const missing = missingParts(entity.player ? null : entity);
  let remaining = Math.max(0, Math.floor(amount));
  const parts = Object.entries(entity.body.parts).filter(([p, x]) => x.hp > 0 && !missing.has(p) && x.hp < x.max).sort((a, b) => a[1].hp / a[1].max - b[1].hp / b[1].max);
  for (const [, v] of parts) {
    const n = Math.min(remaining, v.max - v.hp);
    if(battle&&entity.id&&n>0)spellLedger(entity).healed+=n;
    v.hp += n;
    remaining -= n;
    if (remaining <= 0) break;
  }
  if(battle&&entity.id)spellHealed(entity,Math.floor(amount)-remaining,remaining);
  const ash=spellState(entity,'재의 낙인');
  if(ash&&amount>remaining)spellHarm(spellActor(ash.source),entity,MAGIC[ash.id],Math.floor(amount-remaining)*.2,true);
}
function heroBody() {
  return battle?.actors.find(a => a.player) || player;
}
function syncHeroBody() {
  if (!hasRun || !player.body) return;
  const actor = heroBody();
  actor.body = player.body;
  actor.current = player.current;
  syncBodyMax(actor, battle && actor.player ? effective(actor).hp : getStats().hp);
}
function isImmune(entity, id) {
  if((entity?.innateImmuneStatuses||[]).includes(id))return true;
  if ((actorRaceInfo(entity).flags?.immuneStatuses || []).includes(id)) return true;
  return (entity?.player ? player.traits : entity?.traits || []).some(t => (TRAITS[t]?.flags?.immuneStatuses || []).includes(id));
}
function gainWorldState(id, stacks = 1) {
  if (id==='bounty' || id==='wanted') return recordCrime(id);
  if (thomasTakeWorldStatus(id,stacks)) return;
  const def = WORLD_STATUSES[id];
  if (!def) return;
  STATE_LABELS[id] = def.name;
  const resistance = Math.min(1,racialStatusMultiplier(player, id)*(id==='disease' && traitOn('treeSyndrome')?2:1));
  if (!developer.forceStatus && resistance < 1 && Math.random() >= resistance) return;
  if (!developer.forceStatus && isImmune({
    player: true
  }, id)) return;
  if (!developer.forceStatus && id === "poisoned" && playerFlag("poisonImmune", false)) return;
  player.worldStatusStacks = player.worldStatusStacks || {};
  player.worldStatusHours = player.worldStatusHours || {};
  const old = player.states.includes(id) ? player.worldStatusStacks[id] || 1 : 0;
  player.worldStatusStacks[id] = def.stackable ? Math.min(def.maxStacks || 999, old + stacks) : 1;
  if (!player.states.includes(id)) player.worldStatusHours[id] = 0;
  if (id === "disease") {
    player.diseaseStacks += stacks * playerFlag("diseaseGain", 1);
    if (!player.states.includes(id)) player.states.push(id);
  } else if (!player.states.includes(id)) player.states.push(id);
}
function addStatus(a, spec, sourceActor=null) {
  if(spellState(a,'수정 관')||spellState(a,'차원 격리'))return;
  if(spec.id==='poison'&&spellState(a,'백독불침'))return;
  const change=spec.id==='wet'?spellState(a,'변질'):spec.id==='bleeding'&&!stateStacks(a,'magicRot')?spellState(a,'썩은 손길'):null;
  if(change){change.left=0;return spellTargetStatus(a,'magicRot',3,2,spellActor(change.source));}
  if(spellState(a,'공기 방울')&&['poison','smoke'].includes(spec.id)&&spec.inhaled)return;
  if(spellState(a,'불괴의 무장')&&spec.id==='magicDisarm'||spellState(a,'석화 피부')&&spec.id==='bleeding')return;
  if(battle?.spellLedger?.[a.id]?.lockImmune===spec.id){spellLedger(a).lockImmune=null;return;}
  if(spellState(a,'수중 호흡')&&['drowning','suffocation'].includes(spec.id))return;
  if(spec.id==='wet'&&spellState(a,'열막')){
   spellLedger(a).heatShield=5;spellState(a,'열막').left=0;return;
  }
  if(spec.id==='burning'){
   const chill=spellState(a,'냉각'),snow=spellState(a,'만년설');
   if(chill){chill.left=0;return;}
   if(snow&&snow.last!==battle.round){snow.last=battle.round;spellLedger(a).iceShield=Math.ceil(effective(a).hp*.05);return;}
  }
  if(sourceActor&&spec.id==='burning')spec={...spec,sourceId:sourceActor.id};
  if (thomasTakeStatus(a,spec,sourceActor)) return;
  const retaliate=isZakd(a) && sourceActor && zakdPositiveStatus(spec);
  if (isZakd(a)) {
    if (spec.id==='stat' && spec.amount<0) spec={...spec,amount:-spec.amount};
    else if (spec.id!=='stat' && !BATTLE_STATUSES[spec.id]?.beneficial && !zakdStatusEffects(BATTLE_STATUSES[spec.id]?.effects)) return;
  }
  if (drugImmunity(a,spec.id)) return;
  if (!developer.forceStatus && isImmune(a, spec.id) && !(spec.id === "stat" && (spec.amount || 0) > 0)) {
    log(`${actorName(a)}: ${STATE_LABELS[spec.id]} 면역`);
    return;
  }
  if (!battle || a.current.hp <= 0) return;
  spec=spellSpiritStatus(a,spec,sourceActor);
  if(!spec)return;
  const id = spec.id;
  if (!BATTLE_STATUSES[id]) return;
  STATE_LABELS[id] = BATTLE_STATUSES[id].name;
  if (!developer.forceStatus && (id === "poison" && hasFlag(a, "poisonImmune") || id === "fear" && hasFlag(a, "fearImmune") || id === "pain" && hasFlag(a, "painImmune"))) {
    log(`${actorName(a)}: ${STATE_LABELS[id]} 면역`);
    return;
  }
  const guardResistance=a.guarding&&!BATTLE_STATUSES[id]?.beneficial&&!(id==='stat'&&(spec.amount||0)>0)?a.guardProfile?.statusResistance??1:1;
  let chance = guardResistance * (spec.chance ?? 1) * (developer.forceStatus ? 1 : racialStatusMultiplier(a, id));
  if(spec.paralysis)chance+=spec.resistanceBonus||0;
  if (a.player && id==="fear" && traitOn("courage")) chance*=.5;
  if (!developer.forceStatus && id === "fear") chance *= flagValue(a, "fearChance", 1);
  if (!developer.forceStatus && id === "control") chance *= flagValue(a, "controlChance", 1);
  const uncertain=spellBad(spec)&&spellState(a,'불확정성');
  let success=Math.random()<clamp(chance,0,1);
  if(uncertain){uncertain.left=0;const second=Math.random()<chance;if(success!==second){success=true;spec={...spec,stacks:Math.ceil((spec.stacks||1)*.5),amount:spec.amount==null?undefined:spec.amount*.5};}}
  if(!success){
   if(spec.paralysis){const l=spellLedger(a);l.paralysisResisted=(l.paralysisResisted||0)+1;}
   return;
  }
  if (spec.id === 'stat' && spec.amount < 0) spec = {...spec, amount: spec.amount * flagValue(a, 'debuffAmount', 1)};
  let stacks = spec.stacks || 1;
  if(battle.randomStack>battle.round&&BATTLE_STATUSES[id].stackable&&id!=='stat'){
   stacks+=Math.random()<.5?2:-1;if(stacks<=0)return;
  }
  if(id==='magicRot'&&sourceActor&&spellLedger(sourceActor).rotBonus){stacks++;spellLedger(sourceActor).rotBonus=false;}
  const iron=spellState(a,'불굴');if(iron&&spellBad(spec))iron.count=Math.min(3,iron.count+1);
  if (id === "bleeding") stacks *= flagValue(a, "bleedGain", 1);
  if (!developer.forceStatus && id === "burning" && partDefense(a, spec.part || "torso") >= stacks) {
    log(`${actorName(a)}: 방어력으로 연소 무효`);
    return;
  }
  const current = a.statuses.find(s => s.id === id && s.part === spec.part && s.key === spec.key && s.amount === spec.amount && !!s.limbOnly === !!spec.limbOnly && !s.permanent),
    turns = Math.ceil((spec.turns ?? BATTLE_STATUSES[id]?.duration ?? 3) * flagValue(a, 'statusDuration_' + id, 1));
  if (current) {
    current.stacks = BATTLE_STATUSES[id]?.stackable === false ? 1 : Math.min(BATTLE_STATUSES[id]?.maxStacks || 999, current.stacks + stacks);
    current.turns = Math.max(current.turns, turns);
    current.addedRound = battle.round;
    if(spec.sourceId)current.sourceId=spec.sourceId;
    if (spec.sourceName) current.sourceName = spec.sourceName;
  } else a.statuses.push({
    ...spec,
    id,
    stacks: BATTLE_STATUSES[id]?.stackable === false ? 1 : Math.min(BATTLE_STATUSES[id]?.maxStacks || 999, stacks),
    turns,
    addedRound: battle.round
  });
  const curse=spellState(a,'저주의 표식');
  if(curse&&spellBad(spec)){curse.left=0;spellHarm(spellActor(curse.source),a,MAGIC[curse.id],curse.power);}
  if (id === "stun") a.ap = 0;
  clampActor(a);
  log(`${actorName(a)}: ${STATE_LABELS[id]} +${stacks}`);
  if (a.player) checkDeath((STATE_LABELS[id]||id)+' 상태이상으로 생존 능력치가 무너졌습니다.');
  if (retaliate) zakdRetaliate(a,sourceActor);
  return true;
}
function recoverPartsOneDay(body, missing = [], amount = 1, wounds = {}) {
  if (!body || body.fatal) return;
  const lost = new Set(missing);
  for (const [id, p] of Object.entries(body.parts)) if (p.hp > 0 && !lost.has(id) && !(wounds[id]>player.elapsedHours)) p.hp = Math.min(p.max, p.hp + amount);
}
function dailyRecovery() {
  if (!bodyRecoveryBlocked(player)) recoverPartsOneDay(player.body, [...missingParts()], playerFlag('dailyRecovery', 1),player.bleedingWounds);
  for (const [id, saved] of Object.entries(player.allyData || {})) {
    if (!player.allies[Number(id)]) continue;
    recoverPartsOneDay(saved.body, saved.missing || [], saved.namedId==='zakd' ? 10 : flagValue(saved, 'dailyRecovery', 1),saved.bleedingWounds);
  }
}
function clampResources() {
  if (!hasRun) return;
  syncHeroBody();
  if (player.body?.fatal && !player.dead) checkDeath("최대 체력 감소로 치명 부위가 손상되었습니다.");
  const s = getStats();
  for (const k of ["sp", "mp", "sanity"]) player.current[k] = clamp(player.current[k], 0, s[k]);
}

// congenitalMissing: 선천적으로 존재하지 않았던 부위 ID 목록. 재생 물약은 이 목록을 지우지 않습니다.
function congenitalParts(actor = player) {
  const owner = actor?.player ? player : actor;
  const parts = new Set(owner?.congenitalMissing ?? (owner?.traits || []).map(id => TRAITS[id]?.flags?.congenitalPart).filter(Boolean));
  for (const side of ['left', 'right']) {
    if(parts.has(side+'Shoulder'))parts.add(side+'Arm');
    if (parts.has(side + 'Arm')) parts.add(side + 'Hand');
    if (parts.has(side + 'Leg')) parts.add(side + 'Foot');
  }
  return parts;
}
// allowCongenital은 성소 의식 등 특별한 치료만 true로 전달합니다.
function restoreBodyPart(actor, part, allowCongenital = false) {
  if (bodyRecoveryBlocked(actor)) return false;
  if (!canRestoreLimb(actor, part, allowCongenital)) return false;
  const owner = actor.player ? player : actor;
  if (allowCongenital) owner.congenitalMissing = [...congenitalParts(actor)].filter(id => id !== part);
  actor.body.parts[part].hp = actor.body.parts[part].max;
  if(owner.regrowthDue)delete owner.regrowthDue[part];
  actor.missing = (actor.missing || []).filter(id => id !== part);
  if (actor.player) player.missing = actor.missing;
  const inventory = actor.player ? player.inventory : actor.inventory ||= {};
  const eq = actor.player ? player.equipped : actor.equipped ||= [];
  for (const id of [...eq]) if (GOODS[id]?.prosthetic === part) {
    eq.splice(eq.indexOf(id), 1);
    if (actor.player) addGood(id);else inventory[id] = (inventory[id] || 0) + 1;
  }
  return true;
}
