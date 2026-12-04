'use strict';
const fs=require('fs'),path=require('path'),M=require('../shared/economy-model.js'),Spec=require('../shared/item-spec.js');
const root=path.resolve(__dirname,'..'),old=JSON.parse(fs.readFileSync(root+'/data/content.json','utf8')),data=M.rebalance(JSON.parse(JSON.stringify(old))),G=data.tables.goods;
const quote=x=>'"'+String(x??'').replaceAll('"','""')+'"';
const csv=[['ID','이름','분류','가격 정책','기존 동화','새 동화','새 원화','설계 기준'].map(quote).join(',')];
const categories={},recipes=[];
for(const[id,g]of Object.entries(G)){
 if(!Number.isFinite(g.price)||g.price<0||!Number.isInteger(g.price*2))throw Error('주화 단위와 맞지 않는 가격: '+id);
 const policy=M.kind(g);categories[policy]=(categories[policy]||0)+1;
 csv.push([id,g.name,g.category,policy,old.tables.goods[id].price,g.price,g.price*1000,g.economyProduction?'재료 + 작업 일수 + 연료/소모품 + 유통25%':g.cookingIngredients?'전체 재료 원가 + 작업비 + 유통25%':'희소성·숙련도·품질/등급'].map(quote).join(','));
 if(g.cookingIngredients){let cost=0;for(const[k,q]of Object.entries(g.cookingIngredients)){const input=G[k]||Spec.meatItem(data,k);if(!input)throw Error('누락 재료: '+k);cost+=input.price*q;}recipes.push({id,inputs:cost,price:g.price});}
}
fs.mkdirSync(root+'/reference',{recursive:true});fs.writeFileSync(root+'/reference/economy-v2-prices.csv','\ufeff'+csv.join('\n')+'\n');
const code=[];for(const dir of ['systems','shared','ui','data'])for(const file of fs.readdirSync(root+'/'+dir))if(file.endsWith('.js')&&!['content.js','content.backup.js'].includes(file))fs.readFileSync(root+'/'+dir+'/'+file,'utf8').split('\n').forEach((line,i)=>{if(/(?:\bprice\b|\bfee\b|\bwage\b|\bsalary\b|\btuition\b|\brent\b|\bcash\b|\bgold\b|동화|은화|금화)/i.test(line)&&line.length<6000)code.push({file:dir+'/'+file,line:i+1});});
const report={version:2,units:data.settings.economy,itemCount:Object.keys(G).length,recipeCount:recipes.length,categories,sourceReferences:code,excludedNumericFields:['MP/SP/AP cost','특성/출신 배경 인과 포인트','경험치','시간','전투력','수량','확률 및 배율'],runtimeProducers:['ItemSpecRules.applyMaterial','buildHarvestMaterial','monsterTrophy','buildRunedGood','smithVariant','simpleCook','CookingCore.evaluate (legacy)','chefMealGood','goldenEggGood','bankNoteGood','antiqueGood','donorPartItem'],notes:['v1 콘텐츠를 게임·편집기 시작 시 한번만 v2로 변환한다. 편집기 내보내기는 v2 실제 가격을 저장한다.','원화는 게임 설계 기준이며 실제 중세 물가 또는 귀금속 시세를 환산한 값이 아니다.','보존되는 고정 사례금·기부금·벌금·등록비도 동화 단위로 해석한다. 확률·통행 시간·스탯 비용은 돈으로 환산하지 않는다.']};
fs.writeFileSync(root+'/reference/economy-v2-audit.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({items:report.itemCount,recipes:report.recipeCount,sourceReferences:code.length,categories}));
