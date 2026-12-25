const {fs,vm,assert}=require('./harness.cjs'),path=require('path');
class Node{constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.value='';this.events={};this.hidden=false;this.attrs={};this._text='';}get options(){return this.children;}set textContent(s){this._text=String(s);this.children=[];}get textContent(){return this._text+this.children.map(c=>c.textContent||'').join('');}append(...n){this.children.push(...n);if(this.tagName==='SELECT'&&!this.value)this.value=this.children[0]?.value||'';}replaceChildren(...n){this.children=[];this._text='';this.append(...n);}addEventListener(k,f){(this.events[k]??=[]).push(f);}setAttribute(k,v){this.attrs[k]=v;}click(){this.onclick?.();this.fire('click');}fire(k,event={stopPropagation(){},preventDefault(){}}){for(const fn of this.events[k]||[])fn(event);}focus(){}setRangeText(text,a,b){this.value=this.value.slice(0,a)+text+this.value.slice(b);this.selectionStart=a;this.selectionEnd=a+text.length;}dispatchEvent(e){this.fire(e.type,e);}remove(){}showModal(){this.open=true;}close(){this.open=false;}}
const nodes={};const c={document:{getElementById:id=>nodes[id]??=new Node(),createElement:tag=>new Node(tag),body:new Node()},window:{addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},setTimeout(){return 1},clearTimeout(){},alert:msg=>{throw Error(msg)},prompt:()=>null,confirm:()=>true,Event:class{constructor(type){this.type=type;}},assert};vm.createContext(c);const root=path.resolve(__dirname,'..');for(const file of ['shared/item-spec.js','shared/trait-description.js','data/content.js','editor/calculators.js','editor/formulas.js','shared/shop-tags.js','editor/model.js','editor/item-config.js','shared/rich-text.js','editor/workflow.js','editor/editor.js'])vm.runInContext(fs.readFileSync(root+'/'+file,'utf8'),c,{filename:file});
vm.runInContext(`assert.equal(category,'events');assert.equal(selected,'intro');assert(!safeValidate().length);for(const id of Object.keys(E.categories)){switchTo(id);assert(entry());assert(document.getElementById('form').children.length>0);}switchTo('events');selected='bandit';form();inspect();assert(document.getElementById('preview').textContent.includes('플레이어 전투력의 105%'));switchTo('settings');assert.equal(entry().enemyPointPowerFactor,2);assert.equal(document.getElementById('entry-title').textContent,'시작 / 전투 설정');switchTo('events');selected='helper';const fields=fieldSuggestions(['choices',0,'conditions','stats']);assert.deepEqual(fields.str,{min:1});rawMode=true;form();document.getElementById('raw').value=JSON.stringify({...entry(),title:'공방에서 수정'});assert(applyRaw(false));assert.equal(entry().title,'공방에서 수정');assert(!safeValidate().length);`,c);console.log('PASS: editor boots offline, renders every category and nested conditions, previews point ranges and applies JSON edits');

vm.runInContext(`switchTo('arts');selected='basic';form();const range=field(['attackRange'],'melee');const select=range.children.find(c=>c.className==='value-choice'),input=range.children.find(c=>c.tagName==='INPUT');select.value='ranged';select.fire('change');assert.equal(entry().attackRange,'ranged');input.value='melee';input.fire('input');assert.equal(entry().attackRange,'melee');showFieldHelp(['attackRange']);assert(document.getElementById('field-help-dialog').open);showFormulas();assert(document.getElementById('formula-list').children.length>=18);`,c);console.log('PASS: editor selection and typed input both update values; field help and formula dialogs open');

vm.runInContext(`switchTo('goods');const leaf=folderDestination('검증/무기/단검');assert.equal(folderPath(leaf),'검증/무기/단검');goodsFolderState().items.smallHealingPotion=leaf;activeGoodsFolder=leaf;list();assert(document.getElementById('entries').textContent.includes('작은 회복 물약'));assert(!safeValidate().length);const roundtrip=E.parse(JSON.stringify(project));assert.equal(roundtrip.editorFolders.goods.items.smallHealingPotion,leaf);`,c);console.log('PASS: nested goods folders navigate and preserve item assignments in exported content');

vm.runInContext(`for(const cat of ['events','magic','arts','enemies','traits','jobs','goods']){switchTo(cat);const id=selected,leaf=folderDestination('폴더 검증/하위');goodsFolderState().items[id]=leaf;activeGoodsFolder=leaf;list();assert(document.getElementById('entries').textContent.includes(entry().name||entry().title));assert(!safeValidate().length);assert.equal(E.parse(JSON.stringify(project)).editorFolders[cat].items[id],leaf);}`,c);console.log('PASS: folders navigate, move entries and export independently across event/spell/art/enemy/trait/job/rune categories');
vm.runInContext(`
 switchTo('goods');selected=Object.keys(project.tables.goods).find(id=>project.tables.goods[id].weaponType==='longsword'&&!project.tables.goods[id].uniqueKey);form();
 let config=itemConfigurationFields();assert(config.root.textContent.includes('장비 기본 소재'));
 const walk=(n,tag)=>n.children.flatMap(c=>[...(c.tagName===tag?[c]:[]),...walk(c,tag)]);
 const materialSelect=walk(config.root,'SELECT')[0];materialSelect.value='wood';materialSelect.fire('change');assert.equal(entry().defaultMaterial,'wood');
 switchTo('enemies');selected=Object.keys(project.tables.enemies)[0];form();config=itemConfigurationFields();
 const add=walk(config.root,'BUTTON').find(n=>n.textContent==='처치 전리품 추가');assert(add);add.click();assert(safeValidate().some(s=>s.includes('.loot[')));
 config=itemConfigurationFields();const cards=walk(config.root,'ARTICLE'),lootCard=cards[cards.length-1],itemSelect=walk(lootCard,'SELECT')[0];itemSelect.value=Object.keys(project.tables.goods).find(id=>project.tables.goods[id].weaponType==='longsword'&&!project.tables.goods[id].uniqueKey);itemSelect.fire('change');
 assert(entry().loot[0].id);assert(!safeValidate().length);
`,c);
console.log('PASS: material dropdown saves source modifiers and loot controls reject unfinished rows');
vm.runInContext(`
 switchTo('events');selected='mixedCaveBeasts';form();const mixedUI=itemConfigurationFields();assert(mixedUI.handled.has('enemyGroups'));assert(mixedUI.root.textContent.includes('전투 등장 구성'));
 function collect(n,tag){return n.children.flatMap(c=>[...(c.tagName===tag?[c]:[]),...collect(c,tag)]);}
 const rows=collect(mixedUI.root,'ARTICLE');assert(rows.length>=2);const species=collect(rows[0],'SELECT')[0];species.value='orc';species.fire('change');assert.equal(entry().enemyGroups[0].id,'orc');assert(!entry().enemy);assert(!safeValidate().length);
`,c);
console.log('PASS: mixed encounter editor selects multiple enemy species and preserves per-type counts');

vm.runInContext(String.raw`
  switchTo('traits');selected='healthyBody';
  const description='특성 이야기\n<att>첫 번째 효과<att/>\n<att>두 번째 효과</att>';
  entry().description=description;
  inspect();
  const preview=document.getElementById('preview');
  assert.equal(preview.children.find(n=>n.className==='trait-preview-lore').textContent,'특성 이야기');
  assert.deepEqual(preview.children.filter(n=>n.className==='trait-preview-effect').map(n=>n.textContent),['첫 번째 효과','두 번째 효과']);
  assert.equal(E.parse(JSON.stringify(project)).tables.traits.healthyBody.description,description);
`,c);
console.log('PASS: editor preserves authored trait markup and previews effect blocks below lore');

vm.runInContext(`
  switchTo('enemies');
  selected='goblin';
  project.tables.enemies.goblin.stats={hp:[100,200],str:[5,10]};
  inspect();
  assert(document.getElementById('preview').children.some(n=>n.textContent==='최소 전투력 87 / 최대 전투력 112'));
  project.tables.enemies.goblin.stats.hp=[100,300];
  inspect();
  assert(document.getElementById('preview').children.some(n=>n.textContent==='최소 전투력 87 / 최대 전투력 122'));
`, c);
console.log('PASS: editor shows the enemy combat power range and refreshes it after stat edits');

vm.runInContext(`
  const statRangeField = field(['stats','hp'], 100);
  assert.equal(statRangeField.children[1].children[0].value,100);
  const maximumInput=statRangeField.children[2].children[0];
  maximumInput.value='125';
  maximumInput.fire('input');
  assert.deepEqual([...project.tables.enemies.goblin.stats.hp],[100,125]);
  const previewText=()=>document.getElementById('preview').textContent;
  assert(previewText().includes('최소 전투력 87 / 최대 전투력 105'));
  maximumInput.value='90';
  maximumInput.fire('input');
  assert(previewText().includes('스탯의 최솟값과 최댓값을 확인하세요'));
`, c);


vm.runInContext(`
  document.getElementById('intro-edit').onclick();
  assert.equal(category,'settings');
  const countNodes=n=>1+n.children.reduce((sum,child)=>sum+countNodes(child),0);
  assert(countNodes(document.getElementById('form'))<2000,'Settings must not eagerly create the entire world and climate tree');
  const oldIntro=project.settings.libraryIntro.opening;
  const introWrap=document.getElementById('form').children.find(n=>n.id==='intro-editor-fields');
  assert(introWrap);
  const introChildren=introWrap.children[0].children[1];
  const openingField=introChildren.children.find(n=>n.children[0]?.textContent.includes('opening'));
  const openingInput=openingField.children.find(n=>['INPUT','TEXTAREA'].includes(n.tagName));
  openingInput.value='검사한 도입: {cause}';openingInput.fire('input');
  assert.equal(E.parse(E.serialize(project)).settings.libraryIntro.opening,'검사한 도입: {cause}');
  project.settings.libraryIntro.opening=oldIntro;
  project.settings.test={large:Array.from({length:20000},()=>({text:'닫힌 항목'})),small:{nested:{text:'편집 전'}}};
  const huge=field(['test','large'],project.settings.test.large);
  const details=huge.children[0],children=details.children[1];
  assert.equal(children.children.length,0);
  const lazy=field(['test','small'],project.settings.test.small);
  const d=lazy.children[0],body=d.children[1];assert.equal(body.children.length,0);
  d.open=true;d.fire('toggle');assert.equal(body.children.length,2);
  const nested=body.children[0].children[0];assert.equal(nested.children[1].children.length,0);
  nested.open=true;nested.fire('toggle');assert(nested.children[1].textContent.includes('text'));
  d.open=false;d.fire('toggle');d.open=true;d.fire('toggle');assert.equal(body.children.length,2);
  delete project.settings.test;
`,c);
console.log('PASS: intro shortcut edits/export roundtrip; settings stay below 2000 nodes, closed 20000-entry sections build nothing, nested sections expand once');
vm.runInContext(String.raw`{
 switchTo('settings');const wrapper=field(['libraryIntro','opening'],project.settings.libraryIntro.opening),input=wrapper.children.find(n=>n.tagName==='TEXTAREA'),tools=wrapper.children.find(n=>n.className==='rich-toolbar'),preview=wrapper.children.find(n=>n.className==='rich-field-preview');
 assert(input&&tools&&preview);input.value='첫 줄';input.selectionStart=0;input.selectionEnd=2;tools.children.find(n=>n.textContent==='굵게').click();assert(project.settings.libraryIntro.opening.includes('<strong>첫 </strong>'));preview.open=true;preview.fire('toggle');assert(preview.textContent.includes('첫 줄'));input.selectionStart=input.value.length;input.selectionEnd=input.value.length;tools.children.find(n=>n.textContent==='줄바꿈').click();assert(project.settings.libraryIntro.opening.endsWith('\n'));
}`,c);
console.log('PASS: real editor toolbar wraps selected text, preserves newlines, updates the field and renders preview');
(async()=>{await vm.runInContext(`(async()=>{
 project=E.clone(CONTENT_DATA);category='settings';selected=null;rawMode=false;mark();let pickCount=0,calls=0,release;window.showDirectoryPicker=async()=>{pickCount++;return {};};folderWriter.apply=async()=>{calls++;if(calls===1)await new Promise(resolve=>release=resolve);return {unchanged:false};};change(['enemyPointPowerFactor'],3);const pending=writeFolder();await Promise.resolve();await Promise.resolve();change(['enemyPointPowerFactor'],4);release();await pending;assert(dirty);assert(document.getElementById('status').textContent.includes('미적용'));await writeFolder();assert(!dirty);assert.equal(pickCount,1);assert.equal(calls,2);
})()`,c);console.log('PASS: apply keeps edits made during saving dirty and reuses the chosen directory');})().catch(e=>{console.error(e);process.exitCode=1;});
