'use strict';

// 브라우저에서 독립적으로 실행됩니다. 게임 로직이나 임의의 JS 코드는 실행하지 않습니다.
const E = EditorCore,
  el = id => document.getElementById(id);
let goodsView='all';
let project = E.clone(CONTENT_DATA),
  category = 'events',
  selected = 'intro',
  rawMode = false,
  dirty = false,
  checkTimer = null;
const DRAFT_KEY = 'eldria-content-studio-v1';
const editSession=new EditorWorkflow.Session(),draftStore=new EditorWorkflow.DraftStore(DRAFT_KEY),folderWriter=new EditorWorkflow.FolderWriter(E.parse);
let applyDirectory=null,applying=false,previewTimer=null,rawBaseline=null;
const node = (tag, text, className) => {
  const n = document.createElement(tag);
  if (text !== undefined) n.textContent = text;
  if (className) n.className = className;
  return n;
};
function action(text, fn, css = '') {
  const b = node('button', text, css);
  b.type = 'button';
  b.addEventListener('click', fn);
  return b;
}
function status(text) {
  el('status').textContent = text;
}
function table() {
  return category === 'settings' ? null : project.tables[category];
}
function visibleEntries(){return category==='goods'?E.catalogueEntries(project,goodsView):Object.entries(table()||{});}
function entry() {
  return category === 'settings' ? project.settings : table()?.[selected];
}
function mark() {
 dirty=true;editSession.touch();status("미적용 / 편집 중 - 변경사항 적용을 눌러 저장하세요.");
 clearTimeout(checkTimer);clearTimeout(previewTimer);
 previewTimer=setTimeout(renderPreview,150);
 checkTimer=setTimeout(async()=>{refreshReferenceOptions();inspect();try{await draftStore.save(project);el('restore').hidden=false;}catch{status('임시 저장 공간이 부족합니다. 변경사항 적용 또는 파일 내보내기를 사용하세요.');}},1200);
}
function nav() {
  el('categories').replaceChildren(...Object.entries(E.categories).flatMap(([id,label])=>id==='goods'?[[id,label],['foods','음식'],['plants','식물']]:[[id,label]]).map(([id, label]) => {
    const b = action(label, () => {goodsView=id==='foods'?'foods':id==='plants'?'plants':'all';switchTo(id==='foods'||id==='plants'?'goods':id);});
    b.setAttribute('aria-pressed', String((id==='foods'||id==='plants')?goodsView===id:category===id&&goodsView==='all'));
    return b;
  }));
}
function switchTo(id) {
  if (rawMode && !applyRaw(false)) return;
  category = id;
  activeGoodsFolder='';
  selected = visibleEntries()[0]?.[0] || null;
  rawMode = false;
  nav();
  list();
  form();
  inspect();
}
let activeGoodsFolder='';
function goodsFolderState(){project.editorFolders||={};return project.editorFolders[category]||=( {folders:{},items:{}} );}
function folderPath(id){const f=goodsFolderState().folders,names=[],seen=new Set();while(id&&f[id]&&!seen.has(id)){seen.add(id);names.unshift(f[id].name);id=f[id].parent;}return names.join('/');}
function folderDestination(path){const state=goodsFolderState();let parent='';for(const name of path.split('/').map(v=>v.trim()).filter(Boolean)){let id=Object.keys(state.folders).find(id=>state.folders[id].name===name&&(state.folders[id].parent||'')===parent);if(!id){id='folder_'+Date.now().toString(36)+'_'+Object.keys(state.folders).length;state.folders[id]={name,parent:parent||null};}parent=id;}return parent;}
function renderGoodFolders(items,search){
 const root=el('entries'),state=goodsFolderState();if(activeGoodsFolder&&!state.folders[activeGoodsFolder])activeGoodsFolder='';
 root.append(node('p','폴더: '+(folderPath(activeGoodsFolder)||(E.categories[category]||'전체')),'folder-path'));
 const tools=node('div',undefined,'folder-tools');
 tools.append(action('새 폴더',()=>{const name=prompt('현재 폴더 아래 새 폴더 이름 또는 경로');if(!name)return;activeGoodsFolder=folderDestination([folderPath(activeGoodsFolder),name].filter(Boolean).join('/'));mark();list();}),action('선택 항목 이동',()=>{if(!selected||!table()[selected])return;const path=prompt('이동할 폴더 경로 (예: 무기/검/단검, 빈 값은 최상위)',folderPath(state.items[selected]));if(path===null)return;state.items[selected]=folderDestination(path);mark();list();}),action('폴더 이름 변경',()=>{if(!activeGoodsFolder)return;const name=prompt('폴더 이름',state.folders[activeGoodsFolder].name);if(!name||name.includes('/'))return;state.folders[activeGoodsFolder].name=name;mark();list();}),action('폴더 이동',()=>{if(!activeGoodsFolder)return;const path=prompt('상위 폴더 경로 (빈 값은 최상위)');if(path===null)return;const destination=folderDestination(path);let cursor=destination;while(cursor){if(cursor===activeGoodsFolder){status('자기 자신이나 하위 폴더로 이동할 수 없습니다.');return;}cursor=state.folders[cursor]?.parent;}state.folders[activeGoodsFolder].parent=destination||null;mark();list();}),action('폴더 해제',()=>{if(!activeGoodsFolder)return;const parent=state.folders[activeGoodsFolder].parent||'';for(const id of Object.keys(state.items))if(state.items[id]===activeGoodsFolder)state.items[id]=parent;for(const f of Object.values(state.folders))if(f.parent===activeGoodsFolder)f.parent=parent||null;delete state.folders[activeGoodsFolder];activeGoodsFolder=parent;mark();list();}));root.append(tools);
 if(activeGoodsFolder)root.append(action('↰ 상위 폴더',()=>{activeGoodsFolder=state.folders[activeGoodsFolder].parent||'';list();}));
 if(!search)for(const [id,f]of Object.entries(state.folders))if((f.parent||'')===activeGoodsFolder && (category!=='goods'||goodsView==='all'||items.some(([item])=>{let cursor=state.items[item];while(cursor){if(cursor===id)return true;cursor=state.folders[cursor]?.parent;}return false;})))root.append(action('📁 '+f.name,()=>{activeGoodsFolder=id;list();},'folder-entry'));
 for(const [id,value]of items){if(search?!((id+' '+(value.name||value.title||'')).toLowerCase().includes(search)):(state.items[id]||'')!==activeGoodsFolder)continue;const b=action('',()=>{if(rawMode&&!applyRaw(false))return;selected=id;list();form();inspect();});b.append(node('span',value.name||value.title||id),node('small',search?folderPath(state.items[id])+" / "+id:id));b.setAttribute('aria-pressed',String(selected===id));root.append(b);}
}
function list() {
  const preset = el('preset'),
    oldPreset = preset.value;
  preset.replaceChildren();
  for (const key of Object.keys(E.presets[category] || {
    default: null
  })) {
    const option = node('option', {
      normal: category === 'races' ? '일반 종족' : '일반 이벤트',
      subspecies: '아종',
      hybrid: '혼혈',
      combat: '전투 이벤트',
      shop: '상점 이벤트',
      smallHealingPotion: '물약',
      equipment: '방어구',
      weapon: '무기',
      basicMagicBook: '학습 서적',
      default: '기본 템플릿'
    }[key] || key);
    option.value = key;
    preset.append(option);
  }
  if ([...preset.options].some(o => o.value === oldPreset)) preset.value = oldPreset;
  preset.hidden = category === 'settings';
  const items = visibleEntries(),
    search = el('search').value.trim().toLowerCase();
  el('category-name').textContent = category==='goods'&&goodsView!=='all'?goodsView==='foods'?'음식':'식물':E.categories[category] || "시작 / 전투 설정";
  el('count').textContent = items.length + '개';
  el('entries').replaceChildren();
  if(category!=='settings'){renderGoodFolders(items,search);for(const id of ['new','copy','delete'])el(id).disabled=id!=='new'&&!entry();return;}
  for (const [id, value] of items) {
    if (!`${id} ${value.name || value.title || ''}`.toLowerCase().includes(search)) continue;
    const b = action('', () => {
      if (rawMode && !applyRaw(false)) return;
      selected = id;
      list();
      form();
      inspect();
    });
    b.append(node('span', value.name || value.title || id), node('small', id));
    b.setAttribute('aria-pressed', String(selected === id));
    el('entries').append(b);
  }
  for (const id of ['new', 'copy', 'delete']) el(id).disabled = category === 'settings' || id !== 'new' && !entry();
}
function addNew(copy = false) {
  const value = copy ? entry() : category==='goods'&&goodsView!=='all'?E.templates.goods:E.presets[category]?.[el('preset').value] || E.templates[category];
  if (!value) return;
  const suggested = copy ? selected + '_copy' : 'new_' + category.replace(/s$/, '');
  const id = prompt('고유 ID를 입력하세요. 다른 항목에서 참조하므로 생성 후에는 바꾸지 않는 것을 권장합니다.', suggested);
  if (!id) return;
  if (!/^[A-Za-z][A-Za-z0-9_+.-]*$/.test(id) || !E.safeKey(id) || Object.hasOwn(table(), id)) return alert('영문자로 시작하는 중복되지 않는 ID를 입력하세요.');
  table()[id] = E.clone(value);
  if(!copy&&category==='goods'&&goodsView!=='all'){Object.assign(table()[id],{kind:'item',stackable:true,category:goodsView==='foods'?'음식':'식물',effects:goodsView==='foods'?{restore:{hp:5}}:{}});if(goodsView==='plants')table()[id].plant={type:'herb',edible:false};}
  if(category!=='settings')goodsFolderState().items[id]=activeGoodsFolder;
  selected = id;
  mark();
  list();
  form();
  inspect();
}
function removeEntry() {
  if (!entry() || !confirm('이 항목을 삭제할까요? 다른 항목에서 참조 중이면 데이터 검사에 오류가 표시됩니다.')) return;
  if(category==='goods')delete goodsFolderState().items[selected];
  delete table()[selected];
  selected = visibleEntries()[0]?.[0] || null;
  mark();
  list();
  form();
  inspect();
}
function getAt(path) {
  return path.reduce((v, k) => v[k], entry());
}
function parentAt(path) {
  return getAt(path.slice(0, -1));
}
function change(path, value) {
  parentAt(path)[path.at(-1)] = value;
  if ((category === 'enemies' || category === 'named') && path[0] === 'stats') renderPreview();
  mark();
}
function removeAt(path) {
  const p = parentAt(path),
    key = path.at(-1);
  if (Array.isArray(p)) p.splice(key, 1);else delete p[key];
  mark();
  form();
  inspect();
}
function emptyValue(type) {
  return {
    text: '',
    number: 0,
    boolean: false,
    object: {},
    array: [],
    null: null
  }[type];
}
// 참조 후보는 매번 현재 편집 데이터에서 다시 만듭니다.
function fieldSuggestions(path) {
  const key = path.at(-1);
  const value = getAt(path);
  if (path.length === 0) {
    const base = {
      ...(E.optional[category] || E.templates[category] || {})
    };
    if (category === 'settings') return {
      ...project.settings,
      playerResist: {}
    };
    if (category === 'races') return {
      ...E.templates.races,
      ...base,
      startRegion: null,
      raceType: 'normal',
      parentRace: 'human',
      ingredients: ['human', 'elf'],
      mixCount: 2,
      resist: {},
      hasTail: false
    };
    if (['traits', 'goods', 'goals', 'sideGoals', 'allies', 'enemies', 'named'].includes(category)) base.resist = {};
    if (category === 'goods') {
      base.baseItem = null;
    }
    if (category === 'regions') {
      base.residentWeights = {};
    }
    if (['magic', 'arts'].includes(category)) {
      base.requiredAbility = null;
      base.area = 'single';
      base.description = '';
    }
    if (['enemies', 'allies', 'npcs', 'named'].includes(category)) {
      base.race = 'human';
      base.applyRaceStats = false;
      base.physicalResistance = 1;
      base.inventory = {};
      base.possessions = [];
      base.knownMagic = [];
      base.knownArts = [];
    }
    if (category === 'regions') base.neighbors = {};
    return base;
  }
  if (key === 'resist' || key === 'playerResist') return Object.fromEntries(['none', 'water', 'fire', 'wind', 'earth', 'light', 'dark'].map(id => [id, 1]));
  if (key === 'neighbors') return Object.fromEntries(Object.keys(project.tables.regions).map(id => [id, 6]));
  if (key === 'inventory') return Object.fromEntries(Object.keys(project.tables.goods).map(id => [id, 1]));
  if (path.includes('outcomes') && !Array.isArray(value) && typeof value === 'object' && path.at(-2) === 'outcomes') return {
    weight: 1,
    conditions: {},
    excludeConditions: [],
    resultText: '결과 서술',
    effects: {},
    nextEvent: 'camp',
    random: false
  };
  if (path.includes('offers') || path.includes('possessions')) return {
    id: 'smallHealingPotion',
    chance: 1,
    min: 1,
    max: 1
  };
  if (key === 'conditions' || typeof key === 'number' && path.at(-2) === 'excludeConditions') return E.conditionFields;
  if (path.includes('statuses') && !Array.isArray(value)) return {
    id: 'bleeding',
    stacks: 1,
    turns: 3,
    chance: 1,
    part: 'torso',
    key: 'str',
    amount: -1
  };
  if (key === 'effects' && ['battleStatuses', 'worldStatuses'].includes(category)) return {
    statModifiers: {},
    statMultipliers: {},
    damagePerTurn: 0,
    damagePart: 'torso',
    resourcePerTurn: {},
    skipAction: false,
    apGainMultiplier: 1,
    apGainAdd: 0,
    apGainPercent: 0,
    apMaxAdd: 0,
    apMaxMultiplier: 1,
    apPerTurn: 0,
    apPercentPerTurn: 0,
    resourcePercentPerTurn: {},
    resourcePercentPerPeriod: {},
    resourceMultipliersPerTurn: {},
    resourceMultipliersPerPeriod: {},
    damagePercentPerTurn: 0,
    damagePercentPerPeriod: 0,
    statPerTurn: {},
    statPercentPerTurn: {},
    statPercentPerPeriod: {},
    statMultipliersPerTurn: {},
    statMultipliersPerPeriod: {},
    blockArts: false,
    blockMagic: false,
    disableDodge: false,
    damagePerPeriod: 0,
    resourcePerPeriod: {},
    statPerPeriod: {},
    randomStatLoss: 0
  };
  if (['resourcePerTurn', 'resourcePerPeriod', 'resourcePercentPerTurn', 'resourcePercentPerPeriod', 'resourceMultipliersPerTurn', 'resourceMultipliersPerPeriod'].includes(key)) return {
    hp: 0,
    sp: 0,
    mp: 0
  };
  if (['statModifiers', 'statMultipliers', 'statPerPeriod', 'statPerTurn', 'statPercentPerTurn', 'statPercentPerPeriod', 'statMultipliersPerTurn', 'statMultipliersPerPeriod'].includes(key)) return Object.fromEntries(['hp', 'sp', 'str', 'agi', 'wis', 'cha', 'mp', 'dex', 'def', 'magicPower'].map(k => [k, key === 'statMultipliers' ? 1 : 0]));
  if (['goods', 'important', 'stock'].includes(key)) return Object.fromEntries(Object.keys(project.tables[key === 'important' ? 'important' : 'goods']).map(id => [id, 1]));
  if (key === 'residentWeights') return Object.fromEntries(Object.keys(project.tables.races).map(id => [id, 1]));
  if (key === 'statusResistance') return Object.fromEntries([...Object.keys(project.tables.worldStatuses), ...Object.keys(project.tables.battleStatuses)].map(id => [id, 1]));
  if (key === 'effects') return {
    gold: 0,
    fame: 0,
    stats: {},
    restore: {
      hp: 10
    },
    goods: {},
    important: {},
    addStates: [],
    removeStates: [],
    learnMagic: [],
    learnArts: [],
    missing: [],
    cureCongenital: [],
    restoreLimb: false,
    joinNamed: Object.keys(project.tables.named)[0] || '',
    resurrectNamed: [],
    resist: {},
    ally: 'guard',
    job: 'unemployed',
    discoverAreas: []
  };
  if (key === 'restore') return {
    hp: 10,
    sp: 10,
    mp: 10
  };
  if (key === 'stats' && (path.includes('conditions') || path.includes('excludeConditions'))) return Object.fromEntries(['hp', 'sp', 'str', 'agi', 'wis', 'cha', 'mp', 'dex', 'def', 'up', 'magicPower'].map(k => [k, {
    min: 1
  }]));
  if (['stats', 'bonuses'].includes(key)) return {
    hp: 0,
    sp: 0,
    str: 0,
    agi: 0,
    wis: 0,
    cha: 0,
    mp: 0,
    dex: 0,
    def: 0,
    up: 0,
    magicPower: 0,
    sanity: 0,
    inventorySlots: 0,
    magicSlots: 0,
    artSlots: 0
  };
  if (path.includes('choices') && value && typeof value === 'object' && !Array.isArray(value)) return {
    outcomes: [],
    ...E.choice,
    random: true,
    timeHours: 0,
    fatigue: 0,
    travelTo: {
      service: 'market'
    },
    conditionMode: 'require'
  };
  if (key === 'time') return {
    periods: [],
    hours: [],
    days: {
      min: 1
    }
  };
  if (key === 'reward') return {
    gold: 0,
    xp: 0,
    goods: {},
    important: {}
  };
  if (key === 'flags') return Object.assign({}, ...Object.values(project.tables.traits).map(t => t.flags || {}));
  if ((path.includes('conditions') || path.includes('excludeConditions')) && value && typeof value === 'object') return {
    min: 0,
    max: 100
  };
  if (['gold', 'height', 'power', 'fame', 'fatigue', 'up', 'eventCount', 'days'].includes(key)) return {
    min: 0,
    max: 100
  };
  if (key === 'areas') return {
    newArea: {
      name: '새 세부 지역',
      position: 1,
      kind: 'event',
      event: 'road'
    }
  };
  return {
    name: '',
    description: '',
    min: 0,
    max: 1
  };
}
function arrayTemplate(path) {
  const key = path.at(-1);
  if (key === 'choices'||key==='victoryChoices'||key==='approaches') return E.clone(E.choice);
  if (key === 'excludeConditions') return {
    statesAll: []
  };
  if (key === 'outcomes') return {
    weight: 1,
    conditions: {},
    excludeConditions: [],
    resultText: '선택의 결과',
    effects: {},
    nextEvent: 'camp'
  };
  if(key==='enemyGroups')return {id:Object.keys(project.tables.enemies)[0],count:[1,2]};
  if (['offers','possessions','loot','foundGoods'].includes(key)) return {
    id: Object.keys(project.tables.goods)[0] || '',
    chance: .5,
    min: 1,
    max: 1
  };
  if (key === 'stockTiers') return {
    minPower: 0,
    cash: 100,
    grade: 5,
    offers: [],
    stock: []
  };
  if (key === 'statuses') return {
    id: 'bleeding',
    stacks: 1,
    turns: 3,
    chance: 1
  };
  if (['enemyCount', 'hours'].includes(key)) return 1;
  return '';
}
function isRichField(path){const key=path.at(-1);return ['text','description','shortDescription','mechanicsDescription','resultText','opening','greeting','title'].includes(key)||path.at(-2)==='paragraphs'||path.includes('choices')&&key===0;}
function attachRichEditor(wrap,input,path){
 const tools=node('div',undefined,'rich-toolbar'),preview=node('details',undefined,'rich-field-preview'),summary=node('summary','서식 미리보기'),body=node('div',undefined,'rich-text');if(path.includes('libraryIntro'))body.className+=' intro-prose';preview.append(summary,body);
 const update=()=>{if(preview.open)RichText.set(body,input.value);};input.addEventListener('input',update);preview.addEventListener('toggle',update);
 function insert(before,after=''){const a=input.selectionStart??input.value.length,b=input.selectionEnd??a,chosen=input.value.slice(a,b);input.setRangeText(before+chosen+after,a,b,'select');input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));}
 for(const[label,before,after]of [['줄바꿈','\n',''],['HTML 줄바꿈','<br>',''],['문단','<p>','</p>'],['굵게','<strong>','</strong>'],['기울임','<em>','</em>'],['밑줄','<u>','</u>'],['목록','<ul><li>','</li></ul>']])tools.append(action(label,()=>insert(before,after)));
 tools.append(action('링크',()=>{const url=prompt('링크 주소');if(url===null)return;if(!RichText.safeURL(url)){status("http / https / 메일 / 상대 경로 링크를 입력하세요.");return;}insert('<a href="'+url.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">','</a>');}));
 wrap.append(tools,preview);
}
function field(path, value) {
  if(category==='goods'&&path.length===1&&path[0]==='stackable')return node('p','중첩은 자동 적용됩니다: 장비는 개별 칸, 나머지 물품은 종류별 한 칸.','help-text');
  const key = path.at(-1),
    wrap = node('div', undefined, 'field');
  if (category === 'enemies' && path.length === 2 && path[0] === 'stats' && (typeof value === 'number' || Array.isArray(value))) {
    wrap.append(node('div', E.labels[key] || key, 'field-head'));
    const bounds = Array.isArray(value) ? [...value] : [value, value];
    for (const [index, name] of ['최솟값', '최댓값'].entries()) {
      const label = node('label', name);
      const input = node('input');
      input.type = 'number';
      input.step = 'any';
      input.value = bounds[index] ?? '';
      input.addEventListener('input', () => {
        bounds[index] = input.value === '' ? null : Number(input.value);
        change(path, [...bounds]);
      });
      label.append(input);
      wrap.append(label);
    }
    return wrap;
  }
  if (value !== null && typeof value === 'object') {
    const details = node('details'),
      summary = node('summary', (E.labels[key] || key) + ' ' + (Array.isArray(value) ? `(${value.length}개)` : ''));
    details.open = category === 'settings' ? path.length === 1 && key === 'libraryIntro' : path.length < 2;
    if (category === 'settings' && path.length === 1 && key === 'libraryIntro') wrap.id = 'intro-editor-fields';
    const children = node('div', undefined, 'children');
    summary.append(node('small', String(key), 'key'), action('?', event => {
      event.preventDefault();
      event.stopPropagation();
      showFieldHelp(path);
    }, 'field-help'));
    if (path.length) summary.append(action('제거', event => {
      event?.stopPropagation();
      removeAt(path);
    }, 'remove'));
    details.append(summary, children);
    // Closed sections must not build descendants: settings contain tens of thousands of fields.
    let built = false;
    const populate = () => {
      if (built || !details.open) return;
      built = true;
      for (const [child, v] of Object.entries(value)) children.append(field([...path, Array.isArray(value) ? Number(child) : child], v));
      if (Array.isArray(value)) children.append(action('＋ 항목 추가', () => {
        value.push(arrayTemplate(path));
        mark();
        form();
        inspect();
      })); else children.append(addObjectField(path, value));
    };
    details.addEventListener('toggle', populate);
    populate();
    wrap.append(details);
    return wrap;
  }
  const head = node('div', undefined, 'field-head'),
    label = node('label', key === 'chance' && (path.includes('offers') || path.includes('possessions')) ? ' 등장 확률 (0~1)' : key === 'chance' && path.includes('statuses') ? '부여 확률 (0~1)' : key === 'weight' && path.includes('outcomes') ? '결과 가중치' : E.labels[key] || String(key));
  label.append(node('small', String(key), 'key'));
  head.append(label, action('도움말', () => showFieldHelp(path), 'field-help'), action('제거', () => removeAt(path), 'remove'));
  wrap.append(head);
  let input;
  if (typeof value === 'boolean') {
    input = node('input');
    input.type = 'checkbox';
    input.checked = value;
    input.addEventListener('change', () => change(path, input.checked));
  } else if (value === null) {
    input = node('select');
    for (const [v, name] of [['null', '미지정 (null)'], ['text', '문자열로 변경'], ['number', '숫자로 변경'], ['object', '객체로 변경'], ['array', '배열로 변경']]) {
      const o = node('option', name);
      o.value = v;
      input.append(o);
    }
    input.addEventListener('change', () => {
      change(path, emptyValue(input.value));
      form();
    });
  } else if (typeof value === 'number') {
    input = node('input');
    input.type = 'number';
    input.step = 'any';
    input.value = value;
    input.addEventListener('input', () => {
      if (input.value !== '' && Number.isFinite(Number(input.value))) change(path, Number(input.value));
    });
  } else {
    input = node(isRichField(path) ? 'textarea' : 'input');
    input.value = value ?? '';
    if (input.tagName === 'INPUT') input.type = 'text';
    input.addEventListener('input', () => change(path, input.value));
  }
  const id = 'field-' + path.join('-');
  input.id = id;
  label.htmlFor = id;
  if (key === 'builtin' || key === 'stackDecay' && entry()?.builtin) input.disabled = true;
  if (value === null && E.options(project, category, path).length) {
    input = node('input');
    input.type = 'text';
    input.value = '';
    input.placeholder = '미지정 (null)';
    input.id = id;
    input.addEventListener('input', () => change(path, input.value || null));
  }
  const options = E.options(project, category, path);
  if (options.length && (typeof value === 'string' || typeof value === 'number' || value === null)) {
    const chooser = node('select');
    chooser.referencePath = [...path];
    chooser.referenceInput = input;
    chooser.className = 'value-choice';
    chooser.setAttribute('aria-label', (E.labels[key] || key) + ' 선택');
    const custom = node('option', '직접 입력');
    custom.value = '__custom__';
    chooser.append(custom);
    if (value === null) {
      const none = node('option', '미지정 (null)');
      none.value = '__null__';
      chooser.append(none);
    }
    for (const [v, name] of options) {
      const option = node('option', name);
      option.value = String(v);
      chooser.append(option);
    }
    const sync = () => chooser.value = options.some(([v]) => String(v) === String(input.value)) ? String(input.value) : '__custom__';
    if (value === null) chooser.value = '__null__';else sync();
    chooser.addEventListener('change', () => {
      if (chooser.value === '__custom__') {
        input.focus();
        return;
      }
      if (chooser.value === '__null__') {
        change(path, null);
        input.value = '';
        return;
      }
      const next = typeof value === 'number' ? Number(chooser.value) : chooser.value;
      change(path, next);
      input.value = next;
    });
    input.addEventListener('input', sync);
    wrap.append(chooser);
    const hint = node('small', '목록에서 고르거나 아래에 직접 입력할 수 있습니다.', 'hint');
    wrap.append(hint);
  }
  if(input.tagName==='TEXTAREA')attachRichEditor(wrap,input,path);
  wrap.append(input);
  return wrap;
}
function addObjectField(path, value) {
  const row = node('div', undefined, 'add-row'),
    select = node('select');
  select.setAttribute('aria-label', '추가할 필드');
  const defs = {
    ...fieldSuggestions(path)
  };
  if (path.length === 0 && ['magic', 'arts', 'goods'].includes(category)) defs.attackRange = category === 'magic' ? 'ranged' : 'melee';
  if (path.length === 0 && ['enemies', 'allies'].includes(category)) defs.position = 'front';
  for (const [key, v] of Object.entries(defs)) {
    if (Object.hasOwn(value, key)) continue;
    const o = node('option', (E.labels[key] || key) + " / " + key);
    o.value = key;
    select.append(o);
  }
  const add = action('필드 추가', () => {
    if (!select.value) return;
    value[select.value] = E.clone(defs[select.value]);
    mark();
    form();
    inspect();
  });
  add.disabled = !select.options.length;
  row.append(select, add, action('직접 키 추가', () => {
    const key = prompt('필드 이름 또는 참조할 항목 ID (예: str, potion, oldWell)');
    if (!key) return;
    if (!E.safeKey(key) || Object.hasOwn(value, key)) return alert('중복되거나 사용할 수 없는 키입니다.');
    const type = prompt('값 종류: text / number / boolean / object / array / null', 'text');
    if (!['text', 'number', 'boolean', 'object', 'array', 'null'].includes(type)) return;
    value[key] = emptyValue(type);
    mark();
    form();
    inspect();
  }));
  return row;
}
function form() {
  const value = entry();
  el('entry-id').textContent = category === 'settings' ? 'PROJECT SETTINGS' : selected || '';
  el('entry-title').textContent = value?.name || value?.title || (category === 'settings' ? "시작 / 전투 설정" : '항목을 추가하세요');
  el('form-mode').setAttribute('aria-pressed', String(!rawMode));
  el('json-mode').setAttribute('aria-pressed', String(rawMode));
  el('form').hidden = rawMode;
  el('raw-panel').hidden = !rawMode;
  if (rawMode) {
    el('raw').value = JSON.stringify(value || {}, null, 2);
    rawBaseline={entry:value,text:el('raw').value};
    return;
  }
  el('form').replaceChildren();
  if (!value) {
    el('form').append(node('p', '새 항목을 만들거나 검색어를 바꿔 보세요.', 'empty'));
    return;
  }
  const config=itemConfigurationFields();if(config.visible)el('form').append(config.root);
  for (const [k, v] of Object.entries(value))if(!config.handled.has(k))el('form').append(field([k], v));
  el('form').append(addObjectField([], value));
}
function applyRaw(show = true) {
  if (!rawMode || !entry()) return true;
  if(rawBaseline?.entry===entry()&&rawBaseline.text===el('raw').value)return true;
  try {
    const value = E.parse(el('raw').value);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('항목은 객체여야 합니다.');
    if (category === 'settings') project.settings = value;else table()[selected] = value;
    rawBaseline={entry:value,text:el('raw').value};
    mark();
    list();
    inspect();
    if (show) status('JSON을 현재 항목에 반영했습니다.');
    return true;
  } catch (e) {
    alert(e.message);
    return false;
  }
}
function safeValidate(){return editSession.validate(project,data=>E.validate(data));}
function inspect() {
  const errors = safeValidate();
  el('validation-summary').textContent = errors.length ? `오류 ${errors.length}개 / 내보내기 전 수정하세요.` : "검사 통과 / 게임에 적용할 수 있습니다.";
  el('validation-summary').className = errors.length ? '' : 'success';
  el('validation').replaceChildren(...errors.slice(0, 50).map(s => node('p', s, 'error')));
  renderPreview();
}
function renderPreview() {
  const value = entry(),
    p = el('preview');
  p.replaceChildren();
  if (!value) return;
  const title=node('h3');RichText.set(title,value.title||value.name||"시작 / 전투 설정");p.append(title);
  if (category === 'traits') {
    const {lore, effects} = splitTraitDescription(value.description);
    if(lore){const n=node('p',undefined,'trait-preview-lore');RichText.set(n,lore);p.append(n);}
    for(const effect of effects){const n=node('p',undefined,'trait-preview-effect');RichText.set(n,effect);p.append(n);}
  }else if(value.text||value.description){const n=node('div',undefined,'rich-text');RichText.set(n,value.text||value.description);p.append(n);}
  let power = null;
  try {
    power = E.pointPreview(project, value);
  } catch {}
  if (power && value.weight>0) p.append(node('p', '일반 조우에서는 각 적의 최대 기본 전투력이 플레이어 전투력의 105% 이하여야 합니다.', 'metric'));
  if (power && !(value.weight>0)) p.append(node('p', `등장 명단 기준 최소 전투력: ${power[0] === power[1] ? power[0] : power[0] + '~' + power[1]}`, 'metric'));
  if (category === 'enemies' || category === 'named') {
    const range = E.baseCombatPowerRange(value);
    if (value.mirrorHero) p.append(node('p', "최소 / 최대 전투력은 플레이어 능력치에 따라 달라집니다.", 'metric'));
    else if (range?.every(Number.isFinite)) {
      p.append(node('p', '최소 전투력 ' + range[0].toLocaleString('ko-KR') + " / 최대 전투력 " + range[1].toLocaleString('ko-KR'), 'metric'));
      p.append(node('p', "적의 기본 능력치 기준 / 장비 / 종족 / 특성 보정 제외"));
    } else p.append(node('p', '전투력 범위를 계산하려면 스탯의 최솟값과 최댓값을 확인하세요.', 'metric'));
  }
  if (value.points !== undefined) p.append(node('p', '몹 포인트 ' + value.points, 'metric'));
  for(const c of Array.isArray(value.choices)?value.choices:[]){const n=node('div',undefined,'choice');RichText.set(n,c.text);p.append(n);}
  if (category === 'settings') p.append(node('p', `시작: ${value.startEvent}\n몹 포인트 배율: ${value.enemyPointPowerFactor}`));
}
function ready() {
  if (rawMode && !applyRaw(false)) return false;
  const errors = safeValidate();
  if (errors.length) {
    inspect();
    alert('데이터 검사 오류를 먼저 수정하세요.\n' + errors.slice(0, 8).join('\n'));
    return false;
  }
  return true;
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], {
    type: name.endsWith('.js') ? 'text/javascript;charset=utf-8' : 'application/json;charset=utf-8'
  }));
  const a = node('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function exported(message) {
  dirty = false;
  status(message + " / 실행 중인 게임은 새로 고치세요.");
}
async function writeFolder() {
 if(applying||!ready())return;
 if(!window.showDirectoryPicker){alert('이 브라우저는 폴더 적용을 지원하지 않습니다. 게임 데이터 내보내기로 content.js를 교체하세요.');return;}
 applying=true;el('write-folder').disabled=true;el('choose-folder').disabled=true;
 const payload=editSession.compile(project);
 try {
  if(!applyDirectory)applyDirectory=await window.showDirectoryPicker({mode:'readwrite'});
  const result=await folderWriter.apply(applyDirectory,payload,status);
  if(editSession.revision===payload.revision)exported(result.unchanged?"변경 없음 / 이미 적용된 내용입니다.":"게임 폴더 적용 완료 / 이전 내용은 content.backup.js에 보관했습니다.");
  else status('적용을 마쳤습니다. 적용 중 추가로 편집한 내용은 아직 미적용입니다.');
 }catch(e){if(e.name!=='AbortError')alert('적용하지 못했습니다: '+e.message);if(['NotAllowedError','NotFoundError'].includes(e.name))folderWriter.target=null;if(e.name==='NotAllowedError')applyDirectory=null;}
 finally{applying=false;el('write-folder').disabled=false;el('choose-folder').disabled=false;}
}
el('search').addEventListener('input', list);
el('new').onclick = () => addNew();
el('copy').onclick = () => addNew(true);
el('delete').onclick = removeEntry;
el('intro-edit').onclick = () => { switchTo('settings'); el('intro-editor-fields')?.scrollIntoView?.({block:'start'}); };
el('settings').onclick = () => switchTo('settings');
el('form-mode').onclick = () => {
  if (rawMode && !applyRaw(false)) return;
  rawMode = false;
  form();
};
el('json-mode').onclick = () => {
  rawMode = true;
  form();
};
el('apply-raw').onclick = () => applyRaw();
el('raw').addEventListener('input',()=>{dirty=true;status("JSON 편집 중 / 변경사항 적용 시 검사하고 반영합니다.");});
el('validate').onclick = inspect;
el('import').onclick = () => el('file').click();
el('file').addEventListener('change', async () => {
  const file = el('file').files[0];
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw Error('파일 크기는 10MB 이하만 지원합니다.');
    const data = E.upgrade(E.parse(await file.text()), CONTENT_DATA);
    const errors = E.validate(data);
    if (errors.length) throw Error(errors.slice(0, 10).join('\n'));
    if (dirty && !confirm('현재 편집본을 가져온 파일로 바꿀까요?')) return;
    project = data;
    category = 'events';
    selected = visibleEntries()[0]?.[0] || null;
    rawMode = false;
    mark();
    nav();
    list();
    form();
    inspect();
    status('파일을 가져왔습니다. 게임에 적용하려면 내보내세요.');
  } catch (e) {
    alert('가져오기 실패: ' + e.message);
  } finally {
    el('file').value = '';
  }
});
el('restore').onclick = async () => {
  try {
    const stored = await draftStore.load();
    const data = stored ? E.upgrade(stored, CONTENT_DATA) : null;
    if (!data) throw Error('임시 편집본이 없습니다.');
    if (dirty && !confirm('현재 편집본을 임시 저장본으로 바꿀까요?')) return;
    project = data;
    category = 'events';
    selected = visibleEntries()[0]?.[0] || null;
    rawMode = false;
    mark();
    nav();
    list();
    form();
    inspect();
  } catch (e) {
    alert(e.message);
  }
};
el('export-json').onclick = () => {
  if (ready()) {
    download('content.json', editSession.compile(project).json);
    exported('JSON 백업을 내보냈습니다. 이 파일만으로 게임에 적용되지는 않습니다.');
  }
};
el('export-js').onclick = () => {
  if (ready()) {
    download('content.js', editSession.compile(project).js);
    exported('content.js를 내보냈습니다. 게임의 data/content.js를 교체하세요.');
  }
};
el('write-folder').onclick = writeFolder;
el('choose-folder').onclick=()=>{applyDirectory=null;folderWriter.target=null;writeFolder();};
window.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();writeFolder();}});
el('help').onclick = () => el('help-dialog').showModal();
el('close-help').onclick = () => el('help-dialog').close();
window.addEventListener('beforeunload', event => {
  if (dirty) {
    event.preventDefault();
    event.returnValue = '';
  }
});
el('restore').hidden=true;draftStore.load().then(saved=>{el('restore').hidden=!saved;}).catch(()=>{});
nav();
list();
form();
inspect();
status('게임의 현재 데이터를 불러왔습니다. 분류를 선택해 편집하세요.');

// 필드 도움말과 계산식은 편집 입력과 분리해 현재 항목을 바꾸지 않고 읽을 수 있습니다.
function showFieldHelp(path) {
  const key = path.at(-1);
  el('field-help-title').textContent = E.labels[key] || key;
  const descriptions = {
    attackRange: "전열 공격은 전열에서 사용하며 적 전열이 비었을 때 적 후열에도 닿습니다. 전열 / 후열 공격은 어느 열에서나 사용할 수 있습니다. weapon은 현재 장비를 따릅니다. 주먹질과 미숙한 공격은 별도 약한 공식을 사용합니다.",
    effects: '상태이상 효과는 스택 수에 비례해 적용됩니다. statModifiers는 일시 가감, statMultipliers는 일시 배율, statPerPeriod는 영구 가감입니다. 전투 상태는 매 턴, 일반 상태 주기는 periodHours에 맞춰 처리됩니다. 기존 고유 상태의 기본 동작은 유지되고 여기에 지정한 공통 효과가 추가됩니다.',
    excludeConditions: '그룹 안은 AND, 그룹끼리는 OR입니다. 빈 그룹은 무시합니다. 하나의 그룹이라도 충족하면 이벤트나 선택지가 나타나지 않습니다.',
    conditions: "모든 조건을 충족해야 합니다. 배열 형태의 직업 / 종족 / 지역은 그 중 하나, 물품 / 마법 / 특성은 지정한 항목 전부를 요구합니다. 돈만 부족한 선택지는 숨기지 않습니다.",
    builtin: '기존 상태는 게임 코드의 고유 처리도 유지됩니다. 이 값은 읽기 전용입니다. 새 상태는 false이며 공통 effects로 실제 효과를 지정합니다.',
    statModifiers: '스택당 더할 스탯입니다. 예: str:-2는 스택당 힘 -2. 상태가 제거되면 보정이 사라집니다.',
    statMultipliers: '스택당 곱할 스탯 배율입니다. 예: agi:0.9는 1스택에서 90%, 2스택에서 81%. 소수점은 내립니다.',
    statPerPeriod: '일반 상태의 주기마다 기본 스탯을 영구적으로 바꿉니다. 상태를 제거해도 이미 변경된 기본 스탯은 복구되지 않습니다.',
    damagePerTurn: '전투 상태가 유지되는 동안 매 턴 스택 수를 곱한 피해를 줍니다. 부여된 부위가 없으면 damagePart를, 그것도 없으면 몸통을 사용합니다.',
    periodHours: '일반 상태의 주기 효과 간격. 24는 하루, 240은 10일입니다. 0이면 주기 효과가 없습니다. 일반 상태의 스탯 보정과 기술 제한은 주기와 상관없이 보유 중 적용됩니다.',
    enemyGroups:'한 이벤트에서 등장하는 종류별 적 목록입니다. 각 항목의 id에서 적을 고르고 count에 [최소, 최대] 인원을 넣습니다. enemy/enemies보다 우선하며 실제 뽑힌 전체 명단의 포인트를 합산합니다.',
    victoryText:'전투 종료 후 원래 본문 아래에 추가하는 문장입니다. 별도 승리 이벤트로 이동하지 않습니다.',
    enemyCount: '[최소 인원, 최대 인원] 양끝 포함입니다. 먼저 인원을 추첨한 뒤 실제 명단의 몹 포인트 합으로 발생 조건을 검사합니다.',
    points: '몹 한 명의 이벤트 등장 기준 포인트입니다. 보상이나 몹 실제 전투력과는 별개의 편집 수치입니다.',
    stats: '스탯은 기본값에 더할 보너스입니다. 아종을 선택하면 부모 종족의 stats는 더하지 않고 아종 stats만 씁니다. 적은 [최소, 최대] 범위를 지정할 수 있습니다.'
  };
  if (category === 'traits') descriptions.description = '설명에 <att>효과<att/>를 넣으면 효과 문구가 본문 아래에 강조되어 표시됩니다. 게임 수치는 능력치와 효과 항목에서 설정합니다.';
  el('field-help-text').textContent = descriptions[key] || (E.labels[key] || key) + ' 값을 선택하거나 직접 입력하세요. 참조 ID는 다른 분류의 고유 ID와 일치해야 합니다. 더 자세한 동작은 계산식 보기에서 실제 게임 코드를 확인할 수 있습니다.';
  el('field-help-dialog').showModal();
}
function showFormulas() {
  renderCalculator();
  const root = el('formula-list');
  root.replaceChildren();
  for (const formula of FORMULA_DOCS) {
    const details = node('details'),
      summary = node('summary', formula.title);
    details.append(summary, node('p', formula.description), node('small', formula.file, 'hint'), node('pre', formula.source));
    root.append(details);
  }
  el('formula-dialog').showModal();
}
el('formulas').onclick = showFormulas;
el('close-formulas').onclick = () => el('formula-dialog').close();
el('close-field-help').onclick = () => el('field-help-dialog').close();
function refreshReferenceOptions() {
  const root = el('form');
  for (const select of root.querySelectorAll?.('select.value-choice') || []) {
    const path = select.referencePath,
      input = select.referenceInput;
    if (!path || !input) continue;
    const value = input.value,
      options = E.options(project, category, path);
    const fingerprint = JSON.stringify(options);
    if (select.referenceFingerprint === fingerprint) continue;
    select.referenceFingerprint = fingerprint;
    select.replaceChildren();
    const custom = node('option', '직접 입력');
    custom.value = '__custom__';
    select.append(custom);
    for (const [id, label] of options) {
      const option = node('option', label);
      option.value = String(id);
      select.append(option);
    }
    select.value = options.some(([id]) => String(id) === value) ? value : '__custom__';
  }
}
function renderCalculator() {
  const host = el('formula-calculator');
  host.replaceChildren(node('h3', '값을 넣어 예상 결과 확인'));
  const select = node('select');
  for (const [id, d] of Object.entries(FormulaCalculator.definitions)) {
    const option = node('option', d.name);
    option.value = id;
    select.append(option);
  }
  host.append(select);
  const fields = node('div'),
    result = node('output');
  result.setAttribute('role', 'status');
  host.append(fields, result);
  const draw = () => {
    fields.replaceChildren();
    const def = FormulaCalculator.definitions[select.value],
      values = {
        ...def.inputs
      };
    const update = () => {
      try {
        const calculated = FormulaCalculator.calculate(select.value, values);
        result.textContent = '예상 결과: ' + (typeof calculated === 'number' ? Number(calculated.toFixed(6)) : JSON.stringify(calculated));
      } catch (e) {
        result.textContent = e.message;
      }
    };
    for (const [key, value] of Object.entries(values)) {
      const label = node('label', E.labels[key] || {
        baseDamage: '방어 적용 전 피해',
        partDefense: '피격 부위 방어',
        guarding: '방어 중 (0/1)',
        resistance: '최종 저항 배율',
        multiplier: '스택당 배율',
        add: '스택당 가감',
        stacks: '스택',
        percent: '최대치 대비 %',
        current: '현재값',
        bonus: '추가 칸',
        globalFactor: '전체 배율',
        eventFactor: '이벤트 배율',
        pointsPerEnemy: '몹 1명 포인트',
        count: '인원',
        base: '기본값',
        baseChance: '기본 회피율 (머리0.05/몸통0.15/기타0.1)',
        defenderAgi: '방어자 민첩',
        attackerAgi: '공격자 민첩',
        allyAverageAgi: '아군 평균 민첩',
        enemyAverageAgi: '적 평균 민첩',
        sameRegion: '같은 지역 (0/1)',
        fromPosition: '출발 시설 위치',
        toPosition: '도착 시설 위치',
        regionDistance: '지역 사이 거리',
        efficiency: '수면 효율',
        groupCount: '해당 전열 인원',
        hasBothRows: '두 전열 모두 존재 (0/1)',
        isFront: '전열 여부 (0/1)'
      }[key] || key);
      const input = node('input');
      input.type = 'number';
      input.step = 'any';
      input.value = value;
      input.addEventListener('input', () => {
        values[key] = Number(input.value);
        update();
      });
      label.append(input);
      fields.append(label);
    }
    update();
  };
  select.addEventListener('change', draw);
  select.value = Object.keys(FormulaCalculator.definitions)[0];
  draw();
}
