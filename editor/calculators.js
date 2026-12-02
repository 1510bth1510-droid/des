'use strict';

// 값 입력용 순수 계산기. 게임의 공개 공식과 같은 반올림·최솟값 규칙을 사용합니다.
const FormulaCalculator = (() => {
  const definitions = {
    aging: {
      name: '노화 단계와 감소 주기',
      inputs: {
        age: 40,
        lifespan: 80
      },
      run: v => v.age / v.lifespan > 1 ? {
        단계: 4,
        주기일: 1,
        감소량: 1
      } : v.age / v.lifespan > .9 ? {
        단계: 3,
        주기일: 5,
        감소량: 2
      } : v.age / v.lifespan > .6 ? {
        단계: 2,
        주기일: 50,
        감소량: 1
      } : v.age / v.lifespan > .3 ? {
        단계: 1,
        주기일: 100,
        감소량: 1
      } : {
        단계: 0,
        주기일: 0,
        감소량: 0
      }
    },
    complexity: {
      name: "마법 / 전투술 복잡도 한도",
      inputs: {
        wis: 5,
        magicPower: 0,
        dex: 5
      },
      run: v => ({
        마법: Math.max(0, v.wis + v.magicPower),
        전투술: Math.max(0, v.dex)
      })
    },
    area: {
      name: '범위 공격 총 피해 (모두 명중 가정)',
      inputs: {
        damage: 10,
        targets: 3,
        hits: 1
      },
      run: v => v.damage * v.targets * v.hits
    },
    power: {
      name: '전투력',
      inputs: {
        hp: 100,
        sp: 100,
        mp: 50,
        str: 5,
        agi: 5,
        wis: 5,
        cha: 5,
        dex: 5,
        def: 3,
        equipmentDefenseAverage: 0,
        magicPower: 0
      },
      run: v => Math.max(0, Math.floor(v.hp * .1 + v.sp * .1 + v.mp * .1 + v.str * 3 + v.agi * 2 + v.wis * 3 + v.cha + v.dex * 2 + (v.def + v.equipmentDefenseAverage) * 3 + v.magicPower * .3))
    },
    damage: {
      name: '최종 피해',
      inputs: {
        baseDamage: 20,
        partDefense: 3,
        guarding: 0,
        resistance: 1
      },
      run: v => v.resistance === 0 ? 0 : Math.max(1, Math.floor((v.baseDamage - v.partDefense - (v.guarding ? Math.max(1, v.partDefense) + Math.floor(v.baseDamage * .25) : 0)) * v.resistance))
    },
    melee: {
      name: '전열 전투술 공격력',
      inputs: {
        str: 5,
        dex: 5,
        painStacks: 0,
        painMultiplier: 1
      },
      run: v => Math.max(0, v.str * 2 + v.dex * .5 - v.painStacks * 2 * v.painMultiplier)
    },
    ranged: {
      name: "전열 / 후열 전투술 공격력",
      inputs: {
        dex: 5,
        agi: 5,
        painStacks: 0,
        painMultiplier: 1
      },
      run: v => Math.max(0, v.dex * 2 + v.agi * .5 - v.painStacks * 2 * v.painMultiplier)
    },
    magic: {
      name: '마법 공격력',
      inputs: {
        spellDamage: 0,
        magicPower: 5
      },
      run: v => v.spellDamage + v.magicPower * 2
    },
    punch: {
      name: '주먹질 원피해',
      inputs: {
        skillDamage: 4,
        str: 5
      },
      run: v => v.skillDamage + v.str * .8
    },
    ap: {
      name: '턴당 행동력 획득',
      inputs: {
        agi: 5,
        dex: 5,
        add: 0,
        multiplier: 1,
        percent: 0,
        stacks: 1
      },
      run: v => Math.max(0, Math.floor((25 + v.agi * 4 + v.dex + v.add * v.stacks) * Math.pow(v.multiplier, v.stacks) * Math.max(0, 1 + v.percent * v.stacks / 100)))
    },
    apmax: {
      name: '최대 행동력',
      inputs: {
        agi: 5,
        add: 0,
        multiplier: 1,
        stacks: 1
      },
      run: v => Math.max(0, Math.floor((100 + v.agi * 15 + v.add * v.stacks) * Math.pow(v.multiplier, v.stacks)))
    },
    dodge: {
      name: '부위별 회피율',
      inputs: {
        baseChance: .05,
        defenderAgi: 5,
        attackerAgi: 5
      },
      run: v => 100 * Math.max(.01, Math.min(.9, v.baseChance + (v.defenderAgi - v.attackerAgi) * .01))
    },
    swiftStep: {
      name: '도주 확률',
      inputs: {
        allyAverageAgi: 5,
        enemyAverageAgi: 5
      },
      run: v => 100 * Math.max(.1, Math.min(.9, .5 + (v.allyAverageAgi - v.enemyAverageAgi) * .04))
    },
    encounter: {
      name: '전투 이벤트 최소 전투력',
      inputs: {
        pointsPerEnemy: 30,
        count: 3,
        globalFactor: 2,
        eventFactor: 1
      },
      run: v => Math.ceil(v.pointsPerEnemy * v.count * v.globalFactor * v.eventFactor)
    },
    magicSlots: {
      name: '마법 장착 수',
      inputs: {
        mp: 50,
        bonus: 0
      },
      run: v => Math.max(1, 1 + Math.floor(Math.max(0, v.mp - 50) / 50) + v.bonus)
    },
    artSlots: {
      name: '전투술 장착 수',
      inputs: {
        sp: 100,
        bonus: 0
      },
      run: v => Math.max(2, 2 + Math.floor(Math.max(0, v.sp - 100) / 50) + v.bonus)
    },
    inventory: {
      name: '물품 용량',
      inputs: {
        bonus: 0
      },
      run: v => Math.max(1, 1 + v.bonus)
    },
    travel: {
      name: '지역 이동 이벤트 수',
      inputs: {
        sameRegion: 0,
        fromPosition: 1,
        toPosition: 3,
        regionDistance: 6
      },
      run: v => v.sameRegion ? Math.abs(v.fromPosition - v.toPosition) : v.fromPosition + v.regionDistance + v.toPosition
    },
    sleep: {
      name: '수면 후 피로도',
      inputs: {
        fatigue: 80,
        hours: 4,
        efficiency: 1
      },
      run: v => Math.max(0, Math.min(100, v.fatigue - v.hours * 10 * v.efficiency))
    },
    rest: {
      name: '휴식 후 피로도',
      inputs: {
        fatigue: 80,
        hours: 4
      },
      run: v => Math.max(0, Math.min(100, v.fatigue - v.hours * 5))
    },
    status: {
      name: "상태 스탯 가감 / 배율",
      inputs: {
        base: 10,
        add: -1,
        multiplier: .9,
        stacks: 2
      },
      run: v => Math.floor((v.base + v.add * v.stacks) * Math.pow(v.multiplier, v.stacks))
    },
    resource: {
      name: "상태 자원 고정 / % / 배율",
      inputs: {
        current: 50,
        max: 100,
        add: -2,
        percent: -5,
        multiplier: .9,
        stacks: 2
      },
      run: v => Math.max(0, Math.min(v.max, Math.floor(Math.max(0, Math.min(v.max, v.current + v.add * v.stacks + v.max * v.percent / 100 * v.stacks)) * Math.pow(v.multiplier, v.stacks))))
    },
    resistance: {
      name: '저항 출처 합산',
      inputs: {
        player: 1,
        race: 1,
        trait: .5,
        goal: 1,
        equipment: 1
      },
      run: v => Math.max(0, v.player * v.race * v.trait * v.goal * v.equipment)
    },
    formation: {
      name: '전열 내 한 명의 표적 확률',
      inputs: {
        hasBothRows: 1,
        isFront: 1,
        groupCount: 2
      },
      run: v => 100 * (v.hasBothRows ? v.isFront ? .7 : .3 : 1) / Math.max(1, v.groupCount)
    }
  };
  function calculate(id, values) {
    const d = definitions[id];
    if (!d) throw Error('없는 계산식');
    for (const n of Object.values(values)) if (!Number.isFinite(n)) throw Error('유한한 숫자를 입력하세요.');
    return d.run({
      ...d.inputs,
      ...values
    });
  }
  return {
    definitions,
    calculate
  };
})();
if (typeof module !== 'undefined') module.exports = FormulaCalculator;
