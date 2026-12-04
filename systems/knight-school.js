'use strict';

const KNIGHT_TUITION=3000;
const KNIGHT_REQUIREMENTS={wis:8,str:8,dex:8,hp:120,sp:120,agi:8,def:5};
const KNIGHT_SUBJECTS={
  wis:['역사 수업','수학 수업','문학 수업'],
  str:['통나무 옮기기','중검 휘두르기'],
  dex:['검술 이론','실전 결투','검술 실습'],
  agi:['갑옷 입고 달리기','암벽 등반'],
  sp:['달리기','갑옷 입고 달리기']
};
const KNIGHT_WEAPONS=['longsword','rapier','claymore','zweihander','spear','battleAxe','mace','flail','morningstar','warhammer'];
const MAGIC_REQUIREMENTS={wis:10,mp:80,magicPower:7};
const MAGIC_SUBJECTS={
  wis:["고대 영창 문법 / \"뜻은 같은데, 왜 주문의 방향이 달라졌을까요?\"","마법사 연구사 / 세 학파의 서로 다른 증언을 비교합니다."],
  mp:["마나 저장 실험 / 도가니에 손대지 않고 빛을 유지합니다.","장시간 결계 유지 / 모래시계가 끝날 때까지 결계의 폭을 맞춥니다."],
  magicPower:["마나의 흐름 관찰 / 다른 학생의 관측값과 비교합니다.","역류를 막는 회로 실습 / \"잠깐, 수치를 한 번 더 읽어 주세요.\""]
};
function academyDefinition(magic=false) {
  return magic ? {state:player.magicSchool,prefix:'magicSchool',name:'하리온 마법 학교',requirements:MAGIC_REQUIREMENTS,subjects:MAGIC_SUBJECTS,tuition:8000}
    : {state:player.knightSchool,prefix:'knight',name:'푸클로 기사 학교',requirements:KNIGHT_REQUIREMENTS,subjects:KNIGHT_SUBJECTS,tuition:KNIGHT_TUITION};
}
function collectKnightTuition() {
  for (const magic of [false,true]) {
    const {state:school,name,tuition}=academyDefinition(magic);
    if (!school.enrolled || player.elapsedHours<school.nextTuition) continue;
    if (player.gold<tuition) {
      school.enrolled=false;
      school.expelled=true;
      school.nextTuition=null;
      recordJourney(name+" / 학비 미납으로 퇴학");
      notify('학비를 내지 못해 '+name+'에서 퇴학당했습니다.');
      continue;
    }
    player.gold-=tuition;
    school.nextTuition+=HOURS_PER_MONTH;
    recordJourney(name+" / 학비 "+tuition+'동화 납부');
  }
}
function takeAcademyExam(magic) {
  if(isIntoxicated())return;
  const {state:school,prefix,name,requirements,tuition}=academyDefinition(magic);
  if (currentEvent!==prefix+'Exam' || school.enrolled || battle || player.dead) return;
  const stats=getStats();
  const social=identityCredentials()?.social;
  const noble=Object.hasOwn(SOCIALS,social) && !['commoner','unknown','outlaw'].includes(social);
  const missing=Object.entries(requirements).filter(([stat,min])=>stats[stat]<min);
  if ((!magic && !noble) || missing.length) {
    const reason=magic?"\"실험 기록을 조금 더 채워 오세요. 다시 읽어 보겠습니다.\"":"\"기준 미달. 훈련하고 다시 오도록.\"";
    appendEventStory('response',reason+' '+[...(!magic && !noble?['귀족 신분']:[]),...missing.map(([stat,min])=>STAT_DEFS[stat].label+' '+min)].join(', '));
  } else {
    if (school.expelled && player.gold<tuition) return notify('재입학하려면 밀린 학비 '+tuition+'동화를 내야 합니다.');
    if (school.expelled) player.gold-=tuition;
    Object.assign(school,{enrolled:true,nextTuition:player.elapsedHours+HOURS_PER_MONTH,expelled:false});
    if (!magic) school.tournamentYear=timeInfo().year;
    arrive(prefix+'Campus',{keepLocation:true});
    recordJourney(name+" / 입학");
  }
  render();
}
function takeKnightExam() {takeAcademyExam(false);}
function teachAcademyTechnique(magic, school, stat) {
  if (!magic && stat!=='dex') return;
  school.practice=(school.practice || 0)+1;
  if (school.practice%10) return;
  let pool;
  if (magic) {
    pool=Object.keys(MAGIC).filter(id=>!MAGIC[id].requiredNamed && MAGIC[id].grade>=3 && MAGIC[id].grade<=5 &&
      !player.knownMagic.includes(id) && hasElementTalent(heroBody(),MAGIC[id].element));
  } else {
    const unknown=Object.keys(ARTS).filter(id=>ARTS[id].grade>=3 && ARTS[id].grade<=5 && !player.knownArts.includes(id));
    const weapons=ids=>ids.map(id=>GOODS[id]?.weaponType).filter(type=>KNIGHT_WEAPONS.includes(type));
    const eligible=types=>unknown.filter(id=>types.includes(ARTS[id].requiredWeaponType));
    pool=eligible(weapons(player.equipped));
    if (!pool.length) pool=eligible(weapons(Object.keys(player.inventory).filter(id=>player.inventory[id]>0)));
  }
  if (!pool.length) {
    appendEventStory('response',magic?'현재 익힐 수 있는 새 주문이 없습니다.':'소유한 교과 무기에서 배울 수 있는 새 전투술이 없습니다.');
    return;
  }
  const id=pick(pool);
  (magic?player.knownMagic:player.knownArts).push(id);
  appendEventStory('response',(magic?MAGIC:ARTS)[id].name+' 습득');
}
function knightTournamentAvailable() {
  const today=timeInfo();
  return player.knightSchool.enrolled && today.month===1 && today.monthDay===1 &&
    today.year>(player.knightSchool.tournamentYear || 0);
}
function chooseKnightTournament(join) {
  if (!knightTournamentAvailable() || player.region!=='lien_city_1' || player.arena || battle ||
      !['knightCampus','knightBoard','knightDorm'].includes(currentEvent)) return;
  player.knightSchool.tournamentYear=timeInfo().year;
  if (join) {
    player.travel=null;
    player.arena={venue:player.region,weapon:pick(KNIGHT_WEAPONS),round:0,readyAt:player.elapsedHours};
    recoverFromBout();
    arrive(arenaLodgingEvent(player.arena),{keepLocation:true});
  } else appendEventStory('response',"교관이 명단을 접습니다. \"불참으로 기록한다. 관람석은 열려 있다.\"");
  render();
}
function renderKnightSchool(root) {
  const magic=currentEvent.startsWith('magicSchool');
  const {state:school,prefix,requirements,subjects,tuition}=academyDefinition(magic);
  const phase=currentEvent.slice(prefix.length);
  if (!currentEvent.startsWith(prefix) || !['Board','Exam','Campus','Dorm'].includes(phase)) return false;
  const go=id=>{arrive(id,{keepLocation:true});render();};
  const leave=()=>go('camp');
  const study=stat=>{
    if(stat==='wis'&&isIntoxicated())return;
    if (!school.enrolled || currentEvent!==prefix+'Campus') return;
    const lesson=pick(subjects[stat]);
    spendTime(2);
    if (!player.dead && school.enrolled) {
      const gain=growthAmount(stat,STAT_DEFS[stat].step);
      player.stats[stat]+=gain;
      appendEventStory('response',lesson+" / 2시간 / "+STAT_DEFS[stat].label+' +'+gain);
      teachAcademyTechnique(magic,school,stat);
      if (magic || !knightTournamentAvailable()) rollAcademyIncident(magic,school);
    }
    render();
  };
  const recover=kind=>{
    if (!school.enrolled || currentEvent!==prefix+'Dorm' || player.fatigue<=(kind==='sleep'?20:0)) return;
    spendTime(1,0,kind,2);
    if (!player.dead && school.enrolled) appendEventStory('response',kind==='sleep'?'기숙사에서 한 시간 잠을 잤습니다.':'기숙사에서 한 시간 쉬었습니다.');
    render();
  };
  disableWorldActions();
  if (!magic && phase!=='Exam' && knightTournamentAvailable()) {
    root.append(paragraph("1월 1일 교내 토너먼트 / \"참가할 자는 지금 명단에 이름을 올려라.\""),
      button('토너먼트 참가',()=>chooseKnightTournament(true)),button('참가하지 않음',()=>chooseKnightTournament(false)));
  }
  if (phase==='Board') {
    root.append(button('임시 교사 모집 공고 보기',()=>go(magic?'teacherMagicNotice':'teacherKnightNotice')));
    root.append(button(school.enrolled?(magic?'마법 학교로 가기':'기사 학교로 가기'):'입학시험 보러 가기',()=>go(prefix+(school.enrolled?'Campus':'Exam'))));
    root.append(button('공고를 지나친다',leave));
  } else if (phase==='Exam') {
    root.append(paragraph([...(!magic?['귀족 신분']:[]),...Object.entries(requirements).map(([stat,min])=>STAT_DEFS[stat].label+' '+min)].join(" / ")));
    root.append(button('시험을 본다',()=>takeAcademyExam(magic),school.enrolled));
    root.append(button('돌아간다',()=>go(prefix+'Board')));
  } else if (!school.enrolled) {
    root.append(paragraph(school.expelled?'학비 미납으로 학교와 기숙사를 이용할 수 없습니다.':'재학생만 이용할 수 있습니다.'));
    root.append(button('게시판으로 돌아간다',()=>go(prefix+'Board')));
    root.append(button('학교를 나선다',leave));
  } else {
    const until=school.nextTuition-player.elapsedHours;
    root.append(paragraph('다음 학비 '+tuition+"동화 / "+Math.floor(until/24)+'일 '+until%24+'시간 남음'));
    if (phase==='Campus') {
      for (const stat of Object.keys(subjects)) root.append(button(STAT_DEFS[stat].label+" 수업 / 2시간",()=>study(stat)));
      root.append(button('기숙사로 간다',()=>go(prefix+'Dorm')));
    } else {
      root.append(button("쉬기 / 1시간",()=>recover('rest'),player.fatigue<=0));
      root.append(button("취침 / 1시간",()=>recover('sleep'),player.fatigue<=20));
      root.append(button('학교로 돌아간다',()=>go(prefix+'Campus')));
    }
    root.append(button('학교를 나선다',leave));
  }
  return true;
}

function rollAcademyIncident(magic, school) {
  const prefix=magic?'magicSchool':'knight';
  const candidates=['Errand','Dispute','Crisis','Inquiry'].map(suffix=>prefix+suffix);
  const seen=school.incidents ||= [];
  const fresh=candidates.filter(id=>!seen.includes(id));
  if (!fresh.length || Math.random()> (fresh.length<3?.28:.2)) return;
  const id=pick(fresh);
  seen.push(id);
  arrive(id,{keepLocation:true,appendStory:true});
}
