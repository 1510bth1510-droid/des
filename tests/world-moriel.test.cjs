const {create}=require('./harness.cjs');

function boot() {
  const game=create();
  game.run('draft=newTestDraft();commitCharacter();currentEvent="road";');
  return game;
}

boot().run(`
  const atlas=WORLD_ATLAS;
  assert.equal(Object.keys(atlas.countries).length,7);
  assert.equal(Object.values(atlas.regions).filter(r=>r.x!==undefined).length,120);
  assert.equal(REGIONS.central_town.name,'라오덴');
  for (const [from,edges] of Object.entries(atlas.routes)) {
    assert(journeyRoute('central_town',from));
    for (const [to,edge] of Object.entries(edges)) {
      assert.deepEqual(edge,atlas.routes[to][from]);
      const a=atlas.regions[from],b=atlas.regions[to];
      if (a?.x===undefined || b?.x===undefined) continue;
      if (edge.mode==='land') assert.equal(a.island,b.island);
      else assert(a.port && b.port);
    }
  }
  player.openContinents=Object.keys(CONTINENTS);
  setDestination('heartland_city');
  assert.equal(player.travel,null);
  setDestination('heartland_city',null,'ship');
  assert(player.travel.route.some(edge=>edge.mode==='ship'));
  while (player.travel && !travelAtSea()) { player.fatigue=0; advanceTravel(); }
  assert(travelAtSea());
  assert(advanceTravel());
  assert.equal(currentEvent,'seaVoyage');
  while (player.travel) { player.fatigue=0; advanceTravel(); }
  assert.equal(player.region,'heartland_city');
  player.wanderEvents=10;
  Math.random=()=>.05;
  assert(!wanderAcrossBorder());
  assert.equal(player.wanderEvents,0);
  player.wanderEvents=10;
  Math.random=()=>0;
  assert(wanderAcrossBorder());
  assert.equal(atlas.routes.heartland_city[player.region].mode,'land');
`);

boot().run(`
  arrive('shop_moriel');
  assert.equal(encounterShop.id,'moriel');
  assert(encounterShop.stock.length<=shopTier('peddler').maxStock);
  assert(encounterShop.stock.every(id=>GOODS[id].grade===5));
  encounterShop.stock=['smallHealingPotion'];
  const recruit=EVENTS.shop_moriel.choices[0];
  testSetMoney(1000);
  buy('smallHealingPotion');
  assert.equal(player.morielTrade.total,GOODS.smallHealingPotion.price);
  player.inventory={...testCoinBag(),weapon_longsword:2,book_spell_earth_5_1:1,smallHealingPotion:1};
  sell('weapon_longsword');sell('weapon_longsword');sell('book_spell_earth_5_1');sell('smallHealingPotion');
  assert.equal(player.morielTrade.sold.weapon_longsword,2);
  player.morielTrade.total=99999;assert(!choiceAllowed(recruit));
  player.morielTrade.total=100000;assert(choiceAllowed(recruit));
  developer.enabled=true;
  assert(devRestore(devCapture()));
  assert.equal(player.morielTrade.total,100000);
  attackEncounter();
  const foe=battle.actors.find(a=>a.namedId==='moriel');
  assert(foe.equipped.includes('weapon_longsword'));
  assert.equal(foe.stats.morielWeaponPower,GOODS.weapon_longsword.weaponPower*(.5+.25));
  assert.equal(foe.inventory.weapon_longsword,2);
  assert(GOODS.book_spell_earth_5_1.effects.learnMagic.every(id=>foe.knownMagic.includes(id)));
  assert(foe.magic.length>0);
  for (const [part, state] of Object.entries(foe.body.parts)) {
    if (state.hp > 1) damagePart(foe,part,state.hp-1);
  }
  const hp=foe.current.hp;
  foe.ap=100;
  assert(useEnemyCombatItem(foe));
  assert.equal(foe.ap,0);
  assert(!foe.inventory.smallHealingPotion);
  assert(foe.current.hp>hp);
`);

boot().run(`
  player.traits=['lucky','heavyDrinker'];
  assert(meets({traits:['lucky','heavyDrinker']}));
  player.morielTrade.total=100000;
  arrive('shop_moriel');choose(0);
  assert(namedJoined('moriel'));
  assert(!eventEligible(EVENTS.shop_moriel));
  assert(!startBattle('named:moriel'));
`);

console.log('PASS: atlas, ship-only crossings, land wandering, reusable traits, Moriel trade and equipment, enemy item use, and recruitment');
