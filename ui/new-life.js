"use strict";

function renderNewLife(root){
 const state=player.newLife,go=lifeLeave;
 if(currentEvent==='lifeResult'&&state.pilgrim){const region=Object.keys(REGIONS).find(id=>REGIONS[id].name==='이디아');if(region)root.append(button('순례자와 이디아로 향하기',()=>setDestination(region,'gate')));}
 if(currentEvent==='bardPerformance'){
  if(namedDead('bard')){root.append(button('길을 나서기',go));return true;}
  if(state.bardListened!==player.eventCount)root.append(button('노래 듣기',listenBard));
  else if(state.bardLastTip===null){
   const amount=moneyField('팁',Math.min(5,player.gold),player.gold);
   root.append(amount.wrap,button('팁 주기',()=>tipBard(amount.get()),player.gold<1),button('팁 없이 박수 보내기',()=>tipBard(0)));
  }
  if(!bardInParty())root.append(button('파티에 권유하기',recruitBard,player.allies.length>=MAX_COMPANIONS||state.bardAttempt===player.eventCount));
  root.append(button('길을 나서기',go));return true;
 }
 if(currentEvent==='passingJoy'){root.append(button('노래 흥얼거리기',joyfulHum),button('좋은 기분으로 걷기',go));return true;}
 if(currentEvent==='wildlife'){root.append(paragraph(ENEMIES[state.wildlife]?.name||''),button('사냥하기',huntWildlife),button('그냥 지나가기',go));return true;}
 if(currentEvent==='emptyApothecary'){
  if(traitOn('keenEye'))root.append(paragraph('선반 뒤 바닥에 문고리가 보입니다.'),button('지하실 문 열기',enterApothecaryCellar));
  root.append(button('약재상에서 나가기',go));return true;
 }
 if(currentEvent==='apothecaryCellar'){root.append(button('다른 곳을 둘러보기',searchApothecaryCellar),button('바로 나가기',go));return true;}
 if(currentEvent==='addictDemand'){
  const id=state.addictDrug;
  root.append(button("약을 팔기 / "+Math.ceil((GOODS[id]?.price||0)*1.5)+'동화',sellAddictDrug,!genuineCount(id)),button('거절하기',fightAddict));return true;
 }
 if(currentEvent==='contrabandGate'){root.append(button('경비병과 싸우기',()=>customsChoice(false)),button('순순히 잡혀가기',()=>customsChoice(true)));return true;}
 if(currentEvent==='wanderingDoctor'){
  if(!state.doctorTreated){
   if(player.fame>=40)root.append(paragraph("\"당신이 남긴 일들에 관한 이야기를 들었습니다. 치료비는 받지 않겠습니다.\""),button('치료받기',()=>acceptDoctorTreatment('free')));
   else{
    if(genuineCount('apothecaryHerbs'))root.append(button('약재 꾸러미 하나로 치료받기',()=>acceptDoctorTreatment('herbs')));
    root.append(button('20동화로 치료받기',()=>acceptDoctorTreatment('gold'),player.gold<20));
   }
  }
  if(player.fame>=70&&state.doctorTreated&&!doctorInParty())root.append(paragraph("\"당신과 함께 다니고 싶습니다.\""),button('함께 다니기',recruitDoctor,player.allies.length>=MAX_COMPANIONS),button('동행을 사양하기',go));
  root.append(button('감사하고 길을 나서기',go));return true;
 }
 if(currentEvent==='plantEncounter'){
  root.append(button('채집하기',gatherPlant),button('관찰하고 지나가기',go));return true;
 }
 if(['injuredGuard','injuredGuardAfter'].includes(currentEvent)){
  if(doctorCanHeal())root.append(button('경비병 치료하기',healInjuredGuard));
  root.append(button('그냥 지나가기',go));return true;
 }
 if(currentEvent==='overturnedCart'){
  if(!state.cartApproached)root.append(button('수레에 다가가기',()=>{state.cartApproached=true;appendEventStory('response','뒤집힌 수레 아래에 작은 짐이 눌려 있습니다.');render();}));
  else if(getStats().str>=15)root.append(button('수레를 바로 세우기',turnoverCart));
  else root.append(paragraph('힘껏 밀어 보지만 수레는 꿈쩍하지 않습니다.'));
  root.append(button('그냥 지나가기',go));return true;
 }
 if(currentEvent==='saddledHorse'){root.append(button('말 차지하기',()=>horseChoice(true)),button('주인 찾아주기',()=>horseChoice(false)),button('말을 그냥 보내기',go));return true;}
 if(currentEvent==='pilgrimRequest'){root.append(button('이디아까지 동행하기',acceptPilgrim,state.pilgrim||player.allies.length>=MAX_COMPANIONS),button('사양하기',go));return true;}
 if(currentEvent==='beastsFighting'){
  root.append(button('시체에서 소재 채취하기',lootBeast));
  if(traitOn('calm')&&!isIntoxicated())root.append(button('상처 입은 승자 공격하기',attackWinningBeast));
  root.append(button('그냥 지나가기',go));return true;
 }
 if(currentEvent==='pickpocketCaptured'){root.append(button('경비에게 넘기기',()=>pickpocketChoice('guards')),button('빼앗긴 것만 돌려받고 놓아주기',()=>pickpocketChoice('free')),button('상납받는 상대에게 가기',()=>pickpocketChoice('boss')));return true;}
 if(currentEvent==='pickpocket'){root.append(button('길을 나서기',go));return true;}
 if(currentEvent==='snakeOilShop'){root.append(button("만병통치약 구매 / 120동화",buySnakeOil,player.gold<120||!canAddGood('snakeOil')),button('약장수에게서 떠나기',go));return true;}
 if(currentEvent==='snakeOilExposed'){root.append(button('약장수와 싸우기',()=>punishSnakeOil('fight')),button('약값 두 배를 받고 눈감아 주기',()=>punishSnakeOil('money')),button('경비에게 넘기기',()=>punishSnakeOil('guards')));return true;}
 if(currentEvent==='burningHouse'){root.append(button('밖에서 진화 돕기',()=>burningChoice(false)),button('집 안에서 물건 훔치기',()=>burningChoice(true)),button('그냥 지나가기',go));return true;}
 if(currentEvent==='emptyNest'){root.append(button('알 훔치기',nestEgg),button('그냥 지나가기',go));return true;}
 return false;
}
