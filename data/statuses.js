"use strict";

// 내용 추가·수정은 이 파일의 고유 ID와 수치를 직접 편집합니다.
const BATTLE_STATUSES = CONTENT_DATA.tables.battleStatuses;
const WORLD_STATUSES = CONTENT_DATA.tables.worldStatuses;
const STATE_LABELS = Object.fromEntries([...Object.entries(WORLD_STATUSES), ...Object.entries(BATTLE_STATUSES)].map(([id, def]) => [id, def.name]));
const SOCIALS = {
  "commoner": "평민",
  "unknown": "신분 불명",
  "title_baron": "남작",
  "title_viscount": "자작",
  "title_count": "백작",
  "title_marquis": "후작",
  "title_duke": "공작",
  "monarch": "왕(여왕)",

  "outlaw": "무법자",
  "baron": "남작가 자식",
  "viscount": "자작가 자식",
  "count": "백작가 자식",
  "marquis": "후작가 자식",
  "duke": "공작가 자식",
  "royal": "왕가 자식"
};
const BODY_PARTS = {
  tailFin:"꼬리지느러미", dorsalFin:"등지느러미", pectoralFin:"가슴지느러미", leftWing:"왼쪽 날개", rightWing:"오른쪽 날개",
"neck":"목",
"chest":"가슴",
"groin":"사타구니",
"waist":"허리",
"leftShoulder":"왼어깨",
"rightShoulder":"오른어깨",

  "leftArm": "왼팔",
  "rightArm": "오른팔",
  "leftHand": "왼손",
  "rightHand": "오른손",
  "leftLeg": "왼다리",
  "rightLeg": "오른다리",
  "leftFoot": "왼발",
  "rightFoot": "오른발",
  "head": "머리",
  "torso": "몸통",
  "tail": "꼬리"
};
const SLOT_PARTS = {
"waist":["waist"],
"neck":["neck"],
"chest":["chest"],
"groin":["groin"],
"leftShoulder":["leftShoulder"],
"rightShoulder":["rightShoulder"],
"arms":["leftArm", "rightArm"],
"shoulders":["leftShoulder", "rightShoulder"],
"leftArmWear":["leftArm"],
"rightArmWear":["rightArm"],
"leftGlove":["leftHand"],
"rightGlove":["rightHand"],
"leftLegWear":["leftLeg"],
"rightLegWear":["rightLeg"],
"leftShoe":["leftFoot"],
"rightShoe":["rightFoot"],

  targeMount: ['leftArm','rightArm'],
  "legs": ["leftLeg", "rightLeg"],
  "torso": ["torso"],
  "gloves": ["leftHand", "rightHand"],
  "hat": ["head"],
  "shoes": ["leftFoot", "rightFoot"],
  "leftHand": ["leftHand"],
  "rightHand": ["rightHand"],
  "accessory1": [],
  "accessory2": [],
  "accessory3": [],
  "accessory4": [],
  "accessory5": []
};
const BATTLE_STATUS_IDS = Object.keys(BATTLE_STATUSES);
const PART_WEIGHTS = {"head": 15, "neck": 5, "torso": 20, "chest": 8, "waist": 6, "groin": 4, "leftShoulder": 3, "rightShoulder": 3, "leftArm": 5, "rightArm": 5, "leftHand": 3, "rightHand": 3, "leftLeg": 7, "rightLeg": 7, "leftFoot": 3, "rightFoot": 3, "tail": 8};

function normalizedSocial(id, background) {
  if (id !== 'noble') return id;
  const fromBackground = CONTENT_DATA.tables.backgrounds?.[background]?.social;
  return fromBackground && !['commoner', 'outlaw', 'noble'].includes(fromBackground) && SOCIALS[fromBackground] ? fromBackground : 'baron';
}

// 치명 부위: 파괴와 선천·후천 결손에 동일하게 적용합니다.
const VITAL_BODY_PARTS = Object.freeze(["head", "neck", "chest", "torso", "groin"]);
