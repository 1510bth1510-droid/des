'use strict';
module.exports=function installSpellChoices({events,magic}){
 const names=new Map(Object.entries(magic).filter(([,s])=>s.schoolMagic).map(([id,s])=>[s.name,id]));
 // Remove obsolete auto-generated alternatives where the scene already handles the lock or has no food.
 for(const [key,remove] of Object.entries({forestFeast:['진실의 눈','은폐 간파','독성 감응','부패 감응'],galionStore:['자물쇠 변형']})){
  events[key].approaches=events[key].approaches.filter(c=>!remove.some(n=>c.id==='magic_'+names.get(n)));
 }
 const legacy={earth_g5_support:'흙벽',wind_g5_support:'순풍',water_g5_support:'수막',dark_g5_support:'그림자 장막',radiance:'조명',spark:'불씨'};
 for(const e of Object.values(events))for(const c of e.approaches||[]){
  const spells=c.conditions?.magic;
  if(!spells?.length)continue;
  c.conditions.magic=spells.map(id=>names.get(legacy[id])||id);
  (c.effects.restore??={}).mp=-c.conditions.magic.reduce((n,id)=>n+magic[id].cost,0);
 }
 const ease={restore:{sp:8}},help={fame:1};
 function add(keys,skills,text,result,effects=ease,nextEvent){
  for(const key of keys.split(' '))for(const name of skills.split('|')){
   const e=events[key],id=names.get(name);
   if(!e||!id||nextEvent&&!events[nextEvent])throw Error(key+' / '+name);
   const list=e.approaches??=[];
   if(list.some(c=>c.conditions?.magic?.includes(id)))continue;
   const c={id:'magic_'+id,text,conditions:{magic:[id]},resultText:result,effects:{...effects,restore:{...effects.restore,mp:-magic[id].cost}}};
   if(nextEvent)c.nextEvent=nextEvent;
   if(effects.goods)for(const [item,count] of Object.entries(effects.goods))if(count<0)(c.conditions.goods??={})[item]=-count;
   list.push(c);
  }
 }
 add('swimCrossing','바다의 갈림|석교','건널 길을 만든다','물살이 닿지 않는 길로 건넜다.');
 add('shortcutBridge','공간 도약|활공|대공간 전이','끊어진 다리 너머로 이동한다','무너진 상판을 피해 반대편에 발을 디뎠다.');
 add('shortcutMaze forestLostBag','잔광 추적','발자국을 좇는다','흐릿했던 흔적이 이어져 탐색 시간을 줄였다.');
 add('shortcutMaze ruinedPassage suspiciousCave abandonedMine fallenTowerThreshold','거리 감응|지반 감지','빈 공간을 찾는다','울림이 돌아오는 방향을 따라 안전한 발판을 골랐다.');
 add('caveSpring ruinedPassage suspiciousCave abandonedMine abandonedForgeInside mageStudy apothecaryCellar eerieCemetery fallenTowerThreshold','조명|암시야','어두운 구석을 살핀다','바닥의 단차와 돌 틈이 드러나 발을 헛디디지 않았다.');
 add('swamp ebbSteps dryFord ashirmaHeadwaters','굳히기|부양|비행','무른 땅을 건넌다','흙에 발을 빼앗기지 않고 단단한 땅까지 갔다.');
 add('dryCanal akanidIrrigation vivrenWatermill ashirmaHeadwaters','수류 조작|물길 개척','막힌 물길을 터 준다','흙과 잔가지가 밀려나 물이 흐르기 시작했다.',help);
 add('seaVoyage portLanding coastalFlotsam accordFerry','해류 감응','물살과 암초를 확인한다','물이 휘어지는 곳을 피해 안전한 지점을 찾았다.');
 add('seaVoyage accordFerry','기상의 지배','물안개를 걷어 낸다','물가의 윤곽이 드러나 배가 나아갈 길을 잡았다.',help);
 add('overturnedCart knightConvoyTrail','부양|공간 확장','흩어진 짐을 옮긴다','길 한가운데 놓여 있던 짐을 걷어 냈다.',help);
 add('abandonedForge abandonedMine steamTestMine','금속 감응|굴착','묻힌 금속을 찾는다','흙더미 아래에서 철을 한 덩이 건졌다.',{goods:{material_iron:1}});
 add('abandonedForge','지형 재구성','지붕을 받친다','들보가 제자리를 찾아 안쪽으로 들어갈 길이 열렸다.',{},'abandonedForgeInside');
 add('smithRepair smithRepairRush wheelwrightReturn overturnedCart','금속 접합','쇠붙이를 잇는다','벌어진 이음새가 붙어 힘을 받아도 흔들리지 않았다.',help);
 add('woodcutContest','연마','도끼날을 세운다','날이 나뭇결을 따라 파고들어 힘을 아꼈다.');
 add('knightRescue','공기 방울|대공간 전이','연기를 피해 견습생을 구한다','견습생이 마당에서 숨을 골랐다.',help,'knightRescueFinal');
 add('knightRescueFinal','생명 감응','칸막이 뒤를 찾는다','숨결이 느껴지는 곳으로 교관을 이끌었다.',help);
 add('magicSchoolSeal','결계 해체|잔류 마력 제거','뒤집힌 회로를 끊는다','회로가 꺼지자 학생이 밖으로 나왔다.',{},'magicSchoolSealFinal');
 add('knightConvoyTrail','빛의 신호|소리 운반','지원을 요청한다','학교 측이 지원 인원을 보냈다.',{},'knightConvoyReport');
 add('burningHouse','수막|공기 방울|생명 감응','안에 남은 사람을 확인한다','연기 뒤편까지 살피고 이웃에게 진입로를 알렸다.',help);
 add('lostChild','소리 운반','아이의 목소리를 멀리 보낸다','길 너머에서 아이의 이름을 외치는 대답이 들려왔다.',{},'childParents');
 add('injuredGuard rescueAdventurerAfter wanderingDoctor','치유|지혈|조직 복원','부상자를 치료한다','상처를 돌보자 가빠지던 숨이 고르게 돌아왔다.',help);
 add('forestBones corpseHeap eerieCemetery','망자의 증언','마지막 기억을 듣는다','죽기 직전의 발소리를 따라 위험한 방향을 알아냈다.');
 add('nerasWestRuins nerasEastRuins mageForestStatue roadsideStatue ravagedTent forestBones abandonedTent fallenTower','과거의 잔재','남은 기억을 읽는다','마지막으로 누군가 손을 댄 부분이 드러나 조사 범위가 줄었다.');
 add('mageForestStatue roadsideStatue cursedRelic idiaPilgrimLodge','성물 감응|정화광','남은 기운을 살핀다','기운이 모인 곳에 손이 닿지 않게 표시했다.');
 add('shellGame snakeOilShop peddlerTrap forestCoinTrap','진실의 눈|은폐 간파','눈속임을 확인한다','시선을 돌리도록 꾸며 둔 부분을 찾아 다른 이에게 알렸다.',help);
 add('twoMushrooms droppedRations spoiledFood','부패 감응|독성 감응','오염을 검사한다','상한 부분을 가려내고 손에 묻은 잔여물을 털었다.');
 add('herbSearch plantEncounter','독성 감응','독이 있는 잎을 골라낸다','비슷하게 생긴 잎을 구별해 채집할 시간을 줄였다.');
 add('shortcutBandits shortcutDen bridgeBandits','색채 위장|흔적 은폐|그림자 동화','시선을 피해 숨는다','정찰하는 이들이 지나갈 때까지 숨을 돌렸다.');
 add('emptyNest huntGriffinNest huntShepherdHill wildlife','생명 감응','생명체를 찾는다','풀숲에서 움직이는 기척을 미리 알아채 거리를 뒀다.');
 add('forestFeast cultEscape shortcutDen','세계의 바깥|그림자 동화','추적을 끊고 물러난다','시야에서 벗어난 틈에 발자국을 감추고 길로 돌아왔다.');
 add('forestFeast','생명 감응','덤불 너머의 기척을 센다','숨소리가 들리지 않는 쪽을 골라 짐승과 거리를 벌렸다.');
 add('forestBones forestFeast corpseHeap','부패 감응','시신의 오염을 확인한다','오염이 번진 가장자리를 표시해 손을 대지 않고 지나갔다.');
 add('shortcutBridge fallenTower fallenTowerThreshold','낙하 완화','높은 단차에서 내려선다','발이 닿기 직전 몸이 가벼워져 다리를 다치지 않았다.');
 add('knightRescue burningHouse steamTestMine abandonedMine','공기 감응','숨 쉴 수 있는 통로를 찾는다','깨끗한 공기가 유입되는 틈을 찾아 사람들에게 알렸다.',help);
 add('overturnedCart knightConvoyTrail','연기 생성','구조 신호를 띄운다','가는 연기가 반복해서 솟자 멀리 있던 일행이 수레 쪽으로 돌아왔다.',help);
 add('forestHouseBuilder','부양|대지의 손','들보 한쪽을 받친다','청년이 못을 박을 때까지 들보를 떠받쳤다.',help);
 add('dryCanal swamp','유기물 분해','썩은 풀뿌리를 걷어 낸다','풀뿌리가 잘게 풀어져 길이 드러났다.');
 add('abandonedForgeInside terimenSmelter','금속 재구성','휜 부품을 다시 성형한다','휘어 있던 부품이 원래의 틀에 꼭 맞았다.',help);
 add('abandonedForgeInside terimenSmelter','합금 개질','철 여덟 덩이를 합금으로 가공한다','쇳물이 굳어 단단한 합금 한 덩이가 남았다.',{goods:{material_iron:-8,material_dwarfAlloy:1}});
 add('steamTestMine','전기 감응','펌프의 동력 계통을 살핀다','김이 걷힌 틈에 동력 계통을 점검해 감독관에게 알렸다.',help);
 add('steamTestMine','전력 공급','펌프에 동력을 보탠다','물이 빠지면서 벽 아래 가려져 있던 수위 눈금이 드러났다.',help);
 add('cultEscape shortcutBandits','가면|소등','뒤따르는 시선을 피한다','추적자들이 머뭇거리는 사이 다른 길로 빠져나왔다.');
 add('forestCoinTrap peddlerTrap','지반 감지','발을 딛기 전에 바닥을 살핀다','흔들리는 흙과 밟아도 되는 땅을 구분했다.');
 add('abandonedForge','소각','입구를 덮은 마른 풀을 태운다','불씨가 꺼진 뒤 드러난 입구로 들어갔다.',{},'abandonedForgeInside');
 for(const key of ['forestFeast','cultEscape','shortcutDen','swimCrossing','shortcutBridge'])for(const c of events[key].approaches||[]){
  if(c.conditions?.magic?.some(id=>['세계의 바깥','그림자 동화','바다의 갈림','석교','낙하 완화','활공','대공간 전이'].includes(magic[id].name)))c.random=true;
 }
};
