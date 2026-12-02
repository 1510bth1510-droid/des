'use strict';
// Every source is an aligned 64x64 layer. Order is back-to-front.
const FaceRig=(()=>{
 const colors=['검정','파랑','보라','빨강','초록','노랑','흰색','갈색','주황','회색','분홍','살구색','밝은 살구색'];
 const hairs={'숏컷':18,'투블럭':17,'단발':16,'울프컷':15,'장발':14,'곱슬머리':13,'땋은 머리':12,'경단머리':11,'번헤어':10,'트윈테일':9,'포니테일':7,'양갈래':6,'땋은 양갈래':5,'모히칸':4,'드레드록':3,'올백':2};
 const eyes={'표준':'Open1','부드러운':'Open2','둥근':'Open3','날카로운':'Angry','처진':'Sad'};
 const pupils={'원':'Normal','세로':'Lengh','가로':'Width','하트':'Heart','별':'Star','십자가':'Cross','역안':'BlackSclera'};
 const expressions={
  '기쁨':['Open2','Smile',3,0], '즐거움':['Close','Open2',3,0], '만족':['Open1','Smile',5,0],
  '평온함':['base','Normal',5,0], '안도':['Close','Smile',4,0], '희망':['Open3','Smile',3,0],
  '슬픔':['Sad','Sad',4,0], '분노':['Angry','Normal',2,0], '공포':['Open3','Open1',4,0],
  '불안':['Sad','Open3',1,0], '혐오':['Angry','PuffyCheeks',1,0], '수치심':['Sad','Sad',4,.45],
  '후회':['Sad','Normal',4,0], '절망':['Sad','Open1',4,0], '사랑':['Open2','Smile',5,.25],
  '연민':['Sad','Smile',4,0], '동경':['Open3','Smile',5,0], '질투':['Angry','Sad',1,0],
  '어색함':['Open1','Open3',4,.12], '흥미':['Open2','Normal',3,0], '놀람':['Open3','Open1',3,0],
  '감탄':['Open3','Open2',3,0], '혼란':['Open2','Open3',1,0], '지루함':['Open1','PuffyCheeks',5,0]
 };
 const options={ear:['자동','없음','사람 귀','긴 귀','둥근 동물 귀','뾰족 동물 귀','접힌 동물 귀','긴 동물 귀'],horn:['자동','없음','갈라진 뿔','감긴 뿔','짧은 뿔','곧은 뿔','작은 뿔'],tattoo:['없음','이마 빛살','눈밑 선','미간 무늬','볼 무늬','목 무늬'],scale:['자동','없음','목 비늘','얼굴 비늘','볼 비늘']};
 const ears={'사람 귀':'Ear','긴 귀':'EarLong','둥근 동물 귀':'Ear1','뾰족 동물 귀':'Ear2','접힌 동물 귀':'Ear3','긴 동물 귀':'Ear4'};
 const horns={'갈라진 뿔':'Horn1','감긴 뿔':'Horn2','짧은 뿔':'Horn3','곧은 뿔':'Hron4','작은 뿔':'Hron5'};
 const conflicts={"acc_Ear2": ["acc_Horn1", "acc_Hron4", "acc_Ear3", "acc_Ear4", "acc_Ear2-1", "acc_Ear1", "acc_Horn2", "acc_Tattoo1", "acc_Horn3", "acc_Scale2"], "acc_Horn1": ["acc_Ear2", "acc_Hron4", "acc_Ear3", "acc_Ear4", "acc_Ear2-1", "acc_Ear1", "acc_Horn2", "acc_Tattoo1", "acc_Horn3", "acc_Scale2"], "acc_Ear": ["acc_EarLong"], "acc_Hron4": ["acc_Ear2", "acc_Horn1", "acc_Ear3", "acc_Ear4", "acc_Ear2-1", "acc_Horn2", "acc_Horn3"], "acc_Scale1": ["acc_Tattoo5"], "acc_Ear3": ["acc_Ear2", "acc_Horn1", "acc_Hron4", "acc_Ear4", "acc_Ear2-1", "acc_Ear1", "acc_Horn2", "acc_Tattoo1", "acc_Scale2"], "acc_Ear4": ["acc_Ear2", "acc_Horn1", "acc_Hron4", "acc_Ear3", "acc_Ear1", "acc_Horn2", "acc_Tattoo1", "acc_Scale2"], "acc_Ear2-1": ["acc_Ear2", "acc_Horn1", "acc_Hron4", "acc_Ear3", "acc_Ear1", "acc_Horn2", "acc_Horn3"], "acc_Ear1": ["acc_Ear2", "acc_Horn1", "acc_Ear3", "acc_Ear4", "acc_Ear2-1", "acc_Horn2", "acc_Tattoo1", "acc_Scale2"], "acc_Hron5": ["acc_Tattoo3", "acc_Scale2"], "acc_Tattoo2": ["acc_Horn2", "acc_Horn3", "acc_Scale2"], "acc_Horn2": ["acc_Ear2", "acc_Horn1", "acc_Hron4", "acc_Ear3", "acc_Ear4", "acc_Ear2-1", "acc_Ear1", "acc_Tattoo2", "acc_Tattoo1", "acc_EarLong", "acc_Horn3", "acc_Scale2"], "acc_Tattoo1": ["acc_Ear2", "acc_Horn1", "acc_Ear3", "acc_Ear4", "acc_Ear1", "acc_Horn2", "acc_Horn3", "acc_Scale2"], "acc_Tattoo5": ["acc_Scale1"], "acc_Tattoo3": ["acc_Hron5", "acc_Scale2"], "acc_EarLong": ["acc_Ear", "acc_Horn2"], "acc_Horn3": ["acc_Ear2", "acc_Horn1", "acc_Hron4", "acc_Ear2-1", "acc_Tattoo2", "acc_Horn2", "acc_Tattoo1", "acc_Scale2"], "acc_Scale2": ["acc_Ear2", "acc_Horn1", "acc_Ear3", "acc_Ear4", "acc_Ear1", "acc_Hron5", "acc_Tattoo2", "acc_Horn2", "acc_Tattoo1", "acc_Tattoo3", "acc_Horn3", "acc_Scale3", "acc_Tattoo4"], "acc_Scale3": ["acc_Scale2", "acc_Tattoo4"], "acc_Tattoo4": ["acc_Scale2", "acc_Scale3"]};
 const accessoryGroups={ear:ears,horn:horns,tattoo:Object.fromEntries(options.tattoo.slice(1).map((n,i)=>[n,"Tattoo"+(i+1)])),scale:{"목 비늘":"Scale1","얼굴 비늘":"Scale2","볼 비늘":"Scale3"}};
 function validAccessories(ids){const out=[];for(const id of ids||[])if(conflicts[id]&&!out.includes(id)&&!out.some(x=>conflicts[id].includes(x)))out.push(id);return out;}
 // Profiles are resolved from actual ancestry, not display names.
 function phenotype(a={}){
  const rs=a.races?.length?a.races:['human'],ids=[...rs,...rs.map(root=>a.subraces?.[root]).filter(id=>typeof id==='string'),a.subrace||''];
  const has=id=>ids.includes(id), animal=(ids.find(x=>/^(beast|demihuman)_/.test(x))||'').split('_')[1]||((has('beast')||has('demihuman'))?({'고양이':'cat','묘족':'cat','늑대':'wolf','말':'horse','여우':'fox','호랑이':'tiger','독수리':'eagle','뱀':'snake','상어':'shark','곰':'bear','개구리':'frog','사슴':'deer'}[a.beast]||'cat'):'');
  const full=has('beast')||ids.some(x=>x.startsWith('beast_')), demi=has('demihuman')||ids.some(x=>x.startsWith('demihuman_'));
  const fur=['cat','wolf','horse','fox','tiger','bear','deer'].includes(animal)&&(full||demi);
  const ear=animal?({cat:'Ear2',wolf:'Ear2',horse:ids.find(x=>/^(beast|demihuman)_/.test(x))?.startsWith('demihuman_')?'Ear3':'Ear4',deer:'EarLong',fox:'Ear2',tiger:'Ear1',bear:'Ear1',eagle:'Ear',snake:'Ear',shark:'Ear',frog:'Ear'}[animal]||'Ear'):(ids.some(x=>/elf/i.test(x))||has('pixie')?'EarLong':'Ear');
  const pupil=animal?({cat:'세로',fox:'세로',snake:'세로',horse:'가로',deer:'가로',frog:'가로',wolf:'원',tiger:'원',bear:'원',eagle:'원',shark:'원'}[animal]||'원'):has('dragonkin')?'세로':has('automaton')?'십자가':has('demon')?'세로':'원';
  const skin=has('celestial')?'흰색':has('demon')?'검정':has('automaton')?'회색':has('darkElf')?'회색':animal==='snake'?'초록':animal==='frog'?'초록':animal==='shark'?'회색':has('undead')?'회색':'살구색';
  return {has,animal,fur,full,demi,ear,pupil,skin,fox:animal==='fox',wings:has('celestial')&&has('demon')?[rs.indexOf('celestial')<rs.indexOf('demon')?'angel':'demon']:[...(has('celestial')?['angel']:[]),...(has('demon')?['demon']:[]),...(animal==='eagle'?['eagle']:[])]};
 }
 function allowedAccessories(a={}){const p=phenotype(a),out=['acc_'+p.ear,...Object.values(accessoryGroups.tattoo).map(x=>'acc_'+x)];if(p.has('demon')||p.has('dragonkin')||p.animal==='deer')out.push(...Object.values(horns).map(x=>'acc_'+x));if(p.has('dragonkin')||['snake','shark'].includes(p.animal))out.push(...Object.values(accessoryGroups.scale).map(x=>'acc_'+x));return out;}
 function plan(a={},emotion='평온함',blink=false,context={}){
  const p=phenotype(a),has=p.has,e=expressions[emotion]||expressions['평온함'];
  const skin=colors.includes(a.skin)?a.skin:p.skin,hair=colors.includes(a.hair)?a.hair:'검정',iris=colors.includes(a.eyes)?a.eyes:'갈색';
  const layers=[],push=(id,color=skin,opacity=1)=>{if(id)layers.push({id,color,opacity,src:'assets/face/c'+colors.indexOf(color)+'/'+id+'.png'});};
  for(const wing of p.wings)push({angel:'acc_AngleWing',demon:'acc_DemonWing',eagle:'acc_EgleWing'}[wing],has('celestial')&&has('demon')?'회색':['검정','흰색','갈색'].includes(a.wingColors?.[wing])?a.wingColors[wing]:{angel:'흰색',demon:'검정',eagle:'갈색'}[wing]);
  if(!blink&&e[0]!=='Close')push('eyeball_'+(pupils[a.pupil||p.pupil]||'Normal'),iris);
  push('base');
  const allowed=allowedAccessories(a),selected=Array.isArray(a.faceAccessories)?validAccessories(a.faceAccessories.filter(x=>allowed.includes(x))):null;
  if(selected){for(const id of selected.filter(x=>x.startsWith('acc_Scale')))push(id);}
  else if(has('dragonkin')){push('acc_Scale3');push('acc_Scale1');}
  if(has('automaton'))push('acc_Automaton','회색');
  if(selected){for(const id of selected.filter(x=>x.startsWith('acc_Tattoo')))push(id,'보라');}else {const ti=options.tattoo.indexOf(a.faceTattoo);if(ti>0)push('acc_Tattoo'+ti,'보라');}
  if(p.fur){if(a.cheekFur??p.full)push('acc_Furry',hair);if(a.furryMuzzle!==false)push(p.full?'acc_FurryNose2':'acc_FurryNose',skin);}
  if(e[3])push('acc_blush','분홍',e[3]);
  push('eye_'+(blink?'Close':e[0]==='base'?(eyes[a.eyeShape]||'Open1'):e[0]));
  push('eyebrow_'+e[2],hair);push('mouth_'+e[1]);
  if((has('demon')||has('dragonkin')||has('Vampire'))&&e[1]!=='PuffyCheeks')push('acc_Fang'+(e[1]==='Open1'?'2':'1'),'흰색');
  if(a.hairStyle!=='대머리')push('hair_'+(hairs[a.hairStyle]||16),hair);
  if(selected){for(const id of selected.filter(x=>x.startsWith('acc_Ear')))push(id,p.fur?hair:skin);}else if(a.faceEar!=='없음')push('acc_'+p.ear,p.fur?hair:skin);
  if(p.fox&&layers.some(x=>x.id==='acc_Ear2'))push('acc_Ear2-1','흰색');
  if(selected){for(const id of selected.filter(x=>/acc_H(?:or|ro)n/.test(x)))push(id,hair);}else if(has('dragonkin')||has('demon')||p.animal==='deer')push(has('dragonkin')||p.animal==='deer'?'acc_Horn1':'acc_Horn2',hair);
  if(has('celestial')){push('acc_halo1','노랑');if(has('demon')||Number(context.up??a.up??0)>=70)push('acc_halo1-1','노랑');}
  return layers;
 }
 return {plan,phenotype,allowedAccessories,colors,hairs,eyes,expressions,options,conflicts,accessoryGroups,validAccessories};
})();
if(typeof module!=='undefined')module.exports=FaceRig;
