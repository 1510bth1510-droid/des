"use strict";

function disableWorldActions() {
  for (const id of ['rest-button', 'sleep-button', 'map-button']) $(id).disabled = true;
}
function appendTravelChoice(root) {
  if (player.travel) root.append(button('목적지로 이동하기', () => randomEvent({fromChoice:true})));
}
function renderEventContent() {
  const root = $('choices');
  root.replaceChildren();
  for (const id of ['rest-button', 'sleep-button', 'map-button']) $(id).disabled = !!battle || player.dead;
  $('sleep-button').disabled ||= player.fatigue<=20;
  $('rest-button').disabled ||= player.fatigue<=0;
  if (player.dead) {
    $('chapter-title').textContent = '끝맺음, 그리고 다음 생';
    $('event-cost').textContent = `${age()}세 / ${player.raceName}`;
    typeText('dead-' + player.runId, `${player.deathReason}\n전투력 ${player.deathPower} + 주목표 ${player.completedGoals.includes(player.goal) ? 300 : 0} + 부목표 ${player.completedSides.length * 100} = ${player.deathReward} 잔여 인과\n다음 생 잔여 인과: ${meta.bank}`);
    root.append(button('다음 생 시작하기', startLibraryIntro));
    return;
  }
  const event = EVENTS[currentEvent] || EVENTS.camp;
  RichText.set($('chapter-title'),formatEventText(event.title));
  $('event-cost').textContent = `소모 ${event.timeHours || 0}시간 / ${event.recovery ? '회복 이벤트' : '피로 +' + (event.fatigue || 0)}`;
  let text = battle ? battle.notice : currentEvent === 'questSite' && player.guild.active ? `${player.guild.active.quest.location}에 도착했습니다.\n\n${player.guild.active.quest.description}` : currentEventNarration(event);
  if (!battle && !hasBattleAftermath()) {
    const response=encounterShop?.shop || ((['residentMeeting','namedMeeting','training'].includes(currentEvent) || (thomasAuraActive() && canAttackEncounter())) ? npcReception().person : '');
    if (response) text+='\n\n'+response;
  }
  // Append only the new text; already-read narration stays visible during typing.
  if(choiceResult && !battle){
    RichText.set($('chapter-title'),choiceResult.title||'선택 결과');
    typeText('result-' + player.runId + '-' + player.eventCount, choiceResult.text);
  } else if(battle){
    const story=ensureEventStory(battle.notice);
    if(story.combatId!==battle.narrativeId){if(battle.notice&&battle.notice!==currentEventNarration(event)&&!story.entries.some(e=>e.text===battle.notice))appendEventStory('narrative',battle.notice);story.combatId=battle.narrativeId;}
    RichText.set($('chapter-title'),story.title);
    typeText('combat-'+battle.narrativeId+'-'+story.revision,eventStoryText(story),true);
  }
  else{
    const story=ensureEventStory(text);
    RichText.set($('chapter-title'),story.title);
    typeText('story-'+player.runId+'-'+story.serial+'-'+currentEvent+'-'+story.revision,eventStoryText(story),true);
  }
  if (battle) {
    if (!battle.started) {
      renderBattleApproaches(root);
      root.append(button(battle.ambush ? '기습에 대응하기' : '전투 시작', () => {
        battle.started = true;
        pumpBattle();
        render();
      }));
    }
    return;
  }
  if(hasLooseGoods()){renderLooseGoodsEvent(root);disableWorldActions();if(currentEvent!=='bankHall')return;}
  if (choiceResult) {
    disableWorldActions();
    root.append(button('계속',continueEventChoice));
    return;
  }
  if (pendingLoot.length) {
    const grid = document.createElement('div');
    grid.className = 'loot-grid item-list';
    for (const id of new Set(pendingLoot)) grid.append(goodCard(id, 'loot', pendingLoot.filter(x => x === id).length));
    root.append(grid, paragraph(`가방 ${inventoryCount()}/${limits().inventory}칸`));
    for (const id of Object.keys(player.inventory)) root.append(button(`가방에서 버리기 / ${GOODS[id].name}`, () => discardOwned(id)));
    root.append(button('남은 전리품을 두고 떠난다', abandonLoot));
    disableWorldActions();
    return;
  }
  if (encounterShop?.refused && !hasBattleAftermath()) {
    root.append(button('상점에서 물러나기',()=>{arrive('camp');render();}));
    if (canAttackEncounter()) root.append(button('습격하기',attackEncounter));
    return;
  }
  if(renderEvolutionEvent(root))return;
  renderEventApproaches(root);
  const associate=sceneCompanion();
  renderRomance(root,associate);
  if(associate && currentEvent!=='lukantaBeggar' && currentEvent!=='lilyBeg' && currentEvent!=='lilyRecruit' && !namedDead(associate) && !namedJoined(associate)) root.append(paragraph(NAMED[associate].name+" / 호감도 "+affinity(associate)),button('동료로 권유하기',()=>affinityRecruit(associate),affinity(associate)<NAMED_AFFINITY.recruit || player.allies.length>=MAX_COMPANIONS));
  if(canBargain())root.append(button(encounterShop.bargained?'흥정한 가격 적용 중':'주인과 이야기하며 흥정하기',bargainShop,encounterShop.bargainTried));
  renderOriginThomas(root);
  if(renderOriginEvent(root)){disableWorldActions();return;}
  if(renderChefEvent(root)){disableWorldActions();return;}
  if(renderBank(root) || renderRoadsideEncounter(root) || renderNewLife(root)) {if(event.lockWorldActions)disableWorldActions();return;}
  if (renderCommerce(root)) {if(event.lockWorldActions)disableWorldActions();return;}
  if (renderTeaching(root) || renderEncounterStories(root)) {if(event.lockWorldActions)disableWorldActions();return;}
  if (renderRoadsideEvent(root)) { if (event.lockWorldActions) disableWorldActions(); return; }
  if (renderMeal(root) || renderWoodcutContest(root)) { disableWorldActions(); return; }
  if (renderThomasEvent(root) || renderHuntEvent(root) || renderLukantaEvent(root) || renderZakdReyEvent(root) || renderGalion(root)) return;
  if (renderFieldEvent(root) || renderTower(root)) return;
  if (renderKnightSchool(root)) return;
  if (renderNamelessMage(root)) { disableWorldActions(); return; }
  if (renderSmithShift(root)) { disableWorldActions(); return; }
  if (renderCaravan(root) || renderArtisanEvent(root) || renderStein(root) || renderSparring(root) || renderLawEvent(root) || renderArenaEvent(root) || renderLifeEvent(root)) {
    if (event.lockWorldActions) disableWorldActions();
    return;
  }
  if(hasBattleAftermath()){
    if(player.guild.active?.proof)root.append(button(questProofName()+' 가지고 길드로 돌아간다',()=>setDestination(player.guild.active.originRegion,player.guild.active.originArea||'guild')));
    let canTravel = false;
    currentEventChoices().forEach((choice, i) => {
      if (!fieldChoice(currentEvent,i)) return;
      const allowed = choiceAllowed(choice) && canPay(choice.effects);
      canTravel ||= allowed && !!choice.random;
      root.append(button(choice.text, () => choose(i), !allowed,choice));
    });
    if (!canTravel) appendTravelChoice(root);
    return;
  }
  if (event.lockWorldActions) disableWorldActions();
  if (currentEvent === 'guildHall') {
    renderGuildHall(root);
    return;
  }
  if (currentEvent === 'questSite') {
    const active = player.guild.active;
    if (active && !active.proof) root.append(button(active.quest.enemies?.length ? '의뢰 대상에 대응하기' : '의뢰 수행하기', performQuest));
    root.append(button('잠시 주변을 살핀다', () => {
      arrive('camp');
      render();
    }));
    return;
  }
  if (currentEvent === 'questProof' && player.guild.active?.proof) {
    root.append(button(questProofName() + ' 가지고 길드로 돌아간다', () => setDestination(player.guild.active.originRegion, player.guild.active.originArea || 'guild')));
    appendTravelChoice(root);
    return;
  }
  if (currentEvent === 'inn') {
    if(canAttackEncounter())root.append(button('습격한다',attackEncounter));
    root.append(button('여관을 떠난다', () => {
      arrive('camp');
      render();
    }));
    return;
  }
  let stakeInput,readStake;
  let canProceed = false, canTravel = false;
  const sceneChoices=currentEventChoices();
  if (sceneChoices.some(choice => choice.betStart)) {
    const amount=moneyField('판돈',player.gold>=1?1:0,player.gold),label=amount.wrap;
    label.className='shell-stake';amount.caption.textContent+=" / 보유 "+formatMoney(player.gold);stakeInput=amount.input;readStake=amount.get;
    root.append(label);
  }
  const inspired=inspiredChoices();
  sceneChoices.forEach((choice, i) => {
    if (!fieldChoice(currentEvent,i)) return;
    if(player.allies.length>=MAX_COMPANIONS && [choice.effects,...(choice.outcomes||[]).map(o=>o.effects)].some(e=>e&&(e.ally||e.joinNamed))){if(moneyIndependentChoice(choice))root.append(button(choice.text+" / 동료 정원 5명",()=>{},true));return;}
    if (moneyIndependentChoice(choice) && canPay({
      ...choice.effects,
      gold: 0
    })) {
      const allowed = choiceAllowed(choice) && canPay(choice.effects) && (!choice.betStart || player.gold >= 1);
      canProceed ||= allowed;
      canTravel ||= allowed && !!choice.random;
      if (allowed && inspired.includes(choice) && !choice.betStart) root.append(button("번뜩이는 생각 / "+choice.text,()=>choose(i,null,true)));
      root.append(button(choice.text + (allowed ? '' : " / 비용 부족"), () => choose(i, choice.betStart ? readStake() : null), !allowed,choice));
    } else if (developer.enabled && developer.showHidden) root.append(button('[조건 미충족] ' + choice.text, () => {}, true));
  });
  if (canAttackEncounter()) root.append(button('습격하기', attackEncounter));
  if (atForge() && !player.smithApprenticeship && !workshopState()?.owned) {
    const applied=player.smithApplicationDays[player.region]===timeInfo().day;
    root.append(button('대장장이에게 제자로 받아 달라고 요청하기'+(applied?" / 오늘 신청함":''),startSmithApprenticeship,applied));
  }
  if (!event.lockWorldActions) {
    if (player.travel && !canTravel) appendTravelChoice(root);
    else if (!canProceed && !player.travel) root.append(button('길을 따라 이동하기', () => randomEvent({fromChoice:true})));
  }
}

function renderEvent(){
 renderingNarrativeChoices=true;try{renderEventContent();}finally{renderingNarrativeChoices=false;}addLanguageGreedNotices($('choices'));

}
