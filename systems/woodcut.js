"use strict";

function woodcutStrength() {
  if (player.stats.str >= growthCap()) return '힘이 성장 한계에 도달했습니다.';
  player.stats.str++;
  return '힘 +1';
}
function workWoodcutQuest(active) {
  if (active.templateId !== 'chopWood') return false;
  const strength = getStats().str;
  const [pay,text] = strength >= 18
    ? [120,'도끼가 닿을 때마다 장작이 곧게 갈라집니다. 나무꾼이 장작더미를 보고 약속한 값보다 더 얹어 주겠다고 합니다.']
    : strength >= 8
      ? [90,'몇 토막은 두 번씩 내리쳐야 했지만, 해가 기울기 전에 장작을 모두 팼습니다.']
      : [60,'도끼날이 매번 나무에 끼입니다. 나무꾼은 크기가 제각각인 장작을 보고도 한 일만큼은 쳐 주겠다고 합니다.'];
  active.quest.reward.gold = Math.ceil(pay*(active.rewardMultiplier||1));
  const result = text + '\n' + woodcutStrength() + " / 의뢰금 " + pay + '동화';
  if (Math.random() < .1 && arrive('woodcutContest',{keepLocation:true,keepChanges:true})) {
    active.stage = 'woodcutContest';
    appendEventStory('response',result);
  } else finishWoodcutQuest(active,result);
  render();
  return true;
}
function finishWoodcutQuest(active,result) {
  completeQuestObjective(active.instanceId);
  appendEventStory('response',result);
  render();
}
function resolveWoodcutContest(compete) {
  const active = player.guild.active;
  if (currentEvent !== 'woodcutContest' || active?.stage !== 'woodcutContest' || player.dead || battle) return;
  if (!compete && (isIntoxicated() || !traitOn('calm') || traitOn('distracted'))) return;
  let result = '노인의 도끼 소리를 뒤로하고 남은 장작을 마저 팼습니다.';
  if (compete) {
    if (!traitOn('distracted') && Math.random() < .5) {
      result = '마지막 토막이 동시에 갈라집니다. 노인이 당신의 장작을 훑어보고 고개를 끄덕입니다.\n' + woodcutStrength();
    } else {
      const part = ['rightHand','leftHand'].find(id => player.body?.parts[id]?.hp > 0);
      if (part) withThomasChoice(() => applyEffects({partDamage:{[part]:4}}));
      result = '서두르다 도끼 자루가 손에서 돌아갑니다. 노인이 말없이 장작을 주워 올립니다.';
    }
  }
  if (!player.dead) finishWoodcutQuest(active,result);
  else render();
}
function renderWoodcutContest(root) {
  if (currentEvent !== 'woodcutContest') return false;
  if (!isIntoxicated() && traitOn('calm') && !traitOn('distracted')) root.append(button('신경 쓰지 않고 계속 팬다',() => resolveWoodcutContest(false)));
  root.append(button('할아버지와 경쟁한다',() => resolveWoodcutContest(true)));
  return true;
}
