'use strict';
// Content extension shared with the editor; existing project edits take precedence.
{
 const t=CONTENT_DATA.tables;
 const regions={apricus:['central_forest','buruksem_village_3','buruksem_city_1'],darkbeast:['central_forest','heartland_savanna','east_field'],earthBear:['poliden_city_2','bon_village_3','poliden_village_3'],ventriculoris:['central_forest','buruksem_city_1','buruksem_village_3'],chronospawn:['central_forest','poliden_city_3','heartland_savanna']};
 const stats=(hp,sp,str,agi,dex,def,wis=2,mp=0,magicPower=0)=>({hp,sp,mp,str,agi,wis,cha:2,dex,def,up:0,magicPower});
 const attack=(name,damage,extra={})=>({name,description:name+'으로 공격한다.',grade:5,complexity:0,cost:0,hits:1,action:'attack',target:'enemy',area:'single',damage,allowedWeapons:['any'],attackRange:'melee',statuses:[],monsterOnly:true,...extra});
 const arts={
  apricusAcid:attack('산성 소화액 분사',14,{attackRange:'ranged',armorIgnore:.75,requiredParts:['head'],statuses:[{id:'acidCorrosion',stacks:1,turns:3,chance:1}]}),
  apricusSnap:attack('포획구 닫기',20,{requiredParts:['head']}),
  darkbeastProboscis:attack('대롱 찌르기',10,{requiredParts:['head'],statuses:[{id:'enzymaticSoftening',stacks:1,turns:3,chance:.7}]}),
  earthBearSweep:attack('공간을 훑는 거완',32,{requiredPartsAny:['leftHand','rightHand'],area:'row'}),
  earthBearRend:attack('땅을 가르는 손톱',48,{requiredPartsAny:['leftHand','rightHand'],statuses:[{id:'bleeding',stacks:2,turns:3,chance:.6}]}),
  ventriculorisSwallow:attack('통째로 집어삼키기',0,{requiredParts:['head'],creatureAction:'swallow'}),
  escapeMouth:{name:'몸부림쳐 빠져나오기',description:'삼켜진 구강 주머니에서 몸부림친다. 성공하면 즉시 밖으로 나온다.',grade:5,complexity:0,cost:0,hits:1,action:'buff',target:'self',area:'single',allowedWeapons:['any'],statuses:[],creatureAction:'escapeMouth'},
  chronoJuvenileBite:attack('어린 턱 물기',7,{requiredParts:['head']}),
  chronoAdultRend:attack('성체의 겹니 절단',36,{requiredParts:['head'],hits:2,statuses:[{id:'bleeding',stacks:2,turns:3,chance:.65}]}),
  chronoAdultRush:attack('성체 돌진',48,{area:'row',requiredParts:['torso']})
 };
 for(const [id,value]of Object.entries(arts))t.arts[id]??=value;
 for(const [id,value]of Object.entries({
  acidCorrosion:{name:'산 부식',description:'산이 닿은 부위에 턴마다 3 피해. 방어력 3 감소. 3턴 지속.',stackable:false,maxStacks:1,duration:3,stackDecay:0,effects:{damagePerTurn:3,statModifiers:{def:-3}}},
  enzymaticSoftening:{name:'조직 연화',description:'소화 효소가 상처의 조직을 연하게 한다. 방어력 2 감소. 3턴 지속.',stackable:false,maxStacks:1,duration:3,stackDecay:0,effects:{statModifiers:{def:-2}}},
  swallowedMouth:{name:'삼켜짐',description:'벤트리쿨로리스의 구강 주머니 안에 갇혔다. 몸부림쳐 탈출하거나 바깥 동료가 포식자를 쓰러뜨려야 한다.',stackable:false,maxStacks:1,duration:9999,stackDecay:0,effects:{}}
 }))t.battleStatuses[id]??=value;
 t.goods.apricusAcid??={name:'아프리쿠스 산',description:'아프리쿠스의 포획구에서 채취한 강산성 소화액. 전투에서 선택한 적에게 던져 몸통에 기본 피해 18과 3턴의 산 부식을 준다. 행동력 100을 소모한다.',kind:'item',category:'탐험용품',grade:4,price:35,stackable:true,effects:{},shopTags:['소재'],creatureAcid:true};
 const descriptions={
  apricus:'소형에서 중형 사이의 동물을 먹는 식충식물이다. 입처럼 벌어지는 포획구 안쪽에서 강한 산성 소화액을 분비한다. 먹이가 닿으면 잎이 닫히고 산이 살과 힘줄을 풀어 영양분으로 흡수한다. 습한 숲 가장자리에서 뿌리를 내리며, 발치의 작은 뼈와 산에 녹은 흔적으로 구별할 수 있다.',
  darkbeast:'긴 주둥이 끝에 가늘고 섬세한 대롱이 달린 청소동물이다. 다른 포식자가 남기고 간 먹잇감을 찾아 소화 효소를 흘려 넣고, 반액체 상태로 풀어진 살을 대롱으로 빨아들인다. 살아 있는 먹이보다 남은 사체를 선호하지만, 몰아붙이면 대롱으로 상처를 찌른다.',
  earthBear:'두더지와 곰을 섞어 놓은 듯한 굴착 동물이다. 눈은 퇴화해 앞을 보지 못한다. 거대한 손과 손톱을 휘저어 벽과 땅을 더듬고, 발밑의 진동과 손끝에 닿는 저항으로 공간을 파악한다. 굴을 파는 근육의 힘은 바위를 뒤집을 만큼 강하며, 가까이에서 앞발에 붙잡히면 빠져나오기 어렵다.',
  ventriculoris:'넓은 입 안에 생물을 최대 다섯 마리까지 담는 구강 주머니가 있다. 어미는 이 안에 새끼를 품고 다니므로, 품은 새끼만큼 먹이를 담을 자리가 줄어든다. 적을 통째로 집어삼켜 압박하며, 붙잡힌 생물은 안에서 몸부림칠 수 있다. 죽은 어미의 주머니에서 새끼가 살아 튀어나오는 경우는 드물다.',
  chronospawn:'전투의 자극을 받으면 저장해 둔 영양과 마나를 급격한 성장에 쓰는 생물이다. 처음에는 작은 턱으로 물어뜯지만, 싸움이 길어지면 몸집이 부풀고 겹니와 돌진용 근육이 드러난다. 3턴이 지난 다음 턴에 한 번 성체가 되며, 체력과 공격 능력이 크게 늘고 새로운 공격을 쓴다.'
 };
 const make=(id,name,s,arts,extra={})=>({name,description:descriptions[id],stats:s,states:[],reward:{gold:0,xp:Math.floor((s.hp+s.str*3)/2)},equipped:[],arts,magic:[],resist:{},points:Math.floor(s.hp+s.str*3),possessions:[],bodySize:'large',bodyPlan:'quadruped',anatomy:{hands:false,mouth:true,eyes:true},ecologyClass:'monster',thermalComfort:{...t.races.human.thermalComfort,homeRegions:regions[id]},habitatProfile:{description:descriptions[id],regions:regions[id]},...extra});
 const enemies={
  apricus:make('apricus','아프리쿠스',stats(280,160,22,3,14,9),['apricusAcid','apricusSnap'],{bodyPlan:'apricus',bodySize:'medium',ecologyClass:'plant',anatomy:{hands:false,mouth:true,eyes:false},loot:[{id:'apricusAcid',chance:1,min:1,max:2}]}),
  darkbeast:make('darkbeast','다크비스트',stats(310,200,24,22,25,8),['darkbeastProboscis','natural_bite'],{ecologyClass:'wildlife',attacksHumans:false,harvestProfile:'fur'}),
  earthBear:make('earthBear','땅곰',stats(950,420,105,12,28,24),['earthBearSweep','earthBearRend'],{bodyPlan:'burrowBear',ecologyClass:'wildlife',harvestProfile:'fur',anatomy:{hands:true,mouth:true,eyes:false},innateImmuneStatuses:['blind'],sensoryAdaptations:['vibration']}),
  ventriculoris:make('ventriculoris','벤트리쿨로리스',stats(1150,420,65,16,20,20),['ventriculorisSwallow','natural_bite'],{harvestProfile:'flesh',mouthBrood:{capacity:5,minYoung:0,maxYoung:5,releaseChance:.1,young:'ventriculorisYoung'}}),
  chronospawn:make('chronospawn','크로노스폰',stats(180,140,14,12,12,5,3,30,5),['chronoJuvenileBite'],{bodySize:'small',harvestProfile:'scaled',growth:{afterTurns:3,name:'크로노스폰 성체',bodySize:'large',stats:stats(1050,500,88,38,36,25,7,120,18),arts:['chronoAdultRend','chronoAdultRush'],reward:{gold:0,xp:650}}})
 };
 enemies.ventriculorisYoung={...make('ventriculoris','벤트리쿨로리스 새끼',stats(110,100,11,18,12,4),['natural_bite']),description:'어미의 구강 주머니 안에서 보호받던 어린 벤트리쿨로리스다. 아직 다른 생물을 삼킬 공간이 발달하지 않아 물어뜯기만 한다.',bodySize:'small',reward:{gold:0,xp:35},harvestProfile:'flesh',habitatProfile:{description:'어미의 구강 주머니에서 나온 새끼.',regions:regions.ventriculoris}};
 for(const [id,value]of Object.entries(enemies))t.enemies[id]??=value;
 for(const [id,factor]of Object.entries({darkbeast:.8,earthBear:1.8,ventriculoris:1.2,ventriculorisYoung:.6,chronospawn:1.5})){
  CONTENT_DATA.settings.meat.species[id]??={priceFactor:factor,foodTags:['meat'],regions:t.enemies[id].habitatProfile.regions,grade:4,description:t.enemies[id].description,saleFactor:.2};
  t.enemies[id].foodLoot??={item:'meat|'+id,count:id==='earthBear'||id==='ventriculoris'?3:1};
 }

 for(const id of Object.keys(regions)){
  const enemy=t.enemies[id],observe='creature_'+id+'_observe',fight='creature_'+id+'_fight';
  t.events[observe]??={title:enemy.name+'의 흔적',text:(id==='darkbeast'?'뜯긴 사체 앞에 긴 주둥이의 동물이 엎드려 있었다. 섬세한 대롱 끝에서 흘러나온 액이 남은 살을 풀었다. 다크비스트는 반액체가 된 먹이를 조금씩 빨아들였다.':descriptions[id]),timeHours:0,fatigue:0,weight:.5,chance:.12,evolutionField:true,creatureEncounter:id,choices:[{text:'조심스럽게 살펴보고 지나간다',random:true},{text:'다가가 싸운다',nextEvent:fight}]};
  t.events[fight]??={title:enemy.name,text:enemy.name+'의 움직임이 당신을 향했다.',timeHours:0,fatigue:0,weight:0,chance:1,enemy:id,explicitHunt:true,choices:[]};
 }
}
