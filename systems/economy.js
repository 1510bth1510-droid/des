'use strict';
// Balances and prices use copper. gold is retained as the save-compatible field name.
function formatMoney(amount,region=null){
 if(!Number.isFinite(amount))return '0동화';
 const sign=amount<0?'-':'',n=Math.round(Math.abs(amount)*100)/100;
 if(typeof player!=='undefined'&&REGIONS[region||player.region]?.continent==='east'){
  const ticks=Math.round(n*2*100)/100,nyang=Math.floor(ticks/1000),jeon=Math.floor(ticks%1000/100),mun=ticks%100;
  const units=[];if(nyang)units.push(nyang+'냥');if(jeon)units.push(jeon+'전');if(mun||!units.length)units.push(mun+'문');return sign+units.join(' ');
 }
 const gold=Math.floor(n/10000),silver=Math.floor((n-gold*10000)/100),copper=Math.round((n-gold*10000-silver*100)*100)/100;
 const units=[];if(gold)units.push(gold+'금화');if(silver)units.push(silver+'은화');if(copper||!units.length)units.push(copper+'동화');return sign+units.join(' ');
}
function currencyText(text,options={}){
 const source=String(text??'');if(options.literal)return source;
 const region=options.region||player.region,east=REGIONS[region]?.continent==='east';
 return source.replace(/(동화|은화|금화)[ \t]*(-?\d[\d,]*(?:\.\d+)?)(?:[ \t]*(?:개|닢))?|(-?\d[\d,]*(?:\.\d+)?)[ \t]*(동화|은화|금화|골드|G\b)(?:[ \t]*(?:개|닢))?/g,(_,u,a,n,v)=>{
  const unit=u||(['골드','G'].includes(v)?'동화':v),value=Number((a||n).replaceAll(',',''));
  return east?formatMoney(value*({동화:1,은화:100,금화:10000}[unit]),region):unit+' '+value+'개';
 }).replace(/((?:동화|은화|금화) -?\d+(?:\.\d+)?개|-?\d+(?:\.\d+)?(?:냥|전|문))(을|를|이|가|은|는|으로|로|와|과)(?=\s|[.,!?]|$)/g,(_,value,p)=>{
  const batchim=!value.endsWith('개');return value+({을:batchim?'을':'를',를:batchim?'을':'를',이:batchim?'이':'가',가:batchim?'이':'가',은:batchim?'은':'는',는:batchim?'은':'는',으로:batchim?'으로':'로',로:batchim?'으로':'로',와:batchim?'과':'와',과:batchim?'과':'와'})[p];
 });
}
