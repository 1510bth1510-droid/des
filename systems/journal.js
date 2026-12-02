"use strict";

function newJournal() {
  return {items:{}, enemies:{}, named:{}, records:[], notes:''};
}
function discoverJournalEntry(category, id, definition) {
  const entries=player.journal[category];
  if (!id || !definition || Object.hasOwn(entries,id) || Object.keys(entries).length>=2000) return;
  const {name,description}=definition;
  entries[id]={name, description:description || '', day:timeInfo().day, region:player.region};
  if (category==='items') entries[id].detail=[definition.category, definition.grade ? definition.grade+'급' : ''].filter(Boolean).join(" / ");
  if (category==='enemies') {
    const stats=definition.stats || {};
    const range=value=>Array.isArray(value) ? value.join('~') : value;
    entries[id].detail=['hp','agi','def'].filter(key=>stats[key]!==undefined).map(key=>STAT_DEFS[key].label+' '+range(stats[key])).join(" / ");
  }
}
function recordJourney(text, key='') {
  const records=player.journal.records;
  const previous=key && records.find(entry=>entry.key===key);
  if (previous) { previous.text=text; return; }
  records.push({text,key,day:timeInfo().day,region:player.region});
  if (records.length>200) records.shift();
}
function recordNamedMeeting(id) {
  discoverJournalEntry('named',id,NAMED[id]);
}
function syncJournalDiscoveries() {
  refreshCreatureJournalNames();
  for (const id of [...Object.keys(player.inventory),...player.equipped]) discoverJournalEntry('items',id,GOODS[id]);
  for (const id of Object.keys(player.importantItems)) discoverJournalEntry('items',id,IMPORTANT_GOODS[id]);
  if (player.guild.active) {
    player.importantItems.questLetter=1;
    discoverJournalEntry('items','questLetter',IMPORTANT_GOODS.questLetter);
  } else delete player.importantItems.questLetter;
  for (const id of new Set([...Object.keys(player.namedState),...player.allies.filter(id=>id.startsWith('named:')).map(id=>id.slice(6))])) recordNamedMeeting(id);
  for (const actor of battle?.actors || []) {
    if (actor.namedId) recordNamedMeeting(actor.namedId);
    else if (actor.side==='enemy' && actor.templateId && !battle.sparring) discoverJournalEntry('enemies',actor.templateId,actor.templateId==='socialEncounter' ? actor : ENEMIES[actor.templateId]);
  }
}
function questLetterDetails(active) {
  const quest=active.quest;
  const reward=quest.reward;
  const goods=[...Object.entries(reward.goods || {}).map(([id,n])=>[GOODS[id]?.name || id,n]),...Object.entries(reward.important || {}).map(([id,n])=>[IMPORTANT_GOODS[id]?.name || id,n])];
  const origin=active.originArea || 'guild';
  return [
    quest.description,
    "수행 장소 / "+REGIONS[active.region].name+" / "+quest.location,
    "제출 장소 / "+REGIONS[active.originRegion].name+" / "+serviceName(origin,active.originRegion),
    "보상 / "+(reward.gold || 0)+"동화 / 경험치 "+(reward.xp || 0)+" / 길드 실적 "+(quest.merit || 0),
    ...goods.map(([name,n])=>"보상 물품 / "+name+" x"+n)
  ];
}
