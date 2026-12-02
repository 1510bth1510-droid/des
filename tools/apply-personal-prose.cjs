const fs=require('fs'),P=require('../shared/prose-style.js');
const input=process.argv[2]||'data/content.json',x=JSON.parse(fs.readFileSync(input)),changes=[];
function set(v,k,next,path){if(next!==v[k]){changes.push({path,before:v[k],after:next});v[k]=next;}}
function walk(v,path=''){if(!v||typeof v!=='object')return;if(Array.isArray(v)){v.forEach((w,i)=>{if(typeof w==='string'&&(path.startsWith('settings.worldLore.')||path==='settings.libraryIntro.fallParagraphs'))set(v,i,P.narrate(w,true),path+'.'+i);else walk(w,path+'.'+i)});return;}for(const[k,w]of Object.entries(v)){
 const narrative=['resultText','victoryText','opening'].includes(k)||(k==='text'&&!/\.(choices|approaches|victoryChoices)\.\d+$/.test(path));
 if(typeof w==='string'&&(narrative||['description','mechanicsDescription','shortDescription'].includes(k)))set(v,k,P.narrate(w,!narrative),path+'.'+k);
 else if(k==='paragraphs'&&Array.isArray(w))w.forEach((s,i)=>{if(typeof s==='string')set(w,i,P.narrate(s),path+'.paragraphs.'+i)});
 else walk(w,path?path+'.'+k:k);
}}
walk(x);fs.writeFileSync('data/content.json',JSON.stringify(x)+'\n');fs.writeFileSync('data/content.js','const CONTENT_DATA = '+JSON.stringify(x)+';\n');fs.writeFileSync('reference/personal-prose-edit-audit.json',JSON.stringify({changes},null,2));console.log('Edited',changes.length,'fields');
