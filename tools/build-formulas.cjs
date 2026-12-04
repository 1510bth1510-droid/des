// 계산식 안내를 실제 게임 함수 소스에서 재생성합니다. 프로젝트 폴더에서 node tools/build-formulas.cjs 실행.
const fs=require('fs'),path=require('path');const root=path.resolve(__dirname,'..');
const formulas=[
 ['화폐와 가격 기준','systems/economy.js','formatMoney','1동화=1,000원, 1은화=100동화, 1금화=10,000동화. 동방 화폐는 1문=0.5동화, 1냥=500동화를 유지합니다.'],
 ['제작 견적','systems/crafting.js','craftQuote','소재 수량×단가 + 일수×연료12동화 + 재료비2% 소모품. 의뢰는 일수×숙련 일당120동화×특수 소재 작업 배율을 추가합니다.'],
 ['허기와 영양','systems/nutrition-language.js','nutritionHour','하루 필요 열량 /24를 매시간 허기에 더합니다. 1200 이상이면 최소12시간 간격으로 식사 이벤트가 가능합니다. 하루 총섭취량이 필요량의70% 미만 또는130% 초과로7일 연속이면 마름·비만이 생기고, 적정섭취7일이면 회복합니다.'],
 ['언어 습득','systems/nutrition-language.js','knowsLanguage','출발 지역의 언어는 기본 사용. 각 언어의 서로 다른 책5권, 언어 재능이 있으면3권을 읽으면 습득합니다.'],
 ['장수','systems/nutrition-language.js','lifespanForDraft','종족·혼혈 평균 수명에 장수 특성의1.5배를 곱합니다.'],
 ['전투력','systems/character.js','combatPower','HP×0.1 + SP×0.1 + MP×0.1 + 힘×3 + 민첩×2 + 지능×3 + 매력 + 기술×2 + (기본 방어+장비 부위 방어 평균)×3 + 마력×0.3. 내림, 최소 0.'],
 ['실제 스탯','systems/character.js','effective','기본·종족·특성 → 직업·장비 → 일반 상태 → 결손 보정 → 전투 상태 보정. 일시 배율 적용 시 내림.'],
 ['수인 계열과 혼혈','systems/content-runtime.js','raceInfo','일반·아종·혼혈을 통합 정의합니다. 재료 종족 목록이 일치하는 혼혈을 찾고, 아종이 있으면 부모 대신 아종 stats를 사용합니다.'],
 ['이벤트 최소 전투력','systems/events.js','encounterMinimumPower','등장 몹 포인트 합계 × 전체 배율 × 이벤트 배율. 올림. 전투력 상한 없음.'],
 ['전열·후열 공격','systems/attack-range.js','attackReachable','전열 공격은 전열에서만 사용할 수 있습니다. 적 전열이 비면 적 후열에도 닿습니다. 전열·후열 공격은 어느 열에서든 사용할 수 있습니다.'],
 ['피해·회피·방어','systems/combat.js','doAction','무기별 위력·능력치 계수·소재 효과를 계산합니다. 흑요석은 능력치 계수를 쓰지 않습니다. 부위 회피율에 민첩 차이를 더하고 명중 룬 보정을 차감합니다. 방어와 패링은 기술별 성능을 따릅니다.'],
 ['치명타','systems/combat.js','criticalChance','명중마다 기본 1%에 기술 1당 0.08%p를 더합니다. 일반 최대 12%, 치명타형 선수는 추가 4.5%p와 최대 18%를 적용합니다. 치명타 피해는 1.5배입니다.'],
 ['달력','systems/clock.js','timeInfo','하루 24시간, 한 달 10일, 일 년 120일입니다.'],
 ['행동력·턴 효과','systems/combat.js','beginRound','턴마다 행동력 25+민첩×4+기술 추가. 최대100+민첩×15. 스택당 apGainAdd를 더한 뒤 apGainMultiplier와 apGainPercent를 적용합니다. 대기는 기존 행동력을 보존합니다.'],
 ['도주','systems/combat.js','attemptEscape','기본50% + (아군 평균 민첩−적 평균 민첩)×4%, 최소10%, 최대90%.'],
 ['전열별 표적 비율','systems/combat.js','weightedTarget','양쪽 전열에 생존자가 있으면 전열 전체70%, 후열 전체30%. 같은 전열 내부는 균등 추첨. 한 전열만 남으면 모두 균등.'],
 ['장비의 부위 방어','systems/equipment.js','partDefense','기본 방어에 피격 부위를 덮는 장비의 방어 보너스만 합산합니다. 사용 불가 장비는 제외합니다.'],
 ['결손 보정','systems/body.js','applyMissing','팔당 기술45%, 손당40%; 다리당 민첩40%, 발당30%. 팔·다리가 없으면 손·발 중복 감소는 무시. 의수·의족과 양팔·양다리 소실 특례는 코드 참조.'],
 ['마법·전투술·물품 용량','systems/inventory.js','limits','기본 물품1칸, 마법·전투술 장착 수와 복잡도는 MP·SP·기술 및 장비 보너스로 계산합니다.'],
 ['노화','systems/character.js','agingRule','수명30% 초과:100일마다 전스탯−1. 60%:50일마다−1. 90%:5일마다−2. 100%:매일−1. 특성의 노화 방지는 별도 적용.'],
 ['휴식·수면·피로','systems/clock.js','spendTime','시간당 휴식 피로−5, 수면−10×수면 효율. 피로 최대100, 강제 수면은60까지 회복.'],
 ['이동 거리','systems/travel.js','travelCost','동일 지역은 시설 상대 위치 차. 다른 지역은 출발 시설 위치+지역·대륙 거리+도착 시설 위치.'],
 ['상태이상 스탯 효과','systems/status-effects.js','modifyStatusStats','가감 보정×스택 수를 더한 후, 배율을 스택 수만큼 거듭제곱해 곱하고 내림합니다.'],
 ['새 전투 상태 효과','systems/status-effects.js','tickCustomBattleStatuses','매 턴 damagePerTurn×스택만큼 부위 피해, resourcePerTurn×스택만큼 자원 증감.'],
 ['새 일반 상태의 주기 효과','systems/status-effects.js','tickCustomWorldStatuses','periodHours마다 statPerPeriod·resourcePerPeriod·damagePerPeriod·randomStatLoss를 스택 수만큼 적용합니다.']
 ,['룬 각인 비용','systems/runes.js','runePrice','NPC 의뢰: 600×(6−등급)²동화. 직접 각인: 200×(6−등급)²동화. 설정에서 비용 변경 가능.']
 ,['상점 희귀도·수요','systems/runes.js','shopSupplyChance','제공 확률×희귀도 배율÷수요 배율. 세계 유일 물품은 소유·예약 기록을 추가 확인합니다.']
,['소재별 장비 계산','systems/material-model.js','materialEquipment','기준 장비의 위력·방어·패링·보너스에 공통 소재 계수를 적용합니다. 흑요석은 고정 위력을 사용합니다.']
,['생물 소재 품질','systems/material-model.js','buildHarvestMaterial','처치 개체의 힘·방어·체력과 지능·마나·마력, 특성·면역·저항으로 품질과 특수 효과를 계산합니다.']
,['재료의 장비 크기 제한','systems/material-model.js','materialFitsEquipment','가죽·모피·비늘·뼈는 원재료 크기까지, 이빨은 원재료보다 한 단계 작은 장비까지. 소형이 최저이며 초대형 가죽은 모든 장비 크기를 지원합니다.']
].map(([title,file,name,description])=>{const text=fs.readFileSync(path.join(root,file),'utf8'),start=text.indexOf('function '+name+'(');if(start<0)throw Error(name+' 함수가 없습니다.');const next=text.indexOf('\nfunction ',start+1);return{title,file,description,source:text.slice(start,next<0?text.length:next).trim()};});
fs.writeFileSync(path.join(root,'editor/formulas.js'),'"use strict";\n// tools/build-formulas.cjs가 실제 게임 함수에서 생성합니다.\nconst FORMULA_DOCS = '+JSON.stringify(formulas,null,2)+';\n');console.log('Generated',formulas.length,'formula references');
