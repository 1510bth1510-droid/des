"use strict";

const FOREST_PREY = ['goblin','orc','ogre','kobold','griffin','slime','minotaur','basilisk','cockatrice','wyvern'];
function pick(list) { return list[Math.floor(Math.random()*list.length)]; }
function lilyAge() {
  return 12+Math.floor((player.elapsedHours-(player.lily.metAt ?? player.elapsedHours))/HOURS_PER_YEAR);
}
function lilyBreadPrice() {
  return Math.max(64,GOODS.lilyBread.price-Math.floor(player.lily.donated/5)*3);
}
function borderPartner() {
  const here=REGIONS[player.region];
  if (!here?.country || !['village','portVillage'].includes(here.settlementType)) return null;
  return Object.entries(WORLD_ATLAS?.routes[player.region] || {}).find(([id,edge])=>
    edge.mode==='land' && REGIONS[id]?.country && REGIONS[id].country!==here.country && ['village','portVillage'].includes(REGIONS[id].settlementType))?.[0];
}
function lifeEventAvailable(event) {
  const available=!namedDead('lily') && !namedJoined('lily');
  const mature=available && player.lily.donated>=50 && lilyAge()>=17;
  if (event===EVENTS.lilyBeg) return available && lilyAge()<17;
  if (event===EVENTS.lilyBreadShop) return mature;
  if (event===EVENTS.lilyRecruit) return mature && player.lily.purchased>=30 && player.allies.length<MAX_COMPANIONS && !traitOn('loneWalker');
  if (event===EVENTS.bountyAmbush) return bountyEncounterAllowed();
  if (event===EVENTS.borderNegotiation) return !!borderPartner();
  if (event===EVENTS.arenaVisit) return !!arenaVenue() && !player.arena;
  return true;
}
function lifeEventStarted(id) {
  if (id.startsWith('lily')) recordNamedMeeting('lily');
  if (id==='lilyBeg') {
    player.lily.metAt ??= player.elapsedHours;
    EVENTS.lilyBeg.text=`길가의 ${lilyAge()}살 웅인이 오가는 얼굴을 올려다보았다. 당신이 가까워지자 빈손이 다시 펴졌다. "릴리라고 해요. 5동화만 주실 수 있나요." 대답을 기다리는 동안에도 눈길은 당신에게 남아 있었다.`;
  } else if (id==='lilyBreadShop') {
    EVENTS.lilyBreadShop.text=player.lily.donated>=150
      ? "릴리가 당신을 보자 싸던 빵을 따로 놓았다. 가판대 한쪽에는 지난번보다 많은 물건이 놓여 있었다. \"덕분에 여기까지 왔어요.\" 밀가루 묻은 손이 이번에는 대접할 빵을 골랐다."
      : player.lily.donated>=80
        ? "릴리가 빵을 고르던 손을 멈췄다. 당신을 알아본 입가가 먼저 풀렸다. \"오늘은 좀 싸게 드릴게요.\" 여러 번 건넨 도움이 가격표의 숫자를 조금 낮췄다."
        : "가판대의 릴리가 당신을 알아보았다. 내밀던 손에는 이제 빵이 놓여 있었다. \"그때 주신 동전, 기억해요.\" 작게 시작한 장사 곁에 그녀가 번 돈이 가지런히 모여 있었다.";
  } else if (id==='forestFeast') {
    const choices=FOREST_PREY.filter(key=>combatPower()>=ENEMIES[key].points*2);
    player.forestPrey=pick(choices.length?choices:['goblin']);
    EVENTS.forestFeast.text=`나무 사이에서 뼈 부러지는 소리가 났다. 시체 위의 ${ENEMIES[player.forestPrey].name} 쪽에서 씹는 소리가 멎었다. 입가의 살점은 아직 흔들렸다. 먹이에 쏠렸던 주의가 어디까지 돌아왔는지 살필 틈이 있었다.`;
  } else if (id==='bountyAmbush') {
    const reward=lawRecord()?.bounty || 0;
    const n=Math.floor(reward/5);
    const stats={hp:100+n*4,sp:85+n*2,mp:45+n,str:5+n,agi:6+Math.floor(n*.4),wis:5+n,dex:6+Math.floor(n*.65),cha:5+n,def:3+Math.floor(n*.45),magicPower:Math.floor(n*.3)};
    startBattle('bountyHunter',{ambush:true,enemyTemplate:{stats,reward:{gold:Math.floor(reward/2),xp:20+n},equipped:['weapon_longsword'],arts:['basic','guard','longsword_g3_strike']}});
  } else if (id==='borderNegotiation') {
    EVENTS.borderNegotiation.text=`${REGIONS[player.region].name}과 ${(REGIONS[borderPartner()]?.name||'인근 국경 마을')}의 상인들이 같은 탁자에 장부를 폈다. 넘겨받을 물건은 같았지만 적어 온 조건이 달랐다. 양쪽 모두 당신의 중재를 청했다. 자기 쪽 숫자를 먼저 고치겠다는 사람은 없었다.`;
  }
}
function rescuePeddler() {
  const stats=getStats();
  const resisted=stats.hp>=150 || stats.def>=10 || traitOn('poisonProof');
  const damage=Math.max(1,7-Math.floor(partDefense(heroBody(),'torso')));
  const redirected=thomasTakeDamage(player,'torso',damage,false);
  if (!redirected) damagePart(player,'torso',damage);
  if (!resisted) player.gold=0;
  if (checkDeath()) return render();
  if (resisted) {
    arrive('peddlerTrapFight');
    startBattle(Array(3+Math.floor(Math.random()*3)).fill('bandit'));
  } else {
    choiceResult={title:'보부상의 단검',text:(redirected?'토머스가 가로막아 공격을 대신 맞았습니다. 어수선한 틈에 가진 동화는 모두 사라졌습니다.':`몸통에 ${damage}의 피해를 입었습니다. 마비가 풀렸을 때 가진 동화는 모두 사라지고 없었습니다.`),random:true};
  }
  render();
}
function mediateBorder() {
  const partner=borderPartner();
  if (!partner) return;
  const cha=getStats().cha;
  if (cha<=3) {
    recordCrime('wanted');
    recordCrime('wanted',jurisdiction(partner));
    choiceResult={title:'교섭 결렬',text:'상인들은 서로의 말보다 중재자의 말을 더 불신했습니다. 두 나라는 당신을 수배했습니다.',random:true};
  } else {
    const gold=cha>=20?200:25;
    player.gold+=gold;
    choiceResult={title:'거래 성사',text:`상인들이 손을 맞잡고 중재비로 ${gold}동화를 건넸습니다.`,random:true};
  }
  render();
}
function handleLifeChoice(id,index) {
  if (id==='peddlerTrap' && index===1) { rescuePeddler(); return true; }
  if (id==='forestFeast' && index===1) {
    arrive('forestFeastFight');
    startBattle(player.forestPrey || 'goblin',{playerAmbush:true});
    player.forestPrey=null;
    render(); return true;
  }
  return false;
}
function renderLifeEvent(root) {
  if (currentEvent==='lilyBeg') {
    root.append(button('5동화 건네기',()=>{
      if (currentEvent!=='lilyBeg' || player.gold<5) return;
      player.gold-=5; player.lily.donated+=5;changeAffinity('lily',4);changeSanity(2,'social');
      recordJourney("릴리와의 약속 / 릴리를 도왔습니다. 지금까지 "+player.lily.donated+'동화를 건넸습니다.','lily-promise');
      choiceResult={title:'릴리에게 5동화를 건넸다',text:"릴리가 동전을 양손으로 받았습니다. \"꼭 기억할게요.\"",random:true};
      render();
    },player.gold<5));
  } else if (currentEvent==='lilyBreadShop') {
    const price=lilyBreadPrice();
    root.append(paragraph(`빵을 산 횟수 ${player.lily.purchased}개`),button(`릴리의 빵 구매하기 / ${price}동화`,()=>{
      if (currentEvent!=='lilyBreadShop' || player.gold<price || !canAddGood('lilyBread')) return;
      player.gold-=price; player.lily.purchased++;updateAffinityMilestones();
      addGood('lilyBread');
      render();
    },player.gold<price || !canAddGood('lilyBread')));
  } else if (currentEvent==='lilyRecruit') {
    root.append(button('릴리와 함께 가기',()=>{
      if (affinity('lily')>=NAMED_AFFINITY.recruit && joinNamed('lily')) {arrive('camp');render();}
    },player.allies.length>=MAX_COMPANIONS || traitOn('loneWalker')));
  } else if (currentEvent==='borderNegotiation') root.append(button('거래를 중재하기',mediateBorder));
  else return false;
  root.append(button('그대로 지나가기',()=>{arrive('camp');render();}));
  return true;
}
