const {create,assert}=require('./harness.cjs'),g=create();
g.run(`
 const desktopKey=InterfaceLayout.storageKey();
 for(const width of [320,360,390,430,768,844,900]){
  window.innerWidth=width;assert.equal(CreatorBook.pageCapacity(),4);assert(InterfaceLayout.storageKey().endsWith('-mobile'));
  const entries=Object.entries(TRAITS).filter(([,t])=>!t.acquiredOnly).map(([id,trait])=>({id,trait}));
  const pages=CreatorBook.arrangeTraits(entries);assert(pages.every(p=>p.items.length<=4));
  assert.equal(new Set(pages.flatMap(p=>p.items.map(e=>e.id))).size,entries.length);
 }
 window.innerWidth=1366;assert.equal(CreatorBook.pageCapacity(),12);assert.equal(InterfaceLayout.storageKey(),desktopKey);
 assert.notEqual(InterfaceLayout.storageKey(),desktopKey+'-mobile');
`);
console.log('PASS: four-card phone/tablet pages retain all traits at seven screen widths; desktop keeps twelve cards and an independent saved layout');
