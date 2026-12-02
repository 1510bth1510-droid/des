"use strict";

function adventurerRank() {
  if (!player.guild.registered) return null;
  return Object.keys(GUILD_RULES.meritThresholds).map(Number).sort((a, b) => a - b).find(rank => player.guild.merit >= GUILD_RULES.meritThresholds[rank]) ?? 5;
}
function rankAllowed(rank) {
  return player.guild.registered && rank >= adventurerRank();
}
function drawQuest(region, slot, exclude = null) {
  const board = player.guild.boards[region] || [];
  const occupied = board.filter((_, i) => i !== slot).map(entry => entry?.templateId);
  const candidates = Object.keys(QUESTS).filter(id => rankAllowed(QUESTS[id].rank));
  if (!candidates.length) return null;
  let pool = candidates.filter(id => id !== exclude && !occupied.includes(id));
  if (!pool.length) pool = candidates.filter(id => id !== exclude);
  if (!pool.length) pool = candidates;
  const templateId = pool[Math.floor(Math.random() * pool.length)];
  return {
    instanceId: `quest-${++player.guild.serial}`,
    templateId
  };
}
function guildBoard(region = player.region) {
  // 재방문할 때는 추첨하지 않습니다. 최초 생성 후 완료한 한 칸만 교체합니다.
  if (!player.guild.boards[region]) {
    player.guild.boards[region] = [];
    for (let i = 0; i < GUILD_RULES.boardSlots; i++) player.guild.boards[region].push(drawQuest(region, i));
  }
  return player.guild.boards[region];
}
function openGuildHall() {
  if (battle || player.dead || !currentRegion().guild) return;
  if (!atFacility('guild')) return setDestination(player.region, 'guild');
  markService('guild');
  arrive('guildHall', {
    keepLocation: true
  });
  render();
}
function registerAdventurer() {
  if (battle || player.dead || !atFacility('guild') || !currentRegion().guild || player.guild.registered) return;
  if (player.gold < GUILD_RULES.registrationFee) return notify('등록비가 부족합니다.');
  player.gold -= GUILD_RULES.registrationFee;
  player.guild.registered = true;
  addImportant('guildCard');
  guildBoard();
  notify(`${GUILD_RULES.registrationFee}동화를 내고 5급 모험가로 등록했습니다.`);
  render();
}
function acceptQuest(slot) {
  if (battle || player.dead || !atFacility('guild') || !currentRegion().guild || !player.guild.registered || player.guild.active) return;
  const entry = guildBoard()[slot],
    quest = entry && QUESTS[entry.templateId];
  if (!quest || !rankAllowed(quest.rank)) return notify('모험가 랭크가 부족합니다.');
  const village=huntQuestRegion(entry.templateId);
  if (HUNT_VILLAGE_QUESTS.includes(entry.templateId) && !village) return notify('현재 갈 수 있는 의뢰 마을이 없습니다.');
  const region = quest.region || village || player.region;
  if (!regionKnown(region)) return notify('아직 갈 수 없는 지역의 의뢰입니다.');
  player.guild.active = {
    ...copy(entry),
    quest: copy(quest),
    originRegion: player.region,
    originArea: player.location,
    region,
    slot,
    stage: 'outbound',
    costPaid: false,
    proof: false
  };
  withItemSource('event',()=>addImportant('questLetter'));
  recordJourney("의뢰 수락 / "+quest.name);
  routeToQuest();
}
function routeToQuest() {
  const active = player.guild.active;
  if (!active || battle || player.dead) return;
  if (active.proof) return setDestination(active.originRegion, active.originArea || 'guild');
  if (player.region === active.region && player.location === 'quest') {
    currentEvent = active.stage === 'woodcutContest' ? 'woodcutContest' : 'questSite';
    typeToken = '';
    render();
    return;
  }
  if (player.travel?.kind === 'quest' && player.travel.questId === active.instanceId) {
    randomEvent();
    return;
  }
  const approach = player.region === active.region ? Math.abs(facilityPosition(player.location) - facilityPosition('guild')) : travelCost(player.region, active.region, player.location, 'guild');
  const route = journeyRoute(player.region, active.region);
  if (route?.some(edge => edge.mode === 'ship')) return notify('해로로 의뢰 지역에 도착해야 함.');
  const steps = Math.max(1, approach + active.quest.travelEvents*TRAVEL_EVENT_SCALE);
  if (!Number.isFinite(steps)) return notify('의뢰 지역으로 이어지는 길이 없습니다.');
  player.travel = {
    kind: 'quest',
    distanceScale:TRAVEL_EVENT_SCALE,
    questId: active.instanceId,
    destination: active.region,
    service: 'quest',
    remaining: steps,
    total: steps,
    route,
    departure: player.region === active.region ? 0 : facilityPosition(player.location)
  };
  active.stage = 'outbound';
  arrive('camp',{keepChanges:true});
  typeToken = '';
  render();
  notify(`의뢰를 받았습니다. ${active.quest.location}까지 ${steps}이벤트 이동합니다.`);
}
function performQuest() {
  const active = player.guild.active;
  if (!active || active.proof || battle || player.dead || player.region !== active.region || player.location !== 'quest' || active.stage !== 'objective') return;
  if (!active.costPaid) {
    active.costPaid = true;
    spendTime(active.quest.timeHours, active.quest.fatigue);
    if (player.dead || forceSleep()) {
      render();
      return;
    }
  }
  if (workWoodcutQuest(active) || startHuntQuest(active)) return;
  if (active.quest.enemies?.length) {
    active.stage = 'combat';
    startBattle(active.quest.enemies, {
      questId: active.instanceId,
      notice: `${active.quest.name}\n${active.quest.location}에서 의뢰에 적힌 적을 발견했습니다. 상대는 당신의 방문을 반기는 표정이 아닙니다.`
    });
  } else completeQuestObjective(active.instanceId);
  render();
}
function completeQuestObjective(instanceId) {
  const active = player.guild.active;
  if (!active || active.instanceId !== instanceId || active.proof) return;
  active.proof = true;
  addImportant(questProofId(active), questProofCount(active));
  active.stage = 'proof';
  // 수행한 한 칸만 즉시 보충합니다. 증표와 보상은 별도의 수락 당시 사본에 남습니다.
  const board = guildBoard(active.originRegion);
  if (board[active.slot]?.instanceId === active.instanceId) board[active.slot] = drawQuest(active.originRegion, active.slot, active.templateId);
  if(hasBattleAftermath())appendEventStory('response',questProofName(active)+'을(를) 확보했습니다. 의뢰를 받은 길드로 돌아가 제출할 수 있습니다.');
  else currentEvent = 'questProof';
  typeToken = '';
  notify(`${questProofName(active)}을(를) 확보했습니다. 의뢰를 받은 길드로 돌아가 제출하세요.`);
}
function questBattleEscaped(instanceId) {
  const active = player.guild.active;
  if (active && active.instanceId === instanceId) {
    active.stage = 'objective';
    active.costPaid = false;
  }
}
function turnInQuest() {
  const active = player.guild.active;
  if (!hasQuestProof(active) || battle || player.dead || !atFacility('guild') || player.region !== active.originRegion || !currentRegion().guild || player.location !== (active.originArea || resolveAreaId(active.originRegion, 'guild'))) return;
  clearItemChanges();
  const previousRank = adventurerRank(),
    reward = active.quest.reward;
  player.gold += reward.gold || 0;
  const levels=gainExperience(player, reward.xp || 0);
  player.guild.merit += active.quest.merit;
  addImportant(questProofId(active), -questProofCount(active));
  player.guild.active = null;
  withItemSource('event',()=>addImportant('questLetter',-1));
  recordJourney("의뢰 완료 / "+active.quest.name);
  const items = Object.entries(reward.goods || {}).flatMap(([id, n]) => Array(n).fill(id));
  for (const [id, n] of Object.entries(reward.important || {})) addImportant(id, n);
  currentEvent = 'guildHall';
  typeToken = '';
  if (items.length) offerLoot(items);
  const promoted = adventurerRank() < previousRank ? ` / ${adventurerRank()}급으로 승급했습니다.` : '';
  notify(`${questProofName(active)} 제출: ${reward.gold || 0}동화 / 실적 +${active.quest.merit}${promoted}`+(levels ? ` / 레벨 +${levels} / 스탯 배분 포인트 +${levels*STAT_POINTS_PER_LEVEL}` : ''));
  render();
}
function validateGuildData() {
  for (const [id, q] of Object.entries(QUESTS)) {
    if (!Number.isInteger(q.rank) || q.rank < 1 || q.rank > 5 || !Number.isInteger(q.travelEvents) || q.travelEvents < 1 || q.timeHours < 0 || q.fatigue < 0 || q.merit < 0) throw Error('의뢰 수치 오류: ' + id);
    if (q.region && !REGIONS[q.region]) throw Error('의뢰 지역 오류: ' + id);
    for (const enemy of q.enemies || []) if (!ENEMIES[enemy]) throw Error('의뢰 적 오류: ' + enemy);
    for (const good of Object.keys(q.reward.goods || {})) if (!GOODS[good]) throw Error('의뢰 보상 물품 오류: ' + good);
  }
}
