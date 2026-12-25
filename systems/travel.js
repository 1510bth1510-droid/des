"use strict";

// 방향에 상관없이 같은 거리표를 읽습니다. 예: 중앙:동과 동:중은 한 값입니다.
function pairDistance(table, a, b) {
  return table[`${a}:${b}`] ?? table[`${b}:${a}`];
}
const TRAVEL_EVENT_SCALE=10;
function facilityPosition(service = 'gate', region = player.region) {
  if (service === 'quest' && player.guild.active) return facilityPosition(resolveAreaId(region, 'guild') || 'gate', region) + player.guild.active.quest.travelEvents*TRAVEL_EVENT_SCALE;
  return (areaAt(region, service)?.position ?? TRAVEL_RULES.facilities[service] ?? 0)*TRAVEL_EVENT_SCALE;
}
const WORLD_ATLAS = CONTENT_DATA.settings.worldAtlas;
let atlasCache = {origin:null, paths:new Map()};

function atlasRoutesFrom(origin, landOnly = false) {
  if (!WORLD_ATLAS?.routes[origin]) return null;
  if (atlasCache.origin !== origin) atlasCache = {origin, paths:new Map()};
  if (atlasCache.paths.has(landOnly)) return atlasCache.paths.get(landOnly);
  const distances = {[origin]: 0}, previous = {};
  const remaining = new Set(Object.keys(WORLD_ATLAS.routes));
  while (remaining.size) {
    let current = null, shortest = Infinity;
    for (const id of remaining) if ((distances[id] ?? Infinity) < shortest) {
      current = id;
      shortest = distances[id];
    }
    if (!current) break;
    remaining.delete(current);
    for (const [to, edge] of Object.entries(WORLD_ATLAS.routes[current])) {
      if (landOnly && edge.mode !== 'land') continue;
      const steps=edge.steps*TRAVEL_EVENT_SCALE;
      const cost = shortest + steps;
      if (cost >= (distances[to] ?? Infinity)) continue;
      distances[to] = cost;
      previous[to] = {from: current, to, ...edge,steps};
    }
  }
  const result={distances,previous};
  atlasCache.paths.set(landOnly,result);
  return result;
}

function directShipRoute(from,to) {
  const edge=WORLD_ATLAS?.routes[from]?.[to];
  return edge?.mode==='ship' ? [{from,to,...edge,steps:edge.steps*TRAVEL_EVENT_SCALE}] : null;
}
function journeyRoute(from, to, transport = null) {
  if (from === to) return [];
  if (transport==='ship') {
    const direct=directShipRoute(from,to);
    if (direct) return direct;
  }
  const originIsland=WORLD_ATLAS?.regions[from]?.island;
  const sameIsland=originIsland!==undefined && originIsland===WORLD_ATLAS?.regions[to]?.island;
  const landPaths=(transport==='land' || sameIsland) ? atlasRoutesFrom(from,true) : null;
  const paths=transport==='land' || landPaths?.distances[to]!==undefined ? landPaths : atlasRoutesFrom(from);
  if (!paths || paths.distances[to] === undefined) return null;
  const route = [];
  for (let id = to; id !== from;) {
    const edge = paths.previous[id];
    route.unshift(edge);
    id = edge.from;
  }
  return route;
}

function travelAtSea(trip = player.travel) {
  if (!trip?.route) return false;
  let step = trip.total - trip.remaining - (trip.departure || 0);
  for (const edge of trip.route) {
    if (step < 0) return false;
    if (step < edge.steps) return edge.mode === 'ship';
    step -= edge.steps;
  }
  return false;
}

function wanderAcrossBorder() {
  if (player.travel || (player.wanderEvents || 0) < 10) return false;
  player.wanderEvents -= 10;
  const neighbors = Object.entries(WORLD_ATLAS?.routes[player.region] || {})
    .filter(([, edge]) => edge.mode === 'land').map(([id]) => id);
  if (!neighbors.length || Math.random() >= .05) return false;
  const target = neighbors[Math.floor(Math.random() * neighbors.length)];
  const previousRegion=player.region;
  movePlayerToRegion(target);
  player.location = 'gate';
  if (!player.visited.includes(target)) player.visited.push(target);
  if (!player.openContinents.includes(REGIONS[target].continent)) player.openContinents.push(REGIONS[target].continent);
  if (checkTownGate(previousRegion) || pigeonRaid(previousRegion)) return true;
  EVENTS.regionDiscovery.text = `길을 잇다 보니 ${REGIONS[target].name}의 경계에 닿았다. 지나온 쪽과 다른 지형이 앞에 펼쳐졌다. 당신은 이제 이곳에서 갈 길을 정해야 했다.`;
  return arrive('regionDiscovery', {keepLocation:true, keepChanges:true});
}

function regionDistance(from, to) {
  if (from === to) return 0;
  const a = REGIONS[from],
    b = REGIONS[to];
  if (!a || !b) return Infinity;
  if (WORLD_ATLAS) {
    const route=journeyRoute(from,to);
    return route ? route.reduce((total,edge)=>total+edge.steps,0) : Infinity;
  }
  const direct = a.neighbors?.[to] ?? b.neighbors?.[from];
  if (direct !== undefined) return direct*TRAVEL_EVENT_SCALE;
  if (a.continent === b.continent) return (pairDistance(TRAVEL_RULES.regionDistances, from, to) ?? TRAVEL_RULES.fallbackRegionDistance)*TRAVEL_EVENT_SCALE;
  const crossing = pairDistance(TRAVEL_RULES.continentDistances, a.continent, b.continent);
  return crossing === undefined ? Infinity : (crossing + (TRAVEL_RULES.regionOffsets[from] || 0) + (TRAVEL_RULES.regionOffsets[to] || 0))*TRAVEL_EVENT_SCALE;
}
function travelCost(from, to, fromService = 'gate', toService = 'gate', transport = null) {
  const ride=player.newLife.horse&&transport!=='ship'?.5:1;
  if (from === to) return Math.ceil(Math.abs(facilityPosition(fromService, from) - facilityPosition(toService, to))*(traitOn('badDirection')?1.5:1)*ride);
  const route=transport && WORLD_ATLAS ? journeyRoute(from,to,transport) : null;
  const distance=transport && WORLD_ATLAS ? route?.reduce((total,edge)=>total+edge.steps,0) ?? Infinity : regionDistance(from,to);
  return Math.ceil((facilityPosition(fromService, from) + distance + facilityPosition(toService, to))*(traitOn('badDirection')?1.5:1)*ride);
}
function distanceSteps(from, to) {
  return travelCost(from, to, from === player.region ? player.location : 'gate');
}
function regionServices(id) {
  return Object.keys(REGIONS[id]?.areas || {}).filter(area => REGIONS[id].areas[area].kind !== 'gate' && areaKnown(id, area));
}
function serviceName(id, region = player.region) {
  if (id === 'quest') return '의뢰 장소';
  return areaAt(region, id)?.name || SHOPS[id]?.name || id;
}
function setDestination(region, service = null, transport = null) {
  if (player.mine || smithShiftActive()) return;
  if (battle || player.dead || player.prison || player.arena || currentEvent==='lawGate' || pendingLoot.length || hasLooseGoods() || travelAtSea()) return;
  if (!regionKnown(region)) return notify('미발견 지역 또는 항로.');
  if (service && !regionServices(region).includes(resolveAreaId(region, service))) return notify('그 지역에는 해당 시설이 없습니다.');
  const target = resolveAreaId(region, service || 'gate');
  if (!target) return notify('해당 세부 지역이 없습니다.');
  const route = journeyRoute(player.region, region, transport);
  const ship = route?.some(edge => edge.mode === 'ship');
  if (player.caravanSelecting) return setCaravanDestination(region,target);
  if (ship && transport !== 'ship') return notify('해로 이동 필요.');
  const steps = travelCost(player.region, region, player.location, target, transport);
  if (!Number.isFinite(steps)) return notify('이동 경로가 없습니다.');
  if (!steps) {
    if (player.location !== target) {
      if (target==='blackMarket') return;
      enterFacility(target);
      render();
      return;
    }
    if (areaAt(region, target)?.kind === 'guild') openGuildHall();else notify('이미 그 장소에 있습니다.');
    return;
  }
  const scale=traitOn('badDirection')?1.5:1;
  player.travel = {
    kind: 'world',
    distanceScale:TRAVEL_EVENT_SCALE,
    destination: region,
    service: target,
    remaining: steps,
    total: steps,
    route:route?.map(edge=>({...edge,steps:Math.ceil(edge.steps*scale)})),
    departure: region === player.region ? 0 : Math.ceil(facilityPosition(player.location, player.region)*scale)
  };
  notify(`${REGIONS[region].name} / ${serviceName(target, region)}까지 ${steps}이벤트`);
  render();
}
function enterFacility(service, blackMarketArrival=false) {
  const id = resolveAreaId(player.region, service) || service,
    area = areaAt(player.region, id);
  if (id==='blackMarket' && (!areaKnown(player.region,id) || player.location!==id && !blackMarketArrival)) return false;
  if (id==='home' && !player.homes.includes(player.region)) return false;
  player.location = id;
  if (!area) return arrive('camp');
  if (area.kind === 'guild') return openGuildHall();
  if (area.kind === 'inn') return openInn();
  if (area.kind === 'market' && discoverBazaarBeggars()) return true;
  if (area.kind === 'market') return arrive(Math.random()<.15?'marketFavor':'market', {
    keepLocation: true,
    keepChanges: true
  });
  if (area.kind === 'shop') return arrive('shop_' + area.shopId, {
    keepLocation: true,
    keepChanges: true
  });
  if (area.event === 'visitLandmark') EVENTS.visitLandmark.text = area.name + '에 이르자 사람들이 이곳을 찾는 흔적이 보였다. 오래 머문 자리와 새로 손본 부분이 나란히 남아 있었다. 당신도 잠깐 멈춰 살필 수 있었다.';
  if (area.event) return arrive(area.event, {
    keepLocation: true,
    keepChanges: true
  });
  return arrive('regionDiscovery', {
    keepLocation: true,
    keepChanges: true
  });
}
// 한 번의 이동은 하나의 이벤트 진행입니다. 마지막 이동에서는 목적지 도착 서술을 출력합니다.
function migrateTravelDistance(trip) {
  if (!trip || trip.distanceScale===TRAVEL_EVENT_SCALE) return;
  if (Array.isArray(trip.route)) {
    trip.route=trip.route.map(edge=>({...edge,steps:edge.steps*TRAVEL_EVENT_SCALE}));
  }
  for (const key of ['total','remaining','departure','delay']) {
    if (Number.isFinite(trip[key])) trip[key]*=TRAVEL_EVENT_SCALE;
  }
  trip.distanceScale=TRAVEL_EVENT_SCALE;
}
function advanceTravel() {
  const trip = player.travel;
  if (!trip) return false;
  if (WORLD_ATLAS && !Array.isArray(trip.route) && player.region !== trip.destination) {
    const route = journeyRoute(player.region, trip.destination);
    if (!route || route.some(edge => edge.mode === 'ship')) {
      player.travel = null;
      notify('경로 변경. 목적지 재설정 필요.');
      render();
      return true;
    }
    trip.route = route;
    trip.departure = facilityPosition(player.location, player.region);
    trip.total = trip.remaining = trip.departure + route.reduce((sum, edge) => sum + edge.steps, 0) + facilityPosition(trip.service, trip.destination);
  }
  const atSea = travelAtSea(trip);
  spendTime(TRAVEL_RULES.hoursPerStep, TRAVEL_RULES.fatiguePerStep);
  if (player.dead || forceSleep() || player.travel !== trip) return true;
  if (trip.delay>0) {
    trip.delay--;
    trip.total--;
    trip.remaining--;
    return false;
  }
  trip.remaining--;
  const traveled=trip.total-trip.remaining-(trip.departure||0);
  let edgeEnd=0;
  for (const edge of trip.route || []) {
    edgeEnd+=edge.steps;
    if (edgeEnd>traveled) break;
    if (edgeEnd!==traveled) continue;
    const previousRegion=player.region;
    movePlayerToRegion(edge.to);
    player.location='gate';
    if (!player.visited.includes(edge.to)) player.visited.push(edge.to);
    if (!player.openContinents.includes(REGIONS[edge.to].continent)) player.openContinents.push(REGIONS[edge.to].continent);
    if (checkTownGate(previousRegion,trip.remaining>0?{}:{service:trip.service,quest:trip.kind==='quest'}) || pigeonRaid(previousRegion)) {
      if (!trip.remaining) player.travel=null;
      render();
      return true;
    }
  }
  if (trip.remaining > 0) {
    if (atSea) {
      EVENTS.seaVoyage.text = `배는 ${REGIONS[trip.destination].name} 쪽으로 항로를 이었다. 갑판의 작은 일들이 육지에서의 걸음을 대신했다. 닿기까지는 아직 ${trip.remaining}구간이 남아 있었다.`;
      arrive('seaVoyage', {keepLocation:true});
      render();
      return true;
    }
    return false;
  }
  return finishWorldTravel(trip);
}
function finishWorldTravel(trip){
  player.travel = null;
  const previousRegion=player.region;
  movePlayerToRegion(trip.destination);
  pilgrimArrival();
  if (!player.visited.includes(player.region)) player.visited.push(player.region);
  if (checkTownGate(previousRegion,{service:trip.service,quest:trip.kind==='quest'}) || (trip.kind!=='quest' && discoverShepherdReturn()) || pigeonRaid(previousRegion)) {render();return true;}
  if (trip.kind === 'quest') {
    player.location = 'quest';
    const active = player.guild.active;
    if (active && active.instanceId === trip.questId) {
      active.stage = 'objective';
      arrive('questSite');
    } else arrive('camp');
  } else {
    if (areaAt(trip.destination, trip.service)?.kind === 'gate') EVENTS.regionDiscovery.text = `${currentRegion().name}에 닿자 여행을 마칠 자리가 눈앞에 놓였다. 지나온 길에서 필요한 표식은 이제 등 뒤에 남았다. 여기서부터는 도착한 곳의 사정에 맞춰 움직여야 했다.`;
    enterFacility(trip.service,trip.service==='blackMarket');
  }
  render();
  return true;
}
function openInn() {
  if (battle || player.dead || !currentRegion().inn) return notify('이 지역에는 여관이 없습니다.');
  if (!atFacility('inn')) return setDestination(player.region, 'inn');
  markService('inn');
  arrive('inn', {
    keepLocation: true
  });
  render();
}
const INN_STAY_PRICE=15, INN_STAY_HOURS=8;
function sleepAtInn() {
  if(player.fatigue<=20)return notify('수면: 피로도 20 초과 필요.');
  if (battle || player.dead || currentEvent !== 'inn' || encounterShop?.refused || player.gold < INN_STAY_PRICE) return notify('여관에서 숙박료 '+INN_STAY_PRICE+'동화가 필요합니다.');
  player.gold -= INN_STAY_PRICE;
  sleepShelter = 'inn';
  spendTime(INN_STAY_HOURS, 0, 'sleep');
  sleepShelter = 'outdoors';
  if (!player.dead) {
    currentEvent = 'inn';
    typeToken = '';
  }
  render();
}

const TRAVEL_SHORTCUTS = ['shortcutDen','shortcutBridge','shortcutBandits','shortcutMaze'];
function discoverTravelShortcut() {
  const trip=player.travel;
  if (!trip || trip.kind!=='world' || trip.remaining<2 || trip.shortcutSeen || travelAtSea(trip) || Math.random()>=.15) return false;
  const choices=TRAVEL_SHORTCUTS.filter(id=>!eventBlocked(id));
  if (!choices.length) return false;
  const id=choices[Math.floor(Math.random()*choices.length)];
  if (!arrive(id,{keepLocation:true})) return false;
  trip.shortcutSeen=true;
  trip.shortcutEvent=id;
  if (id==='shortcutBandits' && currentEvent===id) startBattle(['bandit','bandit','bandit'],{shortcutEvent:id});
  render();
  return true;
}
function shortenTravel(trip,maximum=3) {
  const traveled=trip.total-trip.remaining-(trip.departure || 0);
  let edgeEnd=0;
  for (const [index, edge] of (trip.route || []).entries()) {
    edgeEnd+=edge.steps;
    if (edgeEnd<=traveled) continue;
    if (edge.mode!=='land') return 0;
    const saved=Math.max(0,Math.min(maximum,edge.steps-1,edgeEnd-traveled-1,trip.remaining-1));
    trip.route[index]={...edge,steps:edge.steps-saved};
    trip.total-=saved;
    trip.remaining-=saved;
    return saved;
  }
  const saved=Math.min(maximum,trip.remaining-1);
  trip.total-=saved;
  trip.remaining-=saved;
  return saved;
}
function delayTravel(trip, steps) {
  trip.remaining+=steps;
  trip.total+=steps;
  trip.delay=(trip.delay || 0)+steps;
}
function resolveTravelShortcut(index) {
  const trip=player.travel;
  if (currentEvent==='shortcutMaze'&&index===2&&traitOn('lucky')&&trip) {const saved=shortenTravel(trip);choiceResult={title:'운 좋은 길 찾기',text:"우연히 익숙한 표식을 발견해 무사히 길을 찾았습니다. 남은 이동 -"+saved,random:true};render();return true;}
  if (index!==0 || !trip || trip.shortcutEvent!==currentEvent || !TRAVEL_SHORTCUTS.includes(currentEvent) || currentEvent==='shortcutBandits') return false;
  const agility=getStats().agi;
  let text;
  if (currentEvent==='shortcutDen' && !stealthSucceeds(agility>=18 || traitOn('unnoticed'))) {
    startBattle(['goblin','goblin','kobold'],{shortcutEvent:currentEvent,notice:'몬스터들이 당신을 발견했습니다.'});
    render();
    return true;
  }
  if (currentEvent==='shortcutBridge' && agility<28) {
    delayTravel(trip,5);
    const foot=['leftFoot','rightFoot'].find(id=>player.body?.parts[id]?.hp>0);
    const damage=foot ? damagePart(player,foot,5) || 0 : 0;
    text='발판이 부서져 길을 돌아갑니다. 남은 이동 이벤트 +5'+(damage ? " / "+BODY_PARTS[foot]+" HP -"+damage : '');
    checkDeath();
  } else if (currentEvent==='shortcutMaze' && Math.random()<.5) {
    delayTravel(trip,4);
    text='갈림길을 잘못 들어 길을 되짚습니다. 남은 이동 이벤트 +4';
  } else {
    const saved=shortenTravel(trip);
    text=saved ? "지름길을 통과했습니다. 남은 이동 이벤트 -"+saved : '샛길을 통과해 기존 경로에 합류했습니다.';
  }
  if (!player.dead) choiceResult={title:'지름길',text,random:true};
  render();
  return true;
}
