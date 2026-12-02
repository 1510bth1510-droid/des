const {create,fs,assert}=require('./harness.cjs');
const root=require('path').resolve(__dirname,'..');
const html=fs.readFileSync(root+'/index.html','utf8');
assert(!/id="(?:event-button|inn-button)"|요청 반영판|A NEW LIFE/.test(html));
assert(html.includes('CHARACTER CHAPTER') && html.includes('첫 번째 장'));

create().run(`
  showCreator();draft.races=['human'];draft.orientation='opposite';
  assert.equal(draft.handedness,'rightHanded');
  draft.handedness=null;renderCreator();
  commitCharacter();
  assert(!hasRun);
  assert(document.getElementById('create-button').disabled);
  assert(!document.getElementById('body-traits').textContent.includes('양손잡이'));
  assert(!document.getElementById('body-traits').textContent.includes('전용 선택지'));
  const options=document.getElementById('handedness-options');
  assert.equal(options.children.length,3);
  options.children[1].children[0].fire('click');
  assert.equal(draft.handedness,'leftHanded');
  const free=draftCost();
  options.children[2].children[0].fire('click');
  assert.equal(draftCost()-free,8);
  assert(!document.getElementById('create-button').disabled);
  toggleTrait('immune_frozen');
  toggleTrait('vulnerable_burning');
  const summary=document.getElementById('trait-summary').textContent;
  assert(summary.includes('빙결 면역'));
  assert(summary.includes('연소 지속 시간 ×2'));
  commitCharacter();
  assert(hasRun);
  assert.deepEqual(player.traits.filter(id=>HANDEDNESS_OPTIONS.includes(id)),['ambidextrous']);
  for (const slots of [['leftHand'],['rightHand'],['leftHand','rightHand']]) {
    assert.equal(handTechnique(heroBody(),{slots},10),12);
  }
  player.region='central_town';player.location='gate';currentEvent='road';
  setDestination('central_town','inn');
  const move=document.getElementById('choices').children.find(node=>node.textContent==='계속 이동하기');
  assert(move);
  const steps=player.travel.remaining;
  for(let i=0;i<steps+12&&player.travel;i++){
    player.fatigue=0;battle=null;
    if (mealScene()) skipMeal();
    else randomEvent({fromChoice:true});
  }
  assert.equal(currentEvent,'inn');
`);

function tryFlotsam(roll, full) {
  const game=create(undefined,roll);
  game.context.full=full;
  game.run(`
    draft=newTestDraft();commitCharacter();
    const event=EVENTS.coastalFlotsam, reward='weapon_trident_gold';
    const inland=Object.keys(REGIONS).find(id=>!event.conditions.regions.includes(id));
    player.region=inland;
    assert(!arrive('coastalFlotsam'));
    player.region=event.conditions.regions[0];
    assert(arrive('coastalFlotsam'));
    assert(!choiceAllowed(event.choices[0]));
    player.traits.push('swimmer');
    assert(choiceAllowed(event.choices[0]));
    if(full)Object.assign(player.inventory,{travelBread:1,smallHealingPotion:1,healingPotion:1,largeHealingPotion:1,smallManaPotion:1});
    choose(0);
    assert(choiceResult);
    assert.equal(GOODS[reward].name,'황금 삼지창');
    const matches=id=>(GOODS[id]?.qualityBase || id)===reward;
    const held=Object.keys(player.inventory).find(matches);
    const dropped=pendingLoot.find(matches);
    globalThis.result=[player.inventory[held]||0,!!dropped];
    if(full && dropped){
      continueEventChoice();
      discardOwned('travelBread');
      claimLoot(dropped);
      assert.equal(player.inventory[dropped],1);
    }
  `);
  return Array.from(game.context.result);
}
assert.deepEqual(tryFlotsam(.699,false),[0,false]);
assert.deepEqual(tryFlotsam(.7,false),[1,false]);
assert.deepEqual(tryFlotsam(.95,true),[0,true]);

create().run(`
  const order=['wood','copper','iron','obsidian','silver','gold','adamantite','mithril','orichalcum'];
  for (const equipmentScale of [undefined]) {
    const prices=order.map(material=>{
      const spec={id:'weapon_longsword',material,equipmentScale};
      const price=GOODS[resolveItemSpec(spec)].price;
      assert.equal(price,ItemSpecRules.preview(CONTENT_DATA,spec).price);
      assert.equal(price,GOODS[ensureMaterialOutput('longsword',material,equipmentScale).id].price);
      return price;
    });
    for(let i=1;i<prices.length;i++) {
      if(order[i]==='mithril') assert.equal(prices[i],prices[i-1]);
      else assert(prices[i]>prices[i-1]);
    }
  }
`);
console.log('PASS: required handedness, readable status effects, event-panel travel, coastal event odds with full inventory, and shared material pricing');
