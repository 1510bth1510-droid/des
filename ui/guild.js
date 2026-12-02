"use strict";

function renderGuildHall(root) {
  const state = player.guild;
  renderGuildRecruits(root);
  if(bardInParty()&&state.active&&!state.active.proof)root.append(button('의뢰 보수 흥정하기',negotiateQuest,!!state.active.negotiated));
  if (player.region===TOWER_CITY && !player.importantItems.towerPermit) root.append(button("마탑 입장 허가 시험 / 100동화",towerExam,player.gold<100));
  renderLawPayments(root);
  renderGuildMaterials(root);
  renderPropertyOptions(root,true);
  if (!state.registered) {
    root.append(paragraph(`신규 등록 / 5급`), button(`${GUILD_RULES.registrationFee}동화로 등록`, registerAdventurer, player.gold < GUILD_RULES.registrationFee));
  } else {
    root.append(paragraph(`모험가 ${adventurerRank()}급 / 누적 실적 ${state.merit}`));
    if (state.active?.proof) {
      root.append(paragraph(`${questProofName(state.active)} x${questProofCount(state.active)} / ${hasQuestProof(state.active) ? '보유' : '미보유'}`), button(questProofName(state.active) + ' 제출하고 보상 받기', turnInQuest, !hasQuestProof(state.active) || player.region !== state.active.originRegion || player.location !== (state.active.originArea || resolveAreaId(state.active.originRegion, 'guild'))));
    }
    const grid = document.createElement('div');
    grid.className = 'guild-board';
    guildBoard().forEach((entry, slot) => {
      if (!entry) return;
      const quest = QUESTS[entry.templateId],
        card = document.createElement('article');
      card.className = `item-card grade-${quest.rank}`;
      const info = document.createElement('div');
      info.append(paragraph(`[${quest.rank}급] ${quest.name}`, 'quest-name'), paragraph(quest.description), paragraph(`${quest.location} / 편도 ${quest.travelEvents*TRAVEL_EVENT_SCALE}이벤트 / 수행 ${quest.timeHours}시간 / 피로 ${quest.fatigue}`), paragraph(`실적 ${quest.merit} / 보상 ${quest.reward.gold || 0}동화 / 경험치 ${quest.reward.xp || 0}`), paragraph(quest.enemies?.length ? '적: ' + quest.enemies.map(id => ENEMIES[id].name).join(', ') : '전투 없는 의뢰'));
      card.append(info, button(state.active ? '다른 의뢰 진행 중' : '의뢰 수락', () => acceptQuest(slot), !!state.active || !rankAllowed(quest.rank)));
      if(bardInParty())card.append(button('보수 흥정 후 의뢰 수락',()=>acceptQuestWithBard(slot),!!state.active||!rankAllowed(quest.rank)));
      grid.append(card);
    });
    root.append(grid);
  }
  root.append(button('길드 훈련장', () => {
    arrive('training');
    render();
  }), button('길드에서 나간다', () => {
    arrive('camp',{keepChanges:true});
    typeToken = '';
    render();
  }));
}
