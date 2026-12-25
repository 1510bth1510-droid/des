"use strict";

// systems/clock.js: 관련 기능을 한 곳에 모아 관리합니다.
const DAYS_PER_YEAR = 120, DAYS_PER_MONTH = 10;
const HOURS_PER_YEAR = 24 * DAYS_PER_YEAR, HOURS_PER_MONTH = 24 * DAYS_PER_MONTH;
function timeInfo() {
  const absolute = 8 + player.elapsedHours,
    hour = Math.floor(absolute % 24),
    day = Math.floor(absolute / 24) + 1;
  return {
    hour,
    minute:player.clockMinutes || 0,
    day,
    year: Math.floor((day-1)/DAYS_PER_YEAR)+1,
    calendarYear: 1487 + Math.floor((day-1)/DAYS_PER_YEAR),
    month: Math.floor(((day-1)%DAYS_PER_YEAR)/DAYS_PER_MONTH)+1,
    monthDay: (day-1)%DAYS_PER_MONTH+1,
    period: daylightPeriod(player.elapsedHours,player.clockMinutes||0)
  };
}
function advanceHours(hours) {
  if (devFlag('freezeTime')) return;
  if (hours>0) syncPerishableFood();
  for (let i = 0; i < hours && !player.dead; i++) {
    player.elapsedHours++;
    for(const [key,effect] of Object.entries(player.fieldRegen||{})){
      const hero=key==='hero',target=hero?player:player.allies[key]===effect.kind?companionActor(Number(key)):null;
      if(target&&target.current.hp>0&&player.elapsedHours<=effect.until){
       healBody(target,Math.ceil((hero?getStats():effective(target)).hp*.06));
       if(!hero)saveCompanion(Number(key),target);
      }
      if(!target||player.elapsedHours>=effect.until)delete player.fieldRegen[key];
    }
    tickEvolutionEggs();
    nutritionHour();
    player.environment||={seed:environmentHash(player.runId||'distortio')};
    tickEnvironmentHour();if(player.dead)break;
    chargeBankFees();
    expireBleeding();
    advanceChefCustomers();
    expireFoodPoisoning();
    expireIntoxication();
    expireOutdoorDrugs();
    tickPrisonBrand();
    if (player.elapsedHours%24===0 && traitOn('pettyCitizen') && player.equipped.some(id=>GOODS[id]?.price>Math.max(500,combatPower()*20) || player.social==='commoner' && /왕실|귀족/.test(GOODS[id]?.name||''))) changeSanity(-.5,'event');
    collectKnightTuition();
    teacherPayroll();
    for (const id of ["disease", "curse"]) {
      if (!player.states.includes(id)) continue;
      player.chronicHours[id]++;
      if (player.chronicHours[id] >= HOURS_PER_MONTH) {
        player.chronicHours[id] -= HOURS_PER_MONTH;
        const keys = Object.keys(STAT_DEFS),
          k = keys[Math.floor(Math.random() * keys.length)];
        const amount = id === "disease" ? (player.diseaseStacks || 1) * playerFlag("diseaseDamage", 1)*(traitOn("treeSyndrome")?3:1) : playerFlag("curseDamage", 1);
        player.chronicDebt[id] += amount;
        const loss = Math.floor(player.chronicDebt[id]);
        player.chronicDebt[id] -= loss;
        if (loss) {
          player.stats[k] -= loss;
          worldNotes.push(`${STATE_LABELS[id]}: ${STAT_DEFS[k].label} -${loss}`);
          if(checkDeath((STATE_LABELS[id]||id)+'의 장기적인 영향으로 '+STAT_DEFS[k].label+' 수치가 '+loss+' 감소했습니다.'))return;
        }
      }
    }
    tickCustomWorldStatuses();
    if (player.elapsedHours % 24 === 0) {tickResidenceTraits();newLifeDay();thomasDay();processDay();if (!recoveringSanity && player.fatigue>=75) changeSanity(-2);}
    if ((8 + player.elapsedHours) % 24 === 0 && !player.dead) dailyRecovery();
    checkDeath("질병 또는 저주로 생존 능력치를 잃었습니다.");
  }
  if (hours>0 && !player.dead) advanceWorkshops();
  updateGoals();
  clampResources();
  if (hours>0) queueJourneyAutosave();
}
function spendTime(hours = 0, fatigue = 0, recovery, recoveryMultiplier = 1) {
  advanceHours(hours);
  if (player.dead) return;
  const efficiency = recoveryMultiplier * (recovery === "sleep" ? playerFlag("sleep", 1)*(traitOn('nightmares')?.65:1) : 1);
  player.fatigue = playerFlag("noFatigue", false) ? 0 : clamp(player.fatigue + fatigue - (recovery === "rest" ? hours * 5 * efficiency : recovery === "sleep" ? hours * 10 * efficiency : 0), 0, 100);
  if (devFlag('noFatigue')) player.fatigue = 0;
  if (recovery === 'sleep' && hours > 0 && !player.dead) rerollSleepIdentity();
  if (recovery) {
    if (recovery==='sleep') changeSanity(traitOn('nightmares')?-Math.min(hours,8)*.5:Math.min(hours,8)*.5,'sleep');
    const s = getStats();
    for (const [k, n] of Object.entries(recovery === "sleep" ? {
      sp: 20,
      mp: 10
    } : {
      sp: 10,
      mp: 5
    })) player.current[k] = Math.min(s[k], player.current[k] + hours * n * efficiency);
  }
}
function forceSleep() {
  if (player.dead || playerFlag('noFatigue', false) || devFlag('noFatigue')) {
    player.fatigue = 0;
    return false;
  }
  if (player.fatigue < 100) return false;
  const previous = sleepShelter;
  if (currentEvent === 'inn') sleepShelter = 'inn';
  const hours = Math.ceil(40 / (10 * playerFlag('sleep', 1)*(traitOn('nightmares')?.65:1)));
  spendTime(hours, 0, 'sleep');
  if (!player.dead) {
    player.fatigue = 60;
    currentEvent = 'forcedSleep';
    encounterShop = null;
    EVENTS.forcedSleep.text = `몸이 다음 움직임을 받아 주지 않았다. 당신은 잠들기로 정할 틈도 없이 의식을 놓쳤다. ${hours}시간 뒤 깨어났을 때에는 몸을 일으킬 힘이 조금 돌아와 있었다.`;
    sleepRisk();
  }
  sleepShelter = previous;
  return true;
}
function sleepRisk() {
  if (player.dead || sleepShelter === 'inn' || travelAtSea() || player.inventory.travelTent > 0) return false;
  const roll = Math.random();
  if ((getStats().up >= 70 || player.fame <= -50) && roll < .01) {
    die('무방비 상태에서 습격을 받아 살해당했습니다.');
    return true;
  }
  if (roll < .03) {
    const ids = Object.keys(REGIONS).filter(id => id !== player.region && REGIONS[id].continent === currentRegion().continent);
    if (ids.length) {
      const country=jurisdiction();
      movePlayerToRegion(ids[Math.floor(Math.random() * ids.length)]);
      syncLocalWarrants(country);
      if (!player.visited.includes(player.region)) player.visited.push(player.region);
    }
    player.travel = null;
    player.location = 'gate';
    currentEvent = 'sleepKidnap';
    encounterShop = null;
    return true;
  }
  if (roll < .09) {
    for (const [id, n] of Object.entries(player.inventory)) announceItem(id, -n);
    for (const id of player.equipped) announceItem(id, -1);
    player.inventory = {};
    player.equipped = [];
    player.accessorySlots = {};
    currentEvent = 'sleepTheft';
    encounterShop = null;
    syncHeroBody();
    checkDeath('장비를 잃어 생존 능력치가 바닥났습니다.');
    return true;
  }
  return false;
}
