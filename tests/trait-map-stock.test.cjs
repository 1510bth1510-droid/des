const {create,fs,assert}=require('./harness.cjs');
const root=require('path').resolve(__dirname,'..');
const html=fs.readFileSync(root+'/index.html','utf8');
assert(!html.includes('주손을 선택해야 시작할 수 있습니다.'));
assert(fs.existsSync(root+'/assets/world_map_1.png'));
assert(!fs.existsSync(root+'/assets/world_map_2.png'));

create(undefined,0).run(String.raw`
  showCreator();draft.races=['human'];draft.orientation='opposite';renderCreator();
  assert.equal(draft.handedness,'rightHanded');
  assert(!document.getElementById('create-button').disabled);
  assert(!document.getElementById('creation-warning').textContent.includes('주손'));
  const card=traitDescription({description:'특성 이야기\n<att>효과 1<att/>\n<att>효과 2</att>',requires:[]});
  assert.equal(card.children[0].textContent,'특성 이야기');
  assert.deepEqual(card.children[1].children.map(n=>n.textContent),['효과 1','효과 2']);
  assert.equal(traitDescription({description:'본문 미완성',requires:[]}).textContent,'본문 미완성');
  draft.handedness='rightHanded';commitCharacter();
  renderMap();
  const chart=document.getElementById('map-content').children.find(n=>n.className==='atlas-map');
  assert.equal(chart.children[0].src,'assets/world_map_1.png');

  const bags=Object.keys(GOODS).filter(id=>GOODS[id].category==='확장 가방');
  for(const id of bags){
    const threshold=BAG_STOCK_POWER[GOODS[id].grade];
    assert(shopStockAllowed(id,'general',threshold));
    if(threshold>0) assert(!shopStockAllowed(id,'moriel',threshold-1));
  }
  const early=generateShopStock({maxStock:100,offers:bags.map(id=>({id,chance:1}))},'general');
  assert(early.includes('expandedBag'));
  assert(!early.includes('expandedBag_g1'));
  assert(!generateShopStock(shopTier('moriel'),'moriel').includes('expandedBag_g1'));
  arrive('shop_moriel');testSetMoney(5000);
  encounterShop.stock.push('expandedBag_g1');
  assert(!visibleShopStock().includes('expandedBag_g1'));
  buy('expandedBag_g1');assert(!player.inventory.expandedBag_g1);
  player.stats.str=300;
  assert(combatPower()>=800);
  assert(visibleShopStock().includes('expandedBag_g1'));
  buy('expandedBag_g1');assert.equal(player.inventory.expandedBag_g1,1);
`);
console.log('PASS: silent handedness gate, trait effect blocks, authored map, and late-game shop stock across bag sizes');
