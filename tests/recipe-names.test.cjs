'use strict';
const {create,assert,fs}=require('./harness.cjs'),path=require('path');
const d=require('../data/content.json'),E=require('../editor/model.js');
const ids=Object.keys(d.tables.goods).filter(id=>d.tables.goods[id].inspiration),goods=d.tables.goods;
assert.equal(ids.length,500);
assert.equal(new Set(ids.map(id=>goods[id].name.replace(/\s/g,''))).size,500);
for(const id of ids){assert(!/[()（）]/.test(goods[id].name),id);assert(!goods[id].description.includes('원형 요리:'),id);}
for(const [id,name]of Object.entries({dish_arranged_001:'붉은등과 코카트리스알볶음',dish_arranged_081:'거인콩장라멘',dish_arranged_201:'삼각양갈비 가시나무잎구이',dish_arranged_223:'늪멍에소 고기 꼬치',dish_arranged_293:'백판먹물어 구이',dish_arranged_446:'흰마디 고리튀김',dish_arranged_484:'혀박하차'}))assert.equal(goods[id].name,name);
const manifest=require('../reference/recipe500/manifest.json'),catalogue=require('../tools/read-setting-section.cjs').readSettingSection('RECIPES_500.txt');
assert.equal(manifest.length,500);
for(const r of manifest){
 assert.equal(r.name.replace(/·/g,' / '),goods[r.id].name);
 assert(catalogue.replace(/·/g,' / ').includes(goods[r.id].name+' — '),r.name);
}
assert.deepEqual(E.validate(d),[]);
assert.deepEqual(E.parse(fs.readFileSync(path.join(__dirname,'../data/content.js'),'utf8')),d);
console.log('PASS: 500 unique names, manifest, ingredient catalogue and editor content');
