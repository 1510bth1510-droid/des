"use strict";
// Focused item editors. Base stats stay in goods; source rows store modifiers only.
function specSelect(label, value, options, change) {
  const wrap=node('label',undefined,'spec-control'), select=node('select');
  wrap.append(node('span',label));
  function populate(query = '') {
    const selected = select.value || value;
    const filtered = options.filter(([id,name]) => id === selected || (name + ' ' + id).toLowerCase().includes(query));
    select.replaceChildren(...filtered.map(([id,name]) => {
      const option = node('option',name);
      option.value = id;
      return option;
    }));
    select.value = selected;
  }
  populate();
  if (options.length > 40) {
    const search = node('input');
    search.type = 'search';
    search.placeholder = '이름 또는 ID로 좁히기';
    search.setAttribute('aria-label', label + ' 검색');
    search.addEventListener('input', () => populate(search.value.trim().toLowerCase()));
    wrap.append(search);
  }
  select.addEventListener('change', () => change(select.value));
  wrap.append(select);
  return wrap;
}
function specNumber(label,value,min,max,step,change){
  const wrap=node('label',undefined,'spec-control'),input=node('input');input.type='number';input.value=String(value);input.min=min;input.max=max;input.step=step;
  input.addEventListener('change',()=>change(Number(input.value)));wrap.append(node('span',label),input);return wrap;
}
function specSummary(spec){
  const errors=ItemSpecRules.errors(project,spec),preview=ItemSpecRules.preview(project,spec);
  if(errors.length||!preview)return node('p',errors.join(' / '),'spec-error');
  const parts=[preview.name];if(preview.weaponType)parts.push('무기 위력 '+preview.weaponPower,'방어 '+Math.round(preview.blockRate*100)+'%','패링 '+Math.round(preview.parryRate*100)+'%');
  for(const [key,n]of Object.entries(preview.bonuses||{}))parts.push((E.labels[key]||key)+' '+(n>=0?'+':'')+n);
  if(preview.materialProfile?.mpAttack)parts.push('마나 비례 공격 +'+preview.materialProfile.mpAttack);
  if(preview.materialProfile?.guardStrength)parts.push('방어 시 힘 계수 +'+preview.materialProfile.guardStrength);
  return node('p',parts.join(" / "),'spec-preview');
}
function itemSpecCard(value,equipment,onChange,onRemove){
  const spec=ItemSpecRules.baseSpec(project,value),base=project.tables.goods[spec.id],card=node('article',undefined,'item-spec-card');
  const goods=Object.entries(project.tables.goods).filter(([id,g])=>(!equipment||g.kind==='equipment')).sort((a,b)=>(a[1].category||'').localeCompare(b[1].category||'')||a[1].name.localeCompare(b[1].name));
  const update=(key,next)=>{const out={...spec};if(next===''||next===undefined)delete out[key];else out[key]=next;onChange(out);};
  card.append(specSelect('기본 물품',spec.id||'', [['','물품 선택'],...goods.map(([id,g])=>[id,g.name+" / "+id])],id=>onChange({...(!equipment?{chance:spec.chance??1,min:spec.min??1,max:spec.max??1}:{}),id})));
  if(base?.kind==='equipment'){
    const materials=ItemSpecRules.materials(project,spec.id);
    if(materials.length)card.append(specSelect('소재',spec.material||'',[['','기본 소재 사용'],...materials.map(id=>[id,project.settings.crafting.materials[id].name])],v=>update('material',v)));
    if(base.colorVariants?.length)card.append(specSelect('의상 색상',spec.color||'',[['','기본 색상'],['random','무작위'],...base.colorVariants.map(id=>[id,project.settings.clothingColors[id].name])],v=>update('color',v)));
  }
  if(!equipment)card.append(specNumber('확률 (%)',(spec.chance??1)*100,0,100,.1,n=>update('chance',n/100)),specNumber('최소 수량',spec.min??1,0,1000,1,n=>update('min',n)),specNumber('최대 수량',spec.max??spec.min??1,0,1000,1,n=>update('max',n)));
  card.append(specSummary(spec),action('이 항목 제거',onRemove));return card;
}
function itemConfigurationFields(){
  const value=entry(),root=node('section',undefined,'item-config-panel'),handled=new Set();
  if(category==='goods'&&ItemSpecRules.materials(project,selected).length){
    root.append(node('h3','장비 기본 소재'),node('p','아래는 소재를 적용한 미리보기입니다. 기본 능력치는 원본 수치로 한 번만 저장합니다.'));
    root.append(specSelect('기본 소재',value.defaultMaterial||'iron',ItemSpecRules.materials(project,selected).map(id=>[id,project.settings.crafting.materials[id].name]),material=>{value.defaultMaterial=material;mark();form();inspect();}),specSummary({id:selected,material:value.defaultMaterial||'iron'}));handled.add('defaultMaterial');handled.add('material');
  }
  const update = (key, next) => { value[key] = next; mark(); form(); inspect(); };
  if (category === 'goods' && value.kind === 'equipment' && !value.weaponType) {
    root.append(node('h3','착용과 판매'),
      specSelect('장비 레이어',String(value.equipmentLayer || 2),[['1',"1 / 속옷과 얇은 옷"],['2',"2 / 겉옷과 방어구"]],next=>update('equipmentLayer',Number(next))),
      specSelect('의상점 취급',String(!!value.civilianClothing),[['false','일반 장비'],['true','등급별 의상점 전용']],next=>update('civilianClothing',next==='true')));
    handled.add('equipmentLayer');
    handled.add('civilianClothing');
  }
  if (['arts','magic'].includes(category)) {
    root.append(node('h3','사용 준비'),
      specSelect('준비 시간',String(value.castTurns || 0),[['0','즉시'],['1','한 턴 준비']],next=>update('castTurns',Number(next))));
    if (value.castTurns) {
      root.append(specSelect('준비 부위',value.castPart || 'torso',E.options(project,category,['castPart']),next=>update('castPart',next)),
        node('p','전투에서 이 부위에 피해를 1 이상 받으면 준비가 중단됩니다.'));
    }
    handled.add('castTurns');
    handled.add('castPart');
  }
  const actor=['enemies','allies','named','npcs'].includes(category),combatEvent=category==='events'&&(value.enemy||value.enemies?.length||value.enemyGroups?.length);
  const sections=[];
  if(actor){sections.push(['equipmentLoadout','장착 장비',true,'전투에 실제로 착용합니다. 소재와 규격을 지정할 수 있습니다.'],['possessions','소지 물품',false,'전투 중 사용할 수 있는 소지품입니다. 남은 소지품은 기존 전리품 규칙을 따릅니다.'],['loot','처치 전리품',false,'이 적을 처치할 때 한 번 추첨합니다. 전투 중 소모되지 않습니다.']);handled.add('equipped');}
  if(combatEvent)sections.push(['loot','승리 추가 전리품',false,'모든 적을 물리쳤을 때 한 번만 추첨합니다. 적별 전리품에 추가됩니다.']);
  for(const [key,label,equipment,help]of sections){
    handled.add(key);const list=key==='equipmentLoadout'?[...(Array.isArray(value.equipped)?value.equipped:[]).map(v=>ItemSpecRules.baseSpec(project,v)),...(Array.isArray(value.equipmentLoadout)?value.equipmentLoadout:[])]:[...(Array.isArray(value[key])?value[key]:[])];
    const write=next=>{value[key]=next;if(key==='equipmentLoadout')value.equipped=[];mark();form();inspect();};
    root.append(node('h3',label),node('p',help,'help-text'));
    list.forEach((spec,i)=>root.append(itemSpecCard(spec,equipment,next=>{const all=[...list];all[i]=next;write(all);},()=>write(list.filter((_,n)=>n!==i)))));
    root.append(action(label+' 추가',()=>write([...list,{id:'',...(!equipment?{chance:1,min:1,max:1}:{})}])));
  }
  encounterConfiguration(root,handled);
  return {root,handled,visible:root.children.length>0};
}

function encounterConfiguration(root,handled){
  if(category!=='events')return;
  const value=entry();for(const key of ['enemy','enemies','enemyCount','enemyGroups'])handled.add(key);
  let groups=value.enemyGroups?.length?value.enemyGroups.map(g=>({...g})):value.enemies?.length?value.enemies.map(id=>({id,count:[1,1]})):value.enemy?[{id:value.enemy,count:value.enemyCount||[1,1]}]:[];
  const write=next=>{value.enemyGroups=next;delete value.enemy;delete value.enemies;delete value.enemyCount;mark();form();inspect();};
  root.append(node('h3','전투 등장 구성'),node('p',"적 종류를 여러 개 추가하면 한 전투에 함께 등장합니다. 종류별 최소 / 최대 인원을 지정하세요."));
  const enemies=[...Object.entries(project.tables.enemies).map(([id,e])=>[id,e.name]),...Object.entries(project.tables.named).map(([id,e])=>['named:'+id,e.name])];
  groups.forEach((g,i)=>{
    const card=node('article',undefined,'item-spec-card'),range=Array.isArray(g.count)?g.count:[g.count||1,g.count||1];
    const update=(key,v)=>write(groups.map((old,n)=>n===i?{...old,[key]:v}:old));
    card.append(specSelect('적 종류',g.id,enemies,id=>update('id',id)),specNumber('최소 인원',range[0],1,100,1,n=>update('count',[n,range[1]])),specNumber('최대 인원',range[1],1,100,1,n=>update('count',[range[0],n])),action('이 적 종류 제거',()=>write(groups.filter((_,n)=>n!==i))));root.append(card);
  });
  root.append(action('등장 적 종류 추가',()=>write([...groups,{id:enemies[0][0],count:[1,1]}])));
}
