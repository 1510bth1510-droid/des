"use strict";
(function overhaul(d){
 if(d.settings.magicRevision===1)return;
 d.settings.magicRevision=1;
 const t=d.tables, old=t.magic, oldBooks=Object.entries(t.goods).filter(([,g])=>g.effects?.learnMagic?.length), catalog={}, lookup={};
 const allyCodes=new Set('clean cleanAll dry warm warmAll cool air airAll sight sightAll reveal revealAll focus focusAll ward wardAll wardFire wardIce wardDark wardDarkAll heavyWard steadfast steadfastAll haste hasteAll evasion evasionAll reflect reflectAll firePower defUp attackUp attackUpAll heal healAll regen regenAll restoreSP restoreSanity restoreSanityAll restoreAll calm stopBleed purgeCurse antidote limb revive transferHP mindConvert rewind apGain borrow isolateSelf'.split(' '));
 const attacks=new Set('hit multi pierce all multiAll burn burnAll longBurn longBurnAll wet wetAll cold coldAll longColdAll charge chargeAll poison poisonAll longPoison rot rotAll longRot blindHit break breakAll bleed percent mpDamage defDamage execute sure randomHit wetBurst burnBurst burnBurstAll coldBurst coldBurstAll chargeBurst poisonBurst poisonBurstAll curseBurst isolateBurst'.split(' '));
 const descriptions={
 hit:'속성 피해',multi:'연속 공격',pierce:'방어 일부 관통 피해',all:'적 전체 공격',multiAll:'적 전체 연속 공격',
 burn:'피해 및 화상',wet:'피해 및 젖음',cold:'피해 및 냉기',charge:'피해 및 전하',poison:'피해 및 중독',rot:'피해 및 부패',longBurn:'장시간 화상',longCold:'장시간 냉기',longPoison:'장시간 중독',longRot:'장시간 부패',
 dry:'대상의 젖음 상태와 의복의 젖음을 제거',warm:'동결·냉기·저체온 완화',cool:'화상·고열 완화',air:'독무와 실명 완화',sight:'실명 제거 및 명중 강화',reveal:'환영 및 은폐 효과 제거',clean:'해로운 상태이상 제거',calm:'공포·혼란·정신 지배 완화',antidote:'중독 제거 및 독 저항',purgeCurse:'저주 제거',stopBleed:'출혈 제거',
 ward:'피해 감소',wardFire:'화·염 피해 저항',wardIce:'빙 피해 저항',wardDark:'암·죽음 피해 저항',heavyWard:'방어 상승 및 행동력 감소',defUp:'방어 상승',attackUp:'공격력 상승',firePower:'마력 상승',focus:'명중 보조',evasion:'회피 상승',haste:'행동력 회복 가속',steadfast:'행동 제한 완화',reflect:'피해 감소와 반격 태세',
 blind:'실명',blindHit:'피해 및 실명',slow:'행동력 회복 감소',bound:'구속',stun:'행동 제한',freeze:'냉기 중첩 시 행동 제한',paralyze:'전하 또는 독 중첩 시 마비',fear:'공포',confuse:'혼란',control:'정신 지배',curse:'지속 피해 저주',weak:'피해 저항 감소',attackDown:'공격력 감소',defDown:'방어 감소',magicDown:'마력 감소',silence:'마법 봉쇄',disarm:'무기술 봉쇄',interrupt:'영창 취소',break:'피해 및 방어 해제',bleed:'피해 및 출혈',percent:'최대 HP 비례 추가 피해',mpDamage:'남은 MP 비례 피해',defDamage:'방어력 비례 피해',execute:'낮은 HP 대상 추가 피해',sure:'회피 무시 공격',randomHit:'무작위 속성 공격',
 drainSP:'SP 감소',drainMP:'MP 감소',siphon:'MP 탈취',sanityDrain:'정신력 감소',healBlock:'HP 회복 차단',dispel:'강화 효과 제거',extendBurn:'화상 지속 연장',extendPoison:'독 지속 연장',extend:'효과 지속 연장',shorten:'효과 지속 단축',delayed:'시간 경과 후 피해',
 wetBurst:'젖음 소모 추가 피해',burnBurst:'화상 소모 추가 피해',coldBurst:'냉기 소모 추가 피해',chargeBurst:'전하 소모 추가 피해',poisonBurst:'독 소모 추가 피해',curseBurst:'저주 상태 추가 피해',
 heal:'HP 및 신체 부위 회복',regen:'지속 HP 회복',restoreSP:'SP 회복',restoreSanity:'정신력 회복',restoreAll:'MP 및 SP 회복',transferHP:'자신의 HP를 소모해 대상 치유',mindConvert:'정신력을 소모해 MP와 SP 회복',limb:'결손 부위 재생',revive:'조건을 충족한 사망자 부활',position:'대상의 전열·후열 변경',apDrain:'행동력 감소',apGain:'행동력 회복',borrow:'행동력을 얻고 다음 턴에 행동력 상환',rewind:'직전 턴 기록으로 일부 상태 복원',swap:'강화·약화 효과 교환',swapHP:'현재 HP 비율 교환',invert:'능력치 증감 반전',randomStat:'무작위 능력치 증감',randomMP:'MP 무작위 변화',randomAP:'행동력 무작위 변화',isolate:'일시적 차원 격리',isolateSelf:'자신을 일시적으로 차원 격리',isolateBurst:'차원 격리 해제 추가 피해'
 };
 const contextual={
 '청수':'깨끗한 물 생성 및 식수 확보','수류 조작':'물길의 흐름 조작 및 강 건너기','수중 호흡':'물속에서 호흡하고 수중 통로 탐사','해류 감응':'수중 생물과 물체 탐지','물길 개척':'수로 조작','바다의 갈림':'물길 개척','불씨':'점화 및 야영 불 피우기','가열':'물체 가열 및 고열 작업','굴착':'흙과 잔해 제거','석교':'돌다리 생성','지층 탐사':'광맥과 지하 공간 탐색','지반 고정':'지반 및 구조물 안정','빙교':'수면 동결 및 얼음 다리 생성','냉기 보존':'식량 보존','자물쇠 변형':'금속 자물쇠 개방','금속 재구성':'금속 물품 수리','조명':'주변 시야 확보','비행':'공중 이동 및 장애물 통과','공간 도약':'가까운 장소로 이동','망자의 증언':'시체에 남은 영혼과 교신','독성 감응':'음식 및 물체의 독성 구별','과거의 잔재':'장소에 남은 과거의 장면 확인','경계 횡단':'차원 경계 횡단','가면':'외형 위장','그림자 동화':'은신 및 발견 방지','허구의 군세':'다수의 허상으로 시선 분산'
 };
 const status=(id,name,effects,beneficial=false,maxStacks=1)=>{t.battleStatuses[id]={name,description:name,builtin:false,stackable:maxStacks>1,maxStacks,duration:3,beneficial,effects};};
 status('wet','젖음',{},false,5);status('magicCold','냉기',{apGainMultiplier:.89},false,5);status('magicCharge','전하',{},false,5);status('magicRot','부패',{damagePerTurn:2},false,5);
 status('magicWard','마법 방벽',{},true);status('magicHaste','가속',{apGainMultiplier:1.25},true);status('magicSlow','감속',{apGainMultiplier:.75});status('magicFocus','마법 집중',{},true);status('magicEvasion','회피 강화',{},true);status('magicRegen','재생',{resourcePerTurn:{hp:5}},true);status('magicHealBlock','회복 봉쇄',{});status('magicDisarm','무장 봉쇄',{blockArts:true});status('magicWeak','취약',{});status('magicIsolation','차원 격리',{blockMagic:true,blockArts:true,skipAction:true});status('magicDelayed','예정된 상처',{damagePerTurn:8});status('magicBorrow','미래 차용',{apPerTurn:-50});status('magicCurse','마법 저주',{damagePerTurn:3});status('magicReflect','반격 태세',{},true);
 for(const el of ['fire','ice','dark'])status('magicWard_'+el,MAGIC_LABELS[el]+' 보호막',{},true);
 t.worldStatuses.worldWet={name:'젖음',description:'물에 젖은 상태',builtin:false,stackable:false,maxStacks:1,periodHours:0,effects:{}};
 for(const [el,rows] of Object.entries(MAGIC_CATALOG))rows.forEach((row,index)=>row.split('|').forEach((entry,i)=>{
  const [name,code]=entry.split(':'), grade=5-index, rank=6-grade, area=code.endsWith('All')||code==='all'?'all':'single', base=code.endsWith('All')?code.slice(0,-3):code, id='spell_'+el+'_'+grade+'_'+(i+1);
  const target=allyCodes.has(code)||allyCodes.has(base)?'ally':'enemy', attack=attacks.has(code)||attacks.has(base);
  const action=attack?'attack':base==='heal'?'heal':'buff';
  catalog[id]={name,grade,element:el,complexity:rank*2,cost:5+rank*7+(area==='all'?rank*4:0),damage:action==='buff'?0:rank*8,hits:base==='multi'||base==='multiAll'?2+Math.floor(rank/2):1,action,target,area,attackRange:'ranged',statuses:[],description:(descriptions[code]||descriptions[base]||name)+(area==='all'?' (대상 전체)':'')+'.',overhaulEffect:code,schoolMagic:true};
  if(base==='pierce'){catalog[id].ignoreGuard=true;catalog[id].armorIgnore=.5;}
  if(base==='sure')catalog[id].sureHit=true;
  if(base==='execute')catalog[id].executeBelow=.25;
  if(code==='isolateSelf')catalog[id].target='self';
  if(contextual[name])catalog[id].description=contextual[name]+'. '+catalog[id].description;
  lookup[name]=id;
 }));
 // NPC-exclusive magic and legacy scripted abilities stay addressable, not in the new learnable catalog.
 const legacyMap={};
 for(const [id,s] of Object.entries(old)){
  s.npcMagic=true;
  if(['steinMend','towerStop','towerCurse','soulLoan'].includes(id)||s.requiredNamed){s.npcMagic=true;continue;}
  const candidates=Object.entries(catalog).filter(([,v])=>v.element===(s.element==='none'?'void':s.element)&&v.grade===s.grade);
  const match=candidates.find(([,v])=>v.name===s.name)||candidates.find(([,v])=>v.action===s.action)||candidates[0];
  if(match)legacyMap[id]=match[0];
 }
 Object.assign(t.magic,catalog);
 for(const table of ['allies','enemies','named','npcs'])for(const template of Object.values(t[table]||{})){for(const key of ['magic','knownMagic'])if(Array.isArray(template[key]))template[key]=[...new Set(template[key].map(id=>legacyMap[id]||id))];}
 for(const [id,g] of oldBooks){
  const mapped=legacyMap[g.effects.learnMagic[0]];
  if(mapped){g.effects.learnMagic=[mapped];g.name=catalog[mapped].name+' 마법서';g.grade=catalog[mapped].grade;g.description=catalog[mapped].description;g.magicBook=true;g.stackable=true;g.legacyMagicBook=true;}
 }
 for(const [id,s] of Object.entries(catalog)){
  const book='book_'+id;
  t.goods[book]={name:s.name+' 마법서',kind:'item',category:'마도서 / 비급',grade:s.grade,price:30*(6-s.grade)**2*(Object.values(MAGIC_FAMILIES).some(f=>f[0]===s.element)?1:2),description:s.description+' '+MAGIC_LABELS[s.element]+'속성 '+s.grade+'급.',effects:{learnMagic:[id]},magicBook:true,stackable:true,shopTags:['서적'],bookLanguage:'central'};
 }
 for(const [,g] of oldBooks)if(g.legacyMagicBook)g.price=t.goods['book_'+g.effects.learnMagic[0]].price;
 for(const shop of ['bookstore','usedBooks','peddler']){
  for(const tier of t.shops[shop]?.stockTiers||[]){
   tier.offers=(tier.offers||[]).filter(o=>!oldBooks.some(([id])=>id===o.id));
   for(const [id,s] of Object.entries(catalog))if(s.grade>=tier.grade)tier.offers.push({id:'book_'+id,chance:shop==='peddler'?.035:.12,min:1,max:1});
  }
 }
 for(const f of Object.keys(MAGIC_FAMILIES)){
  t.traits['magic_gift_'+f]={name:MAGIC_LABELS[f]+'계의 통찰',group:'정신',category:'속성 재능',cost:12,stats:{},resist:{},flags:{},requires:['element_'+f],excludes:[],description:MAGIC_LABELS[f]+'계 마법서 습득 성공률 100%.'};
 }
 t.traits.magic_genius={name:'마법의 이치를 꿰뚫는 자',group:'정신',category:'속성 재능',cost:30,stats:{},resist:{},flags:{},requires:Object.keys(MAGIC_FAMILIES).map(f=>'magic_gift_'+f),excludes:[],description:'모든 마법서의 속성·등급 순차 습득 제한을 무시한다. 마법서를 직접 읽어야 한다.'};
 // Contextual choices use the actual known spell and pay its MP cost.
 const add=(event,name,text,result,effects={},extra={})=>{if(!t.events[event]||!lookup[name])return;const id=lookup[name],s=catalog[id];(t.events[event].approaches??=[]).push({id:'magic_'+id,text,conditions:{magic:[id]},resultText:result,effects:{...effects,restore:{...effects.restore,mp:-s.cost}},...extra});};
 add('swimCrossing','수류 조작','물살을 바꾸어 안전하게 건넌다','거센 흐름이 갈라지고 얕은 통로가 생겼다.',{}, {random:true});
 add('swimCrossing','빙교','수면에 얼음 다리를 만든다','얼음 다리를 건너 반대쪽에 닿았다.',{}, {random:true});
 add('swimCrossing','공간 도약','공간을 도약해 건넌다','반대편 강둑에 도착했다.',{}, {random:true});
 add('swimCrossing','비행','강 위를 날아 건넌다','거센 물살 위를 날아 건넜다.',{}, {random:true});
 add('swimCrossing','수중 호흡','물속으로 들어가 강을 건넌다','숨을 쉬며 안전한 물길을 따라 건넜다.',{}, {random:true});
 add('bridgeBandits','그림자 동화','어둠 속에 숨어 산적을 피한다','산적의 시선을 피해 건넜다.',{}, {random:true});
 add('bridgeBandits','허구의 군세','환영으로 산적의 시선을 돌린다','산적들이 가짜 일행을 쫓는 사이 건넜다.',{}, {random:true});
 add('shortcutBridge','빙교','수면을 얼려 다리를 놓는다','물 위로 얼음 다리가 이어졌다.',{}, {random:true});
 add('shortcutBridge','석교','바위로 다리를 만든다','갈라진 틈에 석재가 맞물렸다.',{},{random:true});
 add('shortcutBridge','공간 도약','공간을 도약해 건넌다','발밑의 공간이 접히고 건너편에 섰다.',{},{random:true});
 add('twoMushrooms','독성 감응','버섯의 독성을 감별한다','버섯에 남은 독성 반응을 살폈다.',{eventFlags:['magicMushroomSense']});
 add('injuredGuard','조직 복원','부상자의 상처를 복원한다','상처가 아물고 경비병이 몸을 일으켰다.',{fame:2});
 add('corpseHeap','망자의 증언','망자에게 무슨 일이 있었는지 묻는다','남은 영혼의 희미한 음성이 들려왔다.',{eventFlags:['magicCorpseWitness']});
 add('burningHouse','수류 조작','물을 움직여 불길을 억제한다','물줄기가 불길을 가라앉혔다.',{fame:2});
 add('ruinedPassage','굴착','잔해를 걷어 통로를 확보한다','돌과 흙이 옆으로 밀려났다.');
 add('abandonedMine','지층 탐사','지층을 조사한다','암반 아래 빈 공간의 윤곽이 드러났다.');
 add('caveSpring','청수','깨끗한 물을 만들어 마신다','깨끗한 물을 만들어 갈증을 해소했다.',{restore:{sp:5}},{random:true});
 add('cursedRelic','정화광','유물의 저주를 정화한다','저주의 흔적이 희미해졌다.',{removeStates:['curse']},{random:true});
 add('eerieCemetery','퇴마','악령을 내쫓는다','주변을 떠돌던 악령의 기척이 흩어졌다.',{}, {random:true});
 add('galionBasementGate','결계 해체','봉인을 해체한다','마력의 봉인이 풀렸다.',{}, {nextEvent:'galionPrison'});
 add('galionStore','자물쇠 변형','금속 자물쇠를 변형한다','자물쇠의 걸쇠가 풀렸다.',{eventFlags:['magicStoreLock']});
 add('shortcutBridge','비행','다리 위를 날아 건넌다','위험한 다리를 피해 건너편에 내려섰다.',{}, {random:true});
 add('shortcutBridge','시간 복원','다리의 파손을 복원한다','최근 무너진 발판이 되돌아왔다.',{}, {random:true});
 add('nerasEastRuins','과거의 잔재','유적의 과거를 살핀다','오래전의 장면이 희미하게 되살아났다.');
 // Remove rune shops, items, region services and event references.
 const runeGoods=new Set(Object.entries(t.goods).filter(([id,g])=>g.runeStone||g.effects?.learnRuneGrade||/룬석|룬 각인/.test(g.category||'')).map(([id])=>id));
 const runeEvents=new Set(Object.entries(t.events).filter(([id,e])=>id==='shop_runeForge'||e.shop==='runeForge'||id==='runeCorrespondence').map(([id])=>id));
 for(const id of runeGoods)delete t.goods[id];for(const id of runeEvents)delete t.events[id];
 delete t.shops.runeForge;delete t.runes;delete d.settings.runes;
 function prune(obj){if(!obj||typeof obj!=='object')return;if(Array.isArray(obj)){for(let i=obj.length-1;i>=0;i--){const v=obj[i];if(runeGoods.has(v)||runeEvents.has(v)||v==='runeForge'||v==='룬'||(v&&typeof v==='object'&&(runeGoods.has(v.id)||runeEvents.has(v.nextEvent)||v.shop==='runeForge')))obj.splice(i,1);else prune(v);}return;}
 for(const key of Object.keys(obj)){if(runeGoods.has(key)||runeEvents.has(key)||['runeForge','runeStone','learnRuneGrade','runeBonuses','runeEffects','runes'].includes(key)){delete obj[key];continue;}if(runeGoods.has(obj[key])||runeEvents.has(obj[key])||obj[key]==='runeForge'){delete obj[key];continue;}prune(obj[key]);}}
 prune(d);
})(CONTENT_DATA);
