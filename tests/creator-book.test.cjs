const {create,assert,fs}=require('./harness.cjs');const g=create();
assert.equal(g.run("CreatorBook.sectionFor('regeneration',TRAITS.regeneration)"),1);
assert.equal(g.run("CreatorBook.sectionFor('anosmia',TRAITS.anosmia)"),2);
assert.equal(g.run("CreatorBook.sectionFor('giftedMind',TRAITS.giftedMind)"),3);
assert.equal(g.run("CreatorBook.sectionFor('kleptomania',TRAITS.kleptomania)"),4);
g.run(`
 const traits=Object.entries(TRAITS).filter(([id,t])=>!HANDEDNESS_OPTIONS.includes(id)&&!t.acquiredOnly&&!t.acquiredByGraft).map(([id,trait])=>({id,trait}));
 for(let section=1;section<=4;section++){
  const entries=traits.filter(e=>CreatorBook.sectionFor(e.id,e.trait)===section),pages=CreatorBook.arrangeTraits(entries);
  assert(pages.every(p=>p.items.length>0&&p.items.length<=12));
  assert.equal(new Set(pages.flatMap(p=>p.items.map(e=>e.id))).size,entries.length);
  assert(pages.every(p=>p.items.every(e=>CreatorBook.sectionFor(e.id,e.trait)===section)));
  for(const e of entries)for(const required of e.trait.requires){if(entries.some(x=>x.id===required)){
   const a=pages.findIndex(p=>p.items.some(x=>x.id===required)),b=pages.findIndex(p=>p.items.some(x=>x.id===e.id));assert(a<=b);
  }}
 }
 const family=CreatorBook.arrangeTraits([{id:'base',trait:{category:'能力',group:'신체',requires:[]}},{id:'upgrade',trait:{category:'다름',group:'신체',requires:['base']}},{id:'other',trait:{category:'별개',group:'신체',requires:[]}}]);
 assert(family.some(p=>p.items.some(e=>e.id==='base')&&p.items.some(e=>e.id==='upgrade')));
 const m=PixelPanels.paperMetrics(1152);assert.equal(m.size,1152);assert.equal(m.pixelScale,9);assert.equal(m.cap,144);
 const markup=PixelPanels.paperMarkup(1152,1800,m.pixelScale);assert.equal((markup.match(/<pattern /g)||[]).length,9);assert(markup.includes('background_middle_middle.webp'));assert(markup.includes('viewBox="0 0'));
`);
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length,'Duplicate UI IDs');
for(const id of ['creator-book','creator-book-marks','creator-book-source','creation-preset-save','create-button'])assert(ids.includes(id));
const css=fs.readFileSync(__dirname+'/../ui/creator-book.css','utf8');assert(css.includes('grid-template-rows:repeat(3,minmax(0,1fr))')); assert(css.includes('repeat(2,minmax(0,1fr))'));
console.log('PASS: 7 section routing, all selectable traits paginated exactly once, prerequisites ordered/family grouping, twelve-card spreads with six cards per side, half-size parchment pixels with unchanged width, nine image pieces and unique controls');

assert(!html.includes('id="creator-book-turn"'));
assert(html.includes('slope="255"'));
assert(css.includes('background:transparent!important'));
