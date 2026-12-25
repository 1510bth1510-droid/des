"use strict";

const TEACHER_STORIES=[
  {title:'뒷자리의 종이쪽지',text:'수업 중 뒤에서 종이가 오갑니다. 쪽지에는 내일 실습이 무섭다는 말이 적혀 있습니다.',options:[
    ['쓴 학생과 따로 이야기하기','trust',8,'discipline',5],
    ['반 전체에 안전 실습하기','morale',6,'safety',1],
    ['교칙에 따라 경고하기','discipline',12,'trust',-4]]},
  {title:'교실 밖의 성적표',text:'학부모 한 사람이 아이의 점수가 낮다며 찾아왔습니다. 아이는 교실 문밖에서 신발 끝만 보고 있습니다.',options:[
    ['학습 기록을 함께 검토하기','aptitude',.04,'trust',5],
    ['학생이 해낸 것을 먼저 이야기하기','trust',10,'morale',5],
    ['평가 기준을 단호하게 설명하기','discipline',7,'trust',-2]]},
  {title:'금이 간 연습 도구',text:'실습 도구 하나에 금이 갔습니다. 학생 둘이 서로 자기 탓이라고 합니다.',options:[
    ['공동 수리 실습으로 바꾸기','aptitude',.03,'morale',6],
    ['학교에 설비 교체 요청하기','safety',1,'trust',3],
    ['실습 대신 이론 보충하기','aptitude',.06,'morale',-2]]},
  {title:'서로 다른 속도',text:'한 학생은 이미 문제를 다 풀었고, 다른 학생은 첫 줄을 지우고 있습니다. 종이 울려도 두 사람 모두 자리에서 일어나지 않습니다.',options:[
    ['서로 설명하는 모둠 만들기','aptitude',.05,'trust',5],
    ['심화 문제와 보충 문제를 따로 내기','aptitude',.08,'morale',1],
    ['결과보다 과정을 평가하기','trust',8,'morale',4]]}
];
function teacherSchool(magic) {
  const definition=academyDefinition(magic);
  return {...definition,region:magic?'lien_city_2':'lien_city_1',notice:magic?'teacherMagicNotice':'teacherKnightNotice'};
}
function teacherAvailable(magic) {
  const requirements=teacherSchool(magic).requirements;
  const stats=getStats(),social=identityCredentials()?.social;
  return (magic || Object.hasOwn(SOCIALS,social)&&!['commoner','unknown','outlaw'].includes(social)) &&
    Object.entries(requirements).every(([key,min])=>stats[key]>=min*5);
}
function studentStartingMagic(index){
  const roots=Object.keys(MAGIC_FAMILIES),element=roots[index%roots.length];
  const spells=Object.keys(MAGIC).filter(id=>MAGIC[id].schoolMagic&&MAGIC[id].element===element&&MAGIC[id].grade===5).slice(0,2);
  return {element,spells};
}
function migrateEmptyStudentMagic(school){
  if(!school?.magic||!Array.isArray(school.students))return;
  for(const [index,student] of school.students.entries()){
    if(student?.element!=='none'||!Array.isArray(student.magic)||student.magic.length)continue;
    const {element,spells}=studentStartingMagic(index);
    student.element=element;
    student.magic=spells;
  }
}
function makeTeachingStudent(index,magic) {
  const stats={hp:80,sp:70,mp:magic?70:20,str:magic?4:8,agi:6,wis:magic?8:5,cha:5,dex:7,def:4,magicPower:magic?6:0,sanity:60,up:0};
  const weapon=magic?'staff':KNIGHT_WEAPONS[index%KNIGHT_WEAPONS.length];
  const arts=Object.keys(ARTS).filter(id=>ARTS[id].requiredWeaponType===weapon&&ARTS[id].grade===5).slice(0,2);
  const {element,spells}=studentStartingMagic(index);
  return {id:index,name:generateNpcIdentity().name,stats,weapon,element,arts,magic:magic?spells:[],
    aptitude:.55+Math.round(Math.random()*90)/100,discipline:25+Math.floor(Math.random()*65),
    morale:55+Math.floor(Math.random()*25),trust:20,lessons:0,growth:{},focus:magic?'magicPower':'dex',problem:pick(['집안일 때문에 결석합니다.','성적을 비교당하는 것이 싫습니다.','실습이 두려워 장난으로 넘깁니다.','읽는 속도가 느립니다.','늦게까지 혼자 연습합니다.'])};
}
function nextSchoolTournament() {
  return (Math.floor((timeInfo().day-1)/DAYS_PER_YEAR)+1)*HOURS_PER_YEAR-8;
}
function hireTemporaryTeacher(magic) {
  const school=teacherSchool(magic);
  if (currentEvent!==school.notice || !teacherAvailable(magic) || player.teaching || battle || player.dead) return;
  player.travel=null;
  player.teaching={magic,region:school.region,permanent:false,hired:player.elapsedHours,students:Array.from({length:10},(_,i)=>makeTeachingStudent(i,magic)),
    day:timeInfo().day,period:0,phase:'lesson',selected:0,tutored:[],afterTutors:0,days:0,lessons:0,reputation:0,safety:0,
    workCredit:0,salaryAt:player.elapsedHours+HOURS_PER_MONTH,tournamentAt:nextSchoolTournament(),team:[],tournament:null,offer:false,incident:null,policy:'balanced',graduates:0,dayIncident:0};
  school.state.enrolled=false;school.state.nextTuition=null;
  forceJob('temporaryTeacher');
  teacherGo('teacherClass');
  appendEventStory('response',school.name+'의 임시 담임으로 채용되었습니다. 열 명의 학생을 맡습니다.');
}
function teacherGo(id) {
  if(battle||player.dead)return;
  if(id==='teacherClass'&&player.teaching){
    EVENTS.teacherClass.text=player.teaching.magic?'교실의 실험용 도가니마다 다른 빛이 남아 있었다. 학생들은 앞서 관찰한 결과를 교탁 쪽으로 돌렸다. 같은 실험에서 어디가 달라졌는지 가릴 시간이었다.':'교탁 앞의 학생들이 당신에게 몸을 돌렸다. 연습 무기 옆에 각자의 훈련 기록이 놓여 있었다. 같은 설명을 듣고도 몸에 남은 차이를 살필 차례였다.';
  }
  arrive(id,{keepLocation:true,keepChanges:true});render();
}
function teachingHere() {
  const school=player.teaching;
  return school && player.region===school.region && !battle && !player.dead;
}
function startTeachingDay() {
  const school=player.teaching;
  if(!teachingHere() || school.tournament || school.incident || school.phase!=='after')return;
  const current=timeInfo();
  const hours=(current.hour<8 ? 8-current.hour : 32-current.hour);
  spendTime(hours,0,'sleep');
  if(player.dead)return;
  school.days++;school.day=timeInfo().day;school.period=0;school.phase='lesson';school.tutored=[];school.afterTutors=0;
  teacherPayroll();
  const classLow=school.students.filter(student=>student.morale<35).length;
  if(school.permanent && classLow>=4){
    school.reputation=Math.max(-100,school.reputation-5);
    appendEventStory('response','교무회의에서 학급의 피로와 결석 문제가 논의됩니다. 다음 실습 전에 상담 시간을 마련하라는 권고를 받습니다.');
  }
  if(school.days%5===0 && school.dayIncident!==school.days){
    school.dayIncident=school.days;school.incident=Math.floor(Math.random()*TEACHER_STORIES.length);
  }
  render();
}
function teacherPayroll() {
  const school=player.teaching;
  if(!school || school.salaryAt>player.elapsedHours)return;
  const months=1+Math.floor((player.elapsedHours-school.salaryAt)/HOURS_PER_MONTH);
  const monthly=school.permanent?6000+Math.max(0,school.reputation)*20:3000;
  const wage=Math.floor(monthly*Math.min(months*10,school.workCredit)/10);
  school.workCredit=Math.max(0,school.workCredit-months*10);
  player.gold+=wage;school.salaryAt+=months*HOURS_PER_MONTH;
  if(wage>0){recordJourney("학교 급여 / "+wage+'동화');notify('학교 급여 '+wage+'동화를 받았습니다.');}
}
function teacherGain(student,key,amount) {
  const max=key==='hp'||key==='mp'||key==='sp'?1200:350;
  student.stats[key]=Math.min(max,student.stats[key]+amount);
}
function teachClass(key) {
  if(key==='wis'&&isIntoxicated())return;
  const school=player.teaching;
  if(!teachingHere() || currentEvent!=='teacherClass' || school.phase!=='lesson' || school.incident!==null || school.tournament)return;
  if(!Object.hasOwn(teacherSchool(school.magic).subjects,key))return;
  spendTime(1,3);
  if(player.dead)return;
  school.lessons++;
  for(const student of school.students){
    const efficiency=student.aptitude*(.25+student.discipline/100)*(.6+student.morale/200);
    const policy=school.policy==='practice'?key==='dex'||key==='magicPower'?1.2:.9:school.policy==='care'?1.05:1;
    const scale=['hp','sp','mp'].includes(key)?.30:.80;
    const progress=(student.growth[key]||0)+STAT_DEFS[key].step*scale*efficiency*policy;
    const gain=Math.floor(progress);student.growth[key]=progress-gain;
    teacherGain(student,key,gain);student.lessons++;
    student.morale=clamp(student.morale-(school.policy==='practice'?2:1),0,100);
    if(school.lessons%7===0){teacherGain(student,'hp',2);teacherGain(student,'sp',2);}
    if(student.lessons%10===0)teachStudentSkill(student);
  }
  school.period++;
  school.phase=school.period<7?'break':'after';school.tutored=[];
  const description=pick(teacherSchool(school.magic).subjects[key]);
  appendEventStory('response',school.period+"교시 / "+description+'\n학습 성향과 수업 태도에 따라 열 명의 학생이 성장했습니다.');
  if(school.period===7)school.workCredit++;
  if(school.period===7)appendEventStory('response','일곱 번째 종이 울립니다. 학생들이 남은 질문을 들고 교탁으로 모입니다.');
  teacherPayroll();render();
}
function teachStudentSkill(student) {
  const school=player.teaching;
  const table=school.magic?MAGIC:ARTS;
  const known=school.magic?student.magic:student.arts;
  const teacherKnown=school.magic?player.knownMagic:player.knownArts;
  const list=Object.keys(table).filter(id=>{
    const skill=table[id];return !skill.requiredNamed && !known.includes(id) && skill.grade>=3 &&
      (school.magic?(skill.schoolMagic&&skill.element===student.element&&!magicLearningIssue({traits:['element_'+student.element],knownMagic:known},id)):skill.requiredWeaponType===student.weapon) &&
      (skill.grade===5 || teacherKnown.includes(id));
  });
  if(list.length){const id=pick(list);known.push(id);appendEventStory('response',student.name+" / "+table[id].name+' 습득');}
}
function tutorStudent(index,kind) {
  const school=player.teaching,student=school?.students[index];
  if(!teachingHere() || currentEvent!=='teacherClass' || !student || !['break','after'].includes(school.phase) ||
    school.incident!==null || school.tournament || school.tutored.includes(index) || school.phase==='break'&&school.tutored.length>=2 || school.phase==='after'&&school.afterTutors>=3)return;
  spendMinutes(school.phase==='break'?10:30);if(player.dead)return;
  if(kind==='tutor'){
    student.aptitude=Math.min(1.8,student.aptitude+.035);student.trust=clamp(student.trust+2,0,100);
    teacherGain(student,student.focus,Math.max(1,Math.round(STAT_DEFS[student.focus].step*.2)));
    appendEventStory('response',student.name+'의 풀이를 한 줄씩 되짚습니다. 막히던 부분을 스스로 설명할 수 있게 되었습니다.');
  }else if(kind==='counsel'){
    student.discipline=clamp(student.discipline+6,0,100);student.trust=clamp(student.trust+6,0,100);student.morale=clamp(student.morale+7,0,100);
    appendEventStory('response',student.name+" / \""+student.problem+"\"\n말을 끊지 않고 들은 뒤, 다음 수업에서 지킬 작은 약속을 함께 정합니다.");
  }else return;
  school.tutored.push(index);
  if(school.phase==='after')school.afterTutors++;
  render();
}
function finishTeachingBreak() {
  const school=player.teaching;
  if(!teachingHere()||school.phase!=='break'||school.incident!==null)return;
  spendMinutes(Math.max(0,20-school.tutored.length*10));
  school.phase='lesson';school.tutored=[];render();
}
function resolveTeacherIncident(index) {
  const school=player.teaching,story=school&&TEACHER_STORIES[school.incident],option=story?.options[index];
  if(!teachingHere()||!option)return;
  const [,key,gain,key2,gain2]=option;
  for(const student of school.students)for(const [k,v]of [[key,gain],[key2,gain2]]){
    if(k==='safety')continue;
    student[k]=clamp(student[k]+v,k==='aptitude'?.4:0,k==='aptitude'?1.8:100);
  }
  if(key==='safety'||key2==='safety')school.safety=Math.min(5,school.safety+1);
  school.reputation=clamp(school.reputation+2,-100,100);school.incident=null;
  spendMinutes(30);
  appendEventStory('response','그날의 면담 내용을 기록합니다. 다음 수업에 학생들의 반응이 조금 달라집니다.');render();
}
function teacherMonthlyEvaluation() {
  const school=player.teaching;
  if(!teachingHere()||!school.permanent||school.phase!=='after'||school.incident!==null||school.lastEvaluation===Math.floor(school.days/10)||school.days<10)return;
  school.lastEvaluation=Math.floor(school.days/10);
  const mean=school.students.reduce((n,s)=>n+s.aptitude*s.discipline/100,0)/10;
  const reward=Math.round(50+mean*80);
  player.gold+=reward;school.reputation=clamp(school.reputation+(mean>=.7?6:2),-100,100);
  appendEventStory('response','월말 공개 수업을 마쳤습니다. 학급 평가에 따라 연구 지원금 '+reward+'동화를 받았습니다.');render();
}
function graduateClass() {
  const school=player.teaching;
  if(!teachingHere()||!school.permanent||school.days<120||school.phase!=='after'||school.incident!==null)return;
  const top=[...school.students].sort((a,b)=>combatPower(b.stats)-combatPower(a.stats))[0];
  const reward=300+Math.max(0,school.reputation)*3;player.gold+=reward;school.graduates+=10;
  recordJourney("학급 졸업 / "+top.name+" 외 9명 / 졸업한 제자 "+school.graduates+'명');
  const message=top.trust>=70?"\"처음엔 못할 줄 알았는데, 선생님이 기다려 주셨잖아요.\"":"\"배운 것은 잊지 않겠습니다.\"";
  school.students=Array.from({length:10},(_,i)=>makeTeachingStudent(i,school.magic));
  school.days=0;school.lastEvaluation=0;school.team=[];school.selected=0;
  appendEventStory('response',top.name+'가 교실 문 앞에서 돌아섭니다. '+message+'\n졸업 지도 수당 '+reward+"동화 / 다음 학급의 명단을 받았습니다.");render();
}
function teacherTournamentReady() {
  const school=player.teaching;
  return !!(teachingHere() && !school.tournament && school.incident===null && player.elapsedHours>=school.tournamentAt);
}
function toggleTeacherTeam(index) {
  const school=player.teaching;if(!teacherTournamentReady()||!school.students[index])return;
  if(school.team.includes(index))school.team=school.team.filter(i=>i!==index);
  else if(school.team.length<5)school.team.push(index);
  render();
}
function startStudentTournament() {
  const school=player.teaching;
  if(!teacherTournamentReady()||school.team.length!==5)return;
  school.tournament={index:0,round:0,semifinalists:[],eliminated:[],duel:null,log:[]};
  school.tournamentAt=nextSchoolTournament();
  teacherGo('teacherTournament');
  nextStudentBout();
}
function studentDuelFighter(student,opponent=false,round=0) {
  const school=player.teaching;
  if(opponent){
    const generated=arenaOpponent(round,school.magic?'staff':student.weapon);
    if(school.magic){
      generated.stats.magicPower=generated.stats.str;generated.stats.mp=Math.max(80,generated.stats.sp);
      generated.stats.wis=Math.max(12,generated.stats.wis);generated.magic=Object.keys(MAGIC).filter(id=>MAGIC[id].schoolMagic&&MAGIC[id].action==='attack'&&MAGIC[id].grade>=Math.max(1,5-round)).slice(0,6);
    }
    return {name:generated.name,stats:generated.stats,arts:generated.arts,magic:generated.magic||[],hp:generated.stats.hp,sp:generated.stats.sp,mp:generated.stats.mp,guard:false,pending:null,weak:0};
  }
  return {name:student.name,stats:copy(student.stats),arts:[...student.arts],magic:[...student.magic],hp:student.stats.hp,sp:student.stats.sp,mp:student.stats.mp,guard:false,pending:null,weak:0};
}
function nextStudentBout() {
  const school=player.teaching,entry=school.tournament;
  if(entry.index>=5){finishStudentTournament();return;}
  const student=school.students[school.team[entry.index]];
  entry.duel={student:studentDuelFighter(student),foe:studentDuelFighter(student,true,entry.round),turn:0};
  entry.log.push(student.name+" / "+ARENA_ROUNDS[entry.round][0]+" / "+entry.duel.foe.name);
  render();
}
function studentTechnique(fighter,kind,id) {
  if(kind==='basic')return {name:'기본 공격',action:'attack',damage:3,multiplier:1,cost:0,hits:1};
  return (kind==='magic'?MAGIC:ARTS)[id];
}
function duelUse(fighter,target,kind,id,log) {
  const skill=studentTechnique(fighter,kind,id);if(!skill)return;
  const resource=kind==='magic'?'mp':'sp';
  if(fighter[resource]<(skill.cost||0))return false;
  if(kind==='magic'&&!fighter.pending){
    fighter[resource]-=skill.cost||0;fighter.pending={kind,id};log.push(fighter.name+" / "+skill.name+' 영창');return;
  }
  if(kind!=='magic')fighter[resource]-=skill.cost||0;
  const power=kind==='magic'?fighter.stats.magicPower:fighter.stats.str;
  const hit=clamp(.7+(fighter.stats.dex-target.stats.agi)*.004,.15,.98);
  if(skill.action==='heal'){
    const gain=Math.max(3,Math.round(skill.heal||skill.damage||power));
    fighter.hp=Math.min(fighter.stats.hp,fighter.hp+gain);log.push(fighter.name+" / "+skill.name+' 회복 '+gain);return;
  }
  if(skill.action!=='attack'){
    fighter.guard=true;fighter.weak=Math.max(0,fighter.weak-1);
    if((skill.statuses||[]).length)target.weak=Math.min(4,target.weak+1);
    log.push(fighter.name+" / "+skill.name+' 자세를 가다듬습니다.');return;
  }
  if(Math.random()>hit){log.push(fighter.name+" / "+skill.name+' 빗나갑니다.');return;}
  const raw=(power*2+(skill.damage||0))*(skill.multiplier||1)*Math.max(1,skill.hits||1)*(1-fighter.weak*.08);
  const critical=Math.random()<criticalChance(fighter.stats.dex)?1.5:1;
  const damage=Math.max(1,Math.round((raw-target.stats.def)*(target.guard?.4:1)*critical));
  target.hp=Math.max(0,target.hp-damage);target.guard=false;
  if((skill.statuses||[]).some(s=>['stat','poison','bleeding','fear'].includes(s.id)))target.weak=Math.min(4,target.weak+1);
  log.push(fighter.name+" / "+skill.name+" -> "+target.name+' '+damage+' 피해');
}
function coachStudent(kind,id='') {
  const school=player.teaching,entry=school?.tournament,duel=entry?.duel;
  if(currentEvent!=='teacherTournament'||!duel||player.dead)return;
  const student=duel.student,foe=duel.foe;
  if(student.pending){const pending=student.pending;duelUse(student,foe,pending.kind,pending.id,entry.log);student.pending=null;}
  else if(kind==='guard'){student.guard=true;student.sp=Math.min(student.stats.sp,student.sp+10);entry.log.push(student.name+" / 방어하며 호흡을 고릅니다.");}
  else {
    if(!['basic','art','magic'].includes(kind))return;
    if(kind!=='basic'&&!(kind==='magic'?student.magic:student.arts).includes(id))return;
    if(duelUse(student,foe,kind,id,entry.log)===false)return;
  }
  if(foe.hp>0){
    if(foe.pending){const pending=foe.pending;duelUse(foe,student,pending.kind,pending.id,entry.log);foe.pending=null;}
    else {
      const choices=[...foe.arts.map(id=>({kind:'art',id})),...foe.magic.map(id=>({kind:'magic',id}))]
        .filter(({kind,id})=>{const skill=studentTechnique(foe,kind,id);return skill&&foe[kind==='magic'?'mp':'sp']>=(skill.cost||0)&&['attack','heal','guard'].includes(skill.action);});
      const action=choices.length?pick(choices):{kind:'basic',id:''};
      duelUse(foe,student,action.kind,action.id,entry.log);
    }
  }
  duel.turn++;student.sp=Math.min(student.stats.sp,student.sp+3);foe.sp=Math.min(foe.stats.sp,foe.sp+3);
  if(entry.log.length>35)entry.log.splice(0,entry.log.length-35);
  if(student.hp<=0||foe.hp<=0||duel.turn>=100){
    const won=student.hp>0&&(foe.hp<=0||student.hp/student.stats.hp>foe.hp/foe.stats.hp);
    const index=school.team[entry.index],pupil=school.students[index];
    entry.log.push(pupil.name+(won?" / 승리":" / 패배. 의료진이 부상을 살핍니다."));
    if(won){
      entry.round++;
      if(entry.round>=4&&!entry.semifinalists.includes(index))entry.semifinalists.push(index);
      school.reputation=clamp(school.reputation+2,-100,100);
    }
    if(!won||entry.round>=6){if(!won)entry.eliminated.push(index);entry.index++;entry.round=0;}
    entry.duel=null;
    spendMinutes(20);
  }
  render();
}
function finishStudentTournament() {
  const school=player.teaching,entry=school.tournament;
  const success=entry.semifinalists.length>0;
  const result=success?"4강 진출 / "+entry.semifinalists.map(i=>school.students[i].name).join(', '):'이번 대회에서는 4강 진출자가 나오지 않았습니다.';
  recordJourney("학생 대회 / "+result);
  school.tournament=null;school.offer=success&&!school.permanent;
  school.phase='after';
  teacherGo(school.offer?'teacherOffer':'teacherClass');
  appendEventStory('response',result);
}
function acceptTeacherPost(accept) {
  const school=player.teaching;
  if(!school?.offer||currentEvent!=='teacherOffer')return;
  school.offer=false;
  if(accept){school.permanent=true;forceJob('schoolTeacher');school.reputation+=10;recordJourney("정교사 임용 / "+teacherSchool(school.magic).name);}
  teacherGo('teacherClass');
  appendEventStory('response',accept?'정교사 임용장에 서명했습니다. 담임을 계속 맡으며 학급 운영, 월말 공개 수업과 졸업 지도를 담당합니다.':'이번 임용은 사양하고 임시 교사로 남았습니다.');
}
function renderTeaching(root) {
  const notice=['teacherKnightNotice','teacherMagicNotice'].includes(currentEvent);
  if(notice){
    const magic=currentEvent==='teacherMagicNotice',definition=teacherSchool(magic);
    if(player.teaching){
      const here=player.teaching.magic===magic;
      root.append(paragraph(here?'담당 학급의 수업 기록이 놓여 있습니다.':'다른 학교에서 이미 학급을 맡고 있습니다.'));
      if(here)root.append(button('담당 학급으로',()=>teacherGo('teacherClass')));
    }else{
      root.append(paragraph([...(!magic?['귀족 신분']:[]),...Object.entries(definition.requirements).map(([key,n])=>STAT_DEFS[key].label+' '+n*5)].join(" / ")),
        button('임시 교사 지원하기',()=>hireTemporaryTeacher(magic),!teacherAvailable(magic)));
    }
    root.append(button('학교 밖으로 나가기',()=>teacherGo('camp')));return true;
  }
  if(!['teacherClass','teacherTournament','teacherOffer'].includes(currentEvent))return false;
  const school=player.teaching;if(!school)return false;
  disableWorldActions();
  if(currentEvent==='teacherOffer'){
    root.append(button('정교사로 취직하기',()=>acceptTeacherPost(true)),button('임시 교사로 남기',()=>acceptTeacherPost(false)));return true;
  }
  if(currentEvent==='teacherTournament'){
    const entry=school.tournament;if(!entry)return false;
    root.append(paragraph('대표 '+(entry.index+1)+"/5 / 4강 진출 "+entry.semifinalists.length+'명'));
    const duel=entry.duel;
    if(duel){
      root.append(paragraph(duel.student.name+' HP '+duel.student.hp+'/'+duel.student.stats.hp+" / SP "+duel.student.sp+" / MP "+duel.student.mp),
        paragraph(duel.foe.name+' HP '+duel.foe.hp+'/'+duel.foe.stats.hp));
      if(duel.student.pending)root.append(button('영창한 마법 발동',()=>coachStudent('magic')));
      else{
        root.append(button('기본 공격',()=>coachStudent('basic')),button('방어하며 회복',()=>coachStudent('guard')));
        for(const kind of ['art','magic'])for(const id of duel.student[kind==='magic'?'magic':'arts']){
          const skill=studentTechnique(duel.student,kind,id);if(!skill)continue;
          root.append(button(skill.name+" / "+(kind==='magic'?'MP ':'SP ')+(skill.cost||0),()=>coachStudent(kind,id),duel.student[kind==='magic'?'mp':'sp']<(skill.cost||0)));
        }
      }
    }else root.append(button('다음 경기',nextStudentBout));
    root.append(paragraph(entry.log.slice(-12).join('\n')));return true;
  }
  root.append(paragraph(teacherSchool(school.magic).name+" / "+(school.permanent?'정교사':'임시 교사')+" / 교직 평판 "+school.reputation+" / 졸업생 "+school.graduates+'명'));
  if(school.incident!==null){
    const incident=TEACHER_STORIES[school.incident];root.append(paragraph(incident.title+'\n'+incident.text));
    incident.options.forEach((option,i)=>root.append(button(option[0],()=>resolveTeacherIncident(i))));return true;
  }
  root.append(paragraph(school.phase==='after'?'방과 후':school.phase==='break'?school.period+'교시 쉬는 시간':(school.period+1)+'교시 수업'));
  for(const student of school.students){
    root.append(button(student.name+" / 학습 "+student.aptitude.toFixed(2)+" / 태도 "+student.discipline+" / 의욕 "+student.morale+" / 신뢰 "+student.trust,
      ()=>{school.selected=student.id;render();}));
  }
  const selected=school.students[school.selected];
  root.append(paragraph("사용 무기 / "+GOODS['weapon_'+selected.weapon].name+" / 전투력 "+combatPower(selected.stats)),
    paragraph("익힌 기술 / "+[...selected.arts.map(id=>ARTS[id].name),...selected.magic.map(id=>MAGIC[id].name)].join(', ')));
  root.append(paragraph(selected.name+" / "+Object.entries(selected.stats).filter(([key])=>['hp','str','dex','wis','magicPower'].includes(key)).map(([key,n])=>STAT_DEFS[key].label+' '+n).join(" / ")));
  if(school.phase==='lesson')for(const key of Object.keys(teacherSchool(school.magic).subjects))root.append(button(STAT_DEFS[key].label+" 전체 수업 / 1시간",()=>teachClass(key)));
  else{
    root.append(button(selected.name+' 개인교습',()=>tutorStudent(selected.id,'tutor'),school.tutored.includes(selected.id)||school.phase==='break'&&school.tutored.length>=2||school.phase==='after'&&school.afterTutors>=3),
      button(selected.name+' 상담',()=>tutorStudent(selected.id,'counsel'),school.tutored.includes(selected.id)||school.phase==='break'&&school.tutored.length>=2||school.phase==='after'&&school.afterTutors>=3));
    if(school.phase==='break')root.append(button('다음 교시',finishTeachingBreak));
    else root.append(button('교사 숙소에서 쉬고 다음 수업일 시작',startTeachingDay));
  }
  if(teacherTournamentReady()){
    root.append(paragraph("교내 대회 / 대표 5명 선택 ("+school.team.length+'/5)'));
    for(const student of school.students)root.append(button((school.team.includes(student.id)?"가능 ":'')+student.name,()=>toggleTeacherTeam(student.id)));
    root.append(button('학생 대회로',startStudentTournament,school.team.length!==5));
  }
  if(school.permanent && school.phase==='after'){
    for(const [policy,label]of [['balanced','균형 수업'],['practice','실습 중점'],['care','보충 지도 중점']])root.append(button((school.policy===policy?"가능 ":'')+label,()=>{school.policy=policy;render();}));
    root.append(button('월말 공개 수업 평가',teacherMonthlyEvaluation,school.days<10||school.lastEvaluation===Math.floor(school.days/10)),
      button('졸업 지도와 다음 학급',graduateClass,school.days<120));
  }
  root.append(button('학교 밖으로 나가기',()=>teacherGo('camp')));
  return true;
}

function teacherNoticeLink(id) {
  const school=player.teaching;
  if(!school)return;
  if((id==='magicSchoolBoard')===school.magic)appendEventStory('response','교직원실에 담당 학급의 출석부가 놓여 있습니다.');
}
function validateTeachingState(school) {
  if(school===undefined||school===null)return;
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  if(!school || typeof school.magic!=='boolean'||school.region!==(school.magic?'lien_city_2':'lien_city_1')||
    typeof school.permanent!=='boolean'||!Array.isArray(school.students)||school.students.length!==10||
    !integer(school.period)||school.period>7||!['lesson','break','after'].includes(school.phase)||
    !integer(school.selected)||school.selected>=10||!integer(school.days)||!integer(school.lessons)||
    !integer(school.tournamentAt)||!integer(school.salaryAt)||!Array.isArray(school.team)||
    school.team.length>5||new Set(school.team).size!==school.team.length||
    school.team.some(i=>!integer(i)||i>=10)||school.incident!==null&&(!integer(school.incident)||!TEACHER_STORIES[school.incident]))throw Error('교직 기록');
  for(const [index,student]of school.students.entries()){
    if(student.id!==index||typeof student.name!=='string'||!student.stats||
      Object.values(student.stats).some(n=>!Number.isFinite(n)||n<0)||
      !Number.isFinite(student.aptitude)||student.aptitude<.4||student.aptitude>1.8||
      ['discipline','morale','trust'].some(k=>!Number.isFinite(student[k])||student[k]<0||student[k]>100)||
      !Array.isArray(student.arts)||student.arts.some(id=>!ARTS[id])||!Array.isArray(student.magic)||student.magic.some(id=>!MAGIC[id]))throw Error('학생 기록');
  }
  const entry=school.tournament;
  if(entry){
    if(!integer(entry.index)||entry.index>5||!integer(entry.round)||entry.round>5||
      !Array.isArray(entry.log)||entry.log.some(text=>typeof text!=='string')||
      !Array.isArray(entry.semifinalists)||entry.semifinalists.some(i=>!school.team.includes(i)))throw Error('학생 대회 기록');
    if(entry.duel)for(const fighter of [entry.duel.student,entry.duel.foe]){
      if(!fighter?.stats||!Number.isFinite(fighter.hp)||fighter.hp<0||!Number.isFinite(fighter.sp)||fighter.sp<0||
        !Number.isFinite(fighter.mp)||fighter.mp<0||!Array.isArray(fighter.arts)||!Array.isArray(fighter.magic)||
        fighter.arts.some(id=>!ARTS[id])||fighter.magic.some(id=>!MAGIC[id]))throw Error('학생 경기 기록');
    }
  }
}
