'use strict';
// Rebuild the complete catalogue from current data; retain the authored historical overview.
const fs=require('fs'),path=require('path'),{create}=require('../tests/harness.cjs'),editor=require('../editor/model.js');
const {readSettingSection}=require('./read-setting-section.cjs');
const root=path.resolve(__dirname,'..'),d=require('../data/content.json'),target=path.join(root,'DISTORTIO_COMPLETE_SETTING.txt');
const rawDocument=fs.readFileSync(target,'utf8');
const archiveAt=rawDocument.indexOf('\n<<<DOCUMENT_ARCHIVE>>>\n');
const archive=archiveAt>=0?rawDocument.slice(archiveAt):'';
let original=(archiveAt>=0?rawDocument.slice(0,archiveAt):rawDocument).replace(/^\uFEFF/,'').replaceAll('골드','동화').replaceAll('동화 골렘','골드 골렘').replaceAll('2026년 11월 18일','2026년 11월 19일');
original=original.replaceAll('하늘의 천체는 디스토르티오와 태양 두 개입니다.','낮에는 태양이, 밤에는 달과 별이 보입니다. 천체의 수를 제한하지 않습니다.').replaceAll('1동화는 표준 금화 1닢, 은화 10닢, 동화 100닢입니다.','금화 1닢은 은화 50닢 또는 동화 500닢이며, 은화 1닢은 동화 10닢입니다.');
original=original.replaceAll('인간형·어류형·조류형의 신체 구조','인간형·조류형·물고기·두족류·고래·갑각류·인어형의 신체 구조').replaceAll('어류형과 조류형은 각 구조의 중요 부위가 적용됩니다.','조류형·물고기·두족류·고래·갑각류·인어형에는 각 구조의 중요 부위가 적용됩니다.');
original=original.replaceAll('bodies：디스토르티오 / 태양','하늘：태양·달·별이 보이며 천체 수를 제한하지 않습니다.');
original=original.replace(/식물은 총 \d+종이 물품과 도감에 등록됩니다\./,'식물은 총 '+d.settings.plants.length+'종이 물품과 도감에 등록됩니다.');
const cutoff=original.indexOf('\n7. 실행 규칙');if(cutoff<0)throw Error('설정집 개요를 찾지 못했습니다.');
const suffixAt=original.indexOf('\n추가 정리 A.');const tail=suffixAt>=0?original.slice(suffixAt):'';
const out=[original.slice(0,cutoff)];const emit=s=>out.push(s),sep='\n'+'='.repeat(65)+'\n';
function title(s){emit(sep+s+'\n'+'='.repeat(65));}
const references={};for(const table of Object.values(d.tables))for(const[id,v]of Object.entries(table))references[id]=v.name||v.title||id;
for(const [species,profile]of Object.entries(d.settings.meat?.species||{}))for(const [cut,v]of Object.entries(d.settings.meat.cuts)){references['meat|'+species+(cut==='whole'?'':'|'+cut)]=(d.tables.enemies[species]?.name||species)+' '+v.name;}
const labels={...editor.labels,hp:'체력·HP',sp:'스태미너·SP',mp:'마나·MP',str:'힘',agi:'민첩',dex:'기술·손재주',wis:'지능',def:'방어력',cha:'매력',magicPower:'마력',sanity:'정신력',up:'업',gold:'금액 (동화)',price:'가격 (동화)',weights:'HP 분배 비중',vital:'중요 부위',ecologyClass:'생태 분류',bodyPlan:'신체 구조',limbCount:'다리 수',silverCopper:'은화 1개당 동화',goldCopper:'금화 1개당 동화',copperWon:'동화 1개 기준 원화',silverWon:'은화 1개 기준 원화',goldWon:'금화 1개 기준 원화',priceAnchor:'가격 기준 물품',priceAnchorCopper:'기준 물품의 동화 가격',unit:'금액의 내부 단위',version:'규칙 버전',basis:'산정 기준',sky:'하늘',primary:'중심 천체',orbiter:'공전 천체',reference:'관찰 기준',orbit:'공전 방향',rotation:'자전 방향',legacyGoldToCopper:'이전 금액 숫자의 동화 환산 배율'};
const values={west:'서대륙',central:'중앙대륙',east:'동대륙',south:'남대륙',lien:'리엔 왕국',poliden:'폴리덴 제국',buruksem:'부룩셈 왕국',hwan:'환 왕국',min:'민 제국',bon:'본 제국',fish:'물고기',bird:'조류형',humanoid:'인간형',cephalopod:'두족류',crustacean:'갑각류',whale:'고래',merfolk:'인어형',copper:'동화',wildlife:'야생동물',counterclockwise:'반시계 방향',small:'소형',medium:'중형',large:'대형',huge:'초대형',fire:'불',water:'물',earth:'땅',wind:'바람',light:'빛',dark:'어둠',none:'무속성·없음',melee:'전열 공격',ranged:'전열·후열 공격'};
const scalar=v=>v===null?'없음':typeof v==='boolean'?(v?'예':'아니요'):typeof v==='string'?(values[v]||references[v]||v):String(v);
function show(v,depth=0){const pad='  '.repeat(depth);if(Array.isArray(v)){v.forEach((x,i)=>{if(x&&typeof x==='object'){emit(pad+(i+1)+'.');show(x,depth+1);}else emit(pad+scalar(x));});return;}if(!v||typeof v!=='object'){emit(pad+scalar(v));return;}for(const[k,x]of Object.entries(v)){if(['drawing','inspiration','nameAliases'].includes(k))continue;const label=labels[k]||references[k]||k;if(Array.isArray(x)&&x.every(a=>!a||typeof a!=='object'))emit(pad+label+'：'+(x.length?x.map(scalar).join(' / '):'없음'));else if(x&&typeof x==='object'){emit(pad+label+'：');show(x,depth+1);}else emit(pad+label+'：'+scalar(x));}}
title('7. 실행 규칙의 세부 수치·구조');

emit('\n[가방·실물 주화·은행]\n기본 인벤토리는 5칸입니다. 장비는 같은 종류라도 하나당 한 칸, 장비가 아닌 물품은 종류별 한 칸에 수량을 중첩합니다. 주화도 종류별로 칸을 차지하며 별도 추상 지갑은 없습니다. 보상과 지불은 실제 주화 수량에 반영합니다. 가방에 들어가지 않은 물품·주화는 챙기거나 명시적으로 포기해야 이동할 수 있습니다.\n상점은 실제 주화 재고로 결제합니다. 잔돈이 부족하면 거래를 확정하기 전에 한 번 경고하고, 계속 거래를 선택하면 가능한 잔돈만 돌려주며 차액은 포기합니다. 거래 후 거스름돈과 물품을 넣을 공간까지 미리 계산합니다.\n서대륙·중앙대륙의 도시와 수도(항구 도시·교황령 도시 포함)에는 반코 은행, 동대륙의 같은 종류 지역에는 금원전장이 있습니다. 주화 단위 및 외화 환전 수수료는 0.1%, 어음 발행 수수료도 0.1%입니다. 현물 수수료는 최소 1문 단위로 올림합니다. 동화 1개=2문입니다.\n예금은 맡긴 지부에서만 인출하며 반코의 입력은 동화, 금원전장의 입력은 문 기준입니다. 예금·어음은 현지 주화로 접수합니다. 게임의 한 달인 10일마다 잔액의 1%를 보관료로 차감합니다. 보관액 자체는 소수 단위 장부로 관리하고 실물 지급은 주화 단위입니다. 어음은 인벤토리의 종이 물품으로 발행하며 같은 은행의 다른 지부에서 액면금을 지급받고 소멸합니다. 다른 은행이 발행한 어음을 직접 지급하거나 같은 어음을 재사용할 수 없습니다.\n미스릴·아다만타이트 원재료는 각각 5,000동화, 금은 3,000동화, 오리하르곤은 9,000동화입니다. 무기 소재 가격 배율도 금 9, 미스릴·아다만타이트 20, 오리하르곤 36으로 정했습니다.\n생물 가죽 흉갑·각반, 뼈 방패·흉갑, 이빨 단검, 비늘 건틀릿은 기본형과 개체의 생체 소재를 조합합니다. 소재 이름은 수식어로 붙고 능력치는 원본 생물의 실제 능력치와 특성에서 계산합니다. 살돋이끼·은방울뿌리로 제작하는 포션도 기존 체력·마나 회복 물약과 동일한 물품입니다.\n에디터의 음식·식물 탭은 같은 물품 원본을 보여주는 전용 목록입니다. 중복 항목을 만들지 않으며 먹을 수 있는 식물은 두 목록 모두에서 편집할 수 있습니다.');

emit('\n[화폐 가치와 구매력]\n동화 1개=2,000원, 은화 1개=20,000원, 금화 1개=1,000,000원입니다. 금화 1개=50은화=500동화, 은화 1개=10동화입니다. 금액 계산은 동화 가치 기준이며, 실제 소지는 인벤토리의 주화 수량으로만 계산합니다. 동대륙에서는 1냥=10전=1000문, 서·중앙대륙에서는 금·은·동화를 사용하고 2문=1동화입니다.\n일반 물품의 기존 가격 비율을 유지하되, 지정된 희귀 금속은 금보다 비싸도록 별도로 조정했습니다. 기존 가격 숫자 1을 동화 1개로 환산하여 여행자의 빵을 동화 1개(2,000원 상당)로 삼았습니다. 기존 세이브의 금액 숫자는 그대로 동화 단위로 해석하며 중복 환산하지 않습니다. 보상·현상금·거래 누계·소지금·소재비에도 같은 단위를 적용합니다. 장작 일의 보수는 8/16/24동화로 조정했으며, 대장간 하루 임대료는 입지에 따라 6/10/16/24/36동화입니다.\n역사적 참고: 14~16세기 영국 및 저지대의 물가·임금 자료에서 식량과 노동·기술·숙박의 상대 구매력을 참고했습니다. 정해진 물품 가격 비율을 보존하므로 모든 물품을 특정 시대의 실물 가격표와 각각 일치시키는 방식은 아닙니다. 마법·몬스터 소재에는 판타지의 희귀도와 기존 비율을 적용합니다.\n참고 자료: https://faculty.goucher.edu/eng215/medieval_prices.html\nhttps://memdb.libraries.rutgers.edu/munro-prices-wages');show(d.settings.economy);
emit('\n[수생 신체 구조]\n물고기: 머리(중요), 몸통(중요), 꼬리, 꼬리지느러미, 등지느러미, 가슴지느러미.\n두족류: 머리(중요), 몸통(중요), 번호로 구분한 다리. 기본 8개이며 에디터에서 1~32개로 설정합니다.\n고래: 머리(중요), 몸통(중요), 가슴지느러미, 꼬리, 꼬리지느러미.\n갑각류: 머리(중요), 몸통(중요), 왼집게, 오른집게, 번호로 구분한 다리. 기본 8개이며 에디터에서 1~32개로 설정합니다.\n인어형: 인간형의 상체와 중요 부위를 유지하며 양다리 대신 꼬리, 양발 대신 꼬리지느러미 하나를 사용합니다.\n다리 수에 따라 HP의 분배와 부위별 그림·선택 영역이 달라집니다. 다리·집게·꼬리의 결손은 이동 능력이나 기술에 영향을 줍니다. 실제로 없는 부위에는 해당 부위 장비를 착용할 수 없습니다. 이전 물고기형으로 저장된 해당 적은 불러올 때 새 구조로 이행하며 부상 비율을 보존합니다.');
const c=create();const constants=['STAT_DEFS','BASE_STATS','SLOTS','ELEMENTS','COMBAT_RULES','BODY_PARTS','VITAL_BODY_PARTS','BODY_PLANS','KNIGHT_REQUIREMENTS','MAGIC_REQUIREMENTS','KNIGHT_SUBJECTS','MAGIC_SUBJECTS','KNIGHT_WEAPONS','ARENA_ROUNDS','ARENA_STYLES','SMITH_MODES','SMITH_FACILITIES','SMITH_CUSTOMER_LINES','SMITH_CONTRACTS','SMITH_ACCEPTANCE','WORKSHOP_TIERS','CUSTOMER_TIERS','TEACHER_STORIES','UCUS_CONDITIONS','UCUS_EFFECTS','RACIAL_ABILITIES','ACHIEVEMENTS','ADDICTION','ORIENTATIONS','PLANT_RECIPES','TOWER_ROOMS','TOWER_ROSTERS'];
for(const name of constants){emit('\n['+name+']');show(JSON.parse(c.run('JSON.stringify('+name+')')));}
emit('\n[요리와 식당 운영]\n'+readSettingSection('CAMP_COOKING_GUIDE.txt',rawDocument));

emit('\n[세계 공통 설정]');const settings={...d.settings};delete settings.worldLore;show(settings);
title('8. 전체 등록 자료');emit('수치 범위의 두 값은 최소·최대이며 양 끝값을 포함합니다. 사건 가중치는 후보들 사이의 상대 비중입니다. 물품·보상·조건의 금액 필드는 모두 동화 기준입니다.');
for(const[cat,table]of Object.entries(d.tables)){title((editor.categories[cat]?.label||editor.categories[cat]||cat)+' ('+Object.keys(table).length+'개)');for(const[id,v]of Object.entries(table)){emit('\n【'+(v.name||v.title||id)+'】 ['+id+']');show(v);}}
title('8-1. 지역별 기후·생산지·특산품·생물 분포');show(d.settings.regionalEcology);
for(const [id,r]of Object.entries(d.tables.regions)){emit('\n【'+r.name+'】');show(r.geography||{});}
title('9. 생태·역사 기록 전체 목록');for(const v of d.settings.worldLore.creatures){emit('\n【'+v.name+'】');show(v);}
if(tail)emit(sep+tail);
const text='\uFEFF'+out.join('\n')+'\n'+archive;fs.writeFileSync(target,text);if(process.argv[2])fs.writeFileSync(path.resolve(process.argv[2]),text);console.log('설정집 생성: '+Buffer.byteLength(text)+' bytes');
