'use strict';

// 일반 동료와 네임드는 같은 관리 화면을 쓰며 독립 인스턴스로 동작합니다.
function showCompanion(id, index = player.allies.indexOf(id)) {
  selectedCompanion = index;
  const self = index === -1,
    a = self ? heroBody() : companionActor(index);
  if (!a) return;
  const root = $('companion-details'),
    stats = effective(a),
    cap = self ? limits() : actorLimits(a);
  root.replaceChildren(paragraph(self ? player.name : a.name, 'fighter-name'), paragraph(`${self ? '본인' : a.namedId ? '네임드' : '일반 동료'} / 전투력 ${combatPower(stats, a)}`));
  const tabs = document.createElement('div');
  tabs.className = 'tabs';
  for (const [key, label] of [['stats', '능력치'], ['equipment', '장비'], ['magic', '소유 마법'], ['art', '소유 전투술'], ['items', '물품']]) {
    const tab = button(label, () => {
      companionTab = key;
      showCompanion(id, index);
    });
    tab.setAttribute('aria-pressed', String(companionTab === key));
    tabs.append(tab);
  }
  root.append(tabs);
  if(a.namedId==='thomas'&&!battle&&hasOriginItem('rustyThomasDagger'))root.append(button('녹슨 단검을 보여주고 돌려준다',()=>{giveThomasDagger();showCompanion(id,index);}));
  if (companionTab === 'stats') {
    renderLukantaRecovery(root, index, a);
    if (a.namedId==='thomas') renderThomasCompanion(root,index);
    if (isZakd(a)) root.append(paragraph(zakdDisabled(a) ? "중요 부위 결손 / 행동력 0 / HP 물약으로 재생" : "반언데드 / 일반 치유는 피해 / HP 물약으로 결손 재생"));
    const debt=a.player ? player.soulDebt : a.soulDebt;
    if (debt>0) root.append(paragraph("영혼 대출 / 최대 HP -"+debt));
    if (a.namedId && !battle) renderRomance(root,a.namedId,()=>namedJoined(a.namedId),()=>showCompanion(id,index));
    root.append(paragraph('종족: ' + actorRaceInfo(a).name), paragraph(actorRaceInfo(a).mechanicsDescription), paragraph('종족 재능: ' + ([...actorAbilities(a)].map(id => RACIAL_ABILITIES[id] || id).join(', ') || '없음')), bodyFigure(a), paragraph('속성 피해 배율: ' + resistanceText(a)));
    for (const [key, def] of Object.entries(STAT_DEFS)) {
      const row = document.createElement('div');
      row.className = 'stat-row';
      row.append(paragraph(`${def.label} ${stats[key]}`), button('+' + def.step, () => {
        if (self) raiseStat(key);else companionRaise(index, key);
        showCompanion(id, index);
      }, !!battle || (self ? player.statPoints : a.statPoints) <= 0));
      root.append(row);
    }
    root.append(paragraph(`레벨 ${levelForXP(self ? player.xp : a.xp,1)} / 경험치 ${levelProgress(self ? player.xp : a.xp,1).current}/${levelProgress(self ? player.xp : a.xp,1).next} / 배분 포인트 ${self ? player.statPoints : a.statPoints}`));
  }
  if (companionTab === 'equipment') {
    if (self) {
      root.append(button('내 장비창 열기', () => {
        $('companion-dialog').close();
        renderEquipment();
        $('equipment-dialog').showModal();
      }));
    } else {
      for (const good of a.equipped) {
        const card = goodCard(good, 'companion-equipped');
        card.append(button('동료 가방으로 해제', () => equipCompanionOwned(index, good, true), battle && !canBattleEquip(a)), button('공동 가방으로 해제', () => equipCompanion(index, good, true), battle && !canBattleEquip(a)));
        root.append(card);
      }
      for (const good of Object.keys(a.inventory).filter(x => GOODS[x]?.kind === 'equipment')) {
        const card = goodCard(good, 'companion-candidate');
        card.append(button('소유 장비 착용', () => equipCompanionOwned(index, good), battle && !canBattleEquip(a) || !equipmentFits(a, good)));
        root.append(card);
      }
      for (const good of Object.keys(player.inventory).filter(x => GOODS[x]?.kind === 'equipment')) {
        const card = goodCard(good, 'companion-candidate');
        card.append(button('플레이어 가방에서 착용', () => equipCompanion(index, good), battle && !canBattleEquip(a) || !equipmentFits(a, good)));
        root.append(card);
      }
    }
  }
  if (companionTab === 'magic' || companionTab === 'art') {
    const kind = companionTab,
      db = kind === 'magic' ? MAGIC : ARTS,
      known = self ? kind === 'magic' ? player.knownMagic : player.knownArts : kind === 'magic' ? a.knownMagic : a.knownArts,
      active = self ? kind === 'magic' ? player.activeMagic : player.activeArts : kind === 'magic' ? a.magic : a.arts;
    root.append(paragraph(`장착 ${active.length}/${cap[kind]} / 복잡도 ${active.reduce((n, id) => n + db[id].complexity, 0)}/${cap[kind + 'Complexity']}`));
    for (const skillId of known) {
      const skill = db[skillId];
      if (!skill) continue;
      const card = document.createElement('article');
      card.className = 'item-card';
      card.append(paragraph(skill.name), paragraph(skill.description || ''), paragraph(`${kind === 'magic' ? ELEMENTS[skill.element] + " / " : ''}${skill.area || 'single'} / 피해 ${skill.damage} x${skill.hits} / 비용 ${skill.cost}`));
      if (a.namedId==='lukanta' && LUKANTA_MONK_ARTS.includes(skillId)) {
        card.append(paragraph(lukantaRestored(a) ? '맨손으로 사용 가능' : '양팔과 손, 시력 회복 필요'));
        root.append(card);
        continue;
      }
      card.append(button(active.includes(skillId) ? '해제' : '장착', () => {
        if (self) {
          toggleSkill(kind, skillId);
          showCompanion(id, index);
        } else companionToggleSkill(index, kind, skillId);
      }, !!battle));
      root.append(card);
    }
  }
  if (companionTab === 'items') {
    const bag = self ? player.inventory : a.inventory;
    root.append(paragraph(`가방 ${inventoryCount(bag)}/${cap.inventory}`));
    for (const good of Object.keys(bag)) for (let n = 0; n < bag[good]; n++) {
      const card = goodCard(good, 'companion-item');
      if (GOODS[good].kind === 'item' && GOODS[good].effects) card.append(button('사용', () => self ? useOnTarget(good, null) : companionUseOwned(index, good)));
      if (!self) card.append(button('플레이어에게 전달', () => transferCompanionItem(index, good, false), !!battle));
      root.append(card);
    }
    if (!self) for (const good of Object.keys(player.inventory)) {
      const card = goodCard(good, 'companion-candidate');
      card.append(button('동료에게 전달', () => transferCompanionItem(index, good), !!battle));
      if (GOODS[good].kind === 'item' && GOODS[good].effects) card.append(button('플레이어 가방에서 동료에게 사용', () => useOnTarget(good, index), !!battle));
      root.append(card);
    }
  }
  if (!$('companion-dialog').open) $('companion-dialog').showModal();
}
