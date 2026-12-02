"use strict";

const MAGE_QUESTIONS = [
  ['옛 세계가 무너지던 날 무슨 일이 일어났으며, 신들과의 접촉은 언제 끊겼는지 묻는다.',
    `신전에서 사제들이 차례로 신의 이름을 부르던 기억이 있노라. 맨 나중에 부른 이는 목이 쉬어 제 이름도 제대로 말하지 못하였지. 그날부터 첫 새벽이 밝기까지, 신의 음성을 들은 기억은 내게 한 번도 없느니라.

허나 내 손에는 아직 마나가 돌더이다. 하여 내 힘으로 온 땅이 갈라지던 때를 붙든 기억이 있노라. 산허리에서 떨어지던 바위는 허공에 멎고, 들판을 가르던 금도 그 자리에서 더 벌어지지 않았느니라.`,
    '옛 세계의 붕괴 때 행성에 거대한 균열이 생기고 물리 법칙과 감각이 뒤틀렸다. 신들과의 연결이 끊겼으나 마법사는 자기 마나로 붕괴가 진행되던 시간을 멈췄다.'],
  ['세계가 무너지는 시간을 멈춘 뒤에도 사람들이 어떻게 계속 살아갈 수 있었는지 묻는다.',
    `세상이 갈라지던 그때를 붙들어 두고, 그 안의 사람은 다음 숨을 쉬고 다음 걸음을 내디딜 수 있도록 술법을 건 기억이 있노라. 산허리의 바위는 허공에 매달려 있었으되, 그 밑을 지나던 아이가 손에서 돌을 놓으면 그 돌은 땅에 닿았어. 물을 길으면 물동이가 차고 불을 지피면 밥이 익었지. 내가 밥을 지어 먹인 아이가 자라 제 아이의 밥을 짓는 것까지 본 기억이 있느니라.

처음에는 하루만 붙들어 둘 셈이었어. 그 뒤 이레를 더 버틴 기억이 있고, 한 달을 더 버틴 기억도 있노라. 그때 이레를 세던 장부에는 엿새째 칸이 비어 있었지. 허나 그날 밥을 얻어먹은 집이며 내게 내어 준 그릇은 아직도 기억하노라.

훗날 그 아이가 제 손주를 데리고 바위 밑을 지나가는 것을 보았느니라. 손주가 바위는 언제부터 저기 있었느냐고 묻자, 그이가 이리 답하더구나.

'할미가 네 나이였을 적에도 저 바위를 올려다본 기억이 있단다.'

나도 고개를 들어 보았지. 바위 밑에는 처음 술법을 걸기 직전 떨어져 나가던 흙덩이가 그대로 매달려 있더이다.`,
    '붕괴하던 세계의 시간은 멈췄다. 그 안에서는 술법 덕분에 불이 타고 작물이 자라며 사람이 늙는 등, 시간이 흐르는 것처럼 생활할 수 있었다. 그 생활 속에서 수천 년에 해당하는 세월이 쌓였다.'],
  ['어떻게 늙지 않는 법을 알아냈으며, 왜 그 술법을 다른 이들에게도 써 주었는지 묻는다.',
    `내가 하루를 더 붙들 때마다 그이들에게는 하루치 주름이 더 생겼느니라. 어느 날 머리를 잘라 주던 이가 내 관자놀이를 만지며 이리 말하더군. '여기 흰머리를 잘라 준 기억이 있는데, 몇 해째 같은 자리에 같은 길이로 나 있구나.' 내게 건 술법이 들었다는 걸 그때 알아차린 기억이 있노라.

뒤에 그이에게도 같은 술법을 건 기억이 있느니라. 그이가 한참 뒤에 그러더군. '내 아우를 묻은 기억이 세 번 있네. 그중 두 번은 아우가 장례에 와서 제 무덤 앞에 섰지.'

내 그 말을 듣고 장례 장부를 찾아본 기억이 있노라. 아우의 이름은 한 번만 적혀 있었어. 다만 그 한 줄 아래에 그이가 세 번 서명한 자국이 있더이다.`,
    '마법사는 자신에게 먼저 노화를 멈추는 술법을 썼고, 이후 사랑하는 이들에게도 같은 술법을 걸었다. 당시에는 같은 사람의 장례가 여러 번 기억되거나, 장례를 치른 사람이 돌아오기도 했다. 술법이 첫 새벽 이후에도 이어졌는지는 여기서 밝혀지지 않는다.'],
  ['네라스가 어디에 있었으며, 두 곳에서 같은 도시의 기록이 발견된 까닭을 아는지 묻는다.',
    `동쪽 네라스에서 장날마다 다리 밑에 내려가 배를 빌린 기억이 있노라. 서쪽 네라스에서는 같은 뱃사공에게 밧줄을 샀지. 배를 빌린 일을 말하니 그자는 제 평생 배를 가진 기억이 없다 하더이다.

허나 내가 동쪽에서 배삯으로 덜 낸 동전이 두 닢이었는데, 서쪽에선 그자가 밧줄값으로 두 닢을 더 달라 하였어. 무슨 돈이냐 물으니, '나리께서 저번에 덜 내신 돈이지요' 하더군. 하여 무엇을 팔았느냐 물었지. 한참 생각하더니 그건 기억나지 않는다 하더이다.

두 네라스에 간 기억은 다 있노라. 허나 두 곳을 같은 날 다녀온 기억은 없느니라.`,
    '마법사는 오늘날 지하에서 유물이 출토되는 두 곳을 각각 방문했고, 두 곳에서 같은 사람을 만났다고 증언한다. 그 사람의 생업은 달랐지만 한쪽에서 생긴 빚이 다른 쪽에서도 기억되었다. 두 도시가 동시에 존재했는지는 마법사도 확신하지 못한다.'],
  ['포어트랙이 지나가기 전에 발굽 자국이 먼저 나타나는 것을 직접 본 적이 있는지 묻는다.',
    `포어트랙의 발굽 자국에 이슬이 고인 것을 본 기억이 있노라. 짐승은 아직 오지 않았는데, 자국은 벌써 물을 품고 있었지. 함께 있던 사냥꾼이 자국 옆에서 기다리면 잡겠구나 하였어.

해가 없는 시절에도 저녁밥 짓는 냄새는 알 수 있었느니라. 그 냄새가 날 때까지 기다렸으되 짐승은 오지 않았지. 돌아가려는데 풀 한쪽이 납작하게 눌려 있었고, 그 밑에 사냥꾼의 외투 단추가 떨어져 있더이다. 내가 그에게 여기 앉아 있었느냐 물었지.

'앉으려 했던 기억은 있소. 허나 그대와 서 있었잖소.'

내게도 그가 내내 곁에 서 있던 기억이 있노라. 그 이튿날에도 외투에는 단추 하나가 비어 있었느니라.`,
    '첫 새벽 이전에는 아직 일어나지 않은 일의 흔적이 먼저 생기기도 했다. 당사자가 다른 행동을 했다고 기억해도 처음 생긴 흔적이 남는 경우가 있었다.'],
  ['오늘날 자크마 외곽에 있는 마탑이 떨어질 때 무엇을 보았는지 묻는다.',
    `탑이 땅에 닿는 순간을 본 기억은 없노라. 훗날 자크마라 부르게 된 곳에 닿았을 적엔 물이 허리까지 차 있었지. 피난민들이 돌벽의 구멍으로 기어들고 있더이다. 안쪽에 층계가 있어 올라가 보았는데, 한 단을 오를 때마다 도리어 물이 가슴에 가까워졌어. 탑 전체가 기울어 있었느니라.

마른 방을 찾아 곡식 자루를 옮긴 기억이 있노라. 쥐가 들까 하여 문틈까지 막았지. 다시 찾아갔을 적에도 문을 막아 둔 천은 그대로였어. 안에서 무언가 돌벽을 긁는 소리가 나더이다.

자루를 들이기 전에 방 안을 둘러본 기억도 있느니라. 내 눈으로 본 것은 마른 바닥과 빈 선반뿐이었어. 그 소리를 낸 것이 무엇인지는 끝내 보지 못하였지.`,
    '자크마 외곽에 낙하한 마탑은 한때 피난처와 곡식 창고로 쓰였다. 봉한 방에서 무언가 움직였다는 초기 증언을 얻을 수 있다. 마법사의 기억만으로는 마탑의 낙하와 첫 새벽 가운데 어느 쪽이 먼저였는지 정할 수 없다.'],
  ['다른 세계에 잔해가 나타난 다리가 어떤 다리였으며, 그곳에서 벌어진 일을 언제 알았는지 묻는다.',
    `내 그 다리를 건넌 기억이 있노라. 한쪽 난간이 낮아 아이들은 어른 손을 잡고 건넜지. 다리가 무너질 적엔 그 낮은 난간부터 물에 닿더이다. 그때 내가 본 것은 거기까지였느니라.

첫 새벽이 밝은 뒤에야 신들에게 그다음 일을 들은 기억이 있노라. 다른 세계의 강에서 그 난간 조각을 건졌다고 하더이다. 그곳 사람들은 전날까지만 해도 그 강에 다리를 놓은 적이 없다고 하였어. 이튿날에는 어릴 적 누구의 손을 잡고 다리를 건넜는지 저마다 기억하였다더군.

그중 두 사람은 다리 한가운데서 처음 만났다고 하였느니라. 그 집 아이들은 난간 조각이 떠오르기 전부터 거기 살고 있었는데도 말이지.`,
    '마법사는 난간이 낮았던 다리가 무너지는 모습을 직접 보았다. 다른 세계에서 난간 조각이 발견되고 사람들의 기억이 바뀐 일은 첫 새벽 뒤 신들에게 들었다.'],
  ['첫 새벽이 밝았을 때 가장 먼저 무엇을 했으며, 신들의 목소리는 언제 다시 들었는지 묻는다.',
    `첫 새벽이 밝아 곁에 있던 이의 눈을 손으로 가려 준 기억이 있노라. 햇빛이 따갑다 하였거든. 그러고서야 세계가 갈라지던 때를 붙들고 있던 내 손이 비었음을 알았지. 고개를 들어 보니 해는 그대로 오르고 있더이다.

그날 해가 뜬 뒤에 신의 음성을 다시 들은 기억이 있느니라. 무슨 말을 먼저 들었는지는 가물가물하구나. 허나 곁에 있던 이가 내 손목을 잡아 조금만 더 높이 들어 달라던 말은 또렷이 기억하노라. 손가락 사이로 볕이 샌다 하였지.`,
    '첫 새벽에 마법사는 곁에 있던 이의 눈을 볕에서 가려 주었다. 붕괴하던 시간을 놓은 뒤에도 해는 올랐고, 해가 뜬 뒤에야 신의 음성을 다시 들었다.'],
  ['이름 없는 마법사에게 본래 이름이 무엇이었는지 묻는다.',
    `너희가 주문을 욀 때 쓰는 말로, 내 옛 세계에서는 날마다 이야기를 나누었느니라. 우물가에서 물을 청할 적에도 그 말을 썼고, 어미가 저녁상을 차려 놓고 아이를 부를 적에도 그 말을 썼지. 내 이름이 그 말로 불리던 기억이 있노라.

허나 세상이 갈라지던 때, 내 이름을 영창으로 삼아 시간을 멈추었느니라. 지금도 그 이름을 온전히 부르면 그 술법의 영창이 되지.

하여 내 입으로 그 이름을 말하지 않으리라. 글로 써 주지도, 한 음절씩 나누어 일러 주지도 않겠노라.`,
    '오늘날의 영창 언어는 옛 세계의 일상어였다. 마법사의 본명은 시간을 멈추는 영창이어서 그는 이름을 공개하지 않았다.']
];
const MAGE_BOOKS=['oldDailyWords','oldKitchenBook','oldSurveyBook','oldHouseLedger','oldSpinningBook'];
const MAGE_EVIDENCE=[
  {after:3, items:['nerasEastRegister','nerasWestRegister'], label:'네라스의 두 주민 명부를 보여 준다.',
    answer:"\"여기 같은 뱃사공의 이름이 있구나. 한 장씩 펴고 그 이름 옆에 적힌 생업을 보아라. 두 장에 같은 일을 한다고 적혀 있는지 말이지.\""},
  {after:5, items:['nerasGrainJar'], label:'네라스의 곡물 항아리를 보여 준다.',
    answer:"\"이 바닥의 표식과 닮은 것을 본 기억이 있노라. 피난민이 곡식을 가져오면 어느 집의 것인지 알 수 있도록 자루와 그릇에 표를 남겼지.\""}
];

function movePlayerToRegion(region) {
  if (player.region!==region) {
    const outgoing=player.shepherdHunts?.[player.region];
    if (outgoing?.due && !outgoing.returned) outgoing.left=true;
    const incoming=player.shepherdHunts?.[region];
    if (incoming?.due && player.elapsedHours<incoming.due) incoming.left=false;
  }
  if(player.residenceTraits)residenceRegionChanged(region);
  player.region=region;
  pilgrimArrival();
  if (REGIONS[region]?.continent==='south') player.southSince ??= player.elapsedHours;
  else player.southSince=null;
}
function syncMageVisit() {
  if (!Number.isFinite(player.southSince) || player.southSince<0 || player.southSince>player.elapsedHours) player.southSince=null;
  movePlayerToRegion(player.region);
  const visit=player.mageVisit || {};
  const retain=(values,valid)=>Array.isArray(values) ? [...new Set(values.filter(valid))] : [];
  player.mageVisit={
    seen:visit.seen===true,
    asked:retain(visit.asked,index=>Number.isInteger(index) && !!MAGE_QUESTIONS[index]),
    shown:retain(visit.shown,index=>Number.isInteger(index) && !!MAGE_EVIDENCE[index]),
    selected:retain(visit.selected,id=>MAGE_BOOKS.includes(id)).slice(0,3)
  };
}
function discoverMageHouse() {
  if (player.mageVisit.seen || eventBlocked('mageHouse') || player.southSince===null || currentRegion().continent!=='south' ||
      travelAtSea() || player.elapsedHours-player.southSince<3*HOURS_PER_YEAR) return false;
  if (!arrive('mageHouse',{keepLocation:true}) || currentEvent!=='mageHouse') return false;
  player.mageVisit.seen=true;
  markService('mageHouse');
  render();
  return true;
}
function renderNamelessMage(root) {
  const visit=player.mageVisit;
  const go=id=>{arrive(id,{keepLocation:true});render();};
  if (currentEvent==='mageStudy') {
    if (!player.importantItems.oldWorldBooks && visit.asked.length<MAGE_QUESTIONS.length) {
      root.append(button('책을 가져간다',()=>{
        if (currentEvent!=='mageStudy' || player.importantItems.oldWorldBooks) return;
        addImportant('oldWorldBooks');
        appendEventStory('response','옛 세계의 글로 쓰인 책을 챙겼습니다.');
        render();
      }));
    }
    root.append(button('더 살펴본다',()=>go('mageCellarDoor')));
    if (visit.asked.length===MAGE_QUESTIONS.length) {
      for (const id of MAGE_BOOKS) {
        root.append(button(IMPORTANT_GOODS[id].name+' 가져가기',()=>{
          if (currentEvent!=='mageStudy' || visit.selected.includes(id) || visit.selected.length>=3) return;
          visit.selected.push(id);
          addImportant(id);
          render();
        },visit.selected.includes(id) || visit.selected.length>=3));
      }
      root.append(paragraph('고른 책 '+visit.selected.length+'/3'));
    }
    root.append(button('집을 나선다',()=>go('camp')));
    return true;
  }
  if (!['namelessMage','wanderingNamelessMage'].includes(currentEvent)) return false;
  MAGE_QUESTIONS.forEach(([question,answer,history],index)=>{
    root.append(button(question,()=>{
      if (!['namelessMage','wanderingNamelessMage'].includes(currentEvent) || visit.asked.includes(index)) return;
      visit.asked.push(index);
      appendEventStory('action',question);
      appendEventStory('response',"\""+answer+"\"\n\n알게 되는 역사\n"+history);
      if (visit.asked.length===MAGE_QUESTIONS.length) {
        appendEventStory('response',currentEvent==='wanderingNamelessMage'?"\"언젠가 남쪽의 내 서재를 찾아오거라.\"":"\"내 살던 때를 이리 오래 묻는 이를 만난 기억은 드물구나. 위층으로 올라가거든 마음에 드는 책 몇 권을 골라 가져가거라.\"");
      }
      render();
    },visit.asked.includes(index)));
  });
  MAGE_EVIDENCE.forEach(({after,items,label,answer},index)=>{
    if (!visit.asked.includes(after) || !items.every(id=>player.importantItems[id])) return;
    root.append(button(label,()=>{
      if (!['namelessMage','wanderingNamelessMage'].includes(currentEvent) || visit.shown.includes(index)) return;
      visit.shown.push(index);
      appendEventStory('action',label);
      appendEventStory('response',answer);
      render();
    },visit.shown.includes(index)));
  });
  root.append(currentEvent==='wanderingNamelessMage'?button('헤어진다',()=>{arrive('camp');render();}):button('위층으로 돌아간다',()=>go('mageStudy')));
  return true;
}
