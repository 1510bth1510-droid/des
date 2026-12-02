const {create,assert,fs}=require('./harness.cjs');
const h=create();h.run(`draft=newTestDraft();commitCharacter();
for(const part of VITAL_BODY_PARTS){
 const foe=makeActor(ENEMIES.goblin,'enemy',0);damagePart(foe,part,9999);assert(foe.body.fatal,part);assert.equal(foe.current.hp,0);assert(!canRestoreLimb(foe,part));healBody(foe,9999);assert.equal(foe.current.hp,0);
 const missing=makeActor({...ENEMIES.goblin,missing:[part]},'enemy',1);assert(missing.body.fatal,part);assert.equal(missing.current.hp,0);
 const old=makeActor(ENEMIES.goblin,'enemy',2);old.body.parts[part].hp=0;old.body.fatal=false;syncBodyMax(old,old.body.maxTotal);assert(old.body.fatal,part);
 const restored=makeActor(ENEMIES.goblin,'ally',3),snapshot=packCompanion(restored);snapshot.body.parts[part].hp=0;snapshot.body.fatal=false;applyActorSnapshot(restored,snapshot);assert(restored.body.fatal,part);
}
const limb=makeActor(ENEMIES.goblin,'enemy',4);damagePart(limb,'leftHand',9999);assert(!limb.body.fatal);assert(limb.current.hp>0);
`);
for(const trait of ['missing_chest','missing_groin','congenital_chest','congenital_groin']){
 const x=create();x.context.lethalTrait=trait;x.run(`draft=newTestDraft();draft.traits=[lethalTrait];commitCharacter();assert(player.dead);assert(player.body.fatal);`);
}
const theme=fs.readFileSync(require('path').join(__dirname,'../theme-parchment.css'),'utf8');
assert(/\.body-part::after\{background:#fff9eb!important;color:#111!important/.test(theme));
assert(theme.includes(':not(.body-part):hover:enabled'));
console.log('PASS: five vital parts, lethal congenital/acquired loss, legacy snapshots, nonlethal limb damage and paired tooltip colors');
