"use strict";

const ARENA_ROUNDS = [
  ['예선',200,300,3], ['32강',400,500,3], ['16강',600,900,2],
  ['8강',1000,1500,1], ['준결승',1600,2000,1], ['결승',2500,3000,1]
];
const ARENA_NAMES = '에리안 르안 세리안 리에스 아르온 유리엘 레이르 시에란 루시안 아엘린 이르엘 노엘린 카이엔 라오엘 에르안'.split(' ');
const ARENA_STYLES = [
  {prefix:['치명의','관통의','일격의','급소 공략의','힘줄 절단의','필살의'], stats:{hp:15,str:2,agi:2,dex:7,def:2}, style:'critical'},
  {prefix:['파쇄의','붕괴의','분쇄의','일격필살의','바위 주먹의'],stats:{hp:22,str:8,agi:.3,dex:2,def:3},style:'heavy'},
  {prefix:['섬광의','질풍의','신속의','연격의','폭풍의','난무의'],stats:{hp:14,str:1,agi:8,dex:4,def:2},style:'swift'},
  {prefix:['전능의','무결의','백전백승','조화의','절정의','숙련된'],stats:{hp:20,str:4,agi:4,dex:4,def:4},style:'balanced'},
  {prefix:['쇠약의','저주의','약화의','침식의','불길한'],stats:{hp:20,str:3,agi:3,dex:5,def:3},style:'debuff'},
  {prefix:['생명의','재생의','치유의','회복의','불사의'],stats:{hp:35,str:2,agi:3,dex:3,def:6},style:'monk'}
];
function arenaVenue(region = player.region) {
  return Object.values(REGIONS[region]?.areas || {}).find(area=>area.event==='arenaVisit');
}
function arenaOpponent(round, weapon = null) {
  const [,min,max,grade]=ARENA_ROUNDS[round];
  const target=Math.floor((min+Math.floor(Math.random()*(max-min+1)))/(weapon ? 2 : 1));
  const profile=pick(ARENA_STYLES);
  const base={hp:100,sp:100,mp:50,str:5,agi:5,wis:5,cha:5,dex:5,def:2,magicPower:0};
  const growth={sp:16,mp:5,wis:1,cha:1,magicPower:.5,...profile.stats};
  const scale=(target-combatPower(base))/combatPower(growth);
  const stats=Object.fromEntries(Object.entries(base).map(([k,n])=>[k,Math.max(['hp','sp','str','agi','dex','def'].includes(k)?1:0,n+Math.floor((growth[k]||0)*scale))]));
  stats.cha+=target-combatPower(stats);
  const techniques=Object.keys(ARTS).filter(id=>!ARTS[id].requiredNamed && ARTS[id].requiredWeaponType===(weapon || 'knuckle') && ARTS[id].grade>=grade);
  return {name:pick(profile.prefix)+' '+generateNpcIdentity().name,stats,arenaStyle:profile.style,
    equipped:['weapon_'+(weapon || 'knuckle')],arts:['basic','guard',...techniques],knownArts:['basic','guard',...techniques]};
}
function recoverFromBout() {
  const missing=missingParts();
  if (!bodyRecoveryBlocked(player)) for (const [id,part] of Object.entries(player.body.parts)) if (!missing.has(id)) part.hp=part.max;
  player.body.fatal=false;
  player.current.mp=getStats().mp;
}
function enterArenaTournament() {
  if (currentEvent!=='arenaVisit' || battle || player.arena || !arenaVenue()) return;
  player.travel=null;
  player.arena={venue:player.region,round:0,readyAt:player.elapsedHours};
  player.location=Object.keys(REGIONS[player.region].areas).find(id=>REGIONS[player.region].areas[id].event==='arenaVisit');
  recoverFromBout();
  arrive('arenaLodging',{keepLocation:true});
  render();
}
function arenaLodgingEvent(entry) {return entry.weapon?'knightTournamentLodging':'arenaLodging';}
function startArenaBout() {
  const entry=player.arena;
  if (!entry || currentEvent!==arenaLodgingEvent(entry) || battle || player.elapsedHours<entry.readyAt) return;
  const opponent=arenaOpponent(entry.round,entry.weapon);
  const event=entry.weapon?'knightTournamentBout':'arenaBout';
  EVENTS[event].text=`${entry.weapon?'학교 연무장':'경기장'}에 ${ARENA_ROUNDS[entry.round][0]} 상대인 ${opponent.name}의 이름이 불렸다. 상대는 정해진 자리로 나와 당신 쪽을 보았다. 다음 동작을 기다리는 거리가 두 사람 사이에 남았다.`;
  arrive(event,{keepLocation:true});
  startBattle('arenaFighter',{solo:true,arena:true,arenaWeapon:entry.weapon,enemyTemplate:opponent});
  render();
}
function finishArenaBout(won) {
  const entry=player.arena;
  battle=null;
  recoverFromBout();
  if (won && ++entry.round<ARENA_ROUNDS.length) {
    entry.readyAt=player.elapsedHours+24;
    arrive(arenaLodgingEvent(entry),{keepLocation:true});
  } else {
    if (won) {
      const medal=entry.weapon?'knightTournamentMedal':'arenaMedal_'+entry.venue;
      if (!entry.weapon || !player.importantItems[medal]) addImportant(medal);
    }
    player.arena=null;
    if (entry.weapon) {
      EVENTS.knightTournamentFinished.text=won?'교관이 마지막 경기의 끝을 알렸다. 당신의 이름이 우승자로 불렸고 학교의 메달이 건네졌다. 다음 조를 기다리던 자리도 이제 정리되고 있었다.':"교관이 깃발을 내리고 두 사람을 갈라 세웠다. \"훈련장에서 다시 보자.\" 경기표의 당신 이름은 여기서 멎었지만 배울 동작은 아직 남아 있었다.";
      arrive('knightTournamentFinished',{keepLocation:true,keepChanges:true});
      return;
    }
    EVENTS.arenaFinished.text=won?'마지막 판정 뒤로 당신의 이름이 불렸다. 메달이 건네지는 동안 관중의 소리가 한 번 더 높아졌다. 몸에 남은 상처는 함성이 잦아든 뒤에도 따라왔다.':'심판이 경기를 멈추고 물러서게 했다. 상대와의 거리는 다시 벌어졌지만 판정은 바뀌지 않았다. 이번 무투회에서 당신이 나설 차례는 끝났다.';
    arrive('arenaFinished',{keepLocation:true,keepChanges:true});
  }
}
function arenaBet(amount) {
  if (currentEvent!=='arenaVisit' || choiceResult || !Number.isSafeInteger(amount) || amount<1 || amount>player.gold) return;
  const won=Math.random()<.5;
  player.gold+=won?amount:-amount;
  choiceResult={title:'예선 경기 내기',text:won?`예상대로였습니다. 판돈을 포함해 ${amount*2}동화를 돌려받았습니다.`:`예상이 빗나갔습니다. 걸었던 ${amount}동화를 잃었습니다.`,nextEvent:'arenaVisit'};
  render();
}
function renderArenaEvent(root) {
  if (currentEvent==='arenaVisit') {
    const stake=moneyField('판돈',player.gold>=1?1:0,player.gold);
    root.append(stake.wrap,button('판돈 걸기',()=>arenaBet(stake.get()),player.gold<1),
      button('참가 신청하기',enterArenaTournament),button('무투장에서 나오기',()=>{arrive('camp');render();}));
  } else if (player.arena && currentEvent===arenaLodgingEvent(player.arena)) {
    const {round,readyAt,weapon}=player.arena;
    if (weapon) root.append(paragraph("이번 대회 지정 무기 / "+GOODS['weapon_'+weapon].name));
    const wait=Math.max(0,readyAt-player.elapsedHours);
    root.append(paragraph(`다음 경기 ${ARENA_ROUNDS[round][0]} / ${wait}시간 남음`),button('경기장으로 가기',startArenaBout,wait>0));
    if (round>0 && wait>0) {
      renderTraining(root,3,wait<3);
      root.append(button('다음 경기까지 기다리기',()=>{spendTime(wait);render();}));
    }
  } else return false;
  return true;
}
