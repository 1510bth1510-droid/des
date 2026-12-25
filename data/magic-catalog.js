"use strict";
// 23 schools. Each row is grade 5, 4, 3, 2, 1. Each entry is name:effect.
const MAGIC_CATALOG = {
water:[
'물화살:hit|물방울:multi|청수:clean|수막:wardFire|물결:wet|세류:clean',
'수탄:hit|수류 조작:wetAll|물의 채찍:multi|안개 장막:blindAll|수중 호흡:ward|수분 회수:dry',
'수압포:pierce|소용돌이:drainSP|물의 감옥:bound|유체화:ward|범람:wetAll|해류 감응:focus',
'격류:breakAll|심해의 압력:percent|수분 박탈:drainSP|유동의 방벽:wardAll|수계 역류:reflect|물길 개척:wetAll',
'대해일:slowAll|심해장:drainSPAll|만류귀원:wetBurst|유체의 권역:wardAll|대홍수:wetAll|바다의 갈림:cleanAll'],
fire:[
'불씨:burn|화염구:hit|불꽃 화살:burn|온기:warm|불꽃 손길:burn|열막:wardIce',
'화염 채찍:burn|불꽃비:all|화염 장막:reflect|열기 축적:firePower|발화:burn|연기 생성:blindAll',
'폭화구:all|화염 기둥:hit|불꽃 폭주:extendBurn|화염 무장:attackUp|연소 전이:burnAll|소각:break',
'화염 폭풍:burnAll|폭발성 화상:burnBurst|불길의 포식:siphon|연옥의 벽:reflect|불의 해방:warmAll|끝없는 불씨:longBurn',
'업화:burnBurst|화룡의 숨결:burnAll|잿빛 대지:longBurnAll|불멸의 화로:firePower|연쇄 대폭발:burnBurstAll|화천:fireWeakAll'],
earth:[
'돌탄:hit|흙벽:ward|모래 뿌리기:blind|지반 감지:focus|굳히기:defUp|진흙 생성:slow',
'암석 창:pierce|돌갑옷:defUp|지면 융기:break|모래 구속:bound|굴착:break|암반 결합:defUp',
'암석 폭격:multi|대지의 손:bound|지진파:breakAll|석화 피부:heavyWard|모래폭풍:blindAll|석교:defUp',
'대지 붕괴:stun|중석 압착:defDamage|대지의 요새:wardAll|유사 지옥:drainSP|지층 탐사:focus|지반 고정:steadfast',
'대지진:stunAll|산악 압쇄:pierce|불요의 대지:steadfastAll|암석 군단:multi|천지가름:defDownAll|지형 재구성:wardAll'],
wind:[
'바람 칼날:hit|미풍:air|순풍:haste|역풍:slow|낙하 완화:ward|공기 감응:focus',
'돌풍탄:break|질풍 보행:evasion|풍압 방벽:ward|선회풍:blind|부양:haste|소리 운반:focus',
'진공참:pierce|질풍 연격:multi|회오리:slowAll|공기 방울:air|기류 전환:evasion|활공:haste',
'폭풍 칼날:multiAll|진공 구역:drainSPAll|풍신의 가호:hasteAll|폭압:break|음속 보행:focus|비행:evasion',
'대폭풍:blindAll|천공 절단:bleed|무풍의 감옥:slowAll|폭풍 군무:reflectAll|질풍의 영역:hasteAll|기상의 지배:airAll'],
dark:[
'암탄:hit|그림자 장막:evasion|어둠의 손길:sanityDrain|암시야:sight|쇠약:attackDown|소등:blind',
'암흑 화살:blindHit|그림자 속박:bound|공포의 속삭임:fear|저주의 표식:weak|어둠의 갑주:ward|흔적 은폐:evasion',
'암흑 폭발:all|맹목:blind|그림자 포식:siphon|고통의 저주:curse|망설임의 저주:slow|그림자 동화:evasion',
'심연의 시선:sanityDrain|암흑 침식:defDown|저주 확산:curseAll|밤의 사슬:bound|그림자 분리:ward|잊힌 존재:evasion',
'영원한 밤:blindAll|심연의 낙인:weak|절망의 군세:fearAll|천겁의 저주:curseAll|흑야의 왕좌:siphon|빛 없는 세계:blindAll'],
light:[
'광탄:hit|조명:sight|섬광:blind|밝은 시야:focus|청명:sight|빛의 신호:focus',
'광선:pierce|광휘의 방패:wardDark|은폐 간파:reveal|빛의 굴절:evasion|청광:sight|잔광 추적:focus',
'광휘 폭발:all|광검:attackUp|빛의 사슬:bound|정화광:purgeCurse|진실의 눈:reveal|빛의 공명:focus',
'집속광:pierce|광륜:focusAll|백색 섬광:blindAll|광명의 파동:sightAll|빛의 낙인:reveal|빛의 기록:focus',
'여명의 심판:curseBurst|백야:revealAll|광천백렬:multi|진실의 광역:revealAll|태양의 방패:wardDarkAll|영원의 등불:sightAll'],
ice:[
'얼음 화살:cold|서리:slow|냉각:cool|결빙:cold',
'얼음 창:cold|얼음 갑옷:heavyWard|빙결 사슬:bound|냉기 보존:cool',
'얼음 가시:coldAll|동결:freeze|설원:coldAll|빙교:ward',
'빙쇄:coldBurst|백색 폭풍:coldAll|영구동토:slowAll|빙옥:stun',
'절대영도:freeze|만년설:longColdAll|빙하 붕괴:coldBurstAll|수정 관:ward'],
flame:[
'열선:pierce|작열:defDown|가열:warm|불티의 핵:burn',
'홍염창:pierce|열충격:wetBurst|용융:defDown|제련의 손:warm',
'홍련:healBlock|열폭주:percent|백염:longBurn|용암류:burnAll',
'태양창:pierce|열핵 폭발:burnBurst|재의 낙인:defDown|열의 장벽:reflect',
'흑염:pierce|홍일:defDownAll|백열종언:burnBurst|태양의 심장:firePower'],
metal:[
'철편:hit|금속 감응:focus|연마:attackUp|금속 접합:defUp',
'철창:pierce|강철 피부:defUp|자물쇠 변형:break|철쇄:bound',
'강철 폭우:multiAll|무장 강화:attackUp|무장 해제:disarm|금속 재구성:defUp',
'자력 압착:defDamage|철의 군세:multi|무구 파쇄:defDown|합금 개질:defUp',
'천검:multi|강철의 영역:defDownAll|불괴의 무장:wardAll|만금조종:disarmAll'],
thunder:[
'전격:hit|전류:charge|정전기:attackUp|전기 감응:focus',
'번개 화살:charge|신경 교란:slow|전하 축적:charge|전력 공급:restoreSP',
'연쇄 번개:chargeAll|마비 전격:paralyze|뇌전 갑주:reflect|전기 신경:haste',
'낙뢰:hit|과전류:chargeBurst|전자기 교란:disarm|뇌전 감옥:bound',
'천벌뢰:multi|뇌천만락:chargeAll|신경 정지:stun|뇌신의 영역:chargeAll'],
void:[
'공허탄:hit|마력 소거:drainMP|효과 희석:dispel|마력 감쇄:magicDown',
'무효의 손길:dispel|침묵의 각인:silence|공허의 껍질:ward|잔류 마력 제거:purgeCurse',
'허무 파동:drainMPAll|결계 해체:dispel|효과 박탈:dispel|소환 해제:dispel',
'마력 붕괴:mpDamage|공백의 계약:silence|공허 침식:magicDown|주문 절단:interrupt',
'절대공백:ward|무명의 영역:magicDownAll|마력의 종언:drainMP|존재 소거:dispelAll'],
holy:[
'성탄:hit|축복:attackUp|성표:wardDark|성물 감응:focus',
'성창:curseBurst|성스러운 방벽:ward|구원의 손길:calm|성수 축성:purgeCurse',
'신성한 징벌:curseBurst|퇴마:purgeCurse|정결:clean|성역:wardAll',
'순교자의 방패:ward|신성 봉인:silence|은총:restoreAll|축복받은 무장:attackUp',
'신벌:curseBurst|구원의 성역:cleanAll|신성한 맹약:ward|성왕의 권위:attackUpAll'],
fate:[
'불길한 징조:blind|행운의 편린:focus|예감:evasion',
'빗나간 인과:evasion|불운의 연쇄:weak|예정된 상처:delayed',
'인과의 매듭:curse|운명의 저울:swap|갈라지는 미래:focus',
'필연의 일격:sure|파멸의 예정:delayed|운명의 유예:ward',
'쓰이지 않은 결말:clean|뒤바뀐 숙명:swapHP|인과율 개찬:rewind'],
will:[
'결의:restoreSanity|집중:focus|담력:calm',
'투지 점화:attackUp|자아 고정:calm|의지의 압박:sanityDrain',
'고통 초월:clean|정신 통일:mindConvert|불굴:steadfast',
'명령의 각인:control|한계 극복:haste|의지의 전승:restoreSanityAll',
'꺾이지 않는 자:steadfast|자아의 절대성:clean|의지의 현현:attackUp'],
space:[
'공간 왜곡:evasion|거리 감응:focus|공간 인장:ward',
'공간 도약:evasion|공간 주머니:ward|거리 단축:focus',
'공간 절단:pierce|공간 장벽:ward|공간 확장:wardAll',
'공간 압축:slow|좌표 교환:position|귀환문:evasion',
'공간 붕괴:all|도달할 수 없는 거리:ward|대공간 전이:evasionAll'],
time:[
'가속:haste|감속:slow|시간 감응:focus',
'지연:apDrain|시간 연장:extend|시간 단축:shorten',
'속행:apGain|시간 정체:extend|시간 복원:rewind',
'시간 역행:rewind|노화 가속:attackDown|과거의 잔재:focus',
'시간 정지:stun|잃어버린 순간:rewind|미래 차용:borrow'],
death:[
'사기:hit|사자의 눈:focus|망자의 잔향:focus',
'죽음의 손길:healBlock|영혼 포박:sanityDrain|사령 소환:multi',
'죽음의 표식:execute|영혼 수확:siphon|망자의 증언:focus',
'생명의 단절:healBlock|사신의 낫:execute|죽음의 문턱:execute',
'사멸의 선언:delayed|영혼 절단:healBlock|만령의 행진:multiAll'],
life:[
'치유:heal|지혈:stopBleed|생명 감응:focus',
'재생:regen|활력:restoreSP|발아:regen',
'조직 복원:heal|생명력 이전:transferHP|생체 정화:clean',
'광역 치유:healAll|생명 증폭:regen|생명의 숲:regenAll',
'신체 재구성:limb|생명의 기적:revive|생명 순환:healAll'],
decay:[
'부패탄:hit|변질:rot|부식액:defDown|부패 감응:focus',
'썩은 손길:rot|부식의 안개:defDownAll|상처 악화:bleed|유기물 분해:rot',
'괴사:rot|부패 전이:rotAll|부패의 낙인:healBlock|장비 침식:defDown',
'부패의 늪:rotAll|내부 부식:pierce|재생 붕괴:healBlock|괴사 확장:rotAll',
'부패의 종자:longRot|만물의 부식:defDownAll|문드러진 생명:percent|썩어가는 세계:rotAll'],
illusion:[
'허상:evasion|환청:blind|시각 왜곡:blind|색채 위장:evasion',
'잔상:evasion|환영 무기:fear|가면:evasion|감각 교란:blind',
'환영 분신:ward|공포 환상:fear|미궁의 환각:confuse|착각의 장막:confuseAll',
'고통의 환영:sanityDrain|감각 전도:swap|기억 위장:confuse|허구의 군세:evasionAll',
'실재의 착각:sanityDrain|거짓된 세계:confuseAll|존재의 위조:evasion|현실과 환상의 경계:wardAll'],
chaos:[
'불협화음:randomStat|뒤틀린 축복:swap|변칙:randomMP',
'역류:healBlock|불확정성:randomHit|혼성:swap',
'전도:invert|붕괴하는 질서:randomAP|무질서의 전염:curseAll',
'법칙의 반역:invert|모순의 성역:healBlock|불완전한 재현:randomHit',
'질서의 종언:dispelAll|불가능의 구현:pierce|세계의 오류:randomStatAll'],
poison:[
'독침:poison|독성 감응:focus|독 점액:poison|독성 중화:antidote',
'맹독 화살:poison|마비독:slow|감각독:blind|독무장:attackUp',
'독무:poisonAll|신경독:paralyze|혈독:longPoison|독성 촉진:extendPoison',
'맹독 침식:defDown|독의 폭발:poisonBurst|쇠약독:attackDown|마력독:drainMP',
'만독:poisonAll|독왕의 낙인:longPoison|독성 공명:poisonBurstAll|백독불침:antidote'],
dimension:[
'차원의 틈:pierce|위상 이탈:evasion',
'허공의 주머니:ward|차원 투영:multi',
'경계 절단:pierce|차원 격리:isolate',
'평행 위상:ward|경계 횡단:evasion',
'차원 붕괴:isolateBurst|세계의 바깥:isolateSelf']
};
const MAGIC_FAMILIES = {water:['water','ice','fate'],fire:['fire','flame','will'],earth:['earth','metal','space'],wind:['wind','thunder','time'],dark:['dark','void','death'],light:['light','holy','life']};
const MAGIC_COMPOUNDS = {decay:['dark','water'],illusion:['light','dark'],chaos:['holy','void'],poison:['dark','earth'],dimension:['space','time']};
const MAGIC_LABELS={water:'수',ice:'빙',fate:'운명',fire:'화',flame:'염',will:'의지',earth:'지',metal:'금',space:'공간',wind:'풍',thunder:'뢰',time:'시간',dark:'암',void:'허무',death:'죽음',light:'광',holy:'성',life:'생명',decay:'부패',illusion:'환영',chaos:'혼돈',poison:'독',dimension:'차원'};
