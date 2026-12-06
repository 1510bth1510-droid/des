'use strict';

let thomasChoiceDepth=0;
const THOMAS_STRAIN=200;

function withThomasChoice(action) {
  thomasChoiceDepth++;
  try {return action();}
  finally {thomasChoiceDepth--;}
}
function thomasEventAvailable(event) {
  if (event===EVENTS.thomasRescue) {
    return currentRegion().country==='lien' && !travelAtSea() && !player.thomas.rescued && !player.thomas.ignored &&
      !namedJoined('thomas') && !namedDead('thomas');
  }
  return true;
}
function scheduleThomasDeparture() {
  if (!namedDead('thomas')) player.thomas.due=timeInfo().day*24-8;
}
function discoverThomasAftermath() {
  const record=player.thomas;
  if (!record.due || player.elapsedHours<record.due || travelAtSea() || namedJoined('thomas') || namedDead('thomas') ||
      eventBlocked('thomasAftermath') || !arrive('thomasAftermath',{keepLocation:true})) return false;
  const named=namedRecord('thomas');
  named.dead=true;
  named.joined=false;
  delete record.due;
  recordJourney("토머스 / 뒤늦게 알게 된 죽음");
  render();
  return true;
}
function renderThomasEvent(root) {
  const leave=()=>{arrive('camp');render();};
  if (currentEvent==='thomasRescue') {
    disableWorldActions();
    root.append(button('달려가 구한다',()=>{
      if (!arrive('thomasTalk',{keepLocation:true})) return;
      player.thomas.rescued=true;
      player.thomas.due=player.elapsedHours+HOURS_PER_YEAR;
      recordNamedMeeting('thomas');
      render();
    }),button('그대로 지나간다',()=>{player.thomas.ignored=true;leave();}));
  } else if (currentEvent==='thomasTalk') {
    disableWorldActions();
    if (!player.thomas.heard) root.append(button('곁에 앉아 이야기를 듣는다',()=>{
      player.thomas.heard=true;
      appendEventStory('response',"\"토머스입니다. 낙인이 몇 개인지는 저도 모릅니다. 열일곱 번째 감옥에서부터는 세지 않았습니다.\"\n\n그가 소매를 끌어 내립니다. \"빵이 없어지면 제가 훔쳤고, 사람이 다치면 제가 때렸다고들 했습니다. 그때 제가 다른 마을에 있었다는 증언을 하고도, 다음날이면 다들 모른다고 했지요. 풀려날 때마다 받은 증서는 아직 갖고 있습니다. 그걸 읽어 주는 사람은 없더군요.\"\n\n토머스가 무릎 옆의 방패를 일으켜 세웁니다. \"이건 옛날에 성문을 지킬 때 쓰던 겁니다. 뒤에 사람이 서 있으면, 적어도 제가 지킬 사람이 누군지는 알 수 있었습니다.\"");
      render();
    }));
    else {
      if (!namedJoined('thomas') && !namedDead('thomas')) root.append(button('함께 가자고 권한다',()=>{
        if (!joinNamed('thomas')) return;
        appendEventStory('response',"토머스는 방패를 들어 올립니다. \"걷다가 제가 멈추면, 잠깐 기다려 주시겠습니까?\"");
        render();
      },player.allies.length>=MAX_COMPANIONS || playerFlag('loneWalker',false)));
      root.append(button('작별하고 길을 떠난다',leave));
    }
  } else if (currentEvent==='thomasAftermath') root.append(button('증서를 가지런히 놓고 떠난다',leave));
  else return false;
  return true;
}
function thomasActor() {
  const index=player.allies.indexOf('named:thomas');
  if (index<0 || namedDead('thomas')) return null;
  const actor=battle ? battle.actors.find(a=>a.namedId==='thomas' && a.side==='ally') : companionActor(index);
  return actor?.current.hp>0 ? actor : null;
}
function countThomasBurden() {
  const record=player.thomas;
  record.burdens++;
  if (record.burdens!==THOMAS_STRAIN) return;
  changeFame(-8);
  const message='토머스의 몸에서 불길한 기운이 흘러나옵니다.';
  recordJourney(message);
  if (battle) log(message);
  if (!battle) notify(message);
}
function persistThomas(actor) {
  if (battle) return;
  const index=player.allies.indexOf('named:thomas');
  if (index<0) return;
  saveCompanion(index,actor);
  namedRecord('thomas').snapshot=packCompanion(actor);
  if (actor.current.hp<=0 || DEATH_STATS.some(k=>effective(actor)[k]<=0)) {
    const recovered=finishCompanions([actor]);
    if (recovered.length) offerLoot(recovered);
  }
}
function thomasTakeDamage(target,part,damage,severing) {
  if (!(damage>0) || !target?.body || target.body.fatal || target.namedId==='thomas' || battle?.sparringLoser ||
      (!battle && !thomasChoiceDepth) || battle && target.side!=='ally' || devFlag('god') && devPartyActor(target) && !developer.forceDeath) return false;
  const actor=thomasActor();
  if (!actor) return false;
  const hitPart=actor.body.parts[part]?.hp>0 ? part : Object.keys(actor.body.parts).find(id=>actor.body.parts[id].hp>0);
  if (!hitPart) return false;
  const loss=damagePart(actor,hitPart,damage,true,severing);
  if (loss>0) {
    countThomasBurden();
    if (battle) log(actorName(target)+"의 피해를 대신 받음 -> 토머스 "+BODY_PARTS[hitPart]+' '+loss+' 피해');
    persistThomas(actor);
  }
  return true;
}
function thomasTakeStatus(target,spec,source) {
  if (!battle || target?.side!=='ally' || target.namedId==='thomas' || target.current.hp<=0 ||
      !BATTLE_STATUSES[spec.id] || (spec.id==='stat' ? !(spec.amount<0) : BATTLE_STATUSES[spec.id].beneficial)) return false;
  const actor=thomasActor();
  if (!actor) return false;
  const actual=spec.part && !(actor.body.parts[spec.part]?.hp>0) ? {...spec,part:'torso'} : spec;
  if (addStatus(actor,actual,source)) {
    countThomasBurden();
    log(actorName(target)+' 대신 토머스가 '+STATE_LABELS[spec.id]+' 상태를 받습니다.');
  }
  return true;
}
function thomasTakeWorldStatus(id,stacks) {
  const def=WORLD_STATUSES[id];
  if (!def || def.beneficial || id==='blessed') return false;
  const actor=thomasActor();
  if (!actor) return false;
  if (isImmune(actor,id) || racialStatusMultiplier(actor,id)<1 && Math.random()>=racialStatusMultiplier(actor,id)) return true;
  actor.worldStatusStacks ||= {};
  actor.worldStatusHours ||= {};
  if (!actor.states.includes(id)) {
    actor.states.push(id);
    actor.worldStatusHours[id]=0;
  }
  actor.worldStatusStacks[id]=def.stackable ? Math.min(def.maxStacks,(actor.worldStatusStacks[id]||0)+stacks) : 1;
  countThomasBurden();
  persistThomas(actor);
  return true;
}
function thomasTakeChoiceLoss(key,amount,permanent=false) {
  if (!thomasChoiceDepth || !(amount<0) || permanent && key==='up' || !STAT_DEFS[key]) return false;
  if (key==='hp' && !permanent) return thomasTakeDamage(heroBody(),'torso',-amount,false);
  const actor=thomasActor();
  if (!actor) return false;
  if (permanent) {
    const old=actor.stats[key] || 0;
    actor.stats[key]=Math.max(0,old+amount);
    if (actor.stats[key]===old) return true;
    clampActor(actor);
  } else if (key==='sanity') {
    const old=player.thomas.sanity ?? effective(actor).sanity;
    player.thomas.sanity=Math.max(0,old+amount);
    if (player.thomas.sanity===old) return true;
  } else if (key==='sp' || key==='mp') {
    const old=actor.current[key];
    actor.current[key]=Math.max(0,old+amount);
    if (actor.current[key]===old) return true;
  } else return false;
  countThomasBurden();
  persistThomas(actor);
  return true;
}
function thomasDay() {
  if (!namedJoined('thomas') || namedDead('thomas')) return;
  if (thomasAuraActive()) changeFame(-2);
  const actor=thomasActor();
  if (!actor) return;
  const afflictions=actor.states.filter(id=>id==='disease' || id==='curse' || id==='poisoned');
  if (!afflictions.length) return;
  actor.worldStatusHours ||= {};
  for (const id of afflictions) {
    actor.worldStatusHours[id]=(actor.worldStatusHours[id]||0)+24;
    if (id==='poisoned') {
      damagePart(actor,'torso',worldStatusCount(actor,id),true);
    } else if (actor.worldStatusHours[id]>=HOURS_PER_MONTH) {
      actor.worldStatusHours[id]-=HOURS_PER_MONTH;
      const stat=pick(['str','agi','dex','def','wis']);
      actor.stats[stat]=Math.max(1,actor.stats[stat]-worldStatusCount(actor,id));
    }
  }
  persistThomas(actor);
}
function thomasAuraActive() {
  return player.thomas.burdens>=THOMAS_STRAIN && namedJoined('thomas') && !namedDead('thomas');
}
function thomasOutsiderReaction() {
  if (!thomasAuraActive()) return null;
  const hostile=player.eventCount%2===0;
  return hostile ? {
    person:"행인이 토머스에게 삿대질합니다. \"그런 기운을 풍기면서 마을에 들어올 생각은 마시오.\"",
    shop:"상인이 토머스를 노려봅니다. \"그쪽은 제 가게 물건에 손대지 마십시오.\""
  } : {
    person:'행인이 토머스의 몸에서 흘러나오는 기운을 느끼고 겁에 질려 길을 비킵니다.',
    shop:'상인이 토머스에게서 풍기는 기운을 느끼고 진열대 뒤로 물러섭니다.'
  };
}
function dismissThomas(index) {
  if (battle || player.dead || player.allies[index]!=='named:thomas') return;
  const actor=companionActor(index);
  if (!actor) return;
  const record=namedRecord('thomas');
  record.snapshot=packCompanion(actor);
  record.joined=false;
  player.allies.splice(index,1);
  for (let i=index;i<player.allies.length;i++) {
    if (player.allyData[i+1]) player.allyData[i]=player.allyData[i+1];
    else delete player.allyData[i];
  }
  delete player.allyData[player.allies.length];
  player.positions.splice(index+1,1);
  while (player.positions.length<MAX_COMPANIONS+1) player.positions.push('front');
  scheduleThomasDeparture();
  recordJourney("토머스 / 일행을 떠남");
  $('companion-dialog').close();
  render();
}
function renderThomasCompanion(root,index) {
  const record=player.thomas;
  root.append(paragraph("대신 짊어진 피해 / 상태 "+record.burdens+'회'));
  if (thomasAuraActive()) root.append(paragraph('몸에서 불길한 기운이 흘러나옵니다. 일행 밖 사람들은 그를 두려워하거나 적대합니다.'));
  if (!battle) root.append(button('토머스와 작별한다',()=>{
    root.append(paragraph('토머스가 방패를 내려놓고 당신의 대답을 기다립니다.'),button('작별을 결정한다',()=>dismissThomas(index)));
  }));
}

function validateThomasRecord(record) {
  if (record===undefined) return;
  if (!record || Array.isArray(record) || !Number.isSafeInteger(record.burdens) || record.burdens<0 ||
      record.due!==undefined && (!Number.isFinite(record.due) || record.due<0) ||
      record.sanity!==undefined && (!Number.isFinite(record.sanity) || record.sanity<0) ||
      record.mood!==undefined && !['fear','hatred'].includes(record.mood)) throw Error('토머스 기록 오류');
}
