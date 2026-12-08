'use strict';

// 편집기와 테스트가 함께 쓰는 순수 데이터 도구. 코드를 실행하지 않고 JSON만 읽습니다.
const EditorCore = (() => {
  const ItemRules=typeof ItemSpecRules!=="undefined"?ItemSpecRules:require("../shared/item-spec.js");
  const Tags=typeof ShopTagRules!=='undefined'?ShopTagRules:require('../shared/shop-tags.js');
  const categories = {
    "events": "이벤트",
    "goods": "물품 / 장비",
    "runes": "룬 / 각인 효과",
    "enemies": "적",
    "allies": "일반 동료",
    "magic": "마법",
    "arts": "전투술",
    "races": "종족 / 아종 / 혼혈",
    "backgrounds": "출신 배경",
    "goals": "주목표",
    "sideGoals": "부목표",
    "named": "네임드 인물",
    "routes": "이동 경로",
    "regions": "지역 / 세부 지역",
    "continents": "대륙",
    "shops": "상점",
    "jobs": "직업",
    "traits": "특성",
    "quests": "길드 의뢰",
    "important": "중요 물품",
    "npcs": "사회 NPC",
    "battleStatuses": "전투 상태이상",
    "worldStatuses": "일반 상태이상"
  };

function migrateContentIds(value) {
 const names={"clumsy": "slowRunner", "slow": "turtlePace", "smith": "delicateFingers", "spiritFar": "manaChannels", "spiritHeir": "manaHeart", "fineHands": "fineFingers", "genius": "worldReadingGenius", "heartDisease": "cardiacDisease", "spiritHated": "spiritDisfavor", "spiritCursed": "spiritCurse", "added_negative_circulation": "weakManaCirculation", "escape": "swiftStep", "gifted": "giftedMind", "runner": "fastLegs", "bodybuilder": "muscleEnthusiast", "healthy": "healthyBody", "solid": "perfectBody", "beauty": "beautiful", "peerless": "peerlessBeauty", "potionMidum": "healingPotion", "potionLarge": "largeHealingPotion", "potion": "smallHealingPotion", "manaPotion": "smallManaPotion", "book": "basicMagicBook", "advancedBook": "understandingMana", "leftSword": "ironLongswordLeft", "tent": "travelTent", "satchel": "expandedBag", "bread": "travelBread", "giant_leftSword": "giant_ironLongswordLeft", "smallfolk_leftSword": "smallfolk_ironLongswordLeft", "giant_satchel": "giant_expandedBag", "smallfolk_satchel": "smallfolk_expandedBag"};
 if(Array.isArray(value))return value.map(migrateContentIds);
 if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[names[k]||k,migrateContentIds(v)]));
 return typeof value==='string' ? names[value]||value : value;
}


// Import only reference fields; category enums and narrative text stay intact.
function migrateWeaponIds(value, field = '') {
 const maps={"goods": {"giant_knightBlade": "giant_weapon_longsword", "shield": "weapon_roundShield", "staff": "weapon_staff", "giant_ironLongswordLeft": "giant_weapon_longsword", "smallfolk_sickle": "smallfolk_weapon_whip", "giant_axe": "giant_weapon_hatchet", "bow": "weapon_shortbow", "smallfolk_dagger": "smallfolk_weapon_dagger", "gauntlet": "weapon_gauntlet", "smallfolk_axe": "smallfolk_weapon_hatchet", "giant_greatsword": "giant_weapon_longsword", "giant_holyBlade": "giant_weapon_longsword", "smallfolk_royalBlade": "smallfolk_weapon_longsword", "dagger": "weapon_dagger", "giant_spear": "giant_weapon_spear", "smallfolk_greatsword": "smallfolk_weapon_longsword", "giant_sword": "giant_weapon_longsword", "swordManual": "manual_longsword_g5", "royalBlade": "weapon_longsword", "smallfolk_spear": "smallfolk_weapon_spear", "knightBlade": "weapon_longsword", "sword": "weapon_longsword", "sickle": "weapon_whip", "smallfolk_ironLongswordLeft": "smallfolk_weapon_longsword", "giant_gauntlet": "giant_weapon_gauntlet", "giant_mace": "giant_weapon_mace", "ironLongswordLeft": "weapon_longsword", "smallfolk_shield": "smallfolk_weapon_roundShield", "smallfolk_bow": "smallfolk_weapon_shortbow", "giant_sickle": "giant_weapon_whip", "greatsword": "weapon_longsword", "giant_staff": "giant_weapon_staff", "smallfolk_holyBlade": "smallfolk_weapon_longsword", "axe": "weapon_hatchet", "smallfolk_sword": "smallfolk_weapon_longsword", "giant_shield": "giant_weapon_roundShield", "smallfolk_staff": "smallfolk_weapon_staff", "spear": "weapon_spear", "giant_dagger": "giant_weapon_dagger", "holyBlade": "weapon_longsword", "smallfolk_gauntlet": "smallfolk_weapon_gauntlet", "mace": "weapon_mace", "giant_royalBlade": "giant_weapon_longsword", "smallfolk_knightBlade": "smallfolk_weapon_longsword", "giant_bow": "giant_weapon_shortbow", "smallfolk_mace": "smallfolk_weapon_mace"}, "arts": {"venom": "dagger_g5_technique", "noviceShot": "shortbow_g5_strike", "noviceSwing": "longsword_g5_strike", "basic": "basic", "slash": "longsword_g5_strike", "venomBite": "longsword_g5_technique", "stun": "roundShield_g5_strike", "flurry": "longsword_g5_technique", "guard": "guard", "chakram_special_0": "chakram_g5_0", "chakram_special_1": "chakram_g5_1", "chakram_special_2": "chakram_g5_2", "throwingKnife_special_0": "throwingKnife_g5_0", "throwingKnife_special_1": "throwingKnife_g5_1", "throwingKnife_special_2": "throwingKnife_g5_2", "throwingAxe_special_0": "throwingAxe_g5_0", "throwingAxe_special_1": "throwingAxe_g5_1", "throwingAxe_special_2": "throwingAxe_g5_2", "toyHammer_special_0": "toyHammer_g5_0", "toyHammer_special_1": "toyHammer_g5_1", "toyHammer_special_2": "toyHammer_g5_2"}};
 const artFields=['arts','knownArts','activeArts','racialArts','learnArts','automaticArts'];
 const itemFields=['equipped','inventory','goods','stock','possessions','loot','socialLoot','dropLoot','pendingLoot'];
 if(Array.isArray(value))return value.map(v=>migrateWeaponIds(v,field));
 if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[(field==='inventory'||field==='goods') ? maps.goods[k]||k : k,migrateWeaponIds(v,k)]));
 if(typeof value!=='string')return value;
 if(artFields.includes(field))return maps.arts[value]||value;
 if(itemFields.includes(field)||field==='id')return maps.goods[value]||value;
 return value;
}

  const clone = value => JSON.parse(JSON.stringify(value));
  const conditionFields = {
    language:["west"],localLanguage:true,canSmell:true,
    appearance:{},current:{},age:{min:10},ecologyKnowledge:true,usableParts:[],missingParts:[],eventFlagsAll:[],eventFlagsLocal:[],eventFlagsNone:[],
    morielTrade: {min:100000},
    abilities: [],
    hasCongenital: true,
    congenitalRestorable: [],
    backgrounds: [],
    "jobs": [],
    "social": [],
    "races": [],
    "regions": [],
    "continents": [],
    "traits": [],
    "statesAll": [],
    "statesNone": [],
    "goods": {},
    "important": {},
    "magic": [],
    "arts": [],
    "activeMagic": [],
    "activeArts": [],
    "stats": {},
    "gold": {
      "min": 0
    },
    "power": {
      "min": 0
    },
    "height": {
      "min": 140
    },
    "fame": {
      "min": 0
    },
    "up": {
      "min": 0
    },
    "fatigue": {
      "min": 0
    },
    "eventCount": {
      "min": 0
    },
    "time": {
      "periods": []
    },
    "anyElementTalent": true,
    "namedJoined": [],
    "namedNotJoined": [],
    "namedDead": [],
    "namedAlive": [],
    "kills": {
      "min": 1
    },
    "elapsedDays": {
      "min": 1
    }
  };
  const templates = {
    backgrounds: {
      name: '새 출신 배경',
      cost: 0,
      social: 'commoner',
      gold: 0,
      stats: {},
      requires: null,
      description: '이 배경으로 시작할 때의 조건과 지원입니다.'
    },
    "events": {
      "title": "새로운 만남",
      "text": "{name}은(는) 낯선 사람을 만났다.",
      "timeHours": 1,
      "fatigue": 5,
      "weight": 1,
      "chance": 1,
      "conditions": {},
      "excludeConditions": [],
      "choices": [{
        "text": "길을 계속 간다",
        "random": true
      }]
    },
    "goods": {
      "name": "새 물약",
      "kind": "item",
      "category": "consumable",
      "grade": 5,
      "price": 10,
      "description": "선택한 부위의 체력을 회복하는 물약입니다.",
      "effects": {
        "restore": {
          "hp": 10
        }
      }
    },
    "enemies": {
      "name": "새로운 적",
      "race": "human",
      "applyRaceStats": false,
      "points": 30,
      "stats": {
        "hp": [80, 100],
        "sp": [80, 100],
        "str": [4, 6],
        "agi": [4, 6],
        "wis": [3, 5],
        "cha": [3, 5],
        "mp": [10, 20],
        "dex": [4, 6],
        "def": [2, 4],
        "up": [0, 10],
        "magicPower": [0, 0]
      },
      "states": [],
      "reward": {
        "gold": 10,
        "xp": 10
      },
      "equipped": [],
      "arts": ["basic"],
      "magic": [],
      "resist": {}
    },
    "allies": {
      "name": "새 동료",
      "race": "human",
      "applyRaceStats": false,
      "stats": {
        "hp": 100,
        "sp": 100,
        "str": 5,
        "agi": 5,
        "wis": 5,
        "cha": 5,
        "mp": 50,
        "dex": 5,
        "def": 3,
        "up": 0,
        "magicPower": 0
      },
      "arts": ["basic", "guard"],
      "magic": [],
      "traits": [],
      "equipped": [],
      "knownMagic": [],
      "knownArts": ["basic", "guard"],
      "inventory": {},
      "possessions": [],
      "resist": {},
      "statPoints": 5
    },
    "magic": {
      "name": "새 마법",
      "element": "fire",
      "complexity": 1,
      "damage": 5,
      "hits": 1,
      "cost": 5,
      "action": "attack",
      "target": "enemy",
      "statuses": [],
      "attackRange": "ranged",
      "area": "single",
      "description": "마법의 설명"
    },
    "arts": {
      "name": "새 전투술",
      "complexity": 1,
      "damage": 5,
      "hits": 1,
      "cost": 5,
      "action": "attack",
      "target": "enemy",
      "allowedWeapons": ["sword"],
      "statuses": [],
      "attackRange": "melee",
      "area": "single",
      "description": "전투술의 설명"
    },
    "races": {
      "name": "새 종족",
      "raceType": "normal",
      "shortDescription": "",
      "elementAffinity": null,
      "abilities": [],
      "flags": {},
      "physicalResistance": 1,
      "statusResistance": {},
      "racialArts": [],
      "mechanicsDescription": "",
      "homeContinents": [],
      "description": "종족의 설명",
      "life": 80,
      "min": 140,
      "max": 210,
      "cost": 0,
      "stats": {},
      "resist": {},
      "hasTail": false
    },
    "regions": {
      "name": "새 지역",
      "continent": "central",
      "difficulty": 1,
      "residents": ["인간"],
      "hidden": false,
      "areas": {
        "gate": {
          "name": "입구",
          "position": 0,
          "kind": "gate"
        }
      },
      "neighbors": {}
    },
    "continents": {
      "name": "새 대륙",
      "description": "새 대륙에 대한 설명입니다."
    },
    "shops": {
      "name": "새 상점",
      "description": "판매하는 물품을 소개합니다.",
      "stock": ["smallHealingPotion"],
      "stockTiers": [{
        "minPower": 0,
        "cash": 100,
        "stock": ["smallHealingPotion"]
      }]
    },
    "jobs": {
      "name": "새 직업",
      "bonuses": {},
      "description": "직업 설명"
    },
    "traits": {
      "name": "새 특성",
      "group": "신체",
      "cost": 5,
      "stats": {},
      "flags": {},
      "requires": [],
      "excludes": [],
      "description": "특성의 효과를 설명합니다."
    },
    "quests": {
      "name": "새 의뢰",
      "description": "의뢰의 목적입니다.",
      "rank": 5,
      "region": null,
      "location": "마을 외곽",
      "travelEvents": 2,
      "timeHours": 1,
      "fatigue": 5,
      "merit": 5,
      "reward": {
        "gold": 10,
        "xp": 10
      },
      "proofItem": "questProof",
      "proofCount": 1
    },
    "important": {
      "name": "새 중요 물품",
      "description": "용량을 차지하지 않는 중요한 물품입니다."
    },
    "npcs": {
      "name": "새 주민",
      "race": "인간",
      "stats": {
        "hp": 100,
        "sp": 100,
        "str": 5,
        "agi": 5,
        "wis": 5,
        "cha": 5,
        "mp": 50,
        "dex": 5,
        "def": 3,
        "up": 0,
        "magicPower": 0
      },
      "arts": ["basic"],
      "equipped": [],
      "loot": [],
      "reward": {
        "gold": 0,
        "xp": 0
      }
    },
    "battleStatuses": {
      "name": "새 전투 상태",
      "description": "스택당 민첩 -1, 매 턴 지정 부위에 피해 1.",
      "builtin": false,
      "stackable": true,
      "maxStacks": 10,
      "duration": 3,
      "stackDecay": 0,
      "effects": {
        "statModifiers": {
          "agi": -1
        },
        "damagePerTurn": 1,
        "damagePart": "torso"
      }
    },
    "worldStatuses": {
      "name": "새 일반 상태",
      "description": "보유 중 스택당 힘 -1. 24시간마다 SP -5.",
      "builtin": false,
      "stackable": true,
      "maxStacks": 10,
      "periodHours": 24,
      "effects": {
        "statModifiers": {
          "str": -1
        },
        "resourcePerPeriod": {
          "sp": -5
        }
      }
    },
    "named": {
      "name": "새 네임드",
      "points": 30,
      "stats": {
        "hp": [80, 100],
        "sp": [80, 100],
        "str": [4, 6],
        "agi": [4, 6],
        "wis": [3, 5],
        "cha": [3, 5],
        "mp": [10, 20],
        "dex": [4, 6],
        "def": [2, 4],
        "up": [0, 10],
        "magicPower": [0, 0]
      },
      "states": [],
      "reward": {
        "gold": 10,
        "xp": 10
      },
      "equipped": [],
      "arts": ["basic"],
      "magic": [],
      "resist": {},
      "description": "한 세계에 한 명만 존재하는 인물.",
      "statPoints": 5,
      "knownMagic": [],
      "knownArts": ["basic", "guard"],
      "inventory": {},
      "possessions": []
    },
    "goals": {
      "name": "새 목표",
      "description": "목표의 달성 조건",
      "conditions": {
        "fame": {
          "min": 10
        }
      },
      "resist": {}
    },
    "sideGoals": {
      "name": "새 목표",
      "description": "목표의 달성 조건",
      "conditions": {
        "fame": {
          "min": 10
        }
      },
      "resist": {}
    },
    "routes": {
      "name": "이동 규칙",
      "regionDistances": {},
      "continentDistances": {},
      "regionOffsets": {},
      "fallbackRegionDistance": 6,
      "hoursPerStep": 1,
      "fatiguePerStep": 4,
      "facilities": {
        "gate": 0
      }
    }
  };
  const presets = {
    "events": {
      "normal": {
        "title": "새로운 만남",
        "text": "{name}은(는) 낯선 사람을 만났다.",
        "timeHours": 1,
        "fatigue": 5,
        "weight": 1,
        "chance": 1,
        "conditions": {},
        "excludeConditions": [],
        "choices": [{
          "text": "길을 계속 간다",
          "random": true
        }]
      },
      "combat": {
        "title": "길을 막은 적",
        "text": "길 위에 고블린이 나타났습니다.",
        "timeHours": 1,
        "fatigue": 5,
        "weight": 1,
        "chance": 1,
        "conditions": {},
        "excludeConditions": [],
        "choices": [],
        "enemy": "goblin",
        "enemyCount": [1, 3],
        "powerMultiplier": 1
      },
      "shop": {
        "title": "새 상점 발견",
        "text": "길가에서 상점을 발견했습니다.",
        "timeHours": 1,
        "fatigue": 5,
        "weight": 1,
        "chance": 1,
        "conditions": {},
        "excludeConditions": [],
        "choices": [{
          "text": "떠난다",
          "random": true
        }],
        "shop": "general"
      }
    },
    "goods": {
      "smallHealingPotion": {
        "name": "새 물약",
        "kind": "item",
        "category": "consumable",
        "grade": 5,
        "price": 10,
        "description": "선택한 부위의 체력을 회복하는 물약입니다.",
        "effects": {
          "restore": {
            "hp": 10
          }
        }
      },
      "equipment": {
        "name": "새 가죽 상의",
        "kind": "equipment",
        "grade": 5,
        "price": 30,
        "description": "몸통을 보호하는 가죽 상의.",
        "slots": ["torso"],
        "bonuses": {
          "def": 1
        }
      },
      "weapon": {
        "name": "새 장검",
        "kind": "equipment",
        "grade": 5,
        "price": 30,
        "description": "검 분류의 한손 무기.",
        "slots": ["rightHand"],
        "weaponCategory": "sword",
        "bonuses": {
          "str": 1
        }
      },
      "basicMagicBook": {
        "name": "새 마법서",
        "kind": "item",
        "category": "basicMagicBook",
        "grade": 5,
        "price": 30,
        "description": "물 속성 마법을 배웁니다.",
        "effects": {
          "learnMagic": ["frost"]
        }
      }
    },
    "races": {
      "normal": {
        "name": "새 종족",
        "raceType": "normal",
        "shortDescription": "",
        "elementAffinity": null,
        "abilities": [],
        "flags": {},
        "physicalResistance": 1,
        "statusResistance": {},
        "racialArts": [],
        "mechanicsDescription": "",
        "homeContinents": [],
        "description": "종족의 설명",
        "life": 80,
        "min": 140,
        "max": 210,
        "cost": 0,
        "stats": {},
        "resist": {},
        "hasTail": false
      },
      "subspecies": {
        "name": "새 아종",
        "raceType": "subspecies",
        "description": "종족의 설명",
        "life": 80,
        "min": 140,
        "max": 210,
        "cost": 0,
        "stats": {},
        "resist": {},
        "hasTail": false,
        "parentRace": "human"
      },
      "hybrid": {
        "name": "새 혼혈",
        "raceType": "hybrid",
        "description": "종족의 설명",
        "life": 80,
        "min": 140,
        "max": 210,
        "cost": 0,
        "stats": {},
        "resist": {},
        "hasTail": false,
        "ingredients": ["human", "elf"],
        "mixCount": 2
      }
    }
  };
  const optional = {
    "events": {
      "title": "새로운 만남",
      "text": "{name}은(는) 낯선 사람을 만났다.",
      "timeHours": 1,
      "fatigue": 5,
      "weight": 1,
      "chance": 1,
      "conditions": {},
      "excludeConditions": [],
      "choices": [{
        "text": "길을 계속 간다",
        "random": true
      }],
      "enemy": "goblin",
      "enemyCount": [1, 1],
      "enemyGroups": [],
      "victoryText": "",
      "victoryChoices": [],
      "enemies": ["goblin"],
      "powerMultiplier": 1,
      "ambush": false,
      "playerAmbush": false,
      "shop": "general",
      "lockWorldActions": false,
      "hostile": false,
      "friendly": false,
      "recovery": "rest",
      "shopGrade": 5
    },
    "goods": {
      "calories": 400,"bookLanguage":"west",
      "name": "새 물약",
      "kind": "item",
      "category": "consumable",
      "grade": 5,
      "price": 10,
      "description": "선택한 부위의 체력을 회복하는 물약입니다.",
      "effects": {
        "restore": {
          "hp": 10
        }
      },
      "slots": ["torso"],
      "bonuses": {
        "def": 1
      },
      "weaponCategory": "sword",
      "defenseParts": ["torso"]
    },
    "enemies": {
      "name": "새로운 적",
      "race": "human",
      "applyRaceStats": false,
      "points": 30,
      "stats": {
        "hp": [80, 100],
        "sp": [80, 100],
        "str": [4, 6],
        "agi": [4, 6],
        "wis": [3, 5],
        "cha": [3, 5],
        "mp": [10, 20],
        "dex": [4, 6],
        "def": [2, 4],
        "up": [0, 10],
        "magicPower": [0, 0]
      },
      "states": [],
      "reward": {
        "gold": 10,
        "xp": 10
      },
      "equipped": [],
      "arts": ["basic"],
      "magic": [],
      "resist": {},
      "race": "인간",
      "traits": [],
      "possessions": [],
      "inventory": {},
      "knownMagic": [],
      "knownArts": []
    },
    "regions": {
      "name": "새 지역",
      "continent": "central",
      "difficulty": 1,
      "residents": ["인간"],
      "hidden": false,
      "areas": {
        "gate": {
          "name": "입구",
          "position": 0,
          "kind": "gate"
        }
      },
      "event": "road"
    },
    "traits": {
      "name": "새 특성",
      "group": "신체",
      "cost": 5,
      "stats": {},
      "flags": {},
      "requires": [],
      "excludes": [],
      "description": "특성의 효과를 설명합니다."
    }
  };
  const choice = {
    "text": "선택지",
    "conditions": {},
    "excludeConditions": [],
    "effects": {},
    "resultText": "선택의 결과입니다.",
    "nextEvent": "camp"
  };
  const labels = {
    startingPossessions:"초기 소지품 / 물품 사건",pouchCapacity:'가죽주머니 추가 용량',watchWeight:'회중시계의 마법사 만남 가중치',necklaceRaidWeight:'화려한 목걸이의 도적 가중치',goblinOfferingChance:'이빨 목걸이 공물 확률',loadedSixChance:'낡은 주사위의 6 확률 (일반 화면 비공개)',debtAmount:'채권 금액 (동화)',debtCharisma:'빚 독촉 협박 성공 매력',thomasAffinity:'단검 반환 호감도',
    limbRegrowthHours:'후천적 결손 재생 대기 시간',startingAge:"시작 나이 / 추가 포인트",minimum:'최소 시작 나이',freeThrough:'추가 포인트 없는 마지막 나이',yearsPerBonus:'포인트 증가 나이 간격',wetClothes:"옷의 젖음 / 건조",baseDryPerHour:'시간당 기본 건조율',wetInsulationLoss:'완전히 젖었을 때 보온 저하',absorption:'수분 흡수율',foodDecay:'기후별 식품 부패',temperatureQ10:'기온 10도 상승 시 부패 배율',referenceTemperature:'기준 보관 온도',referenceHumidity:'기준 보관 습도',humidityWeight:'습도 영향',minimumRate:'최저 부패 배율',maximumRate:'최고 부패 배율',
    environment:"날씨 / 온도 / 약물 내성",climate:'지역 수치 기후',thermalComfort:"종족 / 생물 적응 범위",thermalMaterial:'의복 열 특성 소재',dailyToleranceLimit:'하루 내성 증가 전 허용량',meanTemperature:'연평균 기온',seasonAmplitude:'계절 기온 진폭',diurnalRange:'일교차',baselineHumidity:'기준 습도',latitude:'추정 위도',elevation:'추정 고도',seasonCount:'계절 수',seasons:'계절',minTemperature:'적정 최저 온도',maxTemperature:'적정 최고 온도',minHumidity:'쾌적 최저 습도',maxHumidity:'쾌적 최고 습도',humiditySensitivity:'습도 민감도',conductivity:'열전도율',specificHeat:'비열',coldExpansion:'방한 범위 확장',hotExpansion:'더위 범위 확장',heatRetention:'열 보유',
    alcoholTolerance:'주량 성장',degreesPerTolerance:'주량 1 증가에 필요한 누적 도수',combatTargeting:'신체 부위 명중 판정',baseDodge:'기본 회피율',mobilityDodge:'가동성에 따른 회피 가산',maxStray:'빗맞음 확률 상한',mobility:'부위별 가동성',
    bookCover:'직전 생 명성별 책 표지',copperAt:"구릿빛 / 명성 절댓값 기준",silverAt:"은빛 / 명성 절댓값 기준",goldAt:"금빛 / 명성 절댓값 기준",libraryIntro:"인트로 / 환생 서사",openBookLabel:'도입 마지막 선택지 문구',opening:'도입 문장 ({cause}: 사망 원인)',scenes:'인트로 장면',fallParagraphs:"추락 / 도서관 도입 문단",
    meat:"고기 생물별 계수",species:"생물별 고기",priceFactor:"가격 계수",cuts:"고기 부위",defaultSpecies:"기본 공급 생물",
    geography:"기후 / 지형", regionalSupply:"지역별 공급", production:"생산지", habitatProfile:"서식지", regionalIngredient:"지역 식재료", yieldOptions:"수확물 후보", foodLoot:"식용 전리품", recordStatus:"생태 기록 상태",
    calories:"한 개당 열량 (kcal)",bookLanguage:"서적 언어",nutrition:"허기 / 영양 기준",dailyNeed:"하루 필요 열량",mealEnergy:"배고픔 발생 기준 열량",promptInterval:"식사 이벤트 최소 간격 (시간)",traitDays:"체형 변화까지 연속 일수",recoveryDays:"체형 회복까지 연속 일수",languages:"대륙 언어",revealGuide:"안내인 정체 공개",shopTags:"판매 분류 태그",sellTags:"판매 취급 태그",buyTags:"매입 취급 태그",cookingRegion:"요리 문화권 (west/central/east)",foodTags:"음식 성격 / 취향 태그",
    "stacks": "부여 스택",
    "turns": "지속 턴 (상태 기본값보다 우선)",
    "amount": "능력치 변화량",
    "key": "대상 스탯",
    "attackRange": "공격 가능 열",
    "position": "이동 위치",
    "builtin": "기본 고유 효과 (읽기 전용)",
    "stackable": "스택 중첩 가능", "coinTicks":"주화 가치 (문)", "coinRegion":"화폐권 (west/east)",
    "maxStacks": "최대 스택",
    "duration": "기본 지속 턴",
    "stackDecay": "매 턴 소멸 스택",
    "periodHours": "주기 효과 간격 (시간, 0은 없음)",
    "statModifiers": "스택당 스탯 가감",
    "statMultipliers": "스택당 스탯 배율",
    "damagePerTurn": "스택당 매 턴 부위 피해",
    "damagePerPeriod": "스택당 주기 부위 피해",
    "damagePart": "기본 피해 부위",
    "resourcePerTurn": "스택당 매 턴 자원 증감",
    "resourcePerPeriod": "스택당 주기 자원 증감",
    "statPerPeriod": "스택당 주기 영구 스탯 증감",
    "randomStatLoss": "스택당 주기 무작위 스탯 감소",
    "skipAction": "행동 불가",
    "apGainMultiplier": "스택당 행동력 획득 배율",
    "blockArts": "전투술 사용 불가",
    "blockMagic": "마법 사용 불가",
    "disableDodge": "회피 불가",
    "name": "이름",
    "title": "제목",
    "text": "서술 / 선택지 문장",
    "description": "설명",
    "points": "몹 포인트",
    "enemyPointPowerFactor": "몹 포인트 -> 최소 전투력 배율",
    "startEvent": "시작 이벤트 ID",
    "enemy": "등장 적 ID",
    "enemies": "고정 적 명단",
    "enemyGroups":"혼합 적 명단 (id / count)", "count":"해당 종류 인원 [최소, 최대]", "victoryText":"같은 전투 본문에 붙일 승리 문구", "victoryChoices":"승리 후 선택지",
    "enemyCount": "등장 인원 [최소, 최대]",
    "powerMultiplier": "이 전투의 포인트 배율",
    "conditions": "발생 / 선택 조건 (모두 충족)",
    "excludeConditions": "제외 조건 (그룹 중 하나만 충족해도 제외)",
    "choices": "선택지",
    "effects": "선택 효과",
    "resultText": "선택 후 서술",
    "approaches":"능력 / 특성 / 외형별 선택지",
    "eventFlags":"후속 사건의 단서",
    "requiresPatience":"인내가 필요한 선택",
    "appearanceCosts":"외형 포인트 비용",
    "nextEvent": "다음 이벤트 ID",
    "morielTrade": "모리엘 누적 거래액",
    "foundGoods": "발견 물품 (가방이 차면 획득 선택)",
    "weaponPriceFactor": "무기 가격 배율",
    "anyConditions": "이 중 하나를 충족",
    "enemyPool": "무작위 적 후보",
    "partDamage": "부위별 피해",
    "nextBattleStatuses": "다음 전투 상태와 스택",
    "protectedSleepHours": "안전 수면 시간",
    "lifesteal": "흡혈 비율",
    "loseAllGold": "동화 전부 잃기",
    "betStart": "배팅 금액 입력",
    "betSettle": "배팅 결과 정산",
    "betPayout": "배팅 지급 배율",
    "random": "랜덤 이벤트로 이동",
    "weight": "추첨 가중치 (0: 자동 추첨 안 함)",
    "chance": "후보 포함 확률 (0~1)",
    "timeHours": "소모 시간",
    "fatigue": "피로도",
    "stats": "능력치",
    "reward": "보상",
    "equipped": "장착 장비 ID",
    "arts": "전투술 ID",
    "magic": "마법 ID",
    "states": "일반 상태이상 ID",
    "traits": "특성 ID",
    "resist": "속성별 받는 피해 배율",
    "grade": "등급 (5~1)",
    "price": "구매 가격",
    "kind": "종류",
    "category": "세부 분류",
    "slots": "점유 장비 슬롯",
    "bonuses": "장비 / 직업 능력치 보너스",
    "weaponCategory": "무기 분류",
    "defenseParts": "방어력을 더할 신체 부위",
    "element": "마법 속성",
    "cost": "비용 / 소모 자원",
    "complexity": "복잡도",
    "damage": "기본 피해",
    "hits": "공격 횟수",
    "action": "행동 종류",
    "target": "대상 종류",
    "allowedWeapons": "사용 가능한 무기 분류",
    "accessoryBonus":"악세사리 착용 한도 증가", "colorVariants":"허용 색상 목록", "color":"의상 색상 또는 random",
    "manaSiphon":"적중 시 현재 마나 비례 흡수", "dispelBuffs":"적중 시 강화 해제",
    "attacksHumans":"인간 선공 여부", "bodySize":"신체 크기", "bodyPlan":"신체 구조", "limbCount":"다리 수 (두족류 / 갑각류, 1~32)", "harvestProfile":"생물 재료 분류", "baseWeapon":"능력치 계산의 기준 장비", "statScale":"능력치 비례 계수", "sizeOffset":"소재 크기 허용 보정",
    "maxStock":"최대 진열 물품 수", "buybackLimit":"방문당 매입 한도", "mirrorHero":"플레이어 능력치 모방", "monsterOnly":"몬스터 전용 기술",
    "rarity":"진열 확률 배율", "demand":"수요 배율 (높을수록 희귀)", "uniqueKey":"세계 유일 물품 공통 ID", "runeStone":"룬석 문양 ID", "learnRuneGrade":"습득 각인 등급 (1급 최고)", "castTurns":"적 시전 예고 (1: 다음 턴 발동)", "lifesteal":"적중 피해 흡혈 비율", "bleeding":"출혈 중첩", "weaken":"적중 시 근력 감소", "accuracy":"명중률 가산", "useConditions":"추가 사용 조건 설명",
    "requiredNamed":"사용 가능한 네임드", "requiredWeaponType":"전용 무기 종류", "weaponType":"무기 종류 ID", "weaponPower":"무기 위력", "minStats":"최소 능력치", "blockRate":"기본 방어율", "parryRate":"기본 패링 확률", "armorIgnore":"방어 무시 비율", "innateStatuses":"무기 기본 상태 효과", "guardProfile":"방어 / 패링 성능", "powerScale":"위력 배율", "sureHit":"필중", "automaticArts":"기본 제공 전투술",
    "statuses": "부여할 전투 상태",
    "life": "수명",
    "min": "최소",
    "max": "최대",
    "subtypes": "하위 종족",
    "continent": "대륙 ID",
    "difficulty": "난이도",
    "residents": "거주 종족 이름",
    "hidden": "숨겨진 지역",
    "areas": "세부 지역",
    "shopId": "상점 ID",
    "event": "시설 이벤트 ID",
    "stock": "판매 물품 ID",
    "stockTiers": "전투력별 판매 단계",
    "minPower": "최소 전투력",
    "cash": "상점 소지금",
    "requires": "선행 특성 ID",
    "excludes": "동시에 고를 수 없는 특성 ID",
    "flags": "특수 효과",
    "rank": "의뢰 등급",
    "region": "의뢰 지역 (null: 모든 지역)",
    "location": "의뢰 장소 이름",
    "travelEvents": "장소까지 이동 횟수",
    "merit": "길드 실적",
    "gold": "금액 (동화)",
    "xp": "경험치",
    "hp": "체력",
    "sp": "스테미너",
    "str": "힘",
    "agi": "민첩",
    "wis": "지능",
    "cha": "매력",
    "mp": "마나",
    "dex": "기술",
    "def": "방어",
    "up": "업 (숨겨진 수치)",
    "magicPower": "마력",
    "statesAll": "이 상태 모두 있음",
    "statesNone": "이 상태 모두 없음",
    "jobs": "직업 ID 중 하나",
    "social": "신분 ID 중 하나",
    "backgrounds": "출신 배경 ID 중 하나",
    "hasCongenital": "선천 결손이 있을 때",
    "congenitalRestorable": "특별 치료 가능한 선천 결손 부위",
    "cureCongenital": "선천 결손 특별 치료 부위",
    "congenitalPart": "선천 결손 부위 (일반 재생 금지)",
    "congenitalMissing": "선천 결손 부위 목록",
    "raceStartRegions": "종족별 시작 지역 ID",
    "raceStartPriority": "혼혈 시작 지역 판정 우선순위",
    "restoreLimb": "후천 결손 재생 (선천 결손 제외)",
    "races": "종족 ID 중 하나",
    "regions": "발생 가능 지역",
    "continents": "대륙 ID 중 하나",
    "goods": "보유 물품 최소 수량",
    "important": "보유 중요 물품 최소 수량",
    "height": "키",
    "power": "전투력 (비전투에만 사용)",
    "fame": "명성",
    "eventCount": "진행 이벤트 수",
    "time": "시간 조건",
    "periods": "시간대",
    "hours": "시각 (0~23)",
    "days": "일차",
    "anyElementTalent": "속성 재능 하나 이상",
    "lockWorldActions": "이벤트 선택 전 자유 이동 잠금",
    "ambush": "적의 기습",
    "playerAmbush": "아군의 기습",
    "raceType": "종족 타입",
    "shortDescription": "종족 요약 (선택 입력)",
    "elementAffinity": "속성 친화",
    "appearanceOptions": "캐릭터 외형 선택 목록",
    "hairStyles": "머리스타일 목록",
    "pupils": "동공 목록",
    "hairStyle": "머리스타일",
    "pupil": "동공",
    "hair": "머리색 / 털색",
    "eyes": "눈색",
    "eyeShape": "눈매",
    "skin": "피부색",
    "gender": "성별",
    "physicalResistance": "받는 물리 피해 배율",
    "statusResistance": "상태 부여 확률 배율",
    "abilities": "선천적 재능 (이벤트 조건)",
    "requiredAbility": "사용에 필요한 재능",
    "racialArts": "알고 시작하는 종족 전투술",
    "residentWeights": "주민 종족별 등장 비중",
    "homeContinents": "정착 대륙 (설명용)",
    "mechanicsDescription": "실제로 적용되는 종족 규칙",
    "applyRaceStats": "NPC 기본 스탯에 종족 보너스 합산",
    "startRegion": "종족 / 아종 시작 지역 고정",
    "baseItem": "주문 제작 원본 장비",
    "foreignResidentChance": "외지 종족 여행자 확률 (0~1)",
    "parentRace": "부모 일반 종족 / 혼혈",
    "ingredients": "혼합할 종족 ID",
    "mixCount": "혼합 종족 수",
    "area": "공격 범위",
    "joinNamed": "합류시킬 네임드",
    "resurrectNamed": "부활시킬 네임드",
    "namedJoined": "합류 중인 네임드",
    "namedNotJoined": "현재 미합류 네임드",
    "namedDead": "사망한 네임드",
    "namedAlive": "살아 있는 네임드",
    "possessions": "확률 소지 물품",
    "offers": "판매 후보별 확률 / 수량",
    "proofItem": "제출할 중요 물품 ID",
    "proofCount": "증표 수량",
    "outcomes": "확률별 결과",
    "shopGrade": "상점 등급 고정 (생략: 전투력 자동)",
    "neighbors": "직접 연결할 지역과 이동 이벤트 수",
    "country": "소속 국가 ID",
    "settlementType": "정착지 종류",
    "knownMagic": "학습한 마법",
    "knownArts": "학습한 전투술",
    "inventory": "소유 가방의 물품 수량",
    "apGainPercent": "스택당 행동력 획득 % 가감",
    "apGainAdd": "스택당 행동력 획득 가감",
    "apMaxAdd": "스택당 최대 행동력 가감",
    "apMaxMultiplier": "스택당 최대 행동력 배율",
    "apPerTurn": "매 턴 행동력 가감",
    "apPercentPerTurn": "매 턴 최대 행동력의 % 가감",
    "resourcePercentPerTurn": "매 턴 최대 자원 대비 % 증감",
    "resourcePercentPerPeriod": "주기마다 최대 자원 대비 % 증감",
    "resourceMultipliersPerTurn": "매 턴 현재 자원 배율",
    "resourceMultipliersPerPeriod": "주기마다 현재 자원 배율",
    "damagePercentPerTurn": "매 턴 부위 최대 HP의 % 피해",
    "damagePercentPerPeriod": "주기마다 부위 최대 HP의 % 피해",
    "statPerTurn": "매 턴 기본 스탯 영구 가감",
    "statPercentPerTurn": "매 턴 기본 스탯 % 영구 가감",
    "statPercentPerPeriod": "주기마다 기본 스탯 % 영구 가감",
    "statMultipliersPerTurn": "매 턴 기본 스탯 영구 배율",
    "statMultipliersPerPeriod": "주기마다 기본 스탯 영구 배율"
  };
  templates.runes={name:"새 룬",grade:5,description:"룬 효과 설명",bonuses:{str:1},effect:{}};
  Object.assign(templates.allies, {
    knownMagic: [],
    knownArts: ['basic', 'guard'],
    inventory: {},
    possessions: [],
    resist: {},
    statPoints: 5
  });
  Object.assign(templates.quests, {
    proofItem: 'questProof',
    proofCount: 1
  });
  Object.assign(templates.regions, {
    neighbors: {}
  });
  Object.assign(templates.magic, {
    area: 'single',
    description: '마법의 설명'
  });
  Object.assign(templates.arts, {
    area: 'single',
    description: '전투술의 설명'
  });
  Object.assign(optional.events, {
    shopGrade: 5
  });
  Object.assign(optional.enemies, {attacksHumans:true,bodyPlan:'humanoid',limbCount:8,bodySize:'medium',harvestProfile:'flesh',innateImmuneStatuses:[],mirrorHero:false,
    possessions: [],
    inventory: {},
    knownMagic: [],
    knownArts: []
  });
  Object.assign(optional.goods,{accessoryBonus:0,colorVariants:[],adaptiveSlots:false,materialArmor:false,clothing:false,defenseParts:[],rarity:1,demand:1,uniqueKey:'',runeStone:'',useConditions:''});
  optional.runes={bonuses:{},effect:{lifesteal:0,bleeding:0,weaken:0,accuracy:0}};
  Object.assign(optional.magic||={}, {castTurns:0,castPart:'torso'});
  Object.assign(optional.arts||={}, {castTurns:0,castPart:'torso'});
  Object.assign(optional.goods, {stackable:false,material:'iron',weaponType:'',weaponPower:0,minStats:{},blockRate:0,parryRate:0,armorIgnore:0,innateStatuses:[],automaticArts:[]});
  Object.assign(optional.magic ||= {}, {requiredNamed:''});
  Object.assign(optional.arts ||= {}, {grade:5,requiredWeaponType:'',requiredNamed:'',powerScale:1,minStats:{},armorIgnore:0,guardProfile:{block:0,parry:0,counter:0},sureHit:false});
  Object.assign(optional.goods.effects ||= {},{learnSmithing:false,learnRecipes:[],learnRefining:[],learnRuneGrade:5});
  Object.assign(optional.jobs ||= {},{tier:1,track:'sword',requires:[],minStats:{},skillTable:'arts',skillMinGrade:2,categories:[],highestNamed:false,manualChoice:false,excludes:[],flags:{}});
  Object.assign(optional.arts,{apCost:100,apRefund:0,comboWith:'weaponOpening',comboMultiplier:1.5,consumeCombo:false,resourceDrain:{sp:.25},breakGuard:false,executeBelow:.2,selfStatuses:[],cleanseSelf:[]});
  for (const cat of ['enemies','allies','named','npcs']) Object.assign(optional[cat] ||= {}, {equipmentLoadout:[],loot:[]});
  Object.assign(optional.events,{loot:[]});
  Object.assign(optional.goods,{defaultMaterial:'iron'});
  Object.assign(labels,{equipmentLoadout:'장착 장비',loot:'전리품',defaultMaterial:'기본 소재'});
  Object.assign(optional.goods,{equipmentLayer:2,civilianClothing:false});
  Object.assign(labels,{equipmentLayer:'착용 레이어',civilianClothing:'의상점 판매 의상',castPart:'피격 시 준비가 끊기는 신체 부위'});
  const safeKey = key => typeof key === 'string' && !['__proto__', 'prototype', 'constructor'].includes(key);
  function parse(text) {
    text = text.replace(/^\uFEFF/, '').trim();
    if (text.startsWith('"use strict";') || text.startsWith("'use strict';") || text.startsWith('const CONTENT_DATA')) {
      const match = text.match(/\bconst CONTENT_DATA\s*=\s*([\s\S]*);\s*$/);
      if (!match) throw Error('편집기에서 내보낸 content.js 파일이 아닙니다.');
      text = match[1];
    }
    return JSON.parse(text, (k, v) => {
      if (!safeKey(k)) throw Error('사용할 수 없는 키: ' + k);
      return v;
    });
  }
  function serialize(data) {
    return '"use strict";\n// 편집기에서 생성한 게임 콘텐츠. 이 파일의 JSON 부분은 content.json과 같습니다.\nconst CONTENT_DATA = ' + JSON.stringify(data, null, 2) + ';\n';
  }
  function validate(data) {
    const errors = [];
    const fail = (p, m) => errors.push(p + ': ' + m);
    if (!data || data.format !== 'eldria-content-v1' || !data.tables || !data.settings) return ['지원하지 않는 콘텐츠 형식입니다.'];
    const t = data.tables;
    for (const c of Object.keys(categories)) if (!t[c] || typeof t[c] !== 'object' || Array.isArray(t[c])) fail(c, '분류 데이터가 없습니다.');
    if (errors.length) return errors;
    const origin=data.settings.startingPossessions;if(origin){if(!Number.isSafeInteger(origin.pouchCapacity)||origin.pouchCapacity<0)fail('settings.startingPossessions.pouchCapacity','추가 용량은 0 이상의 정수여야 합니다.');for(const[id,item]of Object.entries(origin.items||{})){if(!t.goods[id]||!item||typeof item!=='object'||Array.isArray(item)||!Number.isFinite(item.cost)||item.cost<0||!Number.isSafeInteger(item.quantity)||item.quantity<1)fail('settings.startingPossessions.items.'+id,'등록된 물품, 0 이상의 비용, 1 이상의 정수 수량이 필요합니다.');}}
    const needs=data.settings.nutrition,language=data.settings.languages;
    if(needs&&(['dailyNeed','mealEnergy','promptInterval','traitDays','recoveryDays'].some(k=>!Number.isFinite(needs[k])||needs[k]<=0)||!Number.isFinite(needs.lowRatio)||!Number.isFinite(needs.highRatio)||needs.lowRatio<0||needs.lowRatio>=needs.highRatio))fail('settings.nutrition',"필요 열량 / 간격 / 일수는 양수이고 부족 기준은 과잉 기준보다 작아야 합니다.");
    if(language&&['booksRequired','talentedBooksRequired'].some(k=>!Number.isSafeInteger(language[k])||language[k]<1))fail('settings.languages','언어 학습 권수는 1 이상의 정수여야 합니다.');
    const cover=data.settings.libraryIntro?.bookCover;
    if(cover&&(![cover.copperAt,cover.silverAt,cover.goldAt].every(Number.isFinite)||cover.copperAt<=0||cover.copperAt>=cover.silverAt||cover.silverAt>=cover.goldAt||cover.goldAt>1000))fail('settings.libraryIntro.bookCover',"표지 기준은 0 < 구릿빛 < 은빛 < 금빛 <= 1000 순서로 지정하세요.");
    const ageRules=data.settings.startingAge;
    if(ageRules&&(!Number.isSafeInteger(ageRules.minimum)||ageRules.minimum<1||!Number.isSafeInteger(ageRules.freeThrough)||ageRules.freeThrough<ageRules.minimum||!Number.isSafeInteger(ageRules.yearsPerBonus)||ageRules.yearsPerBonus<1))fail('settings.startingAge','시작 나이 범위와 포인트 구간을 확인하세요.');
    const environment=data.settings.environment;
    if(environment){
      const wet=environment.wetClothes,decay=environment.foodDecay;
      if(wet&&(!Number.isFinite(wet.baseDryPerHour)||wet.baseDryPerHour<=0||wet.baseDryPerHour>1))fail('settings.environment.wetClothes','건조율은 0보다 크고 1 이하여야 합니다.');
      if(decay&&(['referenceTemperature','referenceHumidity','temperatureQ10','humidityWeight','minimumRate','maximumRate'].some(k=>!Number.isFinite(decay[k]))||decay.temperatureQ10<=0||decay.minimumRate<=0||decay.maximumRate<decay.minimumRate||decay.referenceHumidity<0||decay.referenceHumidity>100||decay.humidityWeight<0||decay.humidityWeight>1))fail('settings.environment.foodDecay','부패 속도 기준을 확인하세요.');

      if(!Number.isFinite(environment.obliquity)||environment.obliquity<0||environment.obliquity>60||!Number.isInteger(environment.defaultDailyDrugLimit)||environment.defaultDailyDrugLimit<1||!Number.isFinite(environment.toleranceLossPerExcessDose)||environment.toleranceLossPerExcessDose<0||environment.toleranceLossPerExcessDose>1||!Number.isFinite(environment.minimumDrugPotency)||environment.minimumDrugPotency<0||environment.minimumDrugPotency>1)fail('settings.environment',"기후 / 내성 기준 범위를 확인하세요.");
      for(const [id,r]of Object.entries(t.regions)){const c=r.climate;if(!c)continue;if(['latitude','elevation','meanTemperature','seasonAmplitude','diurnalRange','baselineHumidity'].some(k=>!Number.isFinite(c[k]))||Math.abs(c.latitude)>85||c.seasonAmplitude<0||c.diurnalRange<0||c.baselineHumidity<0||c.baselineHumidity>100||!Array.isArray(c.seasons)||c.seasons.length!==c.seasonCount||![1,2,4].includes(c.seasonCount)||c.seasons.some(s=>typeof s.name!=='string'||!Number.isFinite(s.temperatureOffset)))fail('regions.'+id+'.climate','지역 기후 수치와 계절 수를 확인하세요.');}
      for(const table of ['races','enemies'])for(const [id,r]of Object.entries(t[table])){const c=r.thermalComfort;if(!c)continue;if(['minTemperature','maxTemperature','minHumidity','maxHumidity','humiditySensitivity'].some(k=>!Number.isFinite(c[k]))||c.minTemperature>=c.maxTemperature||c.minHumidity<0||c.maxHumidity>100||c.minHumidity>c.maxHumidity||c.humiditySensitivity<0)fail(table+'.'+id+'.thermalComfort',"적정 온도 / 습도 범위를 확인하세요.");}
      for(const [id,m]of Object.entries(environment.materials||{}))if(['conductivity','specificHeat','coldExpansion','hotExpansion','heatRetention'].some(k=>!Number.isFinite(m[k]))||m.conductivity<0||m.specificHeat<=0)fail('settings.environment.materials.'+id,'열 특성 수치를 확인하세요.');
    }
    const tolerance=data.settings.alcoholTolerance;
    if(tolerance&&(!Number.isFinite(tolerance.degreesPerTolerance)||tolerance.degreesPerTolerance<=0))fail('settings.alcoholTolerance','주량 증가 기준은 0보다 커야 합니다.');
    const targeting=data.settings.combatTargeting;
    if(targeting&&(['baseDodge','mobilityDodge','maxStray'].some(key=>!Number.isFinite(targeting[key])||targeting[key]<0||targeting[key]>1)||!targeting.mobility||Object.values(targeting.mobility).some(n=>!Number.isFinite(n)||n<0||n>1)))fail('settings.combatTargeting','확률과 가동성은 0~1 범위여야 합니다.');
    const lore=data.settings.worldLore;
    if (lore!==undefined && (!Array.isArray(lore?.chapters) || lore.chapters.some(row=>!Array.isArray(row) || row.length!==2 || row.some(text=>typeof text!=='string')) ||
        !Array.isArray(lore.creatures) || lore.creatures.some(row=>!row || ['name','description','category','record'].some(key=>typeof row[key]!=='string')))) {
      fail('settings.worldLore','세계 기록의 장과 생물 항목을 확인하세요.');
    }
    // 시스템에서 직접 사용하는 기본 ID는 이름·내용을 바꿀 수 있지만 삭제할 수 없습니다.
    for (const id of ['camp', 'road', 'loot', 'forcedSleep', 'sleepKidnap', 'sleepTheft', 'guildHall', 'questSite', 'questProof', 'market', 'inn', 'regionDiscovery', 'routeDiscovery', 'residentMeeting']) if (!t.events[id]) fail('events', '기본 시스템 이벤트를 복원하세요: ' + id);
    for (const id of ['basic', 'guard']) if (!t.arts[id]) fail('arts', '기본 전투술을 복원하세요: ' + id);
    for (const id of ['human', 'beast', 'elf', 'dwarf', 'giant', 'undead']) if (!t.races[id]) fail('races', '캐릭터 생성의 기본 종족을 복원하세요: ' + id);
    for (const id of ['central_town', 'east_town']) if (!t.regions[id]) fail('regions', '시작 지역을 복원하세요: ' + id);
    for (const id of ['traveler', 'merchant']) if (!t.npcs[id]) fail('npcs', '기본 NPC를 복원하세요: ' + id);
    for (const id of ['stat', 'bleeding', 'poison', 'stun', 'pain', 'blind', 'silence', 'confusion', 'burning', 'fear', 'control', 'bound', 'frozen']) if (!t.battleStatuses[id]) fail('battleStatuses', '기본 전투 상태를 복원하세요: ' + id);
    for (const id of ['disease', 'curse', 'wanted', 'bounty', 'poisoned', 'blessed']) if (!t.worldStatuses[id]) fail('worldStatuses', '기본 일반 상태를 복원하세요: ' + id);
    if (!t.jobs.unemployed) fail('jobs', '기본 상태 unemployed를 복원하세요.');
    const num = v => typeof v === 'number' && Number.isFinite(v);
    const meat=data.settings.meat;
    if(meat){
      if(!t.goods[meat.baseItem]?.meatBase||!meat.species?.[meat.defaultSpecies])fail('settings.meat','기본 고기와 기본 생물을 확인하세요.');
      for(const[id,v]of Object.entries(meat.species||{}))if(!(t.enemies[id]||meat.creatures?.[id])||!num(v.priceFactor)||v.priceFactor<=0)fail('settings.meat.species.'+id,'생물과 양수 가격 계수를 확인하세요.');
      for(const[id,v]of Object.entries(meat.cuts||{}))if(!num(v.priceFactor)||v.priceFactor<=0)fail('settings.meat.cuts.'+id,'부위 가격 계수는 양수여야 합니다.');
    }
    const derivedGood = id => {
      if(typeof id!=='string')return false;
      if(ItemRules.meatItem(data,id))return true;
      let base=id.replace(/^(giant_|smallfolk_)/,'');
      for(const material of Object.keys(data.settings.crafting?.materials||{}).sort((a,b)=>b.length-a.length)){
        if(base.endsWith('_'+material)){const key=base.slice(0,-material.length-1),g=t.goods[key];if((g?.weaponType||g?.materialArmor)&&((g.materialArmor?data.settings.crafting.armorRecipes['armor_'+key]:data.settings.crafting.recipes[g.weaponType])?.materials||[]).includes(material))return true;}
      }
      return base!==id&&t.goods[base]?.kind==='equipment';
    };
    const ref = (cat, id, p) => {
      if (typeof id !== 'string' || !(Object.hasOwn(t[cat], id) || cat==='goods'&&derivedGood(id) || ['enemies', 'allies'].includes(cat) && id.startsWith('named:') && t.named[id.slice(6)])) fail(p, '없는 ' + categories[cat] + ' ID: ' + id);
    };
    for(const [id,r]of Object.entries(t.runes||{})){
      if(!Number.isInteger(r.grade)||r.grade<1||r.grade>5)fail('runes.'+id,'룬 등급은 1~5입니다.');
      for(const [k,n]of Object.entries(r.bonuses||{}))if(!['hp','sp','str','agi','wis','cha','mp','dex','def','magicPower'].includes(k)||!Number.isFinite(n))fail('runes.'+id,'룬 능력치가 잘못되었습니다.');
      for(const [k,n]of Object.entries(r.effect||{}))if(!['lifesteal','bleeding','weaken','accuracy'].includes(k)||!Number.isFinite(n)||n<0||(['lifesteal','accuracy'].includes(k)&&n>1))fail('runes.'+id,'룬 효과 값이 잘못되었습니다.');
    }
    for(const [id,g]of Object.entries(t.goods||{})){
      if(g.accessoryBonus!==undefined&&(!Number.isInteger(g.accessoryBonus)||g.accessoryBonus<0||g.accessoryBonus>27))fail('goods.'+id,'추가 착용 칸은 0~27 정수입니다.');
      if(g.colorVariants&&(!Array.isArray(g.colorVariants)||g.colorVariants.some(c=>!data.settings.clothingColors?.[c])))fail('goods.'+id,'없는 의상 색상입니다.');
      if(g.runeStone&&!t.runes?.[g.runeStone])fail('goods.'+id,'없는 룬 문양입니다.');
      if(g.rarity!==undefined&&(!Number.isFinite(g.rarity)||g.rarity<0||g.rarity>1))fail('goods.'+id,'희귀도 확률은 0~1입니다.');
      if(g.demand!==undefined&&(!Number.isFinite(g.demand)||g.demand<=0))fail('goods.'+id,'수요 배율은 양수입니다.');
      if(g.effects?.learnRuneGrade!==undefined&&(!Number.isInteger(g.effects.learnRuneGrade)||g.effects.learnRuneGrade<1||g.effects.learnRuneGrade>5))fail('goods.'+id,'각인 학습 등급은 1~5입니다.');
    }
    for(const cat of ['arts','magic'])for(const [id,skill]of Object.entries(t[cat]||{}))if(skill.castTurns!==undefined&&![0,1].includes(skill.castTurns))fail(cat+'.'+id,'시전 예고는 0 또는 1입니다.');
    const refs = (cat, ids, p) => {
      if (!Array.isArray(ids)) {
        fail(p, '배열이어야 합니다.');
        return;
      }
      ids.forEach(id => ref(cat, id, p));
    };
    const condition = (c, p) => {
      if (!c || typeof c !== 'object' || Array.isArray(c)) {
        fail(p, '조건 객체여야 합니다.');
        return;
      }
      if(c.appearance&&(!c.appearance||typeof c.appearance!=='object'||Array.isArray(c.appearance)||Object.entries(c.appearance).some(([key,values])=>!['hairStyle','hair','eyes','pupil','skin','eyeShape','animal','wing','fur','accessory'].includes(key)||!Array.isArray(values)||!values.length)))fail(p+'.appearance','외형 조건은 항목별 값 배열입니다.');
      for(const key of ['eventFlagsAll','eventFlagsLocal','eventFlagsNone','usableParts','missingParts'])if(c[key]&&(!Array.isArray(c[key])||c[key].some(v=>typeof v!=='string'||!v.length)))fail(p+'.'+key,'문자열 배열이어야 합니다.');
      if(c.ecologyKnowledge!==undefined&&typeof c.ecologyKnowledge!=='boolean')fail(p+'.ecologyKnowledge','생태학 지식 여부는 참/거짓입니다.');
      for(const [key,v]of Object.entries(c.current||{}))if(!['hp','sp','mp','sanity'].includes(key)||!v||typeof v!=='object'||Object.values(v).some(n=>!num(n))||v.min!==undefined&&v.max!==undefined&&v.min>v.max)fail(p+'.current','현재 자원 범위를 확인하세요.');
      if (c.social && (!Array.isArray(c.social) || c.social.some(id => !['commoner', 'outlaw', 'baron', 'viscount', 'count', 'marquis', 'duke', 'royal','unknown','title_baron','title_viscount','title_count','title_marquis','title_duke','monarch'].includes(id)))) fail(p + '.social', '상세 신분을 선택하세요.');
      if (c.abilities && (!Array.isArray(c.abilities) || c.abilities.some(id => typeof id !== 'string'))) fail(p, '재능 조건은 ID 배열입니다.');
      for (const key of Object.keys(c)) if (!(key in conditionFields)) fail(p + '.' + key, '지원하지 않는 조건입니다.');
      for (const [key, v] of Object.entries({
        ...c.stats,
        ...Object.fromEntries(['gold', 'power', 'height', 'fame', 'up', 'fatigue', 'eventCount','age'].filter(k => c[k] !== undefined).map(k => [k, c[k]]))
      })) {
        if (!v || typeof v !== 'object' || Array.isArray(v) || Object.values(v).some(n => !num(n)) || v.min !== undefined && v.max !== undefined && v.min > v.max) fail(p + '.' + key, '범위는 {min: 숫자, max: 숫자} 형태입니다.');
      }
      if (c.hasCongenital !== undefined && typeof c.hasCongenital !== 'boolean') fail(p, 'hasCongenital은 참/거짓입니다.');
      const bodyIds = ['leftArm', 'rightArm', 'leftHand', 'rightHand', 'leftLeg', 'rightLeg', 'leftFoot', 'rightFoot', 'tail', 'chest','groin','waist','leftShoulder','rightShoulder'];
      if (c.congenitalRestorable && (!Array.isArray(c.congenitalRestorable) || c.congenitalRestorable.some(id => !bodyIds.includes(id)))) fail(p, '특별 치료 부위를 확인하세요.');
      for (const key of ['namedJoined', 'namedNotJoined', 'namedDead', 'namedAlive']) if (c[key]) refs('named', c[key], p + '.' + key);
      for (const key of ['statesAll', 'statesNone']) for (const id of c[key] || []) if (!t.battleStatuses[id] && !t.worldStatuses[id]) fail(p + '.' + key, '없는 상태 ID: ' + id);
      for (const [key, cat] of Object.entries({
        jobs: 'jobs',
        backgrounds: 'backgrounds',
        races: 'races',
        regions: 'regions',
        continents: 'continents',
        traits: 'traits',
        magic: 'magic',
        arts: 'arts',
        activeMagic: 'magic',
        activeArts: 'arts'
      })) if (c[key]) refs(cat, c[key], p + '.' + key);
      for (const [key, cat] of [['goods', 'goods'], ['important', 'important']]) for (const [id, n] of Object.entries(c[key] || {})) {
        ref(cat, id, p + '.' + key);
        if (!num(n) || n < 0) fail(p + '.' + key, '최소 수량은 0 이상입니다.');
      }
    };
    const exclusions = (groups, p) => {
      if (groups === undefined) return;
      for (const [i, c] of (Array.isArray(groups) ? groups : [groups]).entries()) condition(c, p + '.' + i);
    };
    if (data.settings.foreignResidentChance !== undefined && (!num(data.settings.foreignResidentChance) || data.settings.foreignResidentChance < 0 || data.settings.foreignResidentChance > 1)) fail('설정', '외지 종족 확률은0~1입니다.');
    for (const key of ['hairStyles', 'pupils']) {
      const values = data.settings.appearanceOptions?.[key];
      if (values !== undefined && (!Array.isArray(values) || !values.length || values.some(v => typeof v !== 'string' || !v.trim()) || new Set(values).size !== values.length)) fail('설정.appearanceOptions.' + key, '외형은 중복 없는 문자열 목록이어야 합니다.');
    }
    ref('events', data.settings.startEvent, '설정.startEvent');
    for (const [race, region] of Object.entries(data.settings.raceStartRegions || {})) {
      ref('races', race, '설정.raceStartRegions');
      ref('regions', region, '설정.raceStartRegions');
    }
    if (data.settings.raceStartPriority) refs('races', data.settings.raceStartPriority, '설정.raceStartPriority');
    if (!num(data.settings.enemyPointPowerFactor) || data.settings.enemyPointPowerFactor < 0) fail('설정', '포인트 배율은 0 이상입니다.');
    for(const [id,e]of Object.entries(t.enemies)){if(e.bodyPlan&&!['humanoid','bird','fish','cephalopod','whale','crustacean','merfolk','amorphous','quadruped','serpentine','insect','arachnid','bivalve','mimicForm','wingedBeast','phoenix','longlegBrowser','seaweedJelly','apricus','burrowBear'].includes(e.bodyPlan))fail('enemies.'+id,'알 수 없는 신체 구조입니다.');if(e.limbCount!==undefined&&(!Number.isInteger(e.limbCount)||e.limbCount<1||e.limbCount>32))fail('enemies.'+id,'다리 수는 1~32 사이의 정수입니다.');if(e.bodySize&&!['small','medium','large','huge'].includes(e.bodySize))fail('enemies.'+id,"소형 / 중형 / 대형 / 초대형 중 선택하세요.");}
    for(const section of Object.values(data.editorFolders||{})){const fs=section.folders||{};for(const [id,f]of Object.entries(fs)){let cur=id;const seen=new Set();while(cur){if(seen.has(cur)){fail('폴더.'+id,'폴더가 순환합니다.');break;}seen.add(cur);if(!fs[cur]){fail('폴더.'+id,'없는 상위 폴더입니다.');break;}cur=fs[cur].parent;}}}
    for (const [cat, entries] of Object.entries(t)) for (const [id, e] of Object.entries(entries)) {
      const p = cat + '.' + id;
      if (!safeKey(id) || !e || typeof e !== 'object' || Array.isArray(e)) {
        fail(p, 'ID 또는 항목이 잘못되었습니다.');
        continue;
      }
      if (!(e.name || e.title)) fail(p, '이름 또는 제목이 필요합니다.');
      if(cat==='goods'&&e.baseWeapon){ref('goods',e.baseWeapon,p+'.baseWeapon');if(!data.settings.crafting.materials[e.material])fail(p,'없는 소재입니다.');continue;}
      if (e.baseItem) ref('goods', e.baseItem, p + '.baseItem');
      if (e.equipped) refs('goods', e.equipped, p + '.equipped');
      if (e.physicalResistance !== undefined && (!num(e.physicalResistance) || e.physicalResistance < 0)) fail(p, '물리 피해 배율은0 이상입니다.');
      if (e.race && !t.races[e.race] && !Object.values(t.races).some(r => r.name === e.race)) fail(p, 'NPC 종족 ID를 확인하세요.');
      if (e.applyRaceStats !== undefined && typeof e.applyRaceStats !== 'boolean') fail(p, '종족 보너스 합산은 참/거짓입니다.');
      if (e.states) for (const state of e.states) if (!t.worldStatuses[state]) fail(p + '.states', '없는 일반 상태 ID: ' + state);
      if (e.knownMagic) refs('magic', e.knownMagic, p + '.knownMagic');
      if (e.knownArts) refs('arts', e.knownArts, p + '.knownArts');
      if (e.inventory) for (const [id, n] of Object.entries(e.inventory)) {
        ref('goods', id, p + '.inventory');
        if (!Number.isInteger(n) || n < 0) fail(p + '.inventory', '수량은 0 이상의 정수입니다.');
      }
      if (e.arts) refs('arts', e.arts, p + '.arts');
      if (e.magic) refs('magic', e.magic, p + '.magic');
      if (e.traits) refs('traits', e.traits, p + '.traits');
      const checkEffects = effects => {
        if (!effects) return;
        if (effects.foundGoods) {
          if (!Array.isArray(effects.foundGoods)) fail(p + '.effects.foundGoods', '발견 물품은 목록으로 지정하세요.');
          else for (const spec of effects.foundGoods) for (const message of ItemRules.errors(data, spec, {table:true})) fail(p + '.effects.foundGoods', message);
        }
        for (const [id, stacks] of Object.entries(effects.nextBattleStatuses || {})) {
          ref('battleStatuses', id, p + '.effects.nextBattleStatuses');
          if (!Number.isInteger(stacks) || stacks < 1) fail(p, '상태 스택은 양의 정수입니다.');
        }
        for (const [part, damage] of Object.entries(effects.partDamage || {})) {
          if (!['head','neck','chest','torso','waist','groin','leftShoulder','rightShoulder','leftArm','rightArm','leftHand','rightHand','leftLeg','rightLeg','leftFoot','rightFoot','tail'].includes(part) || !num(damage) || damage < 0) fail(p + '.effects.partDamage', '부위와 0 이상의 피해량을 입력하세요.');
        }
        if (effects.cureCongenital && (!Array.isArray(effects.cureCongenital) || effects.cureCongenital.some(id => !['leftArm', 'rightArm', 'leftHand', 'rightHand', 'leftLeg', 'rightLeg', 'leftFoot', 'rightFoot', 'tail', 'chest','groin','waist','leftShoulder','rightShoulder'].includes(id)))) fail(p, '선천 결손 치료 부위를 확인하세요.');
        for (const key of ['learnMagic', 'learnArts']) if (effects[key]) refs(key === 'learnMagic' ? 'magic' : 'arts', effects[key], p + '.effects.' + key);
        if (effects.joinNamed) ref('named', effects.joinNamed, p + '.effects.joinNamed');
        if (effects.resurrectNamed) refs('named', effects.resurrectNamed, p + '.effects.resurrectNamed');
        if (effects.ally) ref('allies', effects.ally, p + '.effects.ally');
        for (const key of ['goods', 'important']) for (const id of Object.keys(effects[key] || {})) ref(key === 'goods' ? 'goods' : 'important', id, p + '.effects.' + key);
      };
      if (e.lifesteal !== undefined && (!num(e.lifesteal) || e.lifesteal < 0 || e.lifesteal > 1)) fail(p+'.lifesteal','흡혈 비율은 0~1입니다.');
      checkEffects(e.effects);
      for (const c of [...(e.choices||[]),...(e.victoryChoices||[])]) {
        checkEffects(c.effects);
        for (const o of c.outcomes || []) checkEffects(o.effects);
      }
      if (e.area && !['single', 'all', 'row'].includes(e.area)) fail(p, '범위는 single/all/row입니다.');
      if (e.attackRange && !['melee', 'ranged', 'weapon'].includes(e.attackRange)) fail(p, '공격 가능 열은 melee/ranged/weapon입니다.');
      if (['battleStatuses', 'worldStatuses'].includes(cat)) {
        if (!num(e.maxStacks) || e.maxStacks < 1 || typeof e.stackable !== 'boolean') fail(p, "최대 스택 / 중첩 여부를 확인하세요.");
        const allowed = ['statModifiers', 'statMultipliers', 'damagePerTurn', 'damagePerPeriod', 'damagePart', 'resourcePerTurn', 'resourcePerPeriod', 'statPerPeriod', 'randomStatLoss', 'skipAction', 'apGainMultiplier', 'blockArts', 'blockMagic', 'disableDodge', 'apGainAdd', 'apGainPercent', 'apMaxAdd', 'apMaxMultiplier', 'apPerTurn', 'apPercentPerTurn', 'resourcePercentPerTurn', 'resourcePercentPerPeriod', 'resourceMultipliersPerTurn', 'resourceMultipliersPerPeriod', 'damagePercentPerTurn', 'damagePercentPerPeriod', 'statPerTurn', 'statPercentPerTurn', 'statPercentPerPeriod', 'statMultipliersPerTurn', 'statMultipliersPerPeriod'];
        for (const key of Object.keys(e.effects || {})) if (!allowed.includes(key)) fail(p + '.effects.' + key, '지원하지 않는 상태 효과입니다.');
        const reserved = ['stat', 'bleeding', 'poison', 'stun', 'pain', 'blind', 'silence', 'confusion', 'burning', 'fear', 'control', 'bound', 'frozen', 'disease', 'curse', 'wanted', 'bounty', 'poisoned', 'blessed'];
        if (!!e.builtin !== reserved.includes(id)) fail(p, '기본 고유 효과 표시는 변경할 수 없습니다. 새 상태는 builtin:false를 사용하세요.');
        for (const key of ['duration', 'stackDecay', 'periodHours']) if (e[key] !== undefined && (!num(e[key]) || e[key] < 0)) fail(p + '.' + key, '0 이상의 숫자가 필요합니다.');
        const ef = e.effects || {};
        for (const key of ['skipAction', 'blockArts', 'blockMagic', 'disableDodge']) if (ef[key] !== undefined && typeof ef[key] !== 'boolean') fail(p + '.effects.' + key, '체크박스 또는 true/false를 사용하세요.');
        for (const key of ['damagePerTurn', 'damagePerPeriod', 'randomStatLoss', 'apGainMultiplier']) if (ef[key] !== undefined && (!num(ef[key]) || ef[key] < 0)) fail(p + '.effects.' + key, '0 이상의 숫자가 필요합니다.');
        for (const key of ['statModifiers', 'statMultipliers', 'resourcePerTurn', 'resourcePerPeriod', 'statPerPeriod', 'statPerTurn', 'statPercentPerTurn', 'statPercentPerPeriod', 'statMultipliersPerTurn', 'statMultipliersPerPeriod', 'resourcePercentPerTurn', 'resourcePercentPerPeriod', 'resourceMultipliersPerTurn', 'resourceMultipliersPerPeriod']) for (const [stat, n] of Object.entries(ef[key] || {})) if (!num(n) || key === 'statMultipliers' && n < 0) fail(p + '.effects.' + key + '.' + stat, '숫자가 필요합니다.');
        if (cat === 'battleStatuses' && !num(e.duration)) fail(p, '기본 지속 턴이 필요합니다.');
        if (cat === 'worldStatuses' && Object.hasOwn(t.battleStatuses, id) || cat === 'battleStatuses' && Object.hasOwn(t.worldStatuses, id)) fail(p, "전투 / 일반 상태의 ID는 중복할 수 없습니다.");
      }
      if (e.resist) for (const [element, n] of Object.entries(e.resist)) if (!['none', 'water', 'fire', 'wind', 'earth', 'light', 'dark'].includes(element) || !num(n) || n < 0) fail(p + '.resist', '속성 ID와 0 이상의 배율을 사용하세요.');
      if (cat === 'races') {
        if (e.elementAffinity && !['water', 'fire', 'wind', 'earth', 'light', 'dark'].includes(e.elementAffinity)) fail(p + '.elementAffinity', '속성 친화를 선택하세요.');
        if (!num(e.life) || e.life <= 18 || !num(e.min) || !num(e.max) || e.min <= 0 || e.max < e.min || !num(e.cost)) fail(p, "수명 / 키 범위 / 비용을 확인하세요.");
        const base = {
          hp: 100,
          sp: 100,
          str: 5,
          agi: 5,
          wis: 5,
          cha: 5,
          mp: 50,
          dex: 5,
          def: 2
        };
        for (const [stat, n] of Object.entries(e.stats || {})) if (!num(n) || stat in base && base[stat] + n <= 0) fail(p + '.stats', '종족 보너스는 숫자이며 생존 스탯을0 이하로 만들 수 없습니다.');
        if (e.startRegion) ref('regions', e.startRegion, p + '.startRegion');
        if (e.racialArts) refs('arts', e.racialArts, p + '.racialArts');
        if (e.homeContinents) refs('continents', e.homeContinents, p + '.homeContinents');
        if (e.abilities && (!Array.isArray(e.abilities) || e.abilities.some(id => typeof id !== 'string'))) fail(p, '재능은 ID 배열입니다.');
        for (const [id, n] of Object.entries(e.statusResistance || {})) if (!t.battleStatuses[id] && !t.worldStatuses[id] || !num(n) || n < 0) fail(p + '.statusResistance', "상태 ID / 확률 배율을 확인하세요.");
        for (const id of e.flags?.immuneStatuses || []) if (!t.battleStatuses[id] && !t.worldStatuses[id]) fail(p + '.flags', '면역 상태 ID를 확인하세요.');
        if (!['normal', 'subspecies', 'hybrid'].includes(e.raceType)) fail(p, '종족 타입을 선택하세요.');
        if (e.raceType === 'subspecies') {
          ref('races', e.parentRace, p + '.parentRace');
          if (e.parentRace === id || t.races[e.parentRace]?.raceType === 'subspecies') fail(p, '아종의 부모는 일반 종족 또는 혼혈이어야 합니다.');
        }
        if (e.raceType === 'hybrid') {
          refs('races', e.ingredients || [], p + '.ingredients');
          if (!Number.isInteger(e.mixCount) || e.mixCount < 2 || e.ingredients?.length !== e.mixCount || new Set(e.ingredients).size !== e.mixCount || e.ingredients.includes(id)) fail(p, '혼합 수와 중복 없는 재료 종족 목록을 맞추세요.');
        }
      }
      for (const key of ['equipmentLoadout','possessions','loot']) if (e[key] !== undefined) {
        if (!Array.isArray(e[key])) { fail(p+'.'+key,'목록 형식이어야 합니다.'); continue; }
        e[key].forEach((spec,i)=>ItemRules.errors(data,spec,{equipment:key==='equipmentLoadout',table:key!=='equipmentLoadout'}).forEach(message=>fail(p+'.'+key+'['+i+']',message)));
      }
      if(cat==='events'&&e.loot?.length&&!(e.enemy||e.enemies?.length||e.enemyGroups?.length))fail(p+'.loot','승리 전리품에는 전투할 적이 필요합니다.');
      if (cat==='goods' && e.defaultMaterial && !ItemRules.materials(data,id).includes(e.defaultMaterial)) fail(p+'.defaultMaterial','이 장비에 사용할 수 없는 기본 소재입니다.');
      if (cat === 'quests' && e.proofItem) {
        ref('important', e.proofItem, p + '.proofItem');
        if (!Number.isInteger(e.proofCount) || e.proofCount < 1) fail(p, '증표 수량은 1 이상입니다.');
      }
      if (cat === 'regions') for (const [other, cost] of Object.entries(e.neighbors || {})) {
        ref('regions', other, p + '.neighbors');
        if (!Number.isInteger(cost) || cost < 0) fail(p, '이동 이벤트 수는 0 이상의 정수입니다.');
      }
      if (cat === 'goals' || cat === 'sideGoals') condition(e.conditions || {}, p + '.conditions');
      if (cat === 'events') {
        if (!Array.isArray(e.choices)) {
          fail(p, '선택지 배열이 필요합니다.');
          continue;
        }
        if (e.conditions) condition(e.conditions, p + '.conditions');
        exclusions(e.excludeConditions, p + '.excludeConditions');
        if (e.enemy) ref('enemies', e.enemy, p + '.enemy');
        if (e.enemies) refs('enemies', e.enemies, p + '.enemies');
        if (e.enemy && e.enemies) fail(p, 'enemy와 enemies 중 하나만 사용하세요.');
        for(const group of e.enemyGroups||[]){ref('enemies',group.id,p+'.enemyGroups');const counts=Array.isArray(group.count)?group.count:[group.count,group.count];if(counts.length!==2||counts.some(n=>!Number.isInteger(n)||n<1)||counts[0]>counts[1])fail(p,'혼합 적 인원은 최소 1 이상의 올바른 범위입니다.');}
        if (e.enemyCount && (!Array.isArray(e.enemyCount) || e.enemyCount.length !== 2 || !e.enemyCount.every(n => Number.isInteger(n) && n >= 1) || e.enemyCount[0] > e.enemyCount[1])) fail(p, '적 인원은 [최소 1 이상, 최대]입니다.');
        if (e.powerMultiplier !== undefined && (!num(e.powerMultiplier) || e.powerMultiplier < 0)) fail(p, '전투 포인트 배율은 0 이상입니다.');
        if (e.chance !== undefined && (!num(e.chance) || e.chance < 0 || e.chance > 1)) fail(p, '후보 확률은 0~1입니다.');
        if (!num(e.weight) || e.weight < 0) fail(p, '가중치는 0 이상입니다.');
        if (e.shop) ref('shops', e.shop, p + '.shop');
        if (e.enemyPool) refs('enemies', e.enemyPool, p + '.enemyPool');
        if(e.approaches&&(!Array.isArray(e.approaches)||new Set(e.approaches.map(c=>c.id)).size!==e.approaches.length||e.approaches.some(c=>typeof c.id!=='string'||!c.id.length||c.id.length>100)))fail(p+'.approaches','조건별 선택지 ID는 비어 있지 않은 고유 문자열이어야 합니다.');
        for (const [i, c] of [...e.choices,...(e.victoryChoices||[]),...(e.approaches||[])].entries()) {
          if (c.effects?.joinNamed) ref('named', c.effects.joinNamed, p + '.effects.joinNamed');
          for (const id of c.effects?.resurrectNamed || []) ref('named', id, p + '.effects.resurrectNamed');
          for (const outcome of c.outcomes || []) {
            if (outcome.conditions) condition(outcome.conditions, p + '.outcomes');
            exclusions(outcome.anyConditions, p + '.outcomes.anyConditions');
            exclusions(outcome.excludeConditions, p + '.outcomes');
            if (outcome.nextEvent) ref('events', outcome.nextEvent, p + '.outcomes.nextEvent');
            if (outcome.effects?.joinNamed) ref('named', outcome.effects.joinNamed, p + '.outcomes.joinNamed');
            if (!num(outcome.weight) || outcome.weight < 0) fail(p, '결과 가중치는 0 이상입니다.');
          }
          if(c.effects?.eventFlags&&(!Array.isArray(c.effects.eventFlags)||c.effects.eventFlags.some(id=>typeof id!=='string'||!id.length||id.length>120)))fail(p+'.effects.eventFlags','후속 단서 ID 배열을 확인하세요.');
          if (!c.text) fail(p + '.choices.' + i, '선택지 문장이 필요합니다.');
          if (c.conditions) condition(c.conditions, p + '.choices.' + i);
          exclusions(c.anyConditions, p + '.choices.' + i + '.anyConditions');
          exclusions(c.excludeConditions, p + '.choices.' + i + '.excludeConditions');
          if (c.nextEvent) ref('events', c.nextEvent, p + '.choices.' + i);
          for (const key of ['addStates', 'removeStates']) for (const id of c.effects?.[key] || []) if (!t.worldStatuses[id] && !t.battleStatuses[id]) fail(p + '.effects.' + key, '없는 상태 ID: ' + id);
          if (c.effects?.ally) ref('allies', c.effects.ally, p + '.effects.ally');
          for (const [key, cat] of [['goods', 'goods'], ['important', 'important']]) for (const id of Object.keys(c.effects?.[key] || {})) ref(cat, id, p + '.effects.' + key);
        }
      }
      if (['events', 'quests'].includes(cat)) for (const k of ['timeHours', 'fatigue']) if (e[k] !== undefined && (!num(e[k]) || e[k] < 0)) fail(p + '.' + k, '0 이상의 수여야 합니다.');
      if (['enemies', 'allies', 'named'].includes(cat)) {
        if (cat === 'enemies' && (!num(e.points) || e.points < 0)) fail(p, '몹 포인트는 0 이상입니다.');
        for (const key of ['hp', 'sp', 'str', 'agi', 'wis', 'cha', 'mp', 'dex', 'def', 'up', 'magicPower', 'sanity']) {
          if (['magicPower','sanity'].includes(key) && e.stats?.[key]===undefined) continue;
          const v = e.stats?.[key];
          const vs = Array.isArray(v) ? v : [v];
          if (vs.some(n => !num(n)) || Array.isArray(v) && (v.length !== 2 || v[0] > v[1])) fail(p + '.stats.' + key, '숫자 또는 [최소, 최대]가 필요합니다.');
        }
      }
      if(cat==='jobs'){for(const id of [...(e.requires||[]),...(e.excludes||[])])ref('jobs',id,p+'.requires');for(const [key,n]of Object.entries(e.minStats||{}))if(!num(n)||n<0)fail(p+'.minStats','영구 능력치는 0 이상의 수치입니다.');}
      if (e.castPart && !['head','neck','chest','torso','waist','groin','leftShoulder','rightShoulder','leftArm','rightArm','leftHand','rightHand','leftLeg','rightLeg','leftFoot','rightFoot','tail'].includes(e.castPart)) fail(p+'.castPart','시전 준비 부위를 선택하세요.');
      if (cat === 'goods') {
        for(const [key,n] of Object.entries(e.minStats||{})) if(!['hp','sp','mp','str','agi','wis','cha','dex','def','magicPower'].includes(key)||!num(n)||n<0) fail(p+'.minStats','최소 능력치를 확인하세요.');
        for(const key of ['blockRate','parryRate','armorIgnore']) if(e[key]!==undefined && (!num(e[key])||e[key]<0||e[key]>1))fail(p+'.'+key,'0~1 비율을 입력하세요.');
        for(const id of e.automaticArts||[]) ref('arts',id,p+'.automaticArts');
        for(const st of e.innateStatuses||[]) ref('battleStatuses',st.id,p+'.innateStatuses');

        if (![1, 2, 3, 4, 5].includes(e.grade) || !Number.isInteger(e.price*2) || e.price < 0) fail(p, '등급은 1~5, 가격은 0 이상의 0.5동화 단위입니다.');
        if (!['item', 'equipment'].includes(e.kind)) fail(p, 'kind는 item 또는 equipment입니다.');
        if (e.kind === 'equipment' && (!e.slots?.length || e.slots.some(s => !['legs', 'torso', 'gloves', 'hat', 'shoes', 'leftHand', 'rightHand', 'accessory1', 'accessory2', 'accessory3', 'accessory4', 'accessory5', 'prostheticleftArm', 'prostheticrightArm', 'prostheticleftLeg', 'prostheticrightLeg','socks','leftSock','rightSock','legInner','leftLegInner','rightLegInner','targeMount','arms','shoulders','waist','neck','chest','groin','leftArmWear','rightArmWear','leftGlove','rightGlove','leftLegWear','rightLegWear','leftShoe','rightShoe','leftShoulder','rightShoulder'].includes(s)))) fail(p, '장비 슬롯을 지정하세요.');
      }
      if (['magic', 'arts'].includes(cat)) {
        for(const [key,n] of Object.entries(e.minStats||{})) if(!['hp','sp','mp','str','agi','wis','cha','dex','def','magicPower'].includes(key)||!num(n)||n<0) fail(p+'.minStats','최소 능력치를 확인하세요.');
        if(e.requiredNamed) ref('named',e.requiredNamed,p+'.requiredNamed');
        if(e.requiredWeaponType && e.requiredWeaponType!=='unarmed' && !Object.values(t.goods).some(g=>g.weaponType===e.requiredWeaponType))fail(p+'.requiredWeaponType','없는 무기 종류입니다.');
        for(const [key,n] of Object.entries(e.guardProfile||{})) if(!num(n)||n<0||(['block','parry'].includes(key)&&n>1))fail(p+'.guardProfile',"방어 / 패링 비율은 0~1, 반격은 0 이상입니다.");

        for (const status of e.statuses || []) if (!t.battleStatuses[status.id]) fail(p + '.statuses', '없는 전투 상태 ID: ' + status.id);
        if (!Array.isArray(e.statuses) || !num(e.hits) || e.hits < 1 || !num(e.cost) || e.cost < 0 || !num(e.complexity) || e.complexity < 0) fail(p, "공격 횟수 / 비용 / 복잡도 / 상태 배열을 확인하세요.");
        if ((cat === 'magic' || e.element) && !['none', 'water', 'fire', 'wind', 'earth', 'light', 'dark'].includes(e.element)) fail(p, '기술 속성을 확인하세요.');
      }
      if (cat === 'regions') {
        const known = value => !!t.races[value] || Object.values(t.races).some(r => r.name === value);
        for (const value of e.residents || []) if (!known(value)) fail(p + '.residents', '주민 종족 ID 또는 이름을 확인하세요.');
        for (const [value, n] of Object.entries(e.residentWeights || {})) if (!known(value) || !num(n) || n <= 0) fail(p + '.residentWeights', '주민 비중은 종족 ID별 양수입니다.');
        if ((e.residents || []).length && e.residentWeights && !e.residents.some(id => (e.residentWeights[id] ?? 1) > 0)) fail(p, '주민 비중을 한 개 이상 남기세요.');
        ref('continents', e.continent, p + '.continent');
        if (!Object.values(e.areas || {}).some(a => a.kind === 'gate')) fail(p, '입구(gate)가 필요합니다.');
        for (const [a, v] of Object.entries(e.areas || {})) {
          if (!Number.isInteger(v.position) || v.position < 0) fail(p + '.areas.' + a, '이동 위치는 0 이상 정수입니다.');
          if (v.kind === 'shop') ref('shops', v.shopId, p + '.areas.' + a);
          if (v.event) ref('events', v.event, p + '.areas.' + a);
        }
      }
      if (cat === 'shops') for (const tier of e.stockTiers || []) {
        for(const k of ['maxStock','buybackLimit'])if(tier[k]!==undefined&&(!Number.isInteger(tier[k])||tier[k]<0))fail(p+'.'+k,'0 이상의 정수로 입력하세요.');
        for (const o of tier.offers || []) {
          ItemRules.errors(data,o,{table:true}).forEach(message=>fail(p+'.offers',message));
        }
        refs('goods', tier.offers ? tier.offers.map(o => o.id) : tier.stock || [], p + '.stockTiers');
        if (!num(tier.cash) || tier.cash < 0) fail(p, '상점 소지금을 확인하세요.');
      }
      if (cat === 'quests') {
        if (e.enemies) refs('enemies', e.enemies, p);
        if (e.region) ref('regions', e.region, p);
        if (!Number.isInteger(e.travelEvents) || e.travelEvents < 0 || ![1, 2, 3, 4, 5].includes(e.rank)) fail(p, "의뢰 등급 / 이동 횟수를 확인하세요.");
      }
      if (cat === 'backgrounds') {
        if (!Number.isFinite(e.cost) || !Number.isInteger(e.gold) || e.gold < 0) fail(p, '비용과 시작 동화를 확인하세요.');
        if (!['commoner', 'outlaw', 'baron', 'viscount', 'count', 'marquis', 'duke', 'royal','unknown','title_baron','title_viscount','title_count','title_marquis','title_duke','monarch'].includes(e.social)) fail(p, '출신 신분을 선택하세요.');
        if (e.requires) ref('backgrounds', e.requires, p + '.requires');
        const seen = new Set([id]);
        let next = e.requires;
        while (next && t.backgrounds[next]) {
          if (seen.has(next)) {
            fail(p, '선행 배경이 순환합니다.');
            break;
          }
          seen.add(next);
          next = t.backgrounds[next].requires;
        }
      }
      if (cat === 'traits') {
        for (const id of e.flags?.immuneStatuses || []) if (!t.battleStatuses[id] && !t.worldStatuses[id]) fail(p + '.flags', '없는 면역 상태 ID: ' + id);
        refs('traits', e.requires || [], p + '.requires');
        refs('traits', e.excludes || [], p + '.excludes');
      }
    }
    const jobCycle=(id,path=[])=>{if(path.includes(id)){fail('jobs.'+id,'선행 직업 순환이 있습니다.');return;}for(const prior of t.jobs[id]?.requires||[])jobCycle(prior,[...path,id]);};
    for(const id of Object.keys(t.jobs))jobCycle(id);
    if(data.settings.shopTrade){
      const config=data.settings.shopTrade,vocabulary=config.tags;
      if(!Number.isInteger(config.extraStockCount)||config.extraStockCount<0||config.extraStockCount>20||!Number.isFinite(config.extraStockChance)||config.extraStockChance<0||config.extraStockChance>1)fail('settings.shopTrade','추가 재고 수량과 확률을 확인하세요.');
      if(!Array.isArray(vocabulary)||new Set(vocabulary).size!==vocabulary.length)fail('settings.shopTrade.tags','중복 없는 태그 목록이 필요합니다.');
      else {
       const check=(list,p,wild=false)=>{if(!Array.isArray(list)||new Set(list).size!==list.length||list.some(tag=>!vocabulary.includes(tag)&&!(tag==='우쿠스'&&vocabulary.includes('소노'))&&!(wild&&tag==='*')))fail(p,'등록된 태그를 중복 없이 지정하세요.');};
       for(const[id,g]of Object.entries(t.goods)){check(g.shopTags,'goods.'+id+'.shopTags');if(!g.shopTags?.length)fail('goods.'+id+'.shopTags','판매 분류를 하나 이상 지정하세요.');}
       for(const[id,shop]of Object.entries(t.shops)){check(shop.sellTags,'shops.'+id+'.sellTags',true);check(shop.buyTags,'shops.'+id+'.buyTags',true);}
      }
    }
    return errors;
  }

  // ID와 열거형은 이름이 붙은 선택 목록을 제공하지만 입력값 자체도 유지합니다.
  function options(data, category, path) {
    const key = path.at(-1),
      parent = path.at(-2),
      field = typeof key === 'number' ? parent : key;
    const entries = cat => Object.entries(data.tables[cat] || {}).map(([id, v]) => [id, (v.name || v.title || id) + " / " + id]);
    const enums = {
      cookingRegion:[['west','서대륙'],['central','중앙대륙'],['east','동대륙']],
      toolMaterials:Object.entries(data.settings.chef?.materials||{}).map(([id,v])=>[id,v.name]),
      shopTags:(data.settings.shopTrade?.tags||[]).map(t=>[t,t]),
      sellTags:[['*','모든 종류'],...(data.settings.shopTrade?.tags||[]).map(t=>[t,t])],
      buyTags:[['*','모든 종류'],...(data.settings.shopTrade?.tags||[]).map(t=>[t,t])],
      foodTags:[['plant',"채소 / 곡물"],['meat','고기'],['fish','해산물'],['spice','향신료'],['spicy','매운맛'],['alcohol','술'],['luxury','호화로움'],['filling','든든함']],
      attackRange: [['melee', '전열 공격'], ['ranged', "전열 / 후열 공격"], ['weapon', '무기 기준']],
      element: [['water', '물'], ['fire', '불'], ['wind', '바람'], ['earth', '땅'], ['light', '빛'], ['dark', '어둠']],
      position: [['front', '전열'], ['back', '후열']],
      action: [['attack', '공격'], ['guard', '방어'], ['buff', '강화'], ['loadPowder','화약 투입'], ['loadBullet','탄환 투입']],
      target: [['enemy', '적'], ['self', '자신'], ['ally','아군']],
      grade: [1, 2, 3, 4, 5].map(n => [n, n + '급']),
      rank: [1, 2, 3, 4, 5].map(n => [n, n + '급']),
      conditionMode: [['require', '조건 충족 시'], ['forbid', '조건 미충족 시'], ['always', '항상']],
      recovery: [['rest', '휴식'], ['sleep', '수면']],
      social: [['unknown','신분 불명'],['title_baron','남작'],['title_viscount','자작'],['title_count','백작'],['title_marquis','후작'],['title_duke','공작'],['monarch','왕(여왕)'],['commoner', '평민'], ['outlaw', '무법자'], ['baron', '남작가 자식'], ['viscount', '자작가 자식'], ['count', '백작가 자식'], ['marquis', '후작가 자식'], ['duke', '공작가 자식'], ['royal', '왕가 자식']],
      periods: ['새벽', '아침', '점심', '저녁', '밤'].map(v => [v, v])
    };
    if (field === 'elementAffinity') return [['water', '물'], ['fire', '불'], ['wind', '바람'], ['earth', '땅'], ['light', '빛'], ['dark', '어둠']];
    if (['hairStyle', 'hairStyles', 'pupil', 'pupils'].includes(field)) {
      const key = ['hairStyle', 'hairStyles'].includes(field) ? 'hairStyles' : 'pupils';
      return (data.settings.appearanceOptions?.[key] || []).map(value => [value, value]);
    }
    if (field === 'equipmentLayer') return [[1,"레이어 1 / 속옷 / 얇은 옷"],[2,"레이어 2 / 겉옷 / 방어구"]];
    if (['abilities', 'requiredAbility'].includes(field)) {
      const names = {
        fly: '비행',
        phase: '위상 통과',
        swim: '수영',
        keenSenses: '예민한 감각',
        nightVision: '야간 시야',
        aquaticSenses: '수중 감각',
        coldBlooded: '변온성',
        venom: '선천적 독'
      };
      return [...new Set([...Object.keys(names), ...Object.values(data.tables.races).flatMap(r => r.abilities || [])])].map(id => [id, (names[id] || id) + " / " + id]);
    }
    if (field === 'racialArts') return entries('arts');
    if (field === 'startRegion') return entries('regions');
    if (field === 'baseItem') return entries('goods').filter(([id]) => data.tables.goods[id].kind === 'equipment');
    if (field === 'homeContinents') return entries('continents');
    if (field === 'raceType') return [['normal', '일반 종족'], ['subspecies', '아종'], ['hybrid', '혼혈']];
    if (field === 'area') return [['single', '단일'], ['all', '전체'], ['row', '동일 전열']];
    if (field === 'shopGrade') return [1, 2, 3, 4, 5].map(n => [n, n + '급']);
    if (['joinNamed', 'resurrectNamed', 'namedJoined', 'namedNotJoined', 'namedDead', 'namedAlive'].includes(field)) return entries('named');
    if (field === 'backgrounds' || category === 'backgrounds' && field === 'requires') return entries('backgrounds');
    if (field === 'raceStartPriority') return entries('races').filter(([id]) => data.tables.races[id].raceType === 'normal');
    if (path.includes('raceStartRegions')) return entries('regions');
    if (['parentRace', 'ingredients'].includes(field)) return entries('races');
    if (field === 'proofItem') return entries('important');
    if (field === 'id' && (path.includes('offers') || path.includes('possessions'))) return entries('goods');
    if (enums[field]) return field === 'element' ? [['none', '무속성'], ...enums[field]] : enums[field];
    if (field === 'kind') return (category === 'goods' ? ['item', 'equipment'] : ['gate', 'shop', 'market', 'guild', 'inn', 'event']).map(v => [v, {
      item: '아이템',
      equipment: '장비',
      gate: '입구',
      shop: '상점',
      market: '시장',
      guild: '길드',
      inn: '여관',
      event: '이벤트 장소'
    }[v]]);
    if(category==='jobs'&&['requires','excludes'].includes(field))return entries('jobs');
    if(category==='jobs'&&field==='categories')return [['sword','검'],['spear','창'],['axe','도끼'],['bow','활'],['shield','방패'],['musket','머스킷'],['gauntlet','격투'],['throwing','투척']];
    if(field==='material'||field==='learnRefining')return Object.entries({...data.settings.crafting?.materials,...(field==='learnRefining'?data.settings.crafting?.harvest?.kinds:{})}).map(([id,m])=>[id,m.name]);
    if(field==='learnRecipes')return Object.entries({...data.settings.crafting?.recipes,...data.settings.crafting?.armorRecipes}).map(([id,r])=>[id,r.name]);
    if(['comboWith','cleanseSelf'].includes(field))return entries('battleStatuses');
    if (field === 'requiredNamed') return [['','제한 없음'], ...Object.entries(data.tables.named).map(([id,named])=>[id,named.name])];
    if (field === 'requiredWeaponType' || field === 'weaponType') return [...(field === "requiredWeaponType" ? [["unarmed","맨손"]] : []), ...new Map(Object.values(data.tables.goods).filter(g=>g.weaponType).map(g=>[g.weaponType,[g.weaponType,g.name]])).values()];
    if (field === 'weaponCategory' || field === 'allowedWeapons') return Object.entries({
      sword: '검',
      spear: '창',
      axe: '도끼',
      bow: '활',
      staff: '지팡이',
      blunt: '둔기',
      gauntlet: '격투',
      shield: '방패',
      throwing: '투척',
      other: '그 외',
      ...(field === 'allowedWeapons' ? {
        any: '무관',
        unarmed: '맨손'
      } : {})
    }).map(([id, v]) => [id, v + " / " + id]);
    if (['part', 'damagePart', 'castPart', 'defenseParts', 'missing', 'missingPart', 'congenitalPart', 'congenitalMissing', 'congenitalRestorable', 'cureCongenital'].includes(field)) return Object.entries({
      head: '머리',
      torso: '몸통',
neck:'목',
chest:'가슴',
groin:'사타구니',
waist:'허리',
leftShoulder:'왼어깨',
rightShoulder:'오른어깨',
      leftArm: '왼팔',
      rightArm: '오른팔',
      leftHand: '왼손',
      rightHand: '오른손',
      leftLeg: '왼다리',
      rightLeg: '오른다리',
      leftFoot: '왼발',
      rightFoot: '오른발',
      tail: '꼬리'
    }).filter(([id]) => !(['congenitalPart','congenitalMissing'].includes(field)&&['head','torso','neck'].includes(id)) && !(['congenitalRestorable','cureCongenital'].includes(field)&&['head','torso','neck','chest','groin'].includes(id)));
    if (field === 'slots') return Object.entries({socks:'양말',leftSock:'왼발 양말',rightSock:'오른발 양말',legInner:'다리 안쪽',leftLegInner:'왼다리 안쪽',rightLegInner:'오른다리 안쪽',
arms:'팔 덮개',
shoulders:'어깨',
waist:'허리',
neck:'목',
chest:'가슴',
groin:'사타구니',
leftArmWear:'왼팔 덮개',
rightArmWear:'오른팔 덮개',
leftGlove:'왼손 장갑',
rightGlove:'오른손 장갑',
leftLegWear:'왼다리 덮개',
rightLegWear:'오른다리 덮개',
leftShoe:'왼발 신발',
rightShoe:'오른발 신발',
leftShoulder:'왼어깨',
rightShoulder:'오른어깨',
      targeMount: '팔뚝 방패 (손 점유 없음)',
      legs: '하의',
      torso: '상의',
      gloves: '장갑',
      hat: '모자',
      shoes: '신발',
      leftHand: '왼손',
      rightHand: '오른손',
      accessory1: '악세사리',
      accessory2: '악세사리',
      accessory3: '악세사리',
      accessory4: '악세사리',
      accessory5: '악세사리',
      prostheticleftArm: '왼쪽 의수',
      prostheticrightArm: '오른쪽 의수',
      prostheticleftLeg: '왼쪽 의족',
      prostheticrightLeg: '오른쪽 의족'
    });
    const refs = {
      enemy: 'enemies',
      enemies: 'enemies',
      equipped: 'goods',
      stock: 'goods',
      loot: 'goods',
      magic: 'magic',
      learnMagic: 'magic',
      activeMagic: 'magic',
      arts: 'arts',
      learnArts: 'arts',
      automaticArts: 'arts',
      activeArts: 'arts',
      traits: 'traits',
      requires: 'traits',
      excludes: 'traits',
      job: 'jobs',
      jobs: 'jobs',
      ally: 'allies',
      race: 'races',
      races: 'races',
      continent: 'continents',
      continents: 'continents',
      region: 'regions',
      regions: 'regions',
      shop: 'shops',
      shopId: 'shops',
      nextEvent: 'events',
      enemyPool: 'enemies',
      event: 'events',
      startEvent: 'events'
    };
    if (field === 'race') return entries('races');
    if (refs[field]) return ['enemies', 'allies'].includes(refs[field]) ? [...entries(refs[field]), ...entries('named').map(([id, name]) => ['named:' + id, "네임드 / " + name])] : entries(refs[field]);
    if (field === 'states' || field === 'addStates' || field === 'removeStates' || field === 'statesAll' || field === 'statesNone' || field === 'immuneStatuses' || field === 'innateImmuneStatuses') return [...entries('worldStatuses'), ...entries('battleStatuses')];
    if(field==='id'&&path.includes('enemyGroups'))return entries('enemies');
    if (field === 'id' && path.includes('statuses')) return entries('battleStatuses');
    if (field === 'key') return Object.entries({
      hp: '체력',
      sp: '스테미너',
      str: '힘',
      agi: '민첩',
      wis: '지능',
      cha: '매력',
      mp: '마나',
      dex: '기술',
      def: '방어',
      magicPower:'마력', sanity:'정신력'
    });
    if(field==='runeStone'||field==='runes')return entries('runes');
    if(field==='color'||field==='colorVariants')return [...(field==='color'?[['random','무작위']]:[]),...Object.entries(data.settings.clothingColors||{}).map(([id,c])=>[id,c.name])];
    if(field==='bodyPlan')return [['apricus','식충식물 포획구형'],['burrowBear','거완 굴착수형'],['longlegBrowser','장각 초식수형'],['seaweedJelly','십촉수 해파리형'],['phoenix','피닉스형'],['humanoid','인간형'],['bird','조류형'],['fish','물고기'],['cephalopod','두족류'],['whale','고래'],['crustacean','갑각류'],['merfolk','인어형'],['amorphous','무정형'],['quadruped','사족형'],['serpentine','뱀형'],['insect','곤충형'],['arachnid','거미형'],['bivalve','이매패류'],['mimicForm','미믹형'],['wingedBeast','날개 달린 사족형']];
    if(field==='bodySize')return [['small','소형'],['medium','중형'],['large','대형'],['huge','초대형']];
    if(field==='harvestProfile')return Object.keys(data.settings.crafting.harvest?.profiles||{}).map(id=>[id,id]);
    if(field==='baseWeapon')return entries('goods');
    if (field === 'category') return [...new Set(Object.values(data.tables.goods).map(g => g.category).filter(Boolean))].map(v => [v, v]);
    if (field === 'residents') return entries('races');
    if (field === 'service') return [...new Map(Object.values(data.tables.regions).flatMap(r => Object.entries(r.areas || {})).map(([id, v]) => [id, [id, v.name + " / " + id]])).values()];
    return [];
  }
  function pointPreview(data, e) {
    const t = data.tables.enemies;
    const factor = data.settings.enemyPointPowerFactor * (e.powerMultiplier ?? 1);
    if(e.enemyGroups?.length){let min=0,max=0;for(const group of e.enemyGroups){const enemy=group.id.startsWith('named:')?data.tables.named[group.id.slice(6)]:t[group.id],points=enemy?.points||0,range=Array.isArray(group.count)?group.count:[group.count||1,group.count||1];min+=points*range[0];max+=points*range[1];}return [Math.ceil(min*factor),Math.ceil(max*factor)];}
    if (e.enemies?.length) {
      const n = e.enemies.reduce((s, id) => s + (id.startsWith('named:') ? data.tables.named[id.slice(6)]?.points || 0 : t[id]?.points || 0), 0);
      return [Math.ceil(n * factor), Math.ceil(n * factor)];
    }
    if (e.enemy) {
      const n = (e.enemy.startsWith('named:') ? data.tables.named[e.enemy.slice(6)]?.points : t[e.enemy]?.points) || 0;
      const [a, b] = e.enemyCount || [1, 1];
      return [Math.ceil(n * a * factor), Math.ceil(n * b * factor)];
    }
    return null;
  }

  // 이전 편집 프로젝트를 새 통합 구조로 가져옵니다. 기존 사용자 정의 항목을 우선 보존합니다.
  function upgrade(input, defaults) {
    const data = ItemRules.mergeMagicStats(migrateWeaponIds(migrateContentIds(clone(input))));
    if(data.tables?.jobs && !data.tables.jobs.unemployed){data.tables.jobs={...clone(defaults.tables.jobs),...Object.fromEntries(Object.entries(data.tables.jobs).filter(([id])=>!['adventurer','warrior','mage','rogue'].includes(id)))};}
    if (data.format !== 'eldria-content-v1' || !data.tables) return data;
    const legacyJobs={adventurer:'unemployed',warrior:'swordsman',mage:'wizard',rogue:'clown'};
    const migrateJobs=value=>{if(Array.isArray(value)){value.forEach(migrateJobs);return;}if(!value||typeof value!=='object')return;for(const [key,child]of Object.entries(value)){if((key==='job'||key==='jobs')&&typeof child==='string')value[key]=legacyJobs[child]||child;else if(key==='jobs'&&Array.isArray(child))value[key]=child.map(id=>legacyJobs[id]||id);else migrateJobs(child);}};
    migrateJobs(data.tables);
    for (const [key, value] of Object.entries(defaults.tables)) if (!data.tables[key]) data.tables[key] = clone(value);
    data.settings = {
      ...clone(defaults.settings),
      ...data.settings
    };
    if (defaults.settings.appearanceOptions) data.settings.appearanceOptions = {
      ...clone(defaults.settings.appearanceOptions),
      ...(data.settings.appearanceOptions || {})
    };
    const t = data.tables;
    const nobleRanks = ['baron', 'viscount', 'count', 'marquis', 'duke', 'royal'];
    const migrateSocial = value => {
      if (Array.isArray(value)) {
        value.forEach(migrateSocial);
        return;
      }
      if (!value || typeof value !== 'object') return;
      for (const [key, child] of Object.entries(value)) {
        if (key === 'social' && Array.isArray(child)) value[key] = [...new Set(child.flatMap(id => id === 'noble' ? nobleRanks : [id]))];else if (key === 'social' && child === 'noble') value[key] = 'baron';else migrateSocial(child);
      }
    };
    migrateSocial(t);
    if (Object.values(t.races).some(r => !r.raceType)) {
      for (const r of Object.values(t.races)) r.raceType = r.raceType || 'normal';
      for (const [id, b] of Object.entries(t.beastTypes || {})) {
        const parent = t.races.beast,
          stats = {
            ...parent.stats
          };
        for (const [k, n] of Object.entries(b.stats || {})) stats[k] = (stats[k] || 0) + n;
        t.races['beast_' + id] = {
          ...parent,
          ...b,
          name: b.name + ' 수인',
          shortName: b.name,
          legacyId: id,
          raceType: 'subspecies',
          parentRace: 'beast',
          stats,
          hasTail: true
        };
      }
      for (const [key, h] of Object.entries(t.hybrids || {})) {
        const ingredients = key.split('+'),
          id = Object.keys(defaults.tables.races).find(id => defaults.tables.races[id].raceType === 'hybrid' && defaults.tables.races[id].ingredients.slice().sort().join('+') === key) || 'hybrid_' + key.replaceAll('+', '_');
        t.races[id] = {
          ...clone(defaults.tables.races[id] || templates.races),
          ...h,
          raceType: 'hybrid',
          ingredients,
          mixCount: ingredients.length
        };
      }
    }
    delete t.hybrids;
    delete t.beastTypes;
    for (const cat of ['magic', 'arts']) for (const skill of Object.values(t[cat])) {
      skill.area = skill.area || 'single';
      skill.description = skill.description || skill.name;
    }
    for (const shop of Object.values(t.shops)) for (const [i, tier] of shop.stockTiers.entries()) {
      tier.grade = tier.grade || Math.max(1, 5 - i);
      if (!tier.offers) tier.offers = (tier.stock || []).map(id => ({
        id,
        chance: .65,
        min: 1,
        max: Math.max(1, t.goods[id]?.grade || 1)
      }));
      delete tier.stock;
    }
    if(data.settings?.economy?.version<2){const economy=typeof EconomyModel!=='undefined'?EconomyModel:require('../shared/economy-model.js');economy.rebalance(data);}
    return data;
  }
  function catalogueEntries(data,view="all"){return Object.entries(data.tables.goods).filter(([,v])=>view==="all"?true:view==="plants"?!!v.plant:v.category==="음식"||v.category==="식재료"||!!v.cookingIngredients||!!v.plant?.edible);}
  for(const collection of [templates.goods,optional.goods,...Object.values(presets.goods||{})]){if(collection&&!Array.isArray(collection.shopTags))collection.shopTags=Tags.infer(collection);}
  return {
    catalogueEntries,
    categories,
    upgrade,
    templates,
    presets,
    optional,
    conditionFields,
    choice,
    labels,
    clone,
    parse,
    serialize,
    validate,
    pointPreview,
    baseCombatPowerRange: ItemRules.baseCombatPowerRange,
    options,
    safeKey
  };
})();
if (typeof module !== 'undefined') module.exports = EditorCore;
