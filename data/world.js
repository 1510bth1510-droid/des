"use strict";

const RACES = CONTENT_DATA.tables.races;
const HYBRIDS = Object.fromEntries(Object.entries(RACES).filter(([, v]) => v.raceType === 'hybrid').map(([id, v]) => [v.ingredients.slice().sort().join('+'), v]));
// 과거 수인 종류 참조를 지원하되, 실제 능력치는 통합 종족 데이터의 아종에서 읽습니다.
const BEAST_TYPES = Object.fromEntries(Object.entries(RACES).filter(([, v]) => v.parentRace === 'beast').map(([id, v]) => [v.legacyId || id, v]));
const GOALS = CONTENT_DATA.tables.goals;
const SIDE_GOALS = CONTENT_DATA.tables.sideGoals;
// continents: 편집기에서 관리하는 데이터 참조입니다.
const CONTINENTS = CONTENT_DATA.tables.continents;
const REGIONS = CONTENT_DATA.tables.regions;
