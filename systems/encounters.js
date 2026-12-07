"use strict";

// systems/encounters.js: 관련 기능을 한 곳에 모아 관리합니다.
function currentRegion() {
  return regionView(player.region) || regionView('central_town');
}
function regionEventWeight(event) {
  const d = currentRegion().difficulty;
  const hostile = event.hostile || event.enemy || event.enemies?.length || event.enemyGroups?.length || event.enemyPool?.length || ["ambush", "swamp", "cursedRelic"].includes(event.id);
  const friendly = event.friendly || event.shop || ["companion", "helper", "mage", "moon", "rest", "sleep", "training", "poisonCare"].includes(event.id);
  const origin=originWeight(event);
  return origin*(hostile ? (1 + (d - 1) * .8)*(player.newLife.pilgrim&&(event.ambush||/ambush|raid|습격/i.test((event.id||'')+' '+(event.title||'')))?2:1) : friendly ? Math.max(.2, 1 - (d - 1) * .15) : 1);
}
function markService(service) {
  const key = player.region + ":" + service;
  if (!player.visitedServices.includes(key)) {
    player.visitedServices.push(key);
    recordJourney("방문 / "+serviceName(service));
  }
}
function regionKnown(id) {
  if (developer.enabled) return !!REGIONS[id];
  const r = REGIONS[id];
  return !!r && (player.openContinents || []).includes(r.continent) && (!r.hidden || player.visited.includes(id));
}
function canAttackEncounter() {
  if (encounterShop?.id===UCUS_SHOP) return false;
  if(hasBattleAftermath())return false;
  return !!encounterShop || ['injuredTraveler', 'residentMeeting', 'companion', 'helper', 'moon', 'mage', 'training', 'veteran', 'routeDiscovery', 'thanks', 'inn'].includes(currentEvent);
}
function attackEncounter() {
  if (battle || player.dead || !canAttackEncounter()) return;
  const merchant=encounterShop;
  const till=encounterShop?.coins?{...encounterShop.coins}:null;
  const attachTill=()=>{if(!till||!battle)return;const foe=battle.actors.find(a=>a.side==='enemy');changeBag(foe.inventory,till);foe.reward={...foe.reward,gold:0};merchant.coins={};};
  if (encounterShop?.counterfeits) {
    const known=player.fraudsterKnown || traitOn('detectLies');
    startBattle('bandit',{fraudster:true,enemyTemplate:{name:known?'사기꾼 보부상':'보부상',race:'human',inventory:{},reward:{gold:30,xp:25}},
      notice:known?'사기꾼이 보따리를 내던지고 무기를 꺼냈습니다.':'보부상이 보따리를 내려놓고 무기를 꺼냈습니다.'});
    attachTill();
    if (!known && battle) {
      player.stats.up+=5;
      changeFame(-2);
    }
    render();
    return;
  }
  player.stats.up=Math.max(0,player.stats.up+5);
  changeFame(-2);
  notify('습격으로 명성이 2 내려갔습니다.');
  const shop = encounterShop?.id;
  if (shop==='moriel') {
    changeAffinity('moriel',-80);
    const template=morielTemplate(NAMED.moriel,encounterShop.stock);
    startBattle('named:moriel',{enemyTemplate:template,notice:'모리엘이 장부를 덮고 무기를 꺼낸다.'});
    attachTill();
    if (battle) gainWorldState('bounty');
    render();
    return;
  }
  const cartMerchant=['helper','thanks'].includes(currentEvent);
  const passerby=['residentMeeting','injuredTraveler'].includes(currentEvent) ? player.roadPerson : null;
  const kind=shop || cartMerchant ? 'merchant' : passerby?.kind || 'traveler';
  const race=cartMerchant ? 'human' : passerby?.race || (currentEvent==='residentMeeting'?encounterRace:rollResidentRace(currentRegion()));
  const npc=shop?SOCIAL_NPCS['role_'+CONTENT_DATA.settings.npcProfessions.shopRoles[shop]]||SOCIAL_NPCS.merchant:passerby?npcCombatProfession(passerby):SOCIAL_NPCS[kind];
  const goods=shop ? [...encounterShop.stock] : kind==='merchant' ?
    rollWeaponBatch(reserveUniqueStock(generateShopStock(shopTier('peddler'),'peddler'))) :
    rollItemTable(npc.loot,{unique:true});
  const gear=kind==='merchant' ? merchantWeapons(goods,race) : npc.equipped || [];
  ENEMIES.socialEncounter={
    ...npc,name:visibleRace(race)+' '+npc.name,job:npc.job||(kind==='merchant'?'merchant':undefined),race,applyRaceStats:true,equipped:gear,
    arts:kind==='merchant'?merchantArts(goods,race):npc.arts || ['basic'],
    inventory:gear.some(id=>GOODS[id]?.weaponType==='musket')?{gunpowder:5,musketBall:5}:{},
    stats:{...npc.stats}
  };
  startBattle(['socialEncounter']);
  attachTill();
  if (battle) {
    battle.socialLoot = [...goods, ...gear.filter(id=>!goods.includes(id)), ...bagItems(battle.actors.find(a => a.side === 'enemy')?.inventory,false)];
    battle.socialType = shop ? 'shop' : 'person';
  }
  render();
}
function receiveSocialLoot(items, type) {
  gainWorldState(type === 'shop' ? 'bounty' : 'wanted');
  pendingLoot = [...items];
  lootOrigin = type;
  if(!hasBattleAftermath()){
    if (pendingLoot.length) currentEvent = 'loot';
    else arrive('camp',{keepChanges:true});
  }
  typeToken = '';
}
function claimLoot(id, count = 1) {
  const amount = Math.min(Math.max(1, Math.floor(count)), pendingLoot.filter(x => x === id).length, (isStackableGood(id) ? canAddGood(id) ? Infinity : 0 : Math.max(0,limits().inventory-inventoryCount())));
  if (!amount) return;
  for (let i = 0; i < amount; i++) pendingLoot.splice(pendingLoot.indexOf(id), 1);
  withItemSource('event',()=>addGood(id, amount));
  if (lootOrigin==='tower') {
    const found=player.tower.foundGoods ||= [];
    if (!found.includes(id)) found.push(id);
  }
  if (!pendingLoot.length) {
    const resumeEncounter=['sparring','tower','field'].includes(lootOrigin);
    lootOrigin = null;
    if(!resumeEncounter && !hasBattleAftermath())arrive('camp',{keepChanges:true});
  }
  render();
}
function discardOwned(id) {
  if (spoilageItemLocked(id)) return;
  if (player.dead || battle || !genuineCount(id)) return;
  addGood(id, -1);
  render();
}
function abandonLoot() {
  const resumeEncounter=['sparring','tower','field'].includes(lootOrigin);
  pendingLoot = [];
  lootOrigin = null;
  if(!resumeEncounter && !hasBattleAftermath())arrive('camp',{keepChanges:true});
  render();
}
function visibleRace(value) {
  const id = raceIdOf(value);
  if (raceHasAncestor(id, 'undead')) return getStats().wis <= 20 ? '인간' : '언데드' + (id === 'undead' ? '' : " / " + RACES[id].name);
  return RACES[id]?.name || value;
}

const PASSERBY_WEIGHTS=[
  ['resident',460],['traveler',340],['adventurer5',100],['adventurer4',50],
  ['adventurer3',30],['adventurer2',15],['adventurer1',5]
];
function generatePasserby(race) {
  let roll=Math.random()*1000;
  for (const [kind,weight] of PASSERBY_WEIGHTS) {
    roll-=weight;
    if (roll<0 && SOCIAL_NPCS[kind]) return {kind,race,job:chooseNpcProfession()};
  }
  return {kind:'traveler',race,job:chooseNpcProfession()};
}
