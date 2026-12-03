const {create,assert}=require('./harness.cjs'),g=create();
g.run(`
 const children=raceChildren('beast').slice(0,2);assert.equal(children.length,2);
 draft={...newTestDraft(),races:['beast'],subraceSelections:{beast:children.map(([id])=>id)}};
 assert.equal(selectedRaceParents(draft).length,2);
 const info=raceInfo(draft);assert(info.name.includes('혼혈'));assert.equal(info.min,Math.round(children.reduce((n,[,r])=>n+r.min,0)/2));
 renderCreator();const loaded=creationPresetDraft(JSON.parse(JSON.stringify(draft)));assert.equal(loaded.subraceSelections.beast.length,2);assert.equal(selectedRaceParents(loaded).length,2);
 const all=FaceRig.validAccessories(['acc_Horn1','acc_Ear2','acc_Scale2']);assert.equal(all.length,3);
 const layers=FaceRig.plan({races:['human'],faceAccessories:all}).map(x=>x.id);assert(all.every(id=>layers.includes(id)));
`);
console.log('PASS: same-species subtype hybrids affect race calculations, survive preset roundtrip, and overlapping non-native appearance layers stay selected');
