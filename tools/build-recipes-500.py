"""Register 500 individually authored adaptations. No Cartesian product of dish names."""
from pathlib import Path
import json,re,hashlib,collections,copy
from recipe_names import recipe_name,apply_names
ROOT=Path(__file__).resolve().parents[1]
SETTING=ROOT/'DISTORTIO_COMPLETE_SETTING.txt'
def setting_section(name):
    text=SETTING.read_text(encoding='utf-8-sig')
    start='\n<<<FILE: '+name+'>>>\n'
    end='\n<<<END FILE: '+name+'>>>\n'
    return text.split(start,1)[1].split(end,1)[0]
def replace_setting_section(name,content):
    text=SETTING.read_text(encoding='utf-8-sig')
    start='\n<<<FILE: '+name+'>>>\n'
    end='\n<<<END FILE: '+name+'>>>\n'
    before,rest=text.split(start,1)
    _old,after=rest.split(end,1)
    SETTING.write_text(before+start+content+end+after,encoding='utf-8-sig')
d=json.loads((ROOT/'data/content.json').read_text());g=d['tables']['goods'];cfg=d['settings']['cookingEngine'];meat=d['settings']['meat'];names={v['name']:k for k,v in g.items()};before_names={k:v['name'] for k,v in g.items()}

for type in ['pot','sieve']:
 if 'drain' not in cfg['tools'][type]['methods']:cfg['tools'][type]['methods'].append('drain')
for type in ['pot','pan']:
 if 'mix' not in cfg['tools'][type]['methods']:cfg['tools'][type]['methods'].append('mix')
MATS=d['settings']['chef']['materials']; regions={v['name']:k for k,v in d['tables']['regions'].items()}
source=setting_section('reference/recipe500/creatures.txt');start=source.index('\n물풀낫\n');end=source.index('\n널등악어\n',start);text=source[start:end+900]
creatures={}
for m in re.finditer(r'(?:^|\n)([^\n]{1,30})\n([^\n]+\([^\n]*대체\))',text):
 name,desc=m.groups();sub=re.findall(r'\(([^()]*대체)\)',desc)[-1].removesuffix(' 대체');creatures[sub]=(name,desc)
assert len(creatures)==85,len(creatures)
habitats=setting_section('reference/recipe500/habitats.txt');meat.setdefault('creatures',{})
for sub,(name,desc) in creatures.items():
 key='fauna_'+hashlib.sha1(name.encode()).hexdigest()[:10]
 match=re.search(r'(?m)^'+re.escape(name)+r'(?: \[[^\n]*\])?\n([^\n]*\n){0,1}?(?:출현 장소|대표 서식권)[^\n]*',habitats)
 block=re.search(r'(?m)^'+re.escape(name)+r'(?: \[[^\n]*\])?\n([\s\S]*?)(?:\n\n|$)',habitats)
 lines=block.group(1) if block else ''
 habitats_ids=[rid for nm,rid in regions.items() if nm in lines]
 if not habitats_ids:
  # Source text includes offshore landing ports; preserve that distinction in the description.
  if any(t in sub for t in ['새우','게','어','치','돔','조개','홍합','전복','가재','문어','징어','꼬막','고둥']):habitats_ids=[k for k,v in d['tables']['regions'].items() if v.get('settlementType') in ['portCity','portVillage']][:8]
  else:habitats_ids=[k for k,v in d['tables']['regions'].items() if v.get('settlementType')=='village'][:8]
 fish=sub not in {'물소','말','야크','순록','들소','당나귀','기니피그','라마','알파카','캥거루','닭','오리','칠면조','메추라기','뿔닭','꿩','자고새','타조','에뮤','식용 개구리','악어','식용 달팽이'}
 factor=1.35 if fish else 1.1
 if any(t in sub for t in ['바닷가재','킹크랩','대게','전복','다랑어','뿔닭','야크']):factor=2.8
 meat['creatures'][key]={'name':name,'description':desc,'sourceReference':'식용 대체종 목록','regionalIngredient':True,'supplyOnly':True}
 meat['species'][key]={'priceFactor':factor,'foodTags':['fish' if fish else 'meat'],'regions':habitats_ids,'grade':4 if factor>2 else 5,'description':desc,'category':'식재료'}
 creatures[sub]=(name,'meat|'+key)
# Select the edible harvest part rather than a whole production plant.
A={}
def named(key,name):
 if name not in names:raise ValueError('missing ingredient '+name)
 A[key]=names[name]
for key,name in {
 'rice':'향겨쌀','oat':'바람귀리','barley':'푸른까락보리','sorghum':'흰수수','millet':'풀종알','foxtail':'빗털조','quinoa':'소금눈알','teff':'먼지낟',
 'onion':'흰마디 속살','garlic':'누름풍진','scallion':'배받이잎자루','leek':'배받이잎자루','chive':'집게잎 어린잎','cabbage':'겹부채 속잎','napa':'우산뼈 잎','grapeleaf':'우산뼈 잎','lettuce':'쌈버선 어린잎','spinach':'한철깃 새잎','carrot':'돌단추 덩이','celery':'솔등씨',
 'eggplant':'쌍판열매','broccoli':'청솔방울','cauliflower':'분필덩이','asparagus':'물북채 꽃대','lotus':'숨살대 밑동','burdock':'겹껍질버들 속껍질','turnip':'은박깍지','radish':'겨울사탕무','beet':'붉은굽 밑동','artichoke':'솔깃심','okra':'물빗깍지',
 'potato':'바늘목 구근','sweetpotato':'당뿌리','tomato':'붉은등과','cucumber':'물주머니 덩굴과','chili':'불비늘 가루','paprika':'불비늘 가루','avocado':'기름나무 열매','banana':'솜깍지','apple':'사과','pear':'맑은배판','peach':'초롱씨','cherry':'앵포도','strawberry':'붉은솔떡','blueberry':'안개구슬','fig':'꿀주머니','jujube':'볕말이','orange':'해북','lemon':'노랑실자두','lime':'돌틈옥','pineapple':'향깃잔','mango':'노을부채','papaya':'검은알등','melon':'방울수박','grape':'이미포도','raisin':'이미포도','apricot':'햇주머니','coconut':'물북씨 속살','olive':'은등기름알',
 'wasabi':'푸른돌기름 속알','pepper':'검은돌알','juniper':'검은돌알','ginger':'물매듭 덩이','turmeric':'금가루각 가루','cumin':'볕등씨','coriander':'푸른귤잎 생잎','corianderseed':'푸른귤잎 씨','clove':'향못','nutmeg':'갈문석','cardamom':'푸른접','saffron':'노을실','thyme':'돌알풀 잎','oregano':'자갈꽃풀 잎','sage':'회깃잎 향잎','dill':'물실꽃 어린잎','fennel':'단부채 밑동','staranise':'향나사','vanilla':'숙성 묵향띠','mustard':'찡매듭','sansho':'초록딱지','tamarind':'갈색심끈','sumac':'붉은서리알 가루',
 'rosemary':'가시나무잎','basil':'비단초','parsley':'새발잎','mint':'혀박하','chamomile':'말린 배꼽꽃','lemonflower':'산화 꽃잎','lemongrass':'산화 꽃잎','tea':'첫물깃 찻잎','coffee':'볶은 쌍굽콩','hibiscus':'붉은받침','rooibos':'붉은솔실 찻잎',
 'bean':'거인콩','chickpea':'마라카스콩','pigeonbean':'유리콩','lentil':'납작동전콩','pea':'샘방울콩','kidney':'큰귀콩','mung':'초록실콩','adzuki':'붉은배꼽콩','blackeye':'먹점콩','sesame':'쏟음낟','almond':'초롱씨 속알','chestnut':'층밤','pinenut':'겨울눈잣','walnut':'물호두','peanut':'땅등개암','cashew':'갈고리알','pistachio':'비취입씨','corn':'겹빗곡','mushroom':'육버섯',
 'milk':'양젖','cheese':'치즈','bread':'빵','oil':'식용유','oliveoil':'은등기름','sesameoil':'쏟음낟 기름','salt':'소금','sugar':'꽃술야자 설탕','honey':'산화꿀','syrup':'눈물시럽','cinnamon':'충연초꿀','cocoa':'흑향 가루','curry':'혼합 향신료','fivespice':'혼합 향신료','wine':'와인','beer':'맥주',
}.items():named(key,name)
A.update(pork='meat|longNosedPig',lamb='meat|threeHornSheep',goat='meat|threeHornSheep',venison='meat|wildDeer',rabbit='meat|bestiary_25',eel='meat|bestiary_113',oyster='meat|bestiary_117')
for key,sub in {'beef':'물소','buffalo':'물소','yak':'야크','bison':'들소','reindeer':'순록','chicken':'닭','duck':'오리','turkey':'칠면조','quail':'메추라기','pheasant':'꿩','guineafowl':'뿔닭','salmon':'대서양연어','shrimp':'흰다리새우','clam':'바지락','mussel':'홍합','squid':'오징어','octopus':'참문어','cuttlefish':'갑오징어','babyOctopus':'주꾸미','tuna':'황다랑어','cod':'태평양대구','carp':'잉어','mackerel':'고등어','herring':'대서양청어','sardine':'정어리','horsemackerel':'전갱이','hairtail':'갈치','seabass':'유럽농어','bream':'참돔','trout':'무지개송어','catfish':'유럽메기','yellowtail':'방어','saury':'꽁치','croaker':'참조기','scallop':'가리비','crab':'꽃게','lobster':'미국바닷가재','snail':'식용 달팽이','abalone':'전복','anchovy':'일본멸치'}.items():A[key]=creatures[sub][1]
# The existing thunder-horn is the user's actual cattle substitute; do not relabel buffalo as beef.
if 'bestiary_27' in d['tables']['enemies']:
 meat['species']['bestiary_27']={'priceFactor':1.75,'foodTags':['meat'],'regions':d['tables']['enemies']['bestiary_27'].get('habitatProfile',{}).get('regions',[]),'grade':4}
 A['beef']='meat|bestiary_27'
# Only supporting goods are authored here. Meat still uses ONE base item plus species records.
def staple(key,name,price,grams=300,tags=None,description='',risk=0):
 id='cookbase_'+key;A[key]=id;g[id]={'name':name,'kind':'item','category':'식재료','grade':5,'price':price,'stackable':True,'foodTags':tags or ['plant'],'effects':{'restore':{}},'perishable':key not in ['wheatflour','ryeflour','oatflour','riceflour','buckwheatflour','cornmeal','starch','crumbs','salt'],'description':description,'cookingBase':True}
 cfg['ingredients'][id]={'grams':grams,'risk':risk,'tags':tags or ['plant']}
 return id
staple('egg','코카트리스알',5,60,['egg'],'코카트리스가 낳은 알입니다. 가슴살과 다른 재료이며, 충분히 익혀 먹습니다.',.8)
staple('quailegg','숨점새알',4,10,['egg'],'숨점새가 낳은 작은 알입니다.',.8)
for key,name,price,grams,tags,desc in [
 ('wheatflour','겨울밀가루',12,1000,['grain'],'겨울밀을 맷돌에 곱게 간 가루입니다.'),('ryeflour','처마호밀가루',10,1000,['grain'],'처마호밀을 맷돌에 간 가루입니다.'),('oatflour','바람귀리가루',12,1000,['grain'],'바람귀리를 곱게 간 가루입니다.'),('riceflour','나루쌀가루',12,1000,['grain'],'나루쌀을 곱게 갈아 만든 가루입니다.'),('buckwheatflour','세모등가루',15,1000,['grain'],'세모등의 알을 곱게 간 가루입니다.'),('cornmeal','겹빗곡가루',10,1000,['grain'],'겹빗곡을 거칠게 간 가루입니다.'),
 ('butter','삼각양 버터',16,250,['dairy'],'양젖에서 모은 지방을 굳혀 만듭니다.'),('cream','삼각양 생크림',14,300,['dairy'],'양젖의 지방이 풍부한 윗부분을 모았습니다.'),('yogurt','삼각양 요구르트',10,300,['dairy'],'양젖을 발효시킨 새콤한 식재료입니다.'),('soymilk','거인콩물',9,500,['plant'],'삶은 거인콩을 갈아 걸러 만든 콩물입니다.'),('tofu','거인콩굳힘',12,300,['plant'],'콩물을 소금 성분으로 엉기게 해 눌러 만든 식재료입니다.'),('softtofu','연한 거인콩굳힘',11,300,['plant'],'콩물을 부드럽게 굳혀 수분을 많이 남긴 식재료입니다.'),('soy','거인콩간장',18,300,['plant','spice'],'거인콩과 소금을 발효시킨 짭짤한 액체입니다.'),('miso','거인콩장',15,300,['plant','spice'],'익힌 콩을 소금과 발효시킨 진한 콩장입니다.'),('beanpaste','볶은 거인콩장',17,300,['plant','spice'],'진하게 발효한 거인콩장을 볶아 만든 양념입니다.'),('fermentedbean','통알 거인콩발효장',15,300,['plant','spice'],'거인콩의 알 모양을 남기고 발효한 양념입니다.'),('vinegar','이미포도 식초',12,300,['plant','spice'],'이미포도의 즙을 발효시킨 신맛 나는 액체입니다.'),('kimchi','우산뼈 매운절임',12,300,['plant'],'우산뼈 잎을 소금과 불비늘과 누름풍진에 절여 발효했습니다.'),('starch','초록실콩 전분',12,1000,['grain'],'초록실콩에서 가라앉힌 전분입니다.'),('crumbs','겨울밀 빵가루',8,300,['grain'],'마른 빵을 잘게 부순 튀김옷 재료입니다.'),('starter','겨울밀 발효종',10,150,['grain'],'겨울밀가루와 물로 기른 발효 반죽입니다.'),('stock','뿌리채소 육수',8,500,['plant'],'흰마디와 돌단추와 솔등씨를 끓여 거른 국물입니다.'),('coconutmilk','물북씨 흰국물',14,400,['plant'],'물북씨 속살을 물과 갈아 거른 고소한 액체입니다.'),('glasspod','유리콩 꼬투리',10,200,['plant'],'유리콩의 콩알을 덜어 낸 꼬투리입니다. 삶으면 곤약 같은 성질이 나타납니다.'),('beansprout','거인콩싹',8,300,['plant'],'거인콩을 물에서 틔운 싹입니다.'),('pumpkin','반달박 과육',9,500,['plant'],'푸른반달씨를 얻는 반달박의 과육입니다. 씨를 빼고 익혀 씁니다.'),
]:staple(key,name,price,grams,tags,desc)
A['flour']=A['wheatflour']
# Stable source names and labels are retained for item tooltips and the dedicated editor.
(ROOT/'reference/recipe500/ingredient-aliases.json').write_text(json.dumps(A,ensure_ascii=False,indent=2)+'\n')
def process_summary(plan):
 methods={'wash':'재료 씻기','slice':'썰기','mince':'다지기','mix':'섞기','knead':'반죽','form':'성형','drain':'물기 빼기','grind':'분쇄','crush':'빻기','fry':'볶기','pancake':'부치기','boil':'끓이기','steam':'찌기','deepFry':'튀기기','grill':'직화구이','bake':'굽기','smoke':'훈연','ferment':'발효','pickle':'절임'}
 return ' → '.join(cfg['tools'][next(t['type'] for t in plan['tools'] if t['role']==e['tool'])]['name']+'에서 '+methods.get(e.get('action') or e.get('method'),'가공') for e in plan['ops'] if e['op'] in ['act','heat'])

def good(id):
 if id in g:return g[id]
 species=id.split('|')[1];p=meat['species'][species];c=d['tables']['enemies'].get(species) or meat['creatures'][species]
 return {'name':c['name']+' 고기','price':round(g['food_meat']['price']*p['priceFactor']),'foodTags':p['foodTags']}
def mass(id):
 if cfg['ingredients'].get(id,{}).get('grams'):return cfg['ingredients'][id]['grams']
 x=good(id);n=x['name']
 return 1000 if id.startswith('meat|') else 20 if re.search('소금|향신|박하|비단초',n) else 500 if re.search('쌀|밀|귀리|보리|호밀|콩',n) else 100 if re.search('소금|가루|향신|설탕|허브|잎',n) else 300
SEASON=set('salt pepper juniper ginger turmeric cumin coriander corianderseed clove nutmeg cardamom saffron thyme oregano sage dill fennel staranise vanilla mustard sansho tamarind sumac rosemary basil parsley mint chamomile lemonflower lemongrass tea coffee hibiscus rooibos chili paprika curry fivespice garlic cinnamon soy miso beanpaste fermentedbean vinegar sugar honey syrup oil oliveoil sesameoil butter wine beer'.split())
FLOUR=set('wheatflour flour ryeflour oatflour riceflour buckwheatflour cornmeal starch'.split())
GRAIN=set('rice oat barley sorghum millet foxtail quinoa teff corn'.split())
PROTEIN={k for k,v in A.items() if v.startswith('meat|')}|{'egg','quailegg'}
SOFTBEAN=set('tofu softtofu'.split());BEAN=set('bean chickpea pigeonbean lentil pea kidney mung adzuki blackeye'.split())
VEG=set('onion scallion leek chive cabbage napa grapeleaf lettuce spinach carrot celery eggplant broccoli cauliflower asparagus lotus burdock turnip radish beet artichoke okra potato sweetpotato tomato cucumber avocado mushroom pumpkin beansprout'.split())
FRUIT=set('banana apple pear peach cherry strawberry blueberry fig jujube orange lemon lime pineapple mango papaya melon grape raisin apricot'.split())
BAKED=set('bake'.split());DIRECT={'wash','slice','mince','grate','crush','grind','mill','drain','press','strain','mix','knead','form'}
TOOLS={'fry':'pan','sear':'pan','pancake':'pan','shallowFry':'pan','boil':'pot','simmer':'pot','reduce':'pot','deepFry':'pot','steam':'steamer','grill':'grill','roast':'skewer','bake':'bakingMold','smoke':'smoker','ferment':'fermenter','pickle':'fermenter','dry':'dryingRack','age':'dryingRack','wash':'bowl','slice':'knife','mince':'knife','grate':'grater','crush':'mortar','grind':'mortar','mill':'mill','drain':'pot','press':'press','strain':'sieve','mix':'bowl','knead':'bowl','form':'shapeMold'}
# Working recipes use explicit tool allocation and timed events; the engine executes the same actions as the player.
class Plan:
 def __init__(self,items):self.items=items;self.left=dict(items);self.ops=[];self.t=0;self.tools={};self.contents={};self.water={};self.progress={};self.steps={}
 def tool(self,role,type):
  if role not in self.tools:self.tools[role]=type;self.contents[role]={};self.water[role]=0;self.steps[role]=[]
 def add(self,role,keys=None):
  for k in list(self.left) if keys is None else keys:
   n=self.left.get(k,0)
   if n<=0:continue
   self.ops.append({'at':self.t,'tool':role,'op':'add','ingredient':A[k],'grams':n});self.contents[role][k]=self.contents[role].get(k,0)+n;self.left[k]=0
 def act(self,role,op):
  if op not in cfg['tools'][self.tools[role]]['methods']:
   work='work_'+TOOLS[op];self.tool(work,TOOLS[op]);self.transfer(role,work);self.act(work,op);self.transfer(work,role);return
  minutes=cfg['physics'].get('directMinutes',{}).get(op,1);self.ops.append({'at':self.t,'tool':role,'op':'act','action':op,'duration':minutes});self.steps[role].append(op);self.t+=minutes
  if op=='drain':self.water[role]=0
 def wateradd(self,role,ml):
  ml=round(ml);self.ops.append({'at':self.t,'tool':role,'op':'water','ml':ml});self.water[role]+=ml
 def transfer(self,a,b):
  n=sum(self.contents[a].values())+self.water[a]
  if n<=0:return
  self.ops.append({'at':self.t,'tool':b,'op':'transfer','from':a,'grams':round(n,3),'all':True});
  for k,n in self.contents[a].items():self.contents[b][k]=self.contents[b].get(k,0)+n
  self.water[b]+=self.water[a];self.contents[a]={};self.water[a]=0;self.steps[b]+=self.steps[a];self.steps[a]=[]
 def target(self,k,method,role):
  custom=cfg['ingredients'].get(A[k],{}).get('cookTimes',{}).get(method)
  if custom:return custom
  if method=='bake' and any(s in self.steps[role] for s in ['knead','form']):return 45
  tags=good(A[k]).get('foodTags',[]);n=good(A[k])['name'];grain=k in FLOUR|GRAIN or re.search('쌀|밀|귀리|보리|호밀',n)
  t=20 if 'meat' in tags else 12 if 'fish' in tags else 25 if grain else 3 if k in SEASON or 'spice' in tags else 8
  if method in ['bake','smoke','dry','roast']:t*=1.8
  if method in ['ferment','age']:t=1440
  if method=='pickle':t=720
  return t
 def heat(self,role,method,minutes=None,wet=False):
  if not self.contents[role]:return
  if minutes is None:minutes=max(2,max(self.target(k,method,role)*max(.12,1-self.progress.get(k,0)) for k in self.contents[role]))
  minutes=round(minutes,2)
  if wet and self.water[role]<minutes*6+180:self.wateradd(role,minutes*6+max(200,sum(self.contents[role].values())*.65)-self.water[role])
  self.ops.append({'at':self.t,'tool':role,'op':'heat','method':method,'fire':'medium'});self.t+=minutes;self.ops.append({'at':self.t,'tool':role,'op':'stop'})
  for k in self.contents[role]:self.progress[k]=self.progress.get(k,0)+minutes/self.target(k,method,role)
  if method in ['boil','simmer','reduce','steam']:self.water[role]=max(0,self.water[role]-minutes*(16 if method=='reduce' else 6))
 def prep(self,keys,op='slice',role='prep'):
  keys=[k for k in keys if self.left.get(k,0)>0]
  if not keys:return None
  self.tool(role,'knife' if op in ['slice','mince'] else 'bowl' if op in ['mix','wash','knead'] else TOOLS[op]);self.add(role,keys);self.act(role,op);return role
 def finish(self,role):
  assert not any(n>0 for n in self.left.values()),self.left
  self.ops.append({'at':self.t,'tool':role,'op':'stop'})
  return {'tools':[{'role':k,'type':v} for k,v in self.tools.items()],'ops':self.ops,'duration':self.t,'final':role}
# Families are concrete game methods. The profiles above describe the author's presentation,
# while these templates define real ingredient groups, movement, waiting and heat events.
FRIED=set('hamburg eggstir omelet scramble rolledomelet frenchtoast egghole panbread pancake crepe galette rosti dosa takoyaki tofuPan vegstir stirfry friedrice friednoodle panfish panmeat seafoodpan peppersteak fruitpan glazedfish eggsandwich burger garlicbread'.split())
DEEP=set('crispySalad tempura marinatedfry cutlet stuffedcutlet scotchegg croquette samosa springroll falafel nugget fishchips nanban creamyfried sweetsour coconutFry tofuFry cheeseball arancini corndog friedravioli candiedroot'.split())
OVEN=set('beanbake frittata toast madame gratin cutletbake seafoodbake fruitbake leanbread sourdough milkbread richbread flatbread cornflat bagel swirlbread laminated cookie macaron smallcake scone cake layercake brownie choux millefeuille baklava strudel clafoutis tart cheesecake wellington meatpie lasagna moussaka bakedPocket openPie pastabake'.split())
STEAM=set('steamegg steamfish seafoodsteam vegsteam dumpling yeastDumpling soupdumpling stuffedsquid couscous biryani'.split())
GRILL=set('vegroast grillfish grillmeat kebab kebabmince roastmeat fruitmeat saltfish confit fishparcel'.split())
COLD=set('salad saladCook boiledSalad beanSalad grainSalad roastSalad smokedSalad coldsoup hummus beanspread beanpuree tofuSalad coldnoodle noodlesalad summerroll ricewrap ricebowl ricegrill noodlegrill'.split())
NOODLE=set('noodlesoup currynoodle ramen beanpasteNoodle friednoodle coldnoodle oilednoodle noodlestew noodlesalad noodlegrill wontonnoodle pastaOil pastaTomato pastaRagu pastaEgg pastaCream pastaPesto pastaClam pastaVeg pastabake pastasoup gnocchi ravioli boiledDumpling sweetDumpling'.split())
YEAST=set('leanbread sourdough milkbread richbread flatbread bagel swirlbread laminated yeastDumpling panbread'.split())
BAKEDGOODS=set('leanbread sourdough milkbread richbread flatbread cornflat bagel swirlbread laminated cookie macaron smallcake scone cake layercake brownie choux millefeuille baklava strudel clafoutis tart cheesecake'.split())
ALLPROFILES=set('fishbraise fishmash musselsfries'.split())|FRIED|DEEP|OVEN|STEAM|GRILL|COLD|NOODLE|set('shakshuka eggyogurt benedict teaegg curryegg omurice rice pilaf paella porridge congee sweetporridge polenta risotto soup pureesoup chowder onionsoup spicysoup stew spicystew seafoodstew winebraise braise vegetablestew tagine coconutbraise curry creamstew cabbageroll meatballs vegetablebraise potatosauce tempurarice leafroll ricepudding roastedDrink hotdrink herbtea sweetriceDrink fruitpoach compote sweetrice milkJelly curd jam pickle beanjelly dhal mapotofu tofuBraise meatballsoup ricewrap boiledDumpling sweetDumpling friedDumpling custard brulee curryegg boiledSalad oilednoodle cutletbake vegetablebraise'.split())

def cook_plan(items,profile):
 assert profile in ALLPROFILES,profile
 p=Plan(items);keys=set(items);family='boil'
 def merge(role,other):
  if other is not None and role!=other:p.transfer(other,role)
 def prepare(dest,exclude=set(),op='slice'):
  q=p.prep([k for k in items if k in VEG and k not in exclude],op);merge(dest,q)
 def loadrest(role):p.add(role)
 def cooked(role,group):
  p.add(role,[k for k in items if k in group]);
  if p.contents[role]:p.heat(role,'boil',wet=True);p.act(role,'drain')
 def dough(role='dough',filling=False):
  p.tool(role,'bowl');p.add(role,[k for k in items if k in FLOUR]);
  if not filling:p.add(role,[k for k in items if k in {'egg','milk','butter','sugar','starter','salt','oil','cream','yogurt'}]);
  p.wateradd(role,min(180,max(30,sum(p.contents[role].values())*.45)));p.act(role,'mix');p.act(role,'knead')
  if profile in YEAST and 'starter' in items:
   p.tool('proof','fermenter');p.transfer(role,'proof');p.heat('proof','ferment',90);p.transfer('proof',role)
  p.tool('shape','shapeMold');p.transfer(role,'shape');p.act('shape','form');return 'shape'
 if profile=='eggstir':
  p.tool('main','pan');p.add('main',['egg']);p.heat('main','fry',6);p.tool('hold','bowl');p.transfer('main','hold');prepare('main');loadrest('main');p.heat('main','fry',6);p.transfer('hold','main');p.heat('main','fry',2);p.act('main','mix');family='fry';final='main'
 elif profile in NOODLE:
  shape=dough(filling=True);p.tool('noodle','pot');p.transfer(shape,'noodle')
  if profile in {'ravioli','boiledDumpling','sweetDumpling','gnocchi'}:
   p.tool('filling','bowl');loadrest('filling');p.act('filling','mix');p.transfer('filling','noodle')
  p.heat('noodle','boil',wet=True);p.act('noodle','drain')
  if profile in COLD:
   p.tool('main','bowl');p.transfer('noodle','main');p.tool('side','pot');cooked('side',PROTEIN|BEAN);merge('main','side');prepare('main');loadrest('main');p.act('main','mix');family='mix'
  elif profile in {'noodlesoup','currynoodle','ramen','noodlestew','wontonnoodle','pastasoup'}:
   p.tool('main','pot');prepare('main');loadrest('main');p.heat('main','boil',wet=True);p.transfer('noodle','main');family='boil'
  elif profile=='pastabake':
   p.tool('sauce','pot');loadrest('sauce');p.heat('sauce','boil',wet=True);p.act('sauce','drain');p.tool('main','bakingMold');p.transfer('noodle','main');p.transfer('sauce','main');p.act('main','form');p.heat('main','bake',8);family='bake'
  else:
   p.tool('main','pan');prepare('main');loadrest('main');
   if p.contents['main']:p.heat('main','fry')
   p.transfer('noodle','main');p.heat('main','fry',2);p.act('main','mix');family='fry'
  final='main' if 'main' in p.tools else 'noodle'
 elif profile in COLD or profile in {'eggyogurt','hummus','beanspread','beanpuree','tofuSalad'}:
  p.tool('main','bowl')
  cookedkeys=PROTEIN|BEAN|GRAIN|{'potato','beet','sweetpotato'}
  if profile in {'salad','coldsoup'}:cookedkeys=set()
  if any(k in items for k in cookedkeys):
   p.tool('side','pot');cooked('side',cookedkeys);p.transfer('side','main')
  if profile=='smokedSalad' and p.left.get('salmon',0):
   p.tool('smoke','smoker');p.add('smoke',['salmon']);p.heat('smoke','smoke');p.transfer('smoke','main')
  prepare('main');loadrest('main');p.act('main','mix')
  if profile in {'hummus','beanspread','beanpuree','coldsoup'}:
   p.tool('mash','mortar');p.transfer('main','mash');p.act('mash','grind');p.transfer('mash','main');p.act('main','mix')
  family='mix';final='main'
 elif profile in OVEN:
  if profile in {'bakedPocket','openPie','wellington','meatpie','lasagna','moussaka'} and keys&FLOUR:
   shape=dough(filling=True);p.tool('filling','bowl');q=p.prep([k for k in items if k in VEG],op='mince');merge('filling',q);loadrest('filling');p.act('filling','mix');p.tool('main','bakingMold');p.transfer(shape,'main');p.transfer('filling','main');p.act('main','form');p.heat('main','bake')
  elif profile in BAKEDGOODS:
   shape=dough()
   if profile=='bagel':
    p.tool('scald','pot');p.transfer(shape,'scald');p.heat('scald','boil',2,wet=True);p.act('scald','drain');shape='scald'
   if profile in {'laminated','millefeuille','baklava'}:
    for _ in range(3):p.act(shape,'form');p.t+=10
   p.tool('main','bakingMold');p.transfer(shape,'main');loadrest('main');p.act('main','mix');p.act('main','form');p.heat('main','bake');
   if profile in {'layercake','cheesecake','millefeuille','choux','tart'}:
    # Recipes carry the distinct shaping and layering actions as well as the author's detailed instructions.
    p.act('main','form')
  else:
   p.tool('main','bakingMold');p.tool('filling','pan');prepare('filling');loadrest('filling');p.heat('filling','fry');p.transfer('filling','main');p.act('main','form');p.heat('main','bake',8)
  family='bake';final='main'
 elif profile in {'sweetsour','creamyfried','nanban','crispySalad'}:
  p.tool('fried','pot');p.add('fried',[k for k in items if k in PROTEIN|FLOUR|{'crumbs','salt','oil'}]);p.act('fried','mix');p.heat('fried','deepFry');p.tool('main','bowl');p.transfer('fried','main')
  p.tool('sauce','pan' if profile=='sweetsour' else 'bowl');prepare('sauce');loadrest('sauce');p.act('sauce','mix')
  if profile=='sweetsour':p.heat('sauce','fry')
  p.transfer('sauce','main');p.act('main','mix');family='mix';final='main'
 elif profile=='fishchips':
  p.tool('chips','pot');p.add('chips',['potato']);p.heat('chips','deepFry');p.tool('main','pot');loadrest('main');p.act('main','mix');p.heat('main','deepFry');p.transfer('chips','main');family='deepFry';final='main'
 elif profile=='musselsfries':
  p.tool('chips','pot');p.add('chips',['potato','oil']);p.heat('chips','deepFry');p.tool('shell','steamer');loadrest('shell');p.heat('shell','steam',wet=True);p.act('shell','drain');p.tool('main','bowl');p.transfer('chips','main');p.transfer('shell','main');p.act('main','mix');family='mix';final='main'
 elif profile in DEEP:
  p.tool('main','pot');
  if profile in {'croquette','arancini','candiedroot','falafel'}:
   p.tool('side','pot');cooked('side',GRAIN|BEAN|{'potato','sweetpotato'});p.transfer('side','main')
  prepare('main',op='mince' if profile in {'croquette','falafel','nugget'} else 'slice');loadrest('main');p.act('main','mix');p.act('main','form');p.heat('main','deepFry');family='deepFry';final='main'
 elif profile in STEAM or profile in {'leafroll','ricewrap'}:
  p.tool('main','steamer')
  if profile in {'dumpling','yeastDumpling','soupdumpling'}:merge('main',dough(filling=True))
  prepare('main',op='mince' if 'Dumpling' in profile or profile=='dumpling' else 'slice');loadrest('main');p.act('main','mix');p.act('main','form');p.heat('main','steam',wet=True);family='steam';final='main'
 elif profile in GRILL:
  p.tool('main','grill');prepare('main',op='mince' if profile=='kebabmince' else 'slice');loadrest('main');p.act('main','mix');p.act('main','form');p.heat('main','grill');family='grill';final='main'
 elif profile in FRIED or profile in {'friedDumpling','tofuBraise','mapotofu','omurice','eggyogurt','benedict','potatosauce'}:
  p.tool('main','pan')
  if profile in {'friedrice','omurice'}:
   p.tool('rice','pot');cooked('rice',GRAIN);prepare('main');loadrest('main');p.heat('main','fry');p.transfer('rice','main');p.act('main','mix')
  else:
   if profile in {'pancake','crepe','galette','panbread','dosa','takoyaki'}:
    p.tool('batter','bowl');p.add('batter');p.act('batter','mix');p.transfer('batter','main')
   else:prepare('main');loadrest('main')
   p.act('main','mix');p.heat('main','pancake' if profile in {'pancake','crepe','galette','dosa','takoyaki'} else 'fry')
  family='pancake' if profile in {'pancake','crepe','galette','dosa','takoyaki'} else 'fry';final='main'
 elif profile=='roastedDrink':
  p.tool('roast','pan');p.add('roast',[k for k in items if k in GRAIN]);p.heat('roast','fry',17);p.add('roast',['sesame']);p.heat('roast','fry',8);p.tool('mill','mill');p.transfer('roast','mill');p.act('mill','mill');p.tool('main','bowl');p.transfer('mill','main');loadrest('main');p.act('main','mix');family='mix';final='main'
 elif profile in {'hotdrink','herbtea'}:
  p.tool('main','pot');steep={'tea','coffee','mint','chamomile','hibiscus','rooibos'};p.add('main',[k for k in items if k not in steep]);
  if p.contents['main']:p.heat('main','boil',6,wet=True)
  q=p.prep([k for k in items if k=='coffee'],op='grind',role='grounds');merge('main',q);loadrest('main');p.heat('main','boil',3,wet=True);family='boil';final='main'
 elif profile=='pickle':
  p.tool('main','fermenter');prepare('main');loadrest('main');p.heat('main','pickle');family='pickle';final='main'
 else:
  p.tool('main','pot');prepare('main');loadrest('main');p.act('main','mix');p.heat('main','boil',wet=True)
  if profile in {'pureesoup','sweetporridge','polenta','beanjelly','milkJelly','curd','jam'}:
   if profile in {'pureesoup','sweetporridge'}:
    p.tool('mash','mortar');p.transfer('main','mash');p.act('mash','grind');p.transfer('mash','main')
   p.act('main','mix')
  family='boil';final='main'
 return p.finish(final),family

for id in meat['species']:
 cfg['ingredients'].setdefault('meat|'+id,{}).setdefault('cookTimes',{})['deepFry']=12

for key in GRAIN:
 tags=cfg['ingredients'].setdefault(A[key],{}).setdefault('tags',[])
 if 'grain' not in tags:tags.append('grain')

for key in {'tea','coffee','mint','chamomile','hibiscus','rooibos','cinnamon','cumin','saffron','cardamom','clove','vanilla','thyme','rosemary','basil','parsley','dill','oregano','sage','fennel','staranise','pepper','garlic','lemonflower','lemongrass'}:
 cfg['ingredients'].setdefault(A[key],{}).setdefault('cookTimes',{}).update({'boil':3,'fry':3})

# Add flour-specific reactions; cooked noodles no longer behave like raw whole grain.
for k in FLOUR:
 cfg['ingredients'][A[k]].setdefault('cookTimes',{}).update({'pancake':8,'fry':8,'sear':8,'deepFry':8,'bake':45})
# Register a real preparation route for the new supporting foods, outside the 500 dish count.
preparations=[
 ('wheatflour','겨울밀 가루내기',{'plant_winterWheat':1000},'mill'),('ryeflour','처마호밀 가루내기',{'plant_eavesRye':1000},'mill'),('oatflour','바람귀리 가루내기',{'plant_windOat':1000},'mill'),('riceflour','나루쌀 가루내기',{'plant_ferryRice':1000},'mill'),('buckwheatflour','세모등 가루내기',{A.get('buckwheatflour'):1},'mill'),('cornmeal','겹빗곡 가루내기',{A['corn']:1000},'mill'),
 ('crumbs','마른 빵 부수기',{A['bread']:300},'crush'),('yogurt','양젖 발효하기',{A['milk']:300},'ferment'),('soymilk','거인콩물 만들기',{A['bean']:180},'boil'),('tofu','거인콩 굳히기',{A['soymilk']:300,A['salt']:3},'boil'),('softtofu','부드러운 거인콩 굳히기',{A['soymilk']:300,A['salt']:2},'boil'),('soy','거인콩간장 발효하기',{A['bean']:240,A['salt']:30},'ferment'),('miso','거인콩장 발효하기',{A['bean']:280,A['salt']:20},'ferment'),('fermentedbean','통알 거인콩 발효하기',{A['bean']:280,A['salt']:12},'ferment'),('beanpaste','콩장 볶기',{A['miso']:280,A['oil']:15},'fry'),('vinegar','이미포도 식초 빚기',{A['grape']:300},'ferment'),('kimchi','우산뼈 잎 절이기',{A['napa']:250,A['salt']:12,A['chili']:8,A['garlic']:6},'pickle'),('stock','뿌리채소 육수 내기',{A['onion']:100,A['carrot']:100,A['celery']:50},'boil'),('coconutmilk','물북씨 흰국물 내기',{A['coconut']:250},'press'),('starter','겨울밀 발효종 기르기',{A['wheatflour']:150},'ferment'),('beansprout','거인콩싹 기르기',{A['bean']:150},'ferment')]
# Correct the flour input to its actual grain, not its own output.
preparations=[(k,n,({names['세모등']:1000} if k=='buckwheatflour' else ing),method) for k,n,ing,method in preparations]
for key,name,ing,method in preparations:
 id=A[key];item=g[id];item['cookingIngredients']={i:n/mass(i) for i,n in ing.items()};item['cookingTools']=[TOOLS[method]];item['cookingRegion']='west';item['preparationName']=name
 cfg['recipes'][id]={'family':method,'tool':TOOLS[method],'steps':[],'ingredients':ing,'ingredientProduct':True}
# Food-category folders are shared with the full editor.
folder=d['editorFolders']['goods'];folder['folders'].setdefault('chefIngredients',{'name':'조리 식재료','parent':None});folder['folders']['arrangedRecipes']={'name':'현실 요리 어레인지 500','parent':None}
meta=[];category='';n=0
for line in (ROOT/'reference/recipe500/recipes.tsv').read_text().splitlines():
 if not line:continue
 if line.startswith('# '):category=line[2:];continue
 original,profile,ingredients,grade,note=line.split('|');n+=1
 items={}
 for token in ingredients.split():
  m=re.fullmatch(r'([A-Za-z]+)([0-9.]+)',token);assert m,token;key,grams=m.groups();assert key in A,key;items[key]=items.get(key,0)+float(grams)
 plan,family=cook_plan(items,profile)
 id='dish_arranged_'+str(n).zfill(3);name=recipe_name(d,original,[A[k] for k in items])
 region='east' if category in ['밥·볶음밥','국수·면','만두·속채움','전·튀김·팬 요리'] else 'central' if category in ['죽·곡물','콩·두부','양·사슴·토끼'] else 'west'
 ingredients_data={}
 for k,grams in items.items():ingredients_data[A[k]]=ingredients_data.get(A[k],0)+grams
 fair=sum(good(k)['price']*grams/mass(k) for k,grams in ingredients_data.items());portions=max(1,int(sum(items.values())/300));price=max(2,round(fair*1.45/portions));grade=int(grade)
 tags=list(dict.fromkeys(tag for k in items for tag in good(A[k]).get('foodTags',[])))
 desc=note+'\n재료: '+', '.join(good(k)['name']+' '+str(round(v,2))+'g' for k,v in ingredients_data.items())+'\n준비 기구: '+', '.join(cfg['tools'][t['type']]['name'] for t in plan['tools'])+'\n조리 순서: '+process_summary(plan)+'\n자동 조리에서는 재료 투입·손질·기구 이동·가열을 순서대로 실행합니다.'
 g[id]={'name':name,'kind':'item','category':'음식','grade':grade,'price':price,'stackable':True,'perishable':True,'foodTags':tags,'effects':{'restore':{'hp':max(6,min(60,8+(6-grade)*5+round(fair/portions/4))),'sp':max(5,min(45,8+(6-grade)*3))}},'cookingIngredients':{k:v/mass(k) for k,v in ingredients_data.items()},'cookingTools':list(dict.fromkeys(t['type'] for t in plan['tools'])),'cookingRegion':region,'description':desc,'inspiration':original,'cuisineCategory':category,'arrangedCollection':500}
 cfg['recipes'][id]={'family':family,'tool':next(t['type'] for t in plan['tools'] if t['role']==plan['final']),'steps':[],'ingredients':ingredients_data,'plan':plan,'priceFactor':1.1+(5-grade)*.035,'recoveryFactor':1+(5-grade)*.04,'liquidDish':profile in {'herbtea','hotdrink','sweetriceDrink','roastedDrink'}}
 f='arranged_'+hashlib.sha1(category.encode()).hexdigest()[:8];folder['folders'][f]={'name':category,'parent':'arrangedRecipes'};folder['items'][id]=f
 meta.append({'id':id,'name':name,'original':original,'profile':profile,'grade':grade,'category':category,'region':region,'ingredients':ingredients_data,'note':note,'plan':plan})
apply_names(d)
cfg['nameAliases'].update({name:g[id]['name'] for id,name in before_names.items() if name!=g[id]['name']})
for row in meta:row['name']=g[row['id']]['name']
assert n==500,n
assert len({r['name'] for r in meta})==500
assert len({r['original'] for r in meta})==500
for key in set(A.values()):
 if key.startswith('cookbase_'):folder['items'][key]='chefIngredients'
# Match every static and generated ingredient to a valid acquisition and a reference definition.
cfg['recipeCollection']={'name':'현실 요리 어레인지 500','version':1,'count':500,'ids':[r['id'] for r in meta],'source':'reference/recipe500/recipes.tsv'}
content=json.dumps(d,ensure_ascii=False,indent=2)+'\n';(ROOT/'data/content.json').write_text(content)
for name in ['content.js','content.backup.js']:(ROOT/'data'/name).write_text('"use strict";\nconst CONTENT_DATA = '+content.rstrip()+';\n')
(ROOT/'reference/recipe500/manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print('Registered',len(meta),'adapted dishes,',len(preparations),'preparation recipes,',len(meat['creatures']),'edible species records')
print('New categories:',dict(collections.Counter(x['category'] for x in meta)))

# Human-readable review copy of the exact registered collection.
book=['디스토르티오 — 현실 요리 어레인지 500','', '기존 요리 165개를 유지하고 새 음식 조리법 500개를 추가했습니다. 별도로 기초 가공품의 제작 경로 21개를 연결했습니다.', '20개 분류에 25개씩 담았습니다. 1급이 가장 높고 5급이 가장 낮습니다.', '분량은 조리 한 번의 총재료입니다. 실제 완성 인분은 재료와 물의 최종 중량에 따라 정해집니다.', '요리책으로 간편 조리를 배우거나, 책 없이 수동으로 같은 재료와 공정을 시험할 수 있습니다.', '이름은 디스토르티오의 실제 식재료를 따르며, 현실 원형을 덧붙이지 않습니다.', '준비 기구의 같은 이름이 두 번 표시되면 서로 다른 기구가 필요합니다.', '']
last=None
for i,r in enumerate(meta,1):
 if r['category']!=last:book+=['', '================================================',r['category']+' · 25개','================================================'];last=r['category']
 item=g[r['id']];book += ['',str(i)+'. '+r['name'], '등급: '+str(r['grade'])+'급 / 상점 완제품 기본가격: '+str(item['price'])+'동화', '재료: '+', '.join(good(k)['name']+' '+str(round(v,2))+'g' for k,v in r['ingredients'].items()), '기구: '+', '.join(cfg['tools'][x['type']]['name'] for x in r['plan']['tools']), '방법: '+r['note'], '게임 내 공정: '+process_summary(r['plan'])]
book+=['','기초 가공 경로 (새 음식 500개 집계에서는 제외)']
for key,name,ing,method in preparations:book.append(name+': '+', '.join(good(k)['name']+' '+str(n)+'g' for k,n in ing.items()))
replace_setting_section('RECIPES_500.txt','\n'.join(book)+'\n')
