"use strict";

const STEIN_FEE=12000;
const CORE_GRAFT_PARTS=new Set(['torso','chest','groin']);
const CUTTING_WEAPONS=new Set(['longsword','dao','claymore','zweihander','dagger','glaive','halberd','claw','chakram','throwingAxe','hatchet','battleAxe','twoHandedAxe']);
const GRAFT_SIZES=['small','medium','large','huge'];
const GRAFT_ATTRIBUTES=['hp','sp','mp','str','agi','wis','cha','dex','def','magicPower'];
const GRAFT_PARENT={leftArm:'leftShoulder',rightArm:'rightShoulder',leftHand:'leftArm',rightHand:'rightArm',leftFoot:'leftLeg',rightFoot:'rightLeg'};
const graftTraitIds={};

function donorSpecies(race) {
  if (Object.hasOwn(RACES,race)) return RACES[race];
  if (race.startsWith('enemy:')) {
    const enemy=CONTENT_DATA.tables.enemies[race.slice(6)];
    if (enemy && !enemy.race) return enemy;
  }
  return null;
}
function dominantRaceStat(race) {
  const stats=donorSpecies(race)?.stats || {};
  const average=key=>{
    const value=stats[key];
    if (race.startsWith('enemy:')) return Array.isArray(value) ? (value[0]+value[1])/2 : value ?? BASE_STATS[key];
    return BASE_STATS[key]+(value || 0);
  };
  let key=GRAFT_ATTRIBUTES[0], value=average(key);
  for (const attr of GRAFT_ATTRIBUTES.slice(1)) {
    const candidate=average(attr);
    if (candidate>value) { key=attr; value=candidate; }
  }
  return {key,value};
}
function raceBodySize(race) {
  const r=RACES[race]||RACES.human,height=(r.min+r.max)/2;
  return height>=250?'large':height<=110?'small':'medium';
}
function donorPartItem(id) {
  const [prefix,race,part,size,form,extra]=id.split('|');
  const processed=form==='prepared';
  const species=race && donorSpecies(race);
  if (prefix!=='donor' || extra!==undefined || (form!==undefined && !processed) || !species || !Object.hasOwn(BODY_PARTS,part) || !GRAFT_SIZES.includes(size)) return null;
  return {name:processed?'간을 한 육포':species.name+'의 '+BODY_PARTS[part],kind:'item',category:'신체 부위',grade:4,price:300,stackable:true,
    description:processed?'말려서 가공한 식량입니다.':({small:'소형',medium:'중형',large:'대형',huge:'초대형'}[size])+' 신체 부위. '+(part==='head'?'머리는 이식할 수 없습니다.':'Dr. 슈타인의 이식 재료로 쓸 수 있습니다.'),donor:{race,part,size,processed}};
}
function installGraftTraits() {
  const monsters=Object.entries(CONTENT_DATA.tables.enemies).filter(([,enemy])=>!enemy.race).map(([id,enemy])=>['enemy:'+id,enemy]);
  for (const [race,def] of [...Object.entries(RACES),...monsters]) {
    const entries=[];
    const traits=[];
    for (const ability of def.abilities || []) entries.push({name:RACIAL_ABILITIES[ability] || ability, ability});
    for (const [flag,value] of Object.entries(def.flags || {})) {
      if (value) entries.push({name:({immuneStatuses:'상태이상 면역',lifesteal:'흡혈',dailyRecovery:'자연 회복',battleRegeneration:'전투 재생'})[flag] || flag,flags:{[flag]:value}});
    }
    if (def.innateImmuneStatuses?.length) entries.push({name:'상태이상 면역',flags:{immuneStatuses:def.innateImmuneStatuses}});
    if (!entries.length) {
      const {key,value}=dominantRaceStat(race);
      entries.push({name:STAT_DEFS[key].label+' 적응',stats:{[key]:Math.max(1,Math.round(value*.2))}});
    }
    entries.forEach((entry,i)=>{
      const id='graft_'+race+'_'+i;
      TRAITS[id]={group:'신체',category:'이식',cost:0,flags:{},stats:{},resist:{},
        requires:[],excludes:[],description:'이식으로 얻은 '+def.name+'의 종족 특성입니다.',...entry,
        name:def.name+" / "+entry.name, acquiredByGraft:true};
      traits.push(id);
    });
    graftTraitIds[race]=traits;
  }
}
function graftTraitCandidates(race) {
  const abilities=actorAbilities(player);
  const native=actorRaceInfo(player).flags;
  return (graftTraitIds[race] || []).filter(id=>{
    if (traitOn(id)) return false;
    const trait=TRAITS[id];
    if (trait.ability) return !abilities.has(trait.ability);
    const flags=Object.entries(trait.flags);
    return !flags.length || flags.some(([key,value])=>{
      if (Array.isArray(value)) return value.some(status=>!isImmune(player,status));
      if (native[key]!==undefined) return false;
      return !player.traits.some(other=>TRAITS[other]?.flags?.[key]!==undefined);
    });
  });
}
function severingAttack(kind,skill,weapon) {
  return skill.severing===true || kind==='art' && CUTTING_WEAPONS.has(weapon?.weaponType) && !/찌르기|자루|손잡이/.test(skill.name);
}
function severedLootId(actor,part) {
  const race=actor.donorSpecies || actorRaceInfo(actor).id;
  return donorSpecies(race) && 'donor|'+race+'|'+part+'|'+(actor.bodySize || raceBodySize(race));
}
function registerSeveredPart(actor,part) {
  actor.severed ||= [];
  if (actor.severed.includes(part)) return;
  actor.severed.push(part);
  const item=severedLootId(actor,part);
  if (item && GOODS[item]) battle.dropLoot.push(item);
}
function graftPartRatio(part) {
  return /(Hand|Foot)$/.test(part) ? .1 : /(Shoulder|Arm|Leg)$/.test(part) ? .2 : 0;
}
function graftBonuses(stats) {
  const grafts=Object.entries(player.grafts);
  if (!grafts.length) return;
  const groups={};
  const missing=missingParts();
  for (const [part,race] of grafts) {
    if (missing.has(part) || !(player.body?.parts[part]?.hp>0)) continue;
    const {key,value}=dominantRaceStat(race);
    const ratio=graftPartRatio(part);
    stats[key]+=value*ratio;
    groups[race]=(groups[race] || 0)+1;
  }
  for (const [race,count] of Object.entries(groups)) {
    const {key,value}=dominantRaceStat(race);
    stats[key]=Math.round((stats[key]+value*.05*(count-1))*100)/100;
  }
}
function eligibleDonor(id) {
  const donor=GOODS[id]?.donor;
  if (bodyRecoveryBlocked(player) || !donor || donor.processed || !genuineCount(id) || donor.race===actorRaceInfo(player).id || donor.part==='head' || !player.body?.parts[donor.part]) return null;
  const parent=GRAFT_PARENT[donor.part];
  if (parent && !(player.body.parts[parent]?.hp>0)) return null;
  return donor;
}
function graftChance(donor) {
  const height=player.appearance.height||170;
  return donor.size===(height>=250?'large':height<=110?'small':'medium') ? .8 : .4;
}
function steinAvailable() {
  return !namedDead('stein') && !namedJoined('stein');
}
function steinRecruitReady() {
  return steinAvailable() && !player.steinOfferResolved && player.body && Object.keys(player.body.parts)
    .filter(part=>part!=='head').every(part=>player.grafts[part] && player.body.parts[part].hp>0);
}
function performGraft(id,acceptWithoutTrait=false,companion=null) {
  if (battle || player.dead || (companion===null ? currentEvent!=='doctorStein' || !steinAvailable() || (player.gold<STEIN_FEE || !genuineCount('capturedStitchworm')) : currentEvent!=='towerScene' || player.tower.room!=='graft' || !player.allies[companion])) return false;
  const donor=eligibleDonor(id);
  if (!donor) return false;
  const {race,part}=donor;
  const core=CORE_GRAFT_PARTS.has(part);
  const traits=core ? graftTraitCandidates(race) : [];
  if (core && !traits.length && !acceptWithoutTrait) return false;
  if (companion===null) {
    player.gold-=STEIN_FEE;
    addGood('capturedStitchworm',-1);
  }
  else releaseTowerCompanion(companion);
  addGood(id,-1);
  const label=BODY_PARTS[part];
  if (Math.random()>=graftChance(donor)) {
    delete player.grafts[part];
    const hp=player.body.parts[part].hp;
    if (hp>0) damagePart(player,part,hp);
    recordJourney("이식 실패 / "+label);
    if (!checkDeath('이식에 실패해 '+label+' 부위가 파괴되었습니다.')) notify('이식에 실패했습니다. '+label+' 부위와 재료가 파괴되었습니다.');
  } else {
    player.missing=[...missingParts()];
    player.congenitalMissing=[...congenitalParts()];
    if (player.body.parts[part].hp<=0) restoreBodyPart(player,part,true);
    player.body.parts[part].hp=player.body.parts[part].max;
    player.missing=player.missing.filter(id=>id!==part);
    player.congenitalMissing=player.congenitalMissing.filter(id=>id!==part);
    player.grafts[part]=race;
    const trait=traits.length ? traits[Math.floor(Math.random()*traits.length)] : null;
    if (trait) {
      player.traits.push(trait);
      for (const [key,value] of Object.entries(TRAITS[trait].stats)) player.stats[key]+=value;
    }
    syncHeroBody();
    recordJourney("이식 성공 / "+GOODS[id].name+(trait?" / "+TRAITS[trait].name:''));
    notify('이식에 성공했습니다. '+label+(trait?" / 특성 획득 "+TRAITS[trait].name:''));
  }
  render();
  return true;
}
let selectedGraft=null;
function renderStein(root) {
  if (currentEvent!=='doctorStein') return false;
  updateAffinityMilestones();
  if (steinRecruitReady()) {
    root.append(paragraph("\"머리 빼고 전부 바꾸고도 그렇게 태연하다니. 평소에는 어떻게 사는지 궁금해 미치겠군. 나도 동행해도 되겠나?\""));
    root.append(button('슈타인을 동료로 받아들이기',()=>{if (affinity('stein')>=NAMED_AFFINITY.recruit && joinNamed('stein')) {player.steinOfferResolved=true;arrive('camp');render();}},player.allies.length>=MAX_COMPANIONS || traitOn('loneWalker')),
      button('동행 제안을 거절하기',()=>{player.steinOfferResolved=true;render();}));
  }
  const options=Object.keys(player.inventory).filter(eligibleDonor);
  root.append(paragraph('이식 수술비 '+STEIN_FEE.toLocaleString('ko-KR')+"동화 + 생포한 스티치웜 1마리 / 실패하면 대상 부위와 재료가 파괴됩니다."));
  if (!options.length) root.append(paragraph("이식할 수 있는 다른 종족의 신체 부위가 없습니다. 팔 / 손 / 발을 붙이려면 연결 부위부터 복구해야 합니다."));
  for (const id of options) {
    const donor=GOODS[id].donor;
    const ratio=graftPartRatio(donor.part);
    const {key,value}=dominantRaceStat(donor.race);
    const perk=ratio ? " / "+STAT_DEFS[key].label+' +'+Math.round(value*ratio*100)/100 : CORE_GRAFT_PARTS.has(donor.part) ? " / 종족 특성 후보 "+graftTraitCandidates(donor.race).length+'개' : '';
    root.append(button(GOODS[id].name+" / 성공 "+Math.round(graftChance(donor)*100)+'%'+perk,()=>{selectedGraft=id;renderEvent();},player.gold<STEIN_FEE || !genuineCount('capturedStitchworm')));
  }
  if (options.includes(selectedGraft)) {
    const donor=GOODS[selectedGraft].donor;
    const noTrait=CORE_GRAFT_PARTS.has(donor.part) && !graftTraitCandidates(donor.race).length;
    root.append(paragraph(noTrait ? "\"얻을 수 있는 특성은 이미 다 갖고 있군. 부위만 바뀔 텐데 그래도 괜찮겠나?\"" : GOODS[selectedGraft].name+' 이식을 진행하시겠습니까?'));
    root.append(button(noTrait?'괜찮습니다. 이식하기':'이식 시작하기',()=>{const id=selectedGraft;selectedGraft=null;performGraft(id,noTrait);},player.gold<STEIN_FEE || !genuineCount('capturedStitchworm')),
      button('이식 취소하기',()=>{selectedGraft=null;renderEvent();}));
  }
  root.append(button('슈타인과 헤어지기',()=>{selectedGraft=null;arrive('camp');render();}));
  return true;
}

installGraftTraits();
