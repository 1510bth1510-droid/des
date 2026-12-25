const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(process.argv[2],'utf8');
const d=JSON.parse(fs.readFileSync('data/content.json','utf8')), {goods,magic}=d.tables;
const labels=vm.runInNewContext(fs.readFileSync('data/magic-catalog.js','utf8')+';MAGIC_LABELS');
const descriptions=vm.runInNewContext('('+fs.readFileSync('data/magic-overhaul.js','utf8').split('const descriptions=')[1].split(';')[0]+')');
// ! damage, * all enemies, + enemy row, @ allies, ~ allied row, $ self.
const ultimate={
 water:'!tidal* drainSP* cleanseTide@ reflect@ !wet* waterWard~',
 ice:'silence cool~ !coldBurst+ ward@',
 fate:'focus@ swap@ focus*',
 fire:'!burn* !burn+ healBlock* firePower$ !burnBurst !longBurn*',
 flame:'!burn firePower@ !pierce wardFire$',
 will:'steadfast@ clean$ attackUp@',
 earth:'!stun* !pierce steadfast~ reflect@ !defDown+ ward@',
 metal:'!multi* reflect~ ward@ disarm*',
 space:'!hit+ evasion@ haste@',
 wind:'!blindHit* !bleed slow reflect@ haste@ air@',
 thunder:'!hit !charge* break charge*',
 time:'stun rewind@ future$',
 dark:'sanityDrain* weak blind* extend slow* blind*',
 void:'dispel* magicDown* drainMP dispel*',
 death:'!delayed !healBlock !multi*',
 light:'!curseBurst* reveal@ !multi* reveal* wardDark@ sight@',
 holy:'!curseBurst* clean@ ward@ dispel*',
 life:'limb@ revive@ heal@',
 decay:'rot !defDown* !percent !rot*',
 illusion:'confuse confuse* attackUp ward@',
 chaos:'invert* firePower@ randomStat*',
 poison:'poison longPoison !poisonBurst* antidote@',
 dimension:'!isolateBurst* evasion@'
};
const special={물화살:'!hit',물방울:'!multi',청수:'washPoison@',수막:'wardFire@',물결:'!break+',세류:'stopBleed@',수탄:'!waterShot','수류 조작':'restoreSP@','물의 채찍':'!hit','안개 장막':'evasion@','수중 호흡':'ward@','수분 회수':'dry@',수압포:'!hit',소용돌이:'delayed+', '물의 감옥':'bound',유체화:'ward$',범람:'wet*','해류 감응':'focus@',격류:'!position','심해의 압력':'!drainSP','수분 박탈':'drainMP','유동의 방벽':'ward~','수계 역류':'dry@','물길 개척':'focus@'};
Object.assign(special,{
 '불협화음':'!hit','부식액':'!hit','변질':'rot','썩은 손길':'rot','상처 악화':'healBlock','부패 전이':'rot','독 점액':'poison','혈독':'bleed','독성 공명':'poison*','기류 전환':'air~','혼성':'firePower@',

 '그림자 동화':'evasion$','공허의 껍질':'ward$','존재 소거':'dispel','마력 붕괴':'drainMP','죽음의 손길':'!hit','죽음의 표식':'weak','영혼 수확':'focus$','영혼 절단':'healBlock','생명의 저울':'swapHP@','영혼 포박':'weak','구원의 성역':'clean@',

 '질풍 연격':'!multi','마비 전격':'!hit','과전류':'drainMP','뇌신의 영역':'charge@','대폭풍':'position*',

 '대지 붕괴':'!hit+','중석 압착':'slow','석화 피부':'defUp$','철의 군세':'!hit+','자력 압착':'defDown','자물쇠 변형':'clean','공간 압축':'!hit','강철 폭우':'!multi+',

 '불꽃 폭주':'!multi','불꽃비':'!multi+','화염 채찍':'!hit','열기 축적':'firePower$','불길의 포식':'dispel','폭화구':'!hit+','열핵 폭발':'!hit*','흑염':'drainMP','발화':'extendBurn','연소 전이':'burn','폭발성 화상':'delayed','끝없는 불씨':'burn',
 '빙옥':'bound','설원':'slow+','결빙':'freeze','백색 폭풍':'slow*','만년설':'cool~','얼음 갑옷':'defUp@','얼음 화살':'!hit','얼음 창':'!hit','빙쇄':'!hit','수정 관':'ward@',

 '불꽃 손길':'attackUp@','불길의 포식':'cool$',굴착:'haste@','대지의 손':'steadfast@','지층 탐사':'defDown',선회풍:'focus@',
 '은폐 간파':'reveal','잔광 추적':'weak',광검:'!hit','진실의 눈':'reveal','빛의 낙인':'weak','얼음 가시':'reflect@',영구동토:'steadfast~',
 가열:'fireWeak','불티의 핵':'firePower$',열폭주:'firePower$','금속 감응':'defDown',정전기:'charge','전기 감응':'weak','전하 축적':'firePower$',
 '무효의 손길':'ward@','성물 감응':'reveal','빗나간 인과':'blind','운명의 저울':'swapHP','명령의 각인':'defUp@','거리 감응':'reveal*',
 '좌표 교환':'position@','시간 감응':'reveal*','시간 연장':'extend@','시간 단축':'shorten@','사자의 눈':'reveal','죽음의 문턱':'regen@',
 '부패 감응':'weak','환영 무기':'attackUp@','착각의 장막':'evasion@',변칙:'randomStat@',불확정성:'steadfast@',혼성:'firePower@',
 '모순의 성역':'regen~','불완전한 재현':'firePower@','차원의 틈':'attackUp@','차원 투영':'focus@'
});
goods.necronomicon.description='읽으면 무작위 주문의 마법서 한 권을 얻고 정신이 무너진다. 읽어도 책은 사라지지 않는다.';
Object.assign(descriptions,{washPoison:'중독 1중첩 제거',waterShot:'피해와 젖음 3턴. 이미 젖었으면 최대 SP 8% 감소',tidal:'피해와 젖음 3턴. 이미 젖었으면 방어 해제',waterWard:'수 피해 면역',cleanseTide:'전장 젖음 제거. 대상당 최대 HP 3%, MP 2% 회복(각 20% 한도)',future:'최대 MP와 SP 30% 회복, 3턴간 매 턴 행동력 -50',heal:'체력 회복'});
d.tables.battleStatuses.magicWard_water={...d.tables.battleStatuses.magicWard_fire,name:'수 피해 면역',description:'수속성 피해를 받지 않는다.'};
const ids=new Set();
for(const [,id,name,intro,effect,field,event,mp,ap,cx] of src.matchAll(/\[마법 ID: (spell_\w+)\]\s+이름: (.+)\s+설명: (.+)\s+효과: (.+)\s+전투 밖 효과: (.+)\s+이벤트 선택지: (.+)\s+기존 비용.*?MP: (\d+) .*?행동력: (\d+) .*?복잡도: (\d+)/g)){
 const s=magic[id],{element,grade}=s;
 ids.add(id);
 const profile=Object.hasOwn(special,name)?special[name]:grade===1?ultimate[element].split(' ')[Number(id.split('_').pop())-1]:special[name];
 let code=s.overhaulEffect.replace(/All$/,'');
 if(profile){
  code=profile.match(/[a-zA-Z]+/)[0];
  s.target=profile.endsWith('$')?'self':/[@~]/.test(profile)?'ally':'enemy';
  s.area=/[+~]/.test(profile)?'row':profile.endsWith('*')||profile.endsWith('@')&&/아군 전체/.test(effect)?'all':'single';
  s.action=profile.startsWith('!')?'attack':code==='heal'?'heal':'buff';
  delete s.armorIgnore;delete s.ignoreGuard;
  if(code==='pierce'){s.armorIgnore=.5;s.ignoreGuard=true}
  s.overhaulEffect=code;
 }
 if(grade===1&&['유체의 권역','암석 군단','폭풍 군무','기상의 지배','백야','영원의 등불','세계의 바깥'].includes(name))s.area='all';
 if(!profile){
  if(/^(적|아군) (한 열|전열|후열)(?! 1명)/.test(effect))s.area='row';
  if(/^(적|아군) 전체/.test(effect))s.area='all';
  if(/^(적|아군) 1명/.test(effect))s.area='single';
 }
 const attack=s.action==='attack',group=s.area!=='single';
 Object.assign(s,{name,designEffect:effect,fieldDesign:field,eventDesign:event,cost:+mp,complexity:+cx,actionCost:+ap,
 effectTurns:Number(effect.match(/(\d+)턴간/)?.[1]||2+Math.floor((6-grade)/2)),
 damage:s.action==='buff'?0:[0,850,230,90,32,8][grade],
 hits:attack?Number(effect.match(/(\d+)연타/)?.[1]||(code==='multi'?3:1)):1,
 powerScale:grade===1?4:2});
 if(name==='질풍 연격')s.hits=4;
 if(name==='강철 폭우')s.hits=4;
 if(name==='불꽃비')s.hits=2;
 if(name==='물화살')s.wetPierce=true;
 if(name==='물방울')s.critStep=.1;
 s.hitScale=name==='물방울'?.35:(group?.7:1)/s.hits;
 if(grade===1&&attack)s.armorIgnore=Math.max(.35,s.armorIgnore||0);
 const scope={ally:'아군',enemy:'적',self:'자신'}[s.target]+(s.target==='self'?'':{single:' 1명',all:' 전체',row:' 한 열'}[s.area]);
 const power=attack?' · ('+s.damage+' + 마력 × '+s.powerScale+') × '+Math.round(s.hitScale*10000)/100+'% × '+s.hits+'타'+(s.armorIgnore?' · 방어 '+s.armorIgnore*100+'% 무시':''):s.action==='heal'?' · '+s.damage+' + 지혜':'';
 const detail=descriptions[code]||descriptions[s.overhaulEffect]||code;
 s.description=intro+'\n'+scope+' · '+effect+(attack&&power?'\n기본 위력'+power:'')+(!field.startsWith('없음')?'\n탐험 · '+field:'');
 const fieldNotes={'청수':'대상의 중독을 1중첩 제거한다. 가방에 자리가 있으면 물 1개를 만든다. 물은 하루 최대 3개까지 만들 수 있다.','성수 축성':'물 1개를 성수 1개로 바꾼다. 전투 중 마시면 다음 중독 피해 1회를 막고 독 지속시간이 1턴 줄어든다.','귀환문':'방문했던 다른 정착지를 선택해 성문으로 즉시 귀환한다. 이동 제한 중에는 사용할 수 없다.'};
 if(fieldNotes[s.name])s.description=s.description.split('\n탐험 · ')[0]+'\n탐험 · '+fieldNotes[s.name];
}
if(ids.size!==475)throw Error(ids.size);
for(const id of ids){
 const i=Number(id.split('_').pop());
 if(i>1&&!ids.has(id.replace(/_\d+$/,'_'+(i-1))))throw Error('Missing grade entry before '+id);
}
for(const g of Object.values(goods))if(g.magicBook){
 const [id]=g.effects.learnMagic,s=magic[id];
 if(!ids.has(id))throw Error(id);
 g.name=s.name+' 마법서';
 g.description=labels[s.element]+'속성 '+s.grade+'급 · MP '+s.cost+' · 행동력 '+s.actionCost+' · 복잡도 '+s.complexity+'\n'+s.description;
}
require('./magic-events.cjs')(d.tables); const json=JSON.stringify(d,null,2);
fs.writeFileSync('data/content.json',json+'\n');
fs.writeFileSync('data/content.js',fs.readFileSync('data/content.js','utf8').split('const CONTENT_DATA =')[0]+'const CONTENT_DATA = '+json+';\n');
