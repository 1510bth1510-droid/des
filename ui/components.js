"use strict";

// ui/components.js: 관련 기능을 한 곳에 모아 관리합니다.
function button(text, action, disabled = false, semanticChoice = null) {
  const n = document.createElement("button");
  n.type = "button";
  n.className = "small-button";
  RichText.set(n,formatCharacterText(text));
  const blocked=semanticChoice ? narrativeChoiceBlocked(semanticChoice) : dynamicChoiceBlocked(text);
  n.disabled = disabled || soberButtonBlocked(text) || blocked;
  n.hidden=!!blocked;
  n.addEventListener("click",()=>{if(!n.disabled)action();});
  return n;
}
function paragraph(text, className = "help-text", literalCurrency=false) {
  const n = document.createElement("p");
  n.className = className;
  RichText.set(n,formatCharacterText(text,literalCurrency));
  return n;
}
function notify(text) {
  setGameMessage(currencyText(text));
  for (const dialog of document.querySelectorAll("dialog")) {
    const s = dialog.querySelector(".popup-status");
    if (s) s.textContent = currencyText(text);
  }
}
function resourceBar(label, value, max, css = "") {
  const wrap = document.createElement("div");
  wrap.className = "resource " + css;
  const line = document.createElement("div");
  line.className = "health-label";
  const text = document.createElement("span"),
    amount = document.createElement("span");
  text.textContent = label;
  amount.textContent = `${value} / ${max}`;
  line.append(text, amount);
  const bar = document.createElement("progress");
  bar.max = 40;
  bar.value = Math.max(0,Math.min(40,Math.round(value/Math.max(1,max)*40)));
  bar.dataset.steps='40';
  bar.title=value+' / '+max;
  bar.setAttribute('aria-valuetext',value+' / '+max);
  bar.setAttribute("aria-label", label);
  wrap.append(line, bar);
  return wrap;
}
function statusesText(a) {
  const thermal=(a.player?player.states:a.states||[]).filter(id=>THERMAL_STATES.includes(id)).map(id=>STATE_LABELS[id]);
  return [...thermal,...a.statuses.map(s => `${STATE_LABELS[s.id]}${s.id === "stat" ? `(${STAT_DEFS[s.key]?.label || s.key} ${s.amount >= 0 ? "+" : ""}${s.amount * s.stacks})` : ""}${s.part ? `[${BODY_PARTS[s.part]}]` : ""} x${s.stacks}${["frozen", "burning"].includes(s.id) ? "" : ` (${s.permanent ? "영구" : s.turns + "턴"})`}`)].join(" / ") || "없음";
}
function partClass(p) {
  const ratio = p.max ? p.hp / p.max : 0;
  return ratio <= 0 ? 'hp-lost' : ratio <= .2 ? 'hp-critical' : ratio <= .4 ? 'hp-low' : ratio <= .6 ? 'hp-hurt' : ratio <= .8 ? 'hp-worn' : 'hp-full';
}
// Each rectangle is [x, y, width, height] on the original 21 × 45 pixel grid.
const BODY_DRAWING = {
  head: [[8,0,5,1],[7,1,7,4],[8,5,5,2]],
  neck: [[9,7,3,2]],
  leftShoulder: [[7,8,2,1],[5,9,3,1],[4,10,4,2]],
  rightShoulder: [[12,8,2,1],[13,9,3,1],[13,10,4,2]],
  chest: [[8,9,5,5]],
  leftArm: [[4,12,4,11]],
  rightArm: [[13,12,4,11]],
  torso: [[8,14,5,7]],
  waist: [[8,21,5,2]],
  groin: [[8,23,5,3]],
  leftHand: [[4,23,4,3],[4,26,3,1]],
  rightHand: [[13,23,4,3],[14,26,3,1]],
  leftLeg: [[7,26,4,1],[6,27,5,15]],
  rightLeg: [[11,26,3,1],[11,27,4,15]],
  leftFoot: [[7,42,3,1],[6,43,5,2]],
  rightFoot: [[11,42,3,1],[11,43,4,2]],
  tail: [[15,27,1,1],[16,28,1,1],[16,29,2,1],[17,30,1,5],[15,35,3,2],[15,37,4,2],[15,39,5,1],[16,40,4,1]]
};
function attachBodyTooltip(figure, parts) {
  const tooltip = document.createElement('div');
  tooltip.className = 'body-figure-tooltip';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.hidden = true;
  const topLayer = typeof tooltip.showPopover === 'function';
  if (topLayer) tooltip.setAttribute('popover', 'manual');
  figure.append(tooltip);

  function hide() {
    if (topLayer && tooltip.isConnected && !tooltip.hidden) tooltip.hidePopover();
    tooltip.hidden = true;
  }

  function show(part, text) {
    if (!tooltip.hidden) hide();
    tooltip.textContent = text;
    tooltip.hidden = false;
    if (!topLayer) return;
    tooltip.showPopover();
    const anchor = part.getBoundingClientRect();
    const box = tooltip.getBoundingClientRect();
    const margin = 8;
    const left = anchor.left + (anchor.width - box.width) / 2;
    const above = anchor.top - box.height - margin;
    const top = above >= margin ? above : anchor.bottom + margin;
    tooltip.style.left = Math.max(margin, Math.min(left, window.innerWidth - box.width - margin)) + 'px';
    tooltip.style.top = Math.max(margin, Math.min(top, window.innerHeight - box.height - margin)) + 'px';
  }

  for (const [part, text] of parts) {
    part.addEventListener('pointerenter', () => show(part, text));
    part.addEventListener('pointerleave', hide);
    part.addEventListener('focus', () => show(part, text));
    part.addEventListener('blur', hide);
    part.addEventListener('click', hide);
    part.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  }
}

function bodyFigure(entity, interactive = false, equipment = null) {
  const hiddenHP=entity.player && traitOn('painInsensitivity');
  const figure = document.createElement('div');
  const plan=actorBodyPlan(entity);
  figure.className = 'body-figure hp-drawing body-plan-'+plan + (entity.body?.parts.tail ? ' has-tail' : '');
  if (isPhoenix(entity)&&!equipment){phoenixGround(entity);figure.classList.add('phoenix-figure');if(phoenixAirborne(entity)){figure.classList.add('phoenix-flying');figure.style.animationDelay=phoenixMotionDelay();}}
  if (equipment) figure.classList.add('equipment-figure');
  figure.setAttribute('aria-label', equipment ? '부위별 장비' : `${actorName(entity)}의 부위별 체력`);
  const tooltipParts = [];
  for (const [id, p] of Object.entries(entity.body?.parts || {})) {
    const part = document.createElement('button');
    part.type = 'button';
    const worn = equipment?.worn[id] || [];
    const label = equipment?.partLabel ? equipment.partLabel(id) : equipment
      ? BODY_PARTS[id] + " / " + (worn.map(key => GOODS[key].name).join(' / ') || '비어 있음')
      : hiddenHP ? BODY_PARTS[id]+(p.hp<=0?" / 결손":" / 결손 없음") : `${BODY_PARTS[id]} ${p.hp}/${p.max}`;
    part.className = `body-part body-${id} ${equipment ? (worn.length ? 'equipment-filled' : 'equipment-empty') : hiddenHP ? (p.hp<=0?'hp-lost':'hp-full') : partClass(p)}`;
    part.setAttribute('aria-label', label);
    const tooltipText = equipment || hiddenHP ? label : `${p.hp}/${p.max}`;
    part.setAttribute('data-tooltip', tooltipText);
    tooltipParts.push([part, tooltipText]);
    const pixels = bodyDrawing(entity)[id];
    if(isPhoenix(entity)&&!equipment)drawPhoenixPart(part,id,p);
    else if (pixels) {
      const left = Math.min(...pixels.map(([x]) => x));
      const top = Math.min(...pixels.map(([, y]) => y));
      const width = Math.max(...pixels.map(([x, , w]) => x + w)) - left;
      const height = Math.max(...pixels.map(([, y, , h]) => y + h)) - top;
      part.style.left = left / 21 * 100 + '%';
      part.style.top = top / 45 * 100 + '%';
      part.style.width = width / 21 * 100 + '%';
      part.style.height = height / 45 * 100 + '%';
      for (const [x, y, w, h] of pixels) {
        const fill = document.createElement('span');
        fill.className = 'body-fill';
        fill.style.left = (x - left) / width * 100 + '%';
        fill.style.top = (y - top) / height * 100 + '%';
        fill.style.width = w / width * 100 + '%';
        fill.style.height = h / height * 100 + '%';
        part.append(fill);
      }
    }
    if ((traitOn('combatSense') || drugActive(heroBody(),'sensitron')) && !equipment && entity.side==='enemy' && entity.current.hp>0 && p.hp>0 && entity.pendingCast && (entity.pendingCast.part || 'torso')===id) {
      part.classList.add('cast-source');
      part.setAttribute('aria-label',label+" / 타격 시 시전 중단");
    }
    const selectable = entity.current.hp > 0 && p.hp > 0;
    if (interactive && !selectable) part.setAttribute('aria-disabled', 'true');
    if (equipment) {
      part.setAttribute('aria-pressed', String(equipment.selected === id));
      part.addEventListener('click', () => equipment.select(id));
    } else if (interactive) {
      part.setAttribute('aria-pressed', String(battle.bodyTargets?.[entity.id] === id));
      part.addEventListener('click', event => {
        event.stopPropagation();
        if (!battle || !selectable) return;
        battle.bodyTargets = battle.bodyTargets || {};
        battle.bodyTargets[entity.id] = id;
        if (entity.side === 'enemy') battle.targetId = entity.id;else battle.allyTargetId = entity.id;
        renderBattle();
      });
    } else part.addEventListener('click', event => event.stopPropagation());
    figure.append(part);
  }
  attachBodyTooltip(figure, tooltipParts);
  return figure;
}
function goodCard(id, mode, count = 1) {
  sanitizeFoodRecovery(GOODS[id]);
  const g = GOODS[id],
    card = document.createElement('article'),
    info = document.createElement('div'),
    h = document.createElement('h4'),
    actions = document.createElement('div');
  card.className = 'item-card grade-' + g.grade;
  const reader=g.magicBook?(mode==='companion-item'&&selectedCompanion>=0?companionActor(selectedCompanion):heroBody()):null;
  h.textContent = '[' + g.grade + '급] ' + g.name + magicBookLabel(id,reader) + (mode === 'loot' && count>1 ? " x"+count : isStackableGood(id) && player.inventory[id]>0 && mode!=='buy' ? " x"+player.inventory[id] : '');
  // description은 소유 물품·상점·판매·전리품에서 같은 원문을 표시합니다.
  if(COIN_ART[id])h.append(coinImage(id));
  info.append(h, paragraph(ProseStyle.narrate(g.description || '',true), 'item-description'),paragraph(itemRequirementsText(g),'item-requirements'));
  if(reader){
    const spell=g.effects.learnMagic[0];
    const issue=magicLearningIssue(reader,spell);
    info.append(paragraph(issue||'습득 성공률 '+Math.round(100*magicStudyChance(reader,spell))+'% · 읽은 뒤에도 보관','item-requirements'));
  }
  if(g.calories!==undefined)info.append(paragraph('열량 '+g.calories+' kcal'));
  if(g.bookLanguage)info.append(paragraph('언어: '+CONTENT_DATA.settings.languages.names[g.bookLanguage]));
  info.append(paragraph("분류 / "+itemShopTags(id).join(" / "),'item-trade-tags'));
  if(id==='oldDebtBond'&&hasOriginItem(id))info.append(paragraph(debtAddress()));
  if(id.startsWith('drug_')){const key=id.slice(5),r=player.drugTolerance?.[key];info.append(paragraph('현재 유효 효과 '+Math.round((r?.potency??1)*100)+"% / 오늘 복용 "+(r?.day===timeInfo().day?r.count:0)+"회 / 내성 증가 전 허용량 "+(g.dailyToleranceLimit??CONTENT_DATA.settings.environment.defaultDailyDrugLimit)+'회'));}
  if(g.kind==='equipment'&&!g.weaponType&&!g.prosthetic&&!isAccessory(id)&&equipmentCoverage(id).length){const t=thermalGarment(g),wearer=['companion-item','companion-equipped'].includes(mode)&&selectedCompanion>=0?companionActor(selectedCompanion):player;if(mode!=='buy'&&clothingWetness(wearer,id)>0)info.append(paragraph('옷 젖음 '+Math.round(clothingWetness(wearer,id)*100)+'%'));info.append(paragraph('보온 '+(t.coldExpansion>=10?'높음':t.coldExpansion>=4?'보통':'낮음')+" / "+(t.hotExpansion<0?'열이 쉽게 갇힙니다.':'열을 내보내기 쉽습니다.')+" / "+(t.conductivity>10?'외부 열을 빠르게 전달합니다.':'외부 열을 비교적 천천히 전달합니다.')));}
  if (g.kind === 'equipment' && Object.keys(g.bonuses || {}).length) {
    info.append(paragraph(Object.entries(g.bonuses).map(([key,value]) => (STAT_DEFS[key]?.label || key) + ' ' + (value > 0 ? '+' : '') + value).join(" / ")));
  }
  if (mode === 'equipment' && !isAccessory(id)) info.append(paragraph('레이어 ' + equipmentLayer(g)));
  if (g.attackRange) info.append(paragraph('공격 가능 열: ' + (ATTACK_RANGES[g.attackRange] || '무기 기준')));
  if (g.weaponCategory) info.append(paragraph('무기 분류: ' + WEAPON_CATEGORIES[g.weaponCategory]));
  if(g.adaptiveSlots||g.clothBase)info.append(paragraph('착용할 신체 부위 한 곳을 선택합니다.'));
  if(g.colorHex){const swatch=document.createElement('span');swatch.className='clothing-swatch';swatch.style.backgroundColor=g.colorHex;swatch.setAttribute('aria-label',CONTENT_DATA.settings.clothingColors[g.color]?.name||'의상 색');h.append(swatch);}
  if(g.accessoryBonus)info.append(paragraph('악세사리 착용 한도 +'+g.accessoryBonus+'칸'));
  if (g.slots) info.append(paragraph(isAccessory(id) ? '점유: 악세사리' : '점유: ' + g.slots.map(x => SLOTS[x]).join(" / ")));
  actions.className = 'item-actions';
  if (mode === true || mode === 'buy') actions.append(button(shopPurchasePrice(g) + " 동화 구매 / 재고 " + encounterShop.stock.filter(x => x === id).length + '개', () => buy(id), player.dead || player.gold < shopPurchasePrice(g)));else if (mode === 'sell') actions.append(button(itemSalePrice(g) + ' 동화 판매', () => sell(id), !shopAccepts(id) || (encounterShop.soldCount||0)>=(encounterShop.buybackLimit??20)));else if (mode === 'equipment') {
    const hands = g.weaponType && g.slots.length === 1 && g.slots[0] === 'rightHand' ? ['rightHand','leftHand'] : [null];
    for (const hand of hands) {
      const issue = equipmentIssue(heroBody(), hand === 'leftHand' ? 'leftHeld_' + id : id);
      actions.append(button(issue || (hand ? SLOTS[hand] + '에 장착' : '장착'),
        () => changeEquipment(id, false, hand), player.dead || battle && !canBattleEquip(heroBody()) || !!issue));
    }
  } else if (mode === 'loot') {
    actions.append(button('1개 획득', () => claimLoot(id), !canAddGood(id)));
    if (count > 1) actions.append(button('가능한 만큼 획득', () => claimLoot(id, count), !canAddGood(id)));
  } else if (typeof mode === 'string' && mode.startsWith('companion-')) {} else if (g.kind === 'item') actions.append(button(g.magicBook || id.startsWith('formula_') || g.category === 'basicMagicBook' || g.effects?.learnSmithing || g.effects?.learnRecipes || g.effects?.learnRefining || g.effects?.learnArts ? '읽기' : g.category === 'camp' ? '텐트 보유 중' : '사용', () => use(id), player.dead || !g.effects && !canEatKinPart(id)));
  if (mode === false) {
    if(g.biologicalSpecimen)actions.append(button('손질한다',()=>prepareEvolutionSpecimen(id),!!battle||player.dead));
    if (!battle && canEatKinPart(id) && !g.donor.processed) actions.append(button('식량으로 가공하기',()=>prepareKinPart(id)));
    actions.append(button('1개 버리기', () => discardOwned(id), player.dead || !!battle));
  }
  card.append(info, actions);
  return card;
}
function fieldSelect(label, value, options, onChange) {
  const wrap = document.createElement("label");
  wrap.className = "creator-field";
  const caption = document.createElement("span");
  caption.textContent = label;
  const select = document.createElement("select");
  for (const option of options) {
    const n = document.createElement("option");
    n.value = Array.isArray(option) ? option[0] : option;
    n.textContent = currencyText(Array.isArray(option) ? option[1] : option);
    select.append(n);
  }
  select.value = value;
  select.addEventListener("change", () => onChange(select.value));
  wrap.append(caption, select);
  return wrap;
}
function describeStats(stats) {
  return Object.entries(stats).map(([k, v]) => `${STAT_DEFS[k]?.label || k} ${v >= 0 ? "+" : ""}${v}`).join(" / ");
}

function formatCharacterText(text,literalCurrency=false) {
 if(text==null)return '';
 text=ProseStyle.keyboardText(text);
 const name=String((typeof draft!=='undefined' && draft && (!hasRun || !$('creator-screen').hidden) ? draft.name : player?.name)||'여행자').trim()||'여행자';
 return npcNarration(currencyText(String(text),{literal:literalCurrency})).replace(/\{(?:name|characterName)\}|\(캐릭터\s*이름\)|\[캐릭터\s*이름\]|캐릭터\s*이름/g,()=>name);
}

function moneyField(label,value=1,max=player.gold){
 const scale=REGIONS[player.region]?.continent==='east'?2:1,unit=scale===2?'문':'동화';
 const wrap=document.createElement('label'),caption=document.createElement('span'),input=document.createElement('input');
 caption.textContent=label+' ('+unit+')';input.type='number';input.min=String(scale);input.step=String(scale);input.max=String(Math.max(0,max)*scale);input.value=String(value*scale);input.setAttribute('aria-label',caption.textContent);
 wrap.append(caption,input);return {wrap,input,caption,get:()=>Number(input.value)/scale};
}
