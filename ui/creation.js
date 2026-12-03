"use strict";

let creatorBodyMode=null;
const BODY_TRAIT_GROUPS=[
  ['missing_','신체 결손','신체 그림에서 결손 부위를 선택합니다.'],
  ['congenital_','선천적 결손','같은 부위의 일반 결손을 먼저 선택해야 합니다.'],
  ['weakPart_','약점','선택한 부위가 중요부위가 됩니다.']
];

function renderBodyTraitDialog(info) {
  const [prefix,label,description]=BODY_TRAIT_GROUPS.find(([key])=>key===creatorBodyMode);
  $('body-trait-title').textContent=label;
  const parts=partMaximums(100,info.hasTail,'humanoid');
  const dummy={name:draft.name,body:{parts:Object.fromEntries(Object.entries(parts).map(([part,max])=>[part,{hp:max,max}]))},current:{hp:100}};
  const options=Object.fromEntries(Object.keys(parts).map(part=>{
    const id=prefix+part, trait=TRAITS[id], selected=draft.traits.includes(id);
    const eligible=!!trait && trait.requires.every(key=>draft.traits.includes(key)) && !traitConflict(id);
    const name=trait?.name || BODY_PARTS[part];
    const label=eligible || selected ? name+" / "+(trait.cost<0?'+':"-")+Math.abs(trait.cost) : name+" / 선택 불가";
    return [part,{id,selected,eligible,label}];
  }));
  const figure=bodyFigure(dummy,false,{
    worn:{},
    partLabel:part=>options[part].label,
    select(part){
      const option=options[part];
      if (option.eligible || option.selected) toggleTrait(option.id);
    }
  });
  figure.classList.add('trait-body-picker');
  for (const control of figure.children) {
    const part=Object.keys(parts).find(key=>control.className?.split(' ').includes('body-'+key));
    if (!part) continue;
    const {selected,eligible}=options[part];
    control.disabled=!selected && !eligible;
    if (selected) control.classList.add('trait-body-selected');
    control.setAttribute('aria-pressed',String(selected));
  }
  const available=Object.values(options).filter(option=>option.eligible).map(option=>option.id);
  $('body-trait-options').replaceChildren(paragraph(description),figure,
    paragraph("선택 가능 부위 / "+(available.map(id=>TRAITS[id].name).join(', ') || '없음')));
}


// ui/creation.js: 관련 기능을 한 곳에 모아 관리합니다.
function renderCreator() {
  if (!draft) return;
  if (!raceInfo(draft).hasTail) draft.traits = draft.traits.filter(id => ![TRAITS[id]?.flags?.missingPart, TRAITS[id]?.flags?.congenitalPart].includes("tail"));
  Object.assign(draft, normalizeAppearance(draft));
  $('name-input').value = draft.name || '';
  if (draft.races.includes('beast') && !Object.values(BEAST_TYPES).some(t => t.name === draft.beast || t.shortName === draft.beast)) draft.beast = Object.values(BEAST_TYPES)[0]?.name || '';
  draft.subraces||={};
  for(const id of selectedRaceParents(draft)){const parent=RACES[id]?.parentRace;if(parent&&draft.races.includes(parent))draft.subraces[parent]||=id;}
  const info = raceInfo(draft);
  const profile=FaceRig.phenotype(draft);
  const ancestry=JSON.stringify([draft.races,selectedRaceParents(draft)]);
  if(draft.faceAncestry!==ancestry){if(draft.races.length>1)draft.height=Math.round((info.min+info.max)/2);draft.faceAncestry=ancestry;draft.skin=profile.skin;draft.pupil=profile.pupil;draft.faceAccessoriesAuto=true;delete draft.faceAccessories;delete draft.appearanceCategories;}
  // Persist the selected subtype so runtime portraits use the same anatomy.
  if(draft.races.length===1)draft.subrace=resolveRace(draft).id;

  draft.height = clamp(draft.height, info.min, info.max);
  draft.startingAge=clamp(Math.floor(draft.startingAge??18),CONTENT_DATA.settings.startingAge.minimum,Math.floor(lifespanForDraft(draft)));
  $('age-input').min=CONTENT_DATA.settings.startingAge.minimum;$('age-input').max=Math.floor(lifespanForDraft(draft));$('age-input').value=draft.startingAge;
  $('age-label').textContent="나이 / 수명 "+Math.floor(lifespanForDraft(draft))+"세 / 인과 +"+startingAgeBonus();
  $("creator-points").textContent = `잔여 인과 ${meta.bank - draftCost()}`;
  $("appearance-options").replaceChildren(...[fieldSelect("성별", draft.gender, ["여성", "남성"], v => {
    draft.gender = v; syncPlayerPortrait();
  })], fieldSelect("머리스타일", draft.hairStyle, appearancePricedOptions('hairStyle',appearanceChoices('hairStyles')), v => {
    draft.hairStyle = v; renderCreator();
  }), fieldSelect("머리색 / 털색", draft.hair, appearancePricedOptions('hair',COLORS), v => {
    draft.hair = v; renderCreator();
  }), fieldSelect("눈색", draft.eyes, appearancePricedOptions('eyes',COLORS), v => {
    draft.eyes = v; renderCreator();
  }), fieldSelect("동공", draft.pupil, appearancePricedOptions('pupil',appearanceChoices('pupils')), v => {
    draft.pupil = v; renderCreator();
  }), fieldSelect("눈매", draft.eyeShape, appearancePricedOptions('eyeShape',["둥근", "부드러운", "표준", "날카로운", "처진"]), v => {
    draft.eyeShape = v; renderCreator();
  }), fieldSelect("피부색", draft.skin, appearancePricedOptions('skin',appearanceChoices('skinColors')), v => {
    draft.skin = v; renderCreator();
  }));
  const roots = Object.entries(RACES).filter(([, r]) => !r.raceType || r.raceType === 'normal');
  draft.hybridMode = draft.races.length > 1;
  const mixed = draft.hybridMode;
  $('race-options').replaceChildren(...roots.map(([id, r]) => {
    const tab = button(r.name, () => {
      if(draft.races.includes(id)){draft.races=draft.races.filter(x=>x!==id);}else draft.races.push(id);
      draft.hybridMode=draft.races.length>1;
      draft.subrace = null;
      if(draft.races.includes(id)&&raceChildren(id).length&&typeof CreatorBook!=='undefined')CreatorBook.state.pendingSubtype=id;
      renderCreator();
    });
    tab.setAttribute('aria-pressed', String(draft.races.includes(id)));
    return tab;
  }));
  const resolved = resolveRace(draft);
  renderRaceOverview(info, mixed);
  $('race-subtypes').replaceChildren();
  for(const parent of draft.races){const children=raceChildren(parent);if(!children.length)continue;
   $('race-subtypes').append(fieldSelect((draft.races.length>1?RACES[parent].name+" / ":'')+'아종',draft.subraces[parent]||children[0][0],children.map(([id,r])=>[id,r.name]),id=>{draft.subraces[parent]=id;if(draft.races.length===1)draft.subrace=id;draft.beast=RACES[id].shortName||RACES[id].name;renderCreator();}));
  }
  const backgroundRoot = $('background-options');
  backgroundRoot.replaceChildren();
  for (const [id, b] of Object.entries(CONTENT_DATA.tables.backgrounds || {})) {
    if (!backgroundVisible(id)) continue;
    const card = document.createElement('article');
    card.className = 'trait-card' + (draft.background === id ? ' selected' : '');
    const title = document.createElement('h4');
    title.textContent = `${b.name} / ${b.cost < 0 ? '+' + -b.cost : "-" + b.cost}`;
    const select = button(draft.background === id ? '선택됨' : '선택', () => {
      draft.background = id;
      renderCreator();
    });
    select.setAttribute('aria-pressed', String(draft.background === id));
    card.append(title, paragraph(b.description), select);
    backgroundRoot.append(card);
  }
  $("height-input").min = info.min;
  $("height-input").max = info.max;
  $("height-input").value = draft.height;
  $("height-label").textContent = `키 ${draft.height}cm`;
  $('handedness-options').replaceChildren(...HANDEDNESS_OPTIONS.map(id => {
    const trait = TRAITS[id];
    const selected = draft.handedness === id;
    const card = document.createElement('article');
    card.className = 'trait-card' + (selected ? ' selected' : '');
    const select = button(trait.name + (trait.cost ? " / "+(trait.cost>0?"-":'+')+Math.abs(trait.cost) : ''), () => {
      draft.handedness = id;
      renderCreator();
    });
    select.setAttribute('aria-pressed', String(selected));
    card.append(select, traitDescription(trait));
    return card;
  }));
  $('orientation-options').replaceChildren(...Object.entries(ORIENTATIONS).map(([id,label])=>{
    const option=button(label,()=>{draft.orientation=id;renderCreator();});
    option.setAttribute('aria-pressed',String(draft.orientation===id));
    return option;
  }));
  const traits = Object.entries(TRAITS).filter(([id]) => !HANDEDNESS_OPTIONS.includes(id) && !TRAITS[id].acquiredByGraft && !TRAITS[id].acquiredOnly && !BODY_TRAIT_GROUPS.some(([prefix])=>id.startsWith(prefix)));
  for (const id of ['body-traits','mind-traits']) $(id).replaceChildren();
  for (const [prefix,label,description] of BODY_TRAIT_GROUPS) {
    const selected=draft.traits.filter(id=>id.startsWith(prefix));
    const card=document.createElement('article');
    card.className='trait-card drawback'+(selected.length?' selected':'');
    card.dataset.bodyGroup=prefix;
    const title=document.createElement('h4');
    title.textContent=label;
    card.append(paragraph('신체','trait-category'),title,paragraph(description),
      button('선택',()=>{
        creatorBodyMode=prefix;
        renderBodyTraitDialog(raceInfo(draft));
        $('body-trait-dialog').showModal();
      }));
    if (selected.length) card.append(paragraph(selected.map(id=>TRAITS[id].name).join(', ')));
    $('mind-traits').append(card);
  }
  if ($('body-trait-dialog').open) renderBodyTraitDialog(info);
  const shown = new Set();
  function showTrait(id, t, root) {
      if (shown.has(id) || !t.requires.every(parent => draft.traits.includes(parent))) return;
      shown.add(id);
      const selected = draft.traits.includes(id),
        card = document.createElement("article");
      card.dataset.traitId=id;
      card.className = "trait-card" + (selected ? " selected" : "") + (t.cost < 0 ? " drawback" : "");
      const h = document.createElement("h4");
      h.textContent = `${t.name} / ${t.cost >= 0 ? "-" + t.cost : "+" + -t.cost}`;
      const select = button(selected ? "선택 해제" : "선택", () => toggleTrait(id), !selected && traitConflict(id));
      select.setAttribute("aria-pressed", String(selected));
      select.setAttribute("aria-label", t.name + (selected ? " 선택 해제" : " 선택"));
      card.append(paragraph(t.category || t.group, 'trait-category'), h, traitDescription(t), select);
      root.append(card);
      for (const [child, trait] of traits) {
        if (trait.requires.includes(id)) showTrait(child, trait, root);
      }
  }
  for (const [id, trait] of traits.filter(([,t]) => !t.requires.length)) {
    showTrait(id, trait, $(trait.cost < 0 ? 'mind-traits' : 'body-traits'));
  }
  for (const [id, trait] of traits) {
    showTrait(id, trait, $(trait.cost < 0 ? 'mind-traits' : 'body-traits'));
  }
  $("goal-options").replaceChildren(...Object.entries(GOALS).map(([id, g]) => {
    const b = button(`${g.name} / ${g.description}`, () => {
      draft.goal = id;
      renderCreator();
    });
    b.setAttribute("aria-pressed", String(draft.goal === id));
    return b;
  }));
  $("side-goal-options").replaceChildren(...Object.entries(SIDE_GOALS).map(([id, g]) => {
    const b = button(`${g.name} / ${g.description}`, () => {
      draft.sideGoals = draft.sideGoals.includes(id) ? draft.sideGoals.filter(x => x !== id) : [...draft.sideGoals, id];
      renderCreator();
    });
    b.setAttribute("aria-pressed", String(draft.sideGoals.includes(id)));
    return b;
  }));
  $('portrait-options').replaceChildren();renderPortraitOptions($('portrait-options'));syncPlayerPortrait();
  renderStartingRegion();
  renderStartingPossessions();
  renderTraitSummary();
  const s = draftStats(),
    invalid = DEATH_STATS.filter(k => s[k] <= 0);
  $("creation-stats").textContent = Object.entries(STAT_DEFS).map(([k, d]) => `${d.label} ${s[k]}`).join(" / ");
  $("creation-warning").textContent = !validStartingPossessions(draft)?'가방 용량 초과.':invalid.length ? `시작 불가: ${invalid.map(k => STAT_DEFS[k].label).join(", ")} 0 이하.` : meta.bank < draftCost() ? "잔여 인과 부족." : '';
  if (!draft.races.length) $('creation-warning').textContent = '종족 미선택.';
  if (mixed && draft.races.length < 2) $('creation-warning').textContent = '혼혈: 종족 2개 이상.';
  $("create-button").disabled = !draft.races.length || !validStartingPossessions(draft)||!draft.handedness || !draft.orientation || invalid.length > 0 || meta.bank < draftCost() || mixed && draft.races.length < 2;
  renderLibraryCreatorStage();
  if (!info.hasTail) {
    for (const root of [$('body-traits'), $('mind-traits')]) for (const card of root.children) {
      if (card.textContent.includes(TRAITS.missing_tail.name) || card.textContent.includes(TRAITS.congenital_tail.name)) card.hidden = true;
    }
  }
  renderCreatorBook();
}
function showCreator() {
  if (hasRun && !player.dead) {
    showGame();
    return;
  }
  stopTypewriter();
  libraryScene=null;
  draft = newDraft();
  $("title-screen").hidden = true;
  $("game-screen").hidden = true;
  $("save-button").hidden = true;
  $("creator-screen").hidden = false;
  document.body.classList.remove("game-active");
  renderCreator();
  window.scrollTo(0, 0);
}

// 종족의 결정에 필요한 정보부터 배치하고 긴 문장은 접어서 읽도록 구성합니다.
function raceFact(label, value) {
  const cell = document.createElement('div');
  cell.className = 'race-fact';
  const caption = document.createElement('span'),
    content = document.createElement('strong');
  caption.textContent = label;
  content.textContent = value;
  cell.append(caption, content);
  return cell;
}
function raceDisclosure(title, content, className = '') {
  const block = document.createElement('details'),
    summary = document.createElement('summary');
  block.className = 'race-disclosure ' + className;
  block.open = false;
  summary.textContent = title;
  block.append(summary, content);
  return block;
}
function renderRaceOverview(info, mixed) {
  const root = $('race-description');
  const raceKey = info.id + ':' + draft.races.slice().sort().join('+');
  const oldRules = root.dataset.raceKey === raceKey && [...root.children].find(node => node.className?.includes('race-rules-details'))?.open;
  root.dataset.raceKey = raceKey;
  root.replaceChildren();
  const header = document.createElement('div');
  header.className = 'race-overview-heading';
  const name = document.createElement('h3');
  name.textContent = info.name;
  header.append(name, paragraph(`${info.cost}`, 'race-cost'));
  root.append(header);
  if (mixed) root.append(paragraph(`${draft.races.length}종족 조합 / ${draft.races.map(id => RACES[id].name).join(' + ')}`, 'race-mixture'));
  const description = info.description || '종족 이야기가 아직 전해지지 않았습니다.';
  const short = info.shortDescription || (description.length > 100 ? description.slice(0, 97).trim() + "..." : description);
  const tagline = paragraph(short, 'race-tagline');
  tagline.tabIndex = 0;
  tagline.setAttribute('aria-label', '종족 설명: 마우스를 올리거나 초점을 맞추면 전체 설명');
  const expand = () => { tagline.textContent = formatCharacterText(description); };
  const collapse = () => { tagline.textContent = formatCharacterText(short); };
  tagline.addEventListener('mouseenter', expand);
  tagline.addEventListener('mouseleave', collapse);
  tagline.addEventListener('focus', expand);
  tagline.addEventListener('blur', collapse);
  tagline.addEventListener('click', () => { tagline.textContent = tagline.textContent === formatCharacterText(short) ? formatCharacterText(description) : formatCharacterText(short); });
  root.append(tagline);
  const region = REGIONS[startingRegion(draft)],
    facts = document.createElement('div');
  facts.className = 'race-facts';
  facts.append(raceFact('수명', `${info.life}년`), raceFact('키', `${info.min}~${info.max}cm`), raceFact('시작 지역', `${CONTINENTS[region.continent].name} / ${region.name}`));
  root.append(facts);
  const stats = document.createElement('div');
  stats.className = 'race-stat-groups';
  for (const [label, positive] of [['강점', true], ['약점', false]]) {
    const group = document.createElement('div');
    group.className = 'race-stat-group';
    const title = document.createElement('h4');
    title.textContent = label;
    group.append(title);
    const values = Object.entries(info.stats).filter(([, n]) => positive ? n > 0 : n < 0);
    if (!values.length) group.append(paragraph('없음', 'race-stat-neutral'));
    for (const [key, value] of values) group.append(paragraph(`${STAT_DEFS[key]?.label || key} ${value > 0 ? '+' : ''}${value}`, 'race-stat-chip ' + (positive ? 'race-stat-positive' : 'race-stat-negative')));
    stats.append(group);
  }
  root.append(stats);

  const rules = document.createElement('div');
  rules.className = 'race-rules';
  const abilities = info.abilities || [];
  rules.append(paragraph('재능: ' + (abilities.map(id => RACIAL_ABILITIES[id] || id).join(" / ") || '없음')));
  if (info.elementAffinity) rules.append(paragraph('속성 친화: ' + ELEMENTS[info.elementAffinity]));
  for (const [key, ratio] of Object.entries(info.resist || {})) if (ratio !== 1) rules.append(paragraph(`${ELEMENTS[key] || key} 피해 ${ratio < 1 ? Math.round((1 - ratio) * 100) + '% 감소' : Math.round((ratio - 1) * 100) + '% 증가'}`));
  if (info.physicalResistance !== 1) rules.append(paragraph(`물리 피해 ${Math.round(info.physicalResistance * 100)}% 적용`));
  const immune = info.flags?.immuneStatuses || [];
  if (immune.length) rules.append(paragraph('상태 면역: ' + immune.map(id => STATE_LABELS[id] || id).join(" / ")));
  for (const [id, ratio] of Object.entries(info.statusResistance || {})) if (ratio !== 1) rules.append(paragraph(`${STATE_LABELS[id] || id}에 걸릴 확률 ${Math.round(ratio * 100)}% 적용`));
  if (info.racialArts?.length) rules.append(paragraph('타고난 전투술: ' + info.racialArts.map(id => ARTS[id]?.name || id).join(" / ")));
  if (info.mechanicsDescription) rules.append(paragraph(info.mechanicsDescription));
  if (!info.mechanicsDescription && !abilities.length && !Object.keys(info.resist || {}).length) rules.append(paragraph('추가로 적용되는 특수 규칙은 없습니다.'));
  const ruleDetails = raceDisclosure("재능 / 저항 / 특수 규칙 보기", rules, 'race-rules-details');
  ruleDetails.open = !!oldRules;
  root.append(ruleDetails);
}

const TRAIT_STATUS_RATIOS = {
  diseaseDamage:'질병 능력치 감소량', poisonDamage:'독 피해', curseDamage:'저주의 10일 주기 능력치 감소량',
  painMultiplier:"고통의 SP / 공격력 감소량", bleedGain:'받는 출혈 스택', fearChance:'공포 확률',
  controlChance:'정신 지배 확률', debuffAmount:'능력치 감소량'
};
const TRAIT_STATUS_IMMUNITIES = {
  poisonImmune:"독 / 중독", fearImmune:'공포', painImmune:'고통 상태', sleepImmune:'전투 중 기면증'
};
const CHOICE_ONLY_FLAGS = ['stealth','calm','distracted','swim'];
function traitStatusRows(flags = {}) {
  const rows = [];
  for (const [key, label] of Object.entries(TRAIT_STATUS_RATIOS)) {
    if (flags[key] === undefined) continue;
    const value = flags[key];
    rows.push([label + " x" + value, value < 1 ? 1 : value > 1 ? -1 : 0]);
  }
  for (const [key, label] of Object.entries(TRAIT_STATUS_IMMUNITIES)) {
    if (flags[key]) rows.push([label + ' 면역', 1]);
  }
  for (const id of flags.immuneStatuses || []) {
    rows.push([(id === 'stat' ? '능력치 감소' : STATE_LABELS[id] || id) + ' 면역', 1]);
  }
  for (const [key, value] of Object.entries(flags)) {
    if (!key.startsWith('statusDuration_')) continue;
    const id = key.slice('statusDuration_'.length);
    rows.push([(STATE_LABELS[id] || id) + " 지속 시간 x" + value, value < 1 ? 1 : -1]);
  }
  if (flags.sleepChance) rows.push(['라운드 시작 시 졸음 ' + flags.sleepChance * 100 + '%', -1]);
  if (flags.permanentPain) rows.push(['전투 중 해제 불가 고통 +' + flags.permanentPain + '스택', -1]);
  if (flags.artBleed) rows.push(['전투술 명중 시 출혈 +' + flags.artBleed + "스택 / 3턴", 1]);
  return rows;
}
function appendTraitEffectRows(box, rows) {
  if (!rows.length) return;
  const list = document.createElement('div');
  list.className = 'trait-effect-list';
  for (const [text, sign] of rows) list.append(paragraph(text,
    'trait-effect-row' + (sign > 0 ? ' is-benefit' : sign < 0 ? ' is-drawback' : '')));
  box.append(list);
}

// 서술, 능력치, 상태 효과와 선행 조건을 나누어 표시합니다.
function traitDescription(t) {
  const box = document.createElement('div');
  box.className = 'trait-description';
  const {lore, effects: authoredEffects} = splitTraitDescription(t.description);
  if (lore) box.append(paragraph(lore, 'trait-lore'));
  const effects = Object.entries(t.stats || {}).filter(([,v]) => v !== 0).map(([k,v]) =>
    [`${STAT_DEFS[k]?.label || ({inventorySlots:'물품 칸',magicSlots:'마법 칸',artSlots:'전투술 칸'})[k] || k} ${v > 0 ? '+' : ''}${v}`, v]);
  appendTraitEffectRows(box, [...effects, ...traitStatusRows(t.flags), ...authoredEffects.map(effect => [effect, 0])]);
  if (t.requires.length) box.append(paragraph("선행 / " + t.requires.map(id => TRAITS[id]?.name || id).join(" / "), 'trait-requires'));
  return box;
}

function renderTraitSummary() {
  const root = $('trait-summary'); root.replaceChildren();
  const heading = document.createElement('h3'); heading.textContent = '특성 합계'; root.append(heading);
  const chosen = draft.traits.map(id => TRAITS[id]).filter(Boolean);
  root.append(paragraph(`${chosen.length}개 선택 / 특성 비용 ${chosen.reduce((n,t)=>n+t.cost,0)}`));
  const sum = {};
  for (const t of chosen) for (const [k,n] of Object.entries(t.stats || {})) sum[k]=(sum[k]||0)+n;
  const actual=draftStats(), plain={...draft,traits:[]}, baseline=draftStats(plain);
  root.append(paragraph('능력치 합계', 'trait-summary-heading'));
  const statRows = [];
  for (const k of new Set([...Object.keys(sum), ...Object.keys(STAT_DEFS)])) {
    const delta=Math.round(((actual[k]||0)-(baseline[k]||0))*100)/100;
    if (!delta && !sum[k]) continue;
    statRows.push([`${STAT_DEFS[k]?.label || ({inventorySlots:'물품 칸',magicSlots:'마법 칸',artSlots:'전투술 칸'})[k] || k} ${delta>=0?'+':''}${delta} -> ${actual[k]||0}`, delta]);
  }
  appendTraitEffectRows(root, statRows);
  const actor={traits:draft.traits};
  if (hasFlag(actor,'fixedHp')) root.append(paragraph('최대 체력 1 고정'));
  if (hasFlag(actor,'fixedDef')) root.append(paragraph('최종 부위 방어 1 고정'));
  root.append(paragraph('효과 합계', 'trait-summary-heading'));
  const flags={};
  for(const t of chosen) for(const [k,v] of Object.entries(t.flags||{})) {
    if(Array.isArray(v)) flags[k]=[...new Set([...(flags[k]||[]),...v])];
    else if(typeof v==='number') flags[k]=(flags[k]??1)*v;
    else if(typeof v==='boolean') flags[k]=!!flags[k]||v;
    else flags[k]=v;
  }
  const labels={sleep:'수면 효율',gainMultiplier:'양수 능력치 획득',ageChaMultiplier:'노화 매력 감소',dailyRecovery:'일일 부위 회복',autoMiss:'공격 전체 빗나감 확률',friendlyFire:'아군 오사 확률'};
  const bools={skipChant:'마법의 영창 없이 즉시 발동',ageMuscle:"노화 힘 / 민첩 감소 무시",ageBeauty:'노화 매력 감소 무시',noAmbush:'기습 선제 행동력 무효',seePower:'적 전투력 확인',noFatigue:'피로도 사용 안 함',noAgingLoss:'모든 노화 능력치 감소 무시'};
  const statusFlags = {...flags};
  if (flags.fearImmune) delete statusFlags.fearChance;
  if (flags.sleepImmune) delete statusFlags.sleepChance;
  if (flags.immuneStatuses?.includes('control')) delete statusFlags.controlChance;
  appendTraitEffectRows(root, traitStatusRows(statusFlags));
  for(const [k,v] of Object.entries(flags)) {
    if (CHOICE_ONLY_FLAGS.includes(k) || k in TRAIT_STATUS_RATIOS || k in TRAIT_STATUS_IMMUNITIES ||
        k.startsWith('statusDuration_') || ['immuneStatuses','sleepChance','permanentPain','artBleed'].includes(k)) continue;
    if(['fixedHp','fixedDef','growthQuarter','regen','phaseStatMultiplier'].includes(k) || k==='deathThreshold' && flags.thirdPhase)continue;
    if(k==='handedness')root.append(paragraph(TRAITS[v].description));
    else if(k==='missingPart'||k==='congenitalPart')root.append(paragraph((k==='missingPart'?'시작 결손: ':'선천 결손: ')+chosen.filter(t=>t.flags[k]).map(t=>BODY_PARTS[t.flags[k]]).join(" / ")));
    else if(k==='element')root.append(paragraph('속성 재능: '+chosen.filter(t=>t.flags.element).map(t=>ELEMENTS[t.flags.element]).join(" / ")));
    else if((k==='gainMultiplier' && flags.growthQuarter)||(k==='fearChance' && flags.fearImmune)||(k==='controlChance' && (flags.immuneStatuses||[]).includes('control')))continue;
    else if(labels[k])root.append(paragraph(labels[k]+': '+(k==='dailyRecovery'?v+' /일':['autoMiss','friendlyFire','sleepChance'].includes(k)?(v*100)+'%':v+'배')));
    else if(bools[k])root.append(paragraph(bools[k]));
    else {
      const t = chosen.find(t => k in t.flags);
      const {lore, effects} = splitTraitDescription(t.description);
      const detail = effects.join(" / ") || lore.split('\n').slice(1).filter(line => line && !line.includes('자동추가')).join(' ');
      if (detail) root.append(paragraph(t.name + " / " + detail, 'trait-effect-row'));
    }
  }
  if(flags.thirdPhase || flags.deathThreshold)root.append(paragraph('최종 능력치: '+(flags.thirdPhase?'80%':'90%')+' 적용 (페이즈 간 중복 없음)'));
  if(flags.growthQuarter)root.append(paragraph('시작 후 양수 성장량: 25% 고정 (둔재와 중복 감소하지 않음)'));
  
}
