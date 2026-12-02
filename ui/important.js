"use strict";

function renderImportantItems(root) {
  for (const id of Object.keys(player.importantItems || {})) {
    const item = IMPORTANT_GOODS[id];
    if (!item) continue;
    const card = document.createElement('article');
    card.className = 'item-card important-card';
    card.append(paragraph(item.name, 'quest-name'), paragraph(item.description));
    if (id === 'identityCard') card.append(paragraph(player.name+" / "+(SOCIALS[player.social] || player.social)),paragraph("현재 직업 / "+(JOBS[player.job]?.name || '무직')));
    if (id === 'questLetter' && player.guild.active) card.append(button("의뢰문 읽기 / "+player.guild.active.quest.name,openQuestLetter));
    if (id === 'guildCard') {
      card.append(paragraph(`이름: ${player.name}`), paragraph(`모험가 ${adventurerRank()}급 / 누적 실적 ${player.guild.merit}`));
      const active = player.guild.active;
      if (active) {
        card.append(paragraph(`의뢰: ${active.quest.name} / ${{
          outbound: '이동 중',
          objective: '수행 대기',
          combat: '전투 중',
          proof: questProofName(active) + ' 제출 대기'
        }[active.stage]}`));
        if (!active.proof) card.append(button('의뢰 진행', routeToQuest, !!battle));
      } else card.append(paragraph('진행 중인 의뢰 없음.'));
    }
    if (id === questProofId() && player.guild.active) card.append(paragraph(`의뢰: ${player.guild.active.quest.name}\n제출할 곳: ${REGIONS[player.guild.active.originRegion].name} / ${serviceName(player.guild.active.originArea || 'guild', player.guild.active.originRegion)}`));
    root.append(card);
  }
  if (!root.children.length) root.append(paragraph('중요 물품이 없습니다. 중요 물품은 일반 물품 칸을 차지하지 않습니다.'));
}
