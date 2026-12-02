"use strict";

// systems/persistence.js: 관련 기능을 한 곳에 모아 관리합니다.
function validAchievements(value) {
  return Object.fromEntries(Object.entries(value || {}).filter(([id,day])=>Object.hasOwn(ACHIEVEMENTS,id) && Number.isSafeInteger(day) && day>0));
}
function validLastRunFame(value){return Number.isFinite(value)&&Math.abs(value)<=1000?value:null;}
function readMeta() {
  try {
    const m = JSON.parse(localStorage.getItem(META_KEY));
    if (m && Number.isFinite(m.bank) && m.bank >= 0) return {
      bank: m.bank===0?0:Math.max(100,Number.isFinite(m.lastReward)&&m.runs?m.lastReward:m.bank),
      lastReward: m.lastReward || 0,
      lastDeath: m.lastDeath || null,
      lastRunFame: validLastRunFame(m.lastRunFame??m.lastDeath?.fame),
      pointsRule: 3,
      runs: m.runs || 0,
      awarded: m.awarded || [],
      achievements: validAchievements(m.achievements)
    };
  } catch {}
  return {
    bank: 100,
    lastRunFame:null,
    runs: 0,
    awarded: [],
    achievements:{}
  };
}
function saveMeta() {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
    return true;
  } catch {
    return false;
  }
}

function migrateContentIds(value) {
 const names={"clumsy": "slowRunner", "slow": "turtlePace", "smith": "delicateFingers", "spiritFar": "manaChannels", "spiritHeir": "manaHeart", "fineHands": "fineFingers", "genius": "worldReadingGenius", "heartDisease": "cardiacDisease", "spiritHated": "spiritDisfavor", "spiritCursed": "spiritCurse", "added_negative_circulation": "weakManaCirculation", "escape": "swiftStep", "gifted": "giftedMind", "runner": "fastLegs", "bodybuilder": "muscleEnthusiast", "healthy": "healthyBody", "solid": "perfectBody", "beauty": "beautiful", "peerless": "peerlessBeauty", "potionMidum": "healingPotion", "potionLarge": "largeHealingPotion", "potion": "smallHealingPotion", "manaPotion": "smallManaPotion", "book": "basicMagicBook", "advancedBook": "understandingMana", "leftSword": "ironLongswordLeft", "tent": "travelTent", "satchel": "expandedBag", "bread": "travelBread", "giant_leftSword": "giant_ironLongswordLeft", "smallfolk_leftSword": "smallfolk_ironLongswordLeft", "giant_satchel": "giant_expandedBag", "smallfolk_satchel": "smallfolk_expandedBag"};
 if(Array.isArray(value))return value.map(migrateContentIds);
 if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[names[k]||k,migrateContentIds(v)]));
 return typeof value==='string' ? names[value]||value : value;
}

function createGameSave() {
  return {format:'eldria-save-v1', meta:copy(meta), state:devCapture()};
}
function loadGameSave(text) {
  const file=devParseSnapshot(text);
  const progress=file?.meta;
  if (file?.format!=='eldria-save-v1' || !file.state ||
      !Number.isFinite(progress?.bank) || progress.bank<0 ||
      !Number.isSafeInteger(progress.runs) || progress.runs<0 ||
      progress.lastRunFame!=null&&validLastRunFame(progress.lastRunFame)===null ||
      !Array.isArray(progress.awarded) || !progress.awarded.every(id=>typeof id==='string')) {
    throw Error('디스토르티오 저장 파일 형식이 아닙니다.');
  }
  restoreGameSnapshot(file.state, {display:false, migrate:false});
  meta={bank:progress.bank===0?0:Math.max(100,Number.isFinite(progress.lastReward)&&progress.runs?progress.lastReward:progress.bank), runs:progress.runs, awarded:progress.awarded,
    lastReward:Number.isFinite(progress.lastReward)?progress.lastReward:0,
    lastDeath:progress.lastDeath || null,
    lastRunFame:validLastRunFame(progress.lastRunFame??progress.lastDeath?.fame)??(player.dead?validLastRunFame(player.fame):null),pointsRule:3,
    achievements:{...validAchievements(player.achievements),...validAchievements(progress.achievements),...validAchievements(meta.achievements)}};
  saveMeta();
  pendingAutosaveBucket=0;
  showGame();
  if (battle?.started && !battle.waiting) pumpBattle();
}
async function saveGameFile() {
  if (!hasRun || $('game-screen').hidden) return;
  const save=createGameSave();
  const data=JSON.stringify(save,null,2);
  if (data.length>2e6) return notify('저장 데이터가 2MB를 넘었습니다.');
  const name='distortio-'+new Date().toISOString().replaceAll(':','-').slice(0,19)+'.json';
  const blob=new Blob([data],{type:'application/json'});
  if (window.showSaveFilePicker) {
    try {
      const handle=await window.showSaveFilePicker({id:'eldria-save',suggestedName:name,
        types:[{description:'디스토르티오 저장 파일',accept:{'application/json':['.json']}}]});
      const writer=await handle.createWritable();
      await writer.write(blob);
      await writer.close();
      rememberManualSave(save);
      return notify('저장됨.');
    } catch (error) {
      if (error.name==='AbortError') return;
    }
  }
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;
  link.download=name;
  document.body.append(link);
  link.click();
  rememberManualSave(save);
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  notify('저장 파일 다운로드.');
}
async function loadPickedGame(input) {
  const file=input.files?.[0];
  input.value='';
  if (!file) return;
  try {
    if (file.size>2e6) throw Error('저장 파일은 2MB 이하만 열 수 있습니다.');
    loadGameSave(await file.text());
    rememberManualSave(createGameSave());
    $('load-message').textContent='';
    notify('불러옴.');
  } catch (error) {
    $('load-message').textContent=error.message || '저장 파일을 불러올 수 없습니다.';
  }
}

const LOCAL_JOURNEY_KEY='eldria-local-journey-v1';
const AUTOSAVE_HOURS=5*24;
function readLocalJourney() {
  try {
    const data=JSON.parse(localStorage.getItem(LOCAL_JOURNEY_KEY));
    if (data && Array.isArray(data.autosaves)) return data;
  } catch {}
  return {manual:null, autosaves:[]};
}
function writeLocalJourney(journey) {
  try {
    localStorage.setItem(LOCAL_JOURNEY_KEY,JSON.stringify(journey));
    return true;
  } catch { return false; }
}
function rememberManualSave(save) {
  const journey=readLocalJourney();
  journey.manual=save;
  writeLocalJourney(journey);
}
let pendingAutosaveBucket=0;
function queueJourneyAutosave() {
  const bucket=Math.floor(player.elapsedHours/AUTOSAVE_HOURS);
  if (bucket>player.lastAutosaveBucket) pendingAutosaveBucket=bucket;
}
function flushJourneyAutosave() {
  if (!pendingAutosaveBucket || player.dead || $('game-screen').hidden) return;
  const bucket=Math.floor(player.elapsedHours/AUTOSAVE_HOURS);
  const previous=player.lastAutosaveBucket;
  pendingAutosaveBucket=0;
  if (bucket<=previous) return;
  player.lastAutosaveBucket=bucket;
  const journey=readLocalJourney();
  journey.autosaves=[createGameSave(),...journey.autosaves].slice(0,2);
  if (!writeLocalJourney(journey)) {
    player.lastAutosaveBucket=previous;
    notify('자동 저장 실패. 파일 저장 필요.');
  }
}
function localJourneyCandidates(journey=readLocalJourney()) {
  return [journey.manual,...journey.autosaves].filter(save=>typeof save?.state?.savedAt==='string' && typeof save.state.player?.name==='string')
    .sort((a,b)=>b.state.savedAt.localeCompare(a.state.savedAt));
}
function renderJourneyContinue() {
  const journey=readLocalJourney();
  const latest=localJourneyCandidates(journey)[0];
  const control=$('continue-button');
  control.disabled=!latest;
  control.title=latest ? latest.state.player.name+" / "+new Date(latest.state.savedAt).toLocaleString('ko-KR') : '저장된 모험이 없습니다.';
  $('previous-autosave-button').hidden=!journey.autosaves[1];
}
function continueLocalJourney(previous=false) {
  const journey=readLocalJourney();
  const candidates=previous ? [journey.autosaves[1]] : localJourneyCandidates(journey);
  for (const save of candidates) {
    if (!save) continue;
    try {
      loadGameSave(JSON.stringify(save));
      $('load-message').textContent='';
      notify('불러옴.');
      return;
    } catch {}
  }
  $('load-message').textContent='열 수 있는 저장된 모험이 없습니다.';
}

function commonEquipmentId(id){
 if(typeof id!=='string')return id;
 return id.replace(/(^|\||leftHeld_|__|wrapped_)(giant_|smallfolk_)/g,'$1');
}
function migrateEquipmentSizes(value){
 if(Array.isArray(value))return value.map(migrateEquipmentSizes);
 if(!value||typeof value!=='object')return typeof value==='string'?commonEquipmentId(value):value;
 const out={};
 for(const [key,v]of Object.entries(value)){
  if(key==='equipmentScale')continue;
  const k=commonEquipmentId(key),next=migrateEquipmentSizes(v);
  out[k]=typeof next==='number'&&typeof out[k]==='number'?out[k]+next:next;
 }
 return out;
}

function migrateCraftedEquipmentIds(state){
 const remap={};
 function collect(value){if(!value||typeof value!=='object')return;
  if(value.craftedGoods)for(const [id,v]of Object.entries(value.craftedGoods)){
   const recipe=allCraftRecipes()[v.type],base=CONTENT_DATA.tables.goods[recipe?.baseId];if(!base)continue;
   remap[id]=builtinMaterial(v.material)&&(base.weaponType||base.materialArmor)?materialVariantId(recipe.baseId,v.material):'crafted_'+stableMaterialId(v.type+'|'+v.material);
   delete v.scale;
  }
  for(const v of Object.values(value))collect(v);
 }
 collect(state);
 const idMap=id=>typeof id==='string'?id.replace(/crafted_[a-z0-9]+/g,key=>remap[key]||key):id;
 function replace(value){if(Array.isArray(value))return value.map(replace);if(!value||typeof value!=='object')return idMap(value);
  const out={};for(const [key,v]of Object.entries(value)){const k=idMap(key),n=replace(v);out[k]=typeof out[k]==='number'&&typeof n==='number'?out[k]+n:n;}return out;
 }
 return replace(state);
}
