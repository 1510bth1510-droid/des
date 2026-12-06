'use strict';

const LUKANTA_MONK_ARTS = ['lukantaMonk5','lukantaMonk4','lukantaMonk3','lukantaMonk2'];
const LUKANTA_ARMS = ['leftArm','rightArm','leftHand','rightHand'];

function lukantaInSouth() {
  return currentRegion().continent==='south' && !travelAtSea();
}
function inCentralBazaar() {
  const region=currentRegion();
  const area=region.areas?.[player.location];
  return region.continent==='central' && area?.kind==='market' && area.name.includes('바자르') && !travelAtSea();
}
function lukantaEventAvailable(event) {
  if (event===EVENTS.bazaarBeggars) return inCentralBazaar();
  if (event===EVENTS.lukantaBeggar) return inCentralBazaar() && !namedJoined('lukanta') && !namedDead('lukanta');
  if (event===EVENTS.lukantaExpedition) {
    return lukantaInSouth() && namedJoined('lukanta') && !namedDead('lukanta') && !player.namedState.lukanta?.expeditionResolved;
  }
  return true;
}
function discoverBazaarBeggars() {
  if (!inCentralBazaar() || ['bazaarBeggars','lukantaBeggar'].includes(currentEvent) || Math.random()>=.14) return false;
  const event=lukantaEventAvailable(EVENTS.lukantaBeggar) && !eventBlocked('lukantaBeggar') && Math.random()<.08 ? 'lukantaBeggar' : 'bazaarBeggars';
  if (eventBlocked(event) || !arrive(event,{keepLocation:true,keepChanges:true})) return false;
  if (event==='lukantaBeggar') recordNamedMeeting('lukanta');
  render();
  return true;
}
function renderLukantaEvent(root) {
  if (currentEvent==='lukantaBeggar') {
    if (!namedJoined('lukanta') && !namedDead('lukanta')) {
      root.append(button('루칸타에게 함께 가자고 한다', () => {
        if (!joinNamed('lukanta')) return;
        appendEventStory('response',"루칸타가 지팡이를 발끝으로 밀어 돌계단에서 일어납니다. \"어디로 가는지만 말씀해 주십시오. 걸음은 맞출 수 있습니다.\"");
        render();
      }, player.allies.length>=MAX_COMPANIONS || playerFlag('loneWalker',false)));
    }
    root.append(button('광장으로 돌아간다', () => {arrive('camp');render();}));
    return true;
  }
  if (currentEvent!=='lukantaExpedition') return false;
  if (lukantaEventAvailable(EVENTS.lukantaExpedition)) {
    root.append(button('나침반을 루칸타에게 건넨다', () => {
      if (battle || !lukantaEventAvailable(EVENTS.lukantaExpedition)) return;
      namedRecord('lukanta').expeditionResolved=true;
      changeAffinity('lukanta',20);
      appendEventStory('action','나침반을 루칸타에게 건넨다');
      appendEventStory('response',"당신은 루칸타의 무릎 위에 나침반을 올려놓습니다. 거인은 한동안 움직이지 않습니다.\n\n\"그날 데른이 이걸 제게 쥐여 주면서 북쪽으로 가라고 했습니다. 살려 준 사람에게 혼자 살아 돌아와서 미안하다는 말만 하려 했지요.\"\n\n루칸타가 데른의 이름을 한 번 더 부릅니다. \"덕분에 돌아갔습니다. 고맙습니다.\"\n\n데른은 마지막으로 돌을 세 번 두드립니다. 세 번째 소리가 잦아들 때, 돌무더기 곁에는 외투만 남습니다. 루칸타는 외투를 덮어 주고 한동안 자리를 지킵니다. 일행이 일어설 때 그가 먼저 발을 내딛습니다. \"데른을 이렇게 만든 것이 아직 여기 있다면, 그때는 제가 앞장서겠습니다.\"");
      recordJourney("루칸타 / 남대륙 탐사대의 마지막 신호");
      render();
    }));
  }
  root.append(button('길을 이어 간다', () => {arrive('camp');render();}));
  return true;
}
function lukantaTravelRemark() {
  if (!lukantaInSouth() || !namedJoined('lukanta') || currentEvent.startsWith('lukanta')) return '';
  const resolved=player.namedState.lukanta?.expeditionResolved;
  if (currentEvent==='mageHouse') return "루칸타가 문턱 앞에서 발을 멈춥니다. \"먼저 들어가 보십시오. 저는 밖에서 발소리를 듣고 있겠습니다.\"";
  if (currentEvent==='rest') return resolved
    ? "루칸타가 무릎 위에 나침반을 올려놓고 앉습니다. \"쉬고 나면 탐사대가 지나갔던 길을 짚어 드리겠습니다.\""
    : '루칸타가 무릎을 세우고 앉습니다. 눈을 감고도 한동안 잠들지 못합니다.';
  if (currentEvent==='regionDiscovery') return resolved
    ? "루칸타가 나침반의 뚜껑을 닫습니다. \"여기서부터는 제가 아는 길입니다.\""
    : "루칸타가 바닥을 지팡이로 더듬습니다. \"돌 밟는 소리가 그대로군요. 저는 아직도 그날 여기서 들었던 소리를 기억합니다.\"";
  if (currentEvent==='sleep') return '루칸타는 모닥불 곁에 등을 기대고 첫 불침번을 서겠다고 합니다.';
  if (!(EVENTS[currentEvent]?.weight>0) || player.location!=='gate' || player.eventCount%3!==0) return '';
  return resolved
    ? "루칸타가 멈춰 서서 바위에 난 긁힌 자국을 가리킵니다. \"탐사대가 남긴 표식입니다. 이쪽부터 살펴봅시다.\""
    : '돌 하나가 비탈을 굴러갑니다. 루칸타는 그 소리가 멎은 뒤에야 다시 걷습니다.';
}
function applyLukantaBattleState(allies) {
  const actor=allies.find(a=>a.namedId==='lukanta');
  if (!actor || !lukantaInSouth() || actor.current.hp<=0) return;
  const id=player.namedState.lukanta?.expeditionResolved ? 'lukantaVengeance' : 'fear';
  const state={id,stacks:1,turns:1,permanent:true,addedRound:0};
  if (id==='fear' && thomasTakeStatus(actor,state)) return;
  actor.statuses.push(state);
  log(actorName(actor)+" / "+STATE_LABELS[id]);
}
function lukantaRestored(actor) {
  return !actor.states.includes('lukantaSightLost') && LUKANTA_ARMS.every(part=>actor.body.parts[part]?.hp>0);
}
function lukantaArtAllowed(actor,skill) {
  if (LUKANTA_MONK_ARTS.some(id=>skill===ARTS[id])) return lukantaRestored(actor);
  return true;
}
function lukantaBreathAmount(actor,stats) {
  return lukantaRestored(actor) ? Math.ceil(stats.hp*.16)+stats.wis : ARTS.lukantaBreath.damage+stats.wis;
}
function renderLukantaRecovery(root,index,actor) {
  if (actor.namedId!=='lukanta') return;
  if (actor.states.includes('lukantaSightLost')) {
    root.append(paragraph("시력 상실 / 엘릭서 한 병으로 두 눈을 회복할 수 있습니다."));
    root.append(button('엘릭서로 시력을 회복시킨다', () => {
      const patient=companionActor(index);
      if (battle || player.dead || patient?.namedId!=='lukanta' || !patient.states.includes('lukantaSightLost') || !genuineCount('elixir')) return;
      addGood('elixir',-1);
      patient.states=patient.states.filter(id=>id!=='lukantaSightLost');
      changeAffinity('lukanta',15);
      recordJourney("루칸타 / 시력 회복");
      companionRefresh(index,patient);
    }, !!battle || !genuineCount('elixir')));
  }
  if (LUKANTA_ARMS.some(part=>actor.body.parts[part]?.hp<=0)) {
    root.append(paragraph('팔과 손은 엘릭서로 재생할 수 있습니다. 팔부터 회복시킨 뒤 손을 재생합니다.'));
  }
}
