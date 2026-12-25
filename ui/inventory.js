"use strict";

// ui/inventory.js: 관련 기능을 한 곳에 모아 관리합니다.
function renderSkills(kind) {
  const c = skillConfig(kind),
    l = limits(),
    prefix = kind === 'magic' ? 'magic' : 'art';
  $(prefix + '-info').textContent = `장착 ${c.active.length}/${l[kind]}칸 / 복잡도 ${c.active.reduce((n, id) => n + c.db[id].complexity, 0)}/${l[kind + 'Complexity']}`;
  $(prefix + '-list').replaceChildren(...[...new Set(c.known)].sort((a,b)=>(c.db[a]?.requiredWeaponType||'').localeCompare(c.db[b]?.requiredWeaponType||'') || (c.db[b]?.grade||5)-(c.db[a]?.grade||5)).map(id => {
    const t = c.db[id],
      card = document.createElement('article'),
      info = document.createElement('div');
    card.className = 'item-card';
    const incompatible = kind === 'art' && !weaponAllowed(playerCombatActor(), t) || kind === 'magic' && (t.action === 'heal' && !phaseHealingAllowed(playerCombatActor()) || !hasElementTalent(playerCombatActor(), t.element));
    info.append(paragraph(`${t.name}${kind === 'magic' ? " / " + ELEMENTS[t.element] : ''}`), paragraph(`복잡도 ${t.complexity} / 기본 피해 ${t.damage} x ${t.hits}회 / ${c.resource.toUpperCase()} ${t.cost} / 행동력 ${artAPCost(t)}`), paragraph(t.schoolMagic || t.action === 'heal' ? t.description : '상태: ' + (t.statuses.map(s => STATE_LABELS[s.id]).join(', ') || '없음')));
    info.append(paragraph(t.description || ''), paragraph((t.grade ? t.grade+"급 / " : '')+(t.requiredWeaponType ? '전용 무기: '+(t.requiredWeaponType === 'unarmed' ? '맨손' : Object.values(GOODS).find(g=>g.weaponType===t.requiredWeaponType)?.name || t.requiredWeaponType)+" / " : '')+Object.entries(t.minStats||{}).map(([k,n])=>(STAT_DEFS[k]?.label||k)+' '+n).join(" / ")), paragraph('범위: ' + {
      single: '단일',
      all: '전체',
      row: '선택 대상과 같은 전열'
    }[t.area || 'single']));
    if (t.action === 'attack') info.append(paragraph('공격 가능 열: ' + (ATTACK_RANGES[t.attackRange] || '무기 기준')));
    if (t.allowedWeapons) info.append(paragraph('필요 무기: ' + t.allowedWeapons.map(x => ({
      ...WEAPON_CATEGORIES,
      any: '무관',
      unarmed: '맨손'
    })[x] || x).join(', ')));
    card.append(info, button(c.active.includes(id) ? '해제' : incompatible ? t.action === 'heal' ? '회복 제한' : kind === 'magic' ? '속성 재능 필요' : '무기 필요' : '장착', () => toggleSkill(kind, id), !!battle || player.dead || incompatible));
    if(kind==='magic'&&!battle&&fieldMagicAvailable(t))card.append(button('마법 사용',()=>openFieldMagic(id),player.dead||player.magicSealed||player.current.mp<t.cost));
    return card;
  }));
}
