"use strict";

// 내용 추가·수정은 이 파일의 고유 ID와 수치를 직접 편집합니다.
// events: 편집기에서 관리하는 데이터 참조입니다.
const EVENTS = {...CONTENT_DATA.tables.events};
// Legacy saves may reference this ID; it is not an authored event or encounter.
Object.defineProperty(EVENTS,'victory',{enumerable:false,value:{title:'전투 마무리',text:CONTENT_DATA.settings.combatAftermath.text,choices:CONTENT_DATA.settings.combatAftermath.choices,timeHours:0,fatigue:0,conditions:{},excludeConditions:[],weight:0}});
