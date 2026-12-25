'use strict';
// Each test loads a full game and editor in VM contexts. Release them before loading the next file.
const {spawnSync}=require('node:child_process');
const path=require('node:path');
const tests=require('node:fs').readdirSync(__dirname).filter(name=>name.endsWith('.test.cjs')).sort();
if(!tests.length)throw Error('No tests found');
const failed=[];
for(const name of tests){
  console.log('RUN',name);
  const child=spawnSync(process.execPath,[path.join(__dirname,name)],{stdio:'inherit',windowsHide:true});
  if(child.error)throw child.error;
  if(child.status!==0)failed.push(name);
}
console.log('Passed',tests.length-failed.length,'of',tests.length);
if(failed.length){
  console.error('Failed',failed.join(', '));
  process.exitCode=1;
}
