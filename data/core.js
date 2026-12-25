"use strict";

// 내용 추가·수정은 이 파일의 고유 ID와 수치를 직접 편집합니다.
const STAT_DEFS = {
  magicPower:{label:"마력",step:1},
  sanity:{label:"정신력",step:5},
  "hp": {
    "label": "체력",
    "step": 10
  },
  "sp": {
    "label": "스테미너",
    "step": 10
  },
  "str": {
    "label": "힘",
    "step": 1
  },
  "agi": {
    "label": "민첩",
    "step": 1
  },
  "wis": {
    "label": "지능",
    "step": 1
  },
  "cha": {
    "label": "매력",
    "step": 1
  },
  "mp": {
    "label": "마나",
    "step": 10
  },
  "dex": {
    "label": "기술",
    "step": 1
  },
  "def": {
    "label": "방어",
    "step": 1
  }
};
const BASE_STATS = {
  ...ItemSpecRules.baseCombatStats,
  sanity:100,
  "up": 0,
  "inventorySlots": 0,
  "magicSlots": 0,
  "artSlots": 0
};
const SLOTS = {
"arms":"팔 덮개",
"shoulders":"어깨",
"waist":"허리",
"neck":"목",
"chest":"가슴",
"groin":"사타구니",
"leftArmWear":"왼팔 덮개",
"rightArmWear":"오른팔 덮개",
"leftGlove":"왼손 장갑",
"rightGlove":"오른손 장갑",
"leftLegWear":"왼다리 덮개",
"rightLegWear":"오른다리 덮개",
"leftShoe":"왼발 신발",
"rightShoe":"오른발 신발",
"leftShoulder":"왼어깨",
"rightShoulder":"오른어깨",

  targeMount: '팔뚝 방패',
  "legs": "하의",
  "torso": "상의",
  "gloves": "장갑",
  "hat": "모자",
  "shoes": "신발",
  "leftHand": "왼손",
  "rightHand": "오른손",
  "accessory1": "악세사리1",
  "accessory2": "악세사리2",
  "accessory3": "악세사리3",
  "accessory4": "악세사리4",
  "accessory5": "악세사리5",
  "prostheticleftArm": "왼쪽 의수",
  "prostheticrightArm": "오른쪽 의수",
  "prostheticleftLeg": "왼쪽 의족",
  "prostheticrightLeg": "오른쪽 의족"
};
const GRADES = {
  "1": "1급",
  "2": "2급",
  "3": "3급",
  "4": "4급",
  "5": "5급"
};
const COMBAT_RULES = {
  "strayHitChance": 0.2
};
const DEATH_STATS = ["str", "sp", "hp", "agi", "wis", "cha", "mp", "dex", "def"];
const COLORS = ["검정", "파랑", "보라", "빨강", "초록", "노랑", "흰색", "갈색", "주황", "회색", "분홍"];
const ELEMENTS = {
  none: "무속성",
  "water": "물",
  "fire": "불",
  "wind": "바람",
  "earth": "땅",
  "light": "빛",
  "dark": "어둠",
  ...Object.fromEntries(Object.entries(MAGIC_LABELS).map(([id,label])=>[id,label+"속성"]))
};
const META_KEY = "eldria-progression-v1";
