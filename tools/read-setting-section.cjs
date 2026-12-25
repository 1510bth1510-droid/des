'use strict';
const fs=require('fs'),path=require('path');
function readSettingSection(name,document){
 const text=document??fs.readFileSync(path.join(__dirname,'..','DISTORTIO_COMPLETE_SETTING.txt'),'utf8');
 const start='\n<<<FILE: '+name+'>>>\n',end='\n<<<END FILE: '+name+'>>>\n';
 const from=text.indexOf(start),to=text.indexOf(end,from+start.length);
 if(from<0||to<0)throw Error('설정집에 원문 섹션이 없습니다: '+name);
 return text.slice(from+start.length,to);
}
module.exports={readSettingSection};
