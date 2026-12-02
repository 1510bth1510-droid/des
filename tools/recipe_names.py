"""Distortio dish names. Match complete ingredient phrases once, using the recipe's real inputs."""
import re,json
from pathlib import Path

def item_name(data,id):
 g=data['tables']['goods'].get(id)
 if g:return g['name']
 if id.startswith('meat|'):
  parts=id.split('|');cfg=data['settings']['meat'];source=data['tables']['enemies'].get(parts[1]) or cfg.get('creatures',{}).get(parts[1],{});cut=cfg['cuts'].get(parts[2] if len(parts)>2 else 'whole',{}).get('name','고기');return source.get('name',parts[1])+' '+cut
 return id

def short_name(data,id):
 name=item_name(data,id)
 if id.startswith('meat|') and name.endswith(' 고기'):return name[:-3]
 for tail in [' 가루','가루',' 구근',' 속살',' 어린잎',' 새잎',' 속잎',' 덩이',' 밑동',' 꽃대',' 과육',' 찻잎']:
  if name.endswith(tail):return name[:-len(tail)].strip()
 return name.removeprefix('말린 ').strip()

def recipe_name(data,original,ingredients,prefix=True):
 aliases=json.loads((Path(__file__).resolve().parents[1]/'reference/recipe500/ingredient-aliases.json').read_text())
 ids=list(ingredients)
 def actual(key,full=False):return item_name(data,aliases[key]) if full else short_name(data,aliases[key])
 def ingredient(keys,default):
  for key in keys:
   if aliases.get(key) in ids:return actual(key)
  return actual(default)
 def meat(key):return actual(key)+' 고기'
 original=re.sub(r'\([^()]*\)','',original).strip()
 # Dish words whose ingredient meaning is otherwise hidden by a foreign compound.
 special={
  '버터치킨':actual('butter',True)+' '+actual('chicken')+'조림',
  '코코넛새우':actual('coconut')+'옷 '+actual('shrimp')+'튀김',
  '크림새우':actual('shrimp')+' '+actual('cream',True)+'무침',
  '칠리새우':actual('chili')+' '+actual('shrimp')+'튀김',
  '소고기뭇국':actual('beef')+' '+actual('radish')+'국',
  '에스카르고 허브버터':actual('snail')+' '+actual('parsley')+' '+actual('butter',True)+'구이',
  '프렌치 오믈렛':actual('egg')+' 서대륙식 오믈렛',
  '중국식 차 달걀':actual('tea')+' '+actual('egg')+'조림',
  '북경오리식 구이':actual('honey')+' '+actual('duck')+'구이',
  '피시앤칩스':actual('cod')+' '+actual('potato')+'튀김',
  '마카로니 앤 치즈':actual('wheatflour')+' 치즈파스타',
  '핫초콜릿':'따뜻한 '+actual('cocoa')+' '+actual('milk'),
  '생강배숙':actual('ginger')+' '+actual('pear')+'조림',
  '망고 코코넛 찹쌀식':actual('mango')+' '+actual('coconut')+' '+actual('rice')+'찜',
  '에그베네딕트':actual('egg')+' 소스빵',
  '에그인어홀':actual('egg')+' 구멍빵',
  '스크램블드에그':actual('egg')+' 부드러운볶음',
  '스코치에그':actual('pork')+' '+actual('egg')+'튀김',
  '에그커리':actual('egg')+' 커리',
  '오므라이스':actual('egg')+' '+actual('rice')+'말이밥',
  '알리오올리오':actual('garlic')+' '+actual('oliveoil')+' 파스타',
  '봉골레':actual('clam')+' 파스타',
  '팡오쇼콜라':actual('cocoa')+' 겹빵',
  '진저브레드':actual('ginger')+' 향빵',
  '다코야키':actual('octopus')+' 동그랑구이',
  '포크찹':actual('pork')+' 두툼구이',
  '스테이크 오 푸아브르':actual('beef')+' '+actual('pepper')+' 스테이크',
  '마파두부':'마파 '+actual('tofu'),
  '아게다시도후':actual('tofu')+' 국물튀김',
  '어니언링':actual('onion')+' 고리튀김',
  '코르나도그':actual('corn')+' '+actual('pork')+' 꼬치튀김',
  '라이스푸딩':actual('rice')+' '+actual('milk')+'푸딩',
  '카페라테':actual('coffee')+' '+actual('milk')+'차',
  '알루고비':actual('potato')+' '+actual('cauliflower')+'볶음',
  '알루팔락':actual('potato')+' '+actual('spinach')+'볶음',
  '스페인식 파타타스브라바스':'서대륙식 '+actual('potato')+' 매운구이',
  '셰퍼드 파이 소고기식':actual('beef')+' 고기파이',
  '안동찜닭':'동대륙식 '+actual('chicken')+'찜',
  '보스턴 베이크드빈':'서대륙식 '+actual('kidney')+' 구운콩',
  '참치마요 덮밥':actual('tuna')+' '+actual('yogurt',True)+' 덮밥',
  '파스타 에 파졸리':actual('kidney')+' '+actual('wheatflour')+' 파스타',
  '키마알루':actual('lamb')+' 다짐육 '+actual('potato')+'조림',
 }
 if original in special:return special[original]
 cream=actual('cream',True) if aliases['cream'] in ids else actual('milk')+'크림'
 replacements={
  '코카트리스':'코카트리스','살구아몬드':'초롱씨','초콜릿칩':actual('cocoa')+' 조각','초콜릿':actual('cocoa'),'쇼콜라':actual('cocoa'),
  '스코틀랜드식':'서대륙식','프렌치':'서대륙식','프랑스식':'서대륙식','중국식':'동대륙식','스페인식':'서대륙식','스페인':'서대륙식','우즈베크':'중앙대륙식','모로코':'중앙대륙식','아이리시':'서대륙식','북경':'민 제국식','잉글리시':'서대륙식','갈리시아식':'서대륙식',
  '어니언':actual('onion'),'클램':actual('clam'),'미트볼':actual('beef')+'·'+actual('pork')+' 완자','양갈비':actual('lamb')+'갈비','숙주':actual('beansprout'),'미소시루':actual('miso')+'국','미소':actual('miso'),'쇼유':actual('soy'),
  '코코넛밀크':actual('coconutmilk'),'코코넛':actual('coconut'),'라이스페이퍼':actual('rice')+' 얇은피','라이스':actual('rice')+'밥',
  '메추리알':actual('quailegg'),'달걀':actual('egg'),'계란':actual('egg'),'에그':actual('egg'),
  '물소고기':meat('buffalo'),'들소고기':meat('bison'),'소고기':meat('beef'),'쇠고기':meat('beef'),'돼지고기':meat('pork'),'양고기':meat('lamb'),'염소고기':meat('lamb'),'닭고기':meat('chicken'),'칠면조':actual('turkey'),'메추라기':actual('quail'),'뿔닭':actual('guineafowl'),'순록':actual('reindeer'),'사슴':actual('venison'),'토끼':actual('rabbit'),'야크':actual('yak'),'꿩':actual('pheasant'),'치킨':actual('chicken'),'비프':actual('beef'),'포크':actual('pork'),'오리':actual('duck'),'닭':actual('chicken'),
  '갑오징어':actual('cuttlefish'),'오징어':actual('squid'),'바닷가재':actual('lobster'),'랍스터':actual('lobster'),'바지락':actual('clam'),'가리비':actual('scallop'),'고등어':actual('mackerel'),'정어리':actual('sardine'),'전갱이':actual('horsemackerel'),'갈치':actual('hairtail'),'농어':actual('seabass'),'도미':actual('bream'),'송어':actual('trout'),'메기':actual('catfish'),'잉어':actual('carp'),'방어':actual('yellowtail'),'청어':actual('herring'),'꽁치':actual('saury'),'조기':actual('croaker'),'연어':actual('salmon'),'참치':actual('tuna'),'장어':actual('eel'),'대구':actual('cod'),'새우':actual('shrimp'),'홍합':actual('mussel'),'전복':actual('abalone'),'문어':actual('octopus'),'주꾸미':actual('babyOctopus'),'굴튀김':actual('oyster')+'튀김','굴 리소토':actual('oyster')+' 리소토','게살':actual('crab')+'살','크랩':actual('crab'),'에스카르고':actual('snail'),
  '단호박':actual('pumpkin'),'고구마':actual('sweetpotato'),'감자':actual('potato'),'토마토':actual('tomato'),'아스파라거스':actual('asparagus'),'콜리플라워':actual('cauliflower'),'브로콜리':actual('broccoli'),'아티초크':actual('artichoke'),'오크라':actual('okra'),'양배추':actual('cabbage'),'시금치':actual('spinach'),'배추':actual('napa'),'상추':actual('lettuce'),'당근':actual('carrot'),'양파':actual('onion'),'마늘':actual('garlic'),'부추':actual('chive'),'오이':actual('cucumber'),'가지':actual('eggplant'),'연근':actual('lotus'),'우엉':actual('burdock'),'비트':actual('beet'),'호박':actual('pumpkin'),'버섯':actual('mushroom'),'뭇국':actual('radish')+'국','무조림':actual('radish')+'조림','파전':actual('scallion')+'전',
  '파인애플':actual('pineapple'),'아보카도':actual('avocado'),'바나나':actual('banana'),'블루베리':actual('blueberry'),'복숭아':actual('peach'),'오렌지':actual('orange'),'무화과':actual('fig'),'파파야':actual('papaya'),'딸기':actual('strawberry'),'체리':actual('cherry'),'레몬':actual('lemon'),'망고':actual('mango'),'수박':actual('melon'),'애플':actual('apple'),'건포도':actual('grape'),'포도':actual('grape'),'배조림':actual('pear')+'조림','배숙':actual('pear')+'숙',
  '올리브유':actual('oliveoil'),'올리브':actual('olive'),'사프란':actual('saffron'),'시나몬':actual('cinnamon'),'생강':actual('ginger'),'머스터드':actual('mustard'),'참깨':actual('sesame'),'땅콩':actual('peanut'),'산초':actual('sansho'),'칠리':actual('chili'),'민트':actual('mint'),'캐모마일':actual('chamomile'),'히비스커스':actual('hibiscus'),'루이보스':actual('rooibos'),'밀크티':actual('milk')+'차',
  '병아리콩':actual('chickpea'),'완두콩':actual('pea'),'검은눈콩':actual('blackeye'),'퀴노아':actual('quinoa'),'오트밀':actual('oat'),'렌틸':actual('lentil'),'기장':actual('millet'),'수수':actual('sorghum'),'테프':actual('teff'),'메밀':actual('buckwheatflour'),'귀리':actual('oat'),'호밀':actual('ryeflour'),'보리':actual('barley'),'옥수수':actual('corn'),'녹두':actual('mung'),'팥':actual('adzuki'),'조죽':actual('foxtail')+'죽','흰쌀':actual('rice'),'찹쌀':actual('rice'),'쌀국수':actual('rice')+'국수','쌀식혜':actual('rice')+'식혜','콩밥':actual('bean')+'밥','밤밥':actual('chestnut')+'밥','잣죽':actual('pinenut')+'죽','깨죽':actual('sesame')+'죽',
  '콩나물':actual('beansprout'),'콩국수':actual('soymilk')+'국수','콩비지':actual('bean')+'비지','순두부':actual('softtofu'),'두부':actual('tofu'),'두유':actual('soymilk'),'청국장':actual('fermentedbean'),'된장':actual('miso'),'간장':actual('soy'),'김치':actual('kimchi'),'우유':actual('milk'),'생크림':actual('cream',True),'크림':cream,'버터':actual('butter',True),'마요':'양젖소스','아몬드':actual('almond'),'호두':actual('walnut'),
  '가시잎':actual('rosemary'),'가시나무잎':actual('rosemary'),'허브':ingredient(['rosemary','parsley','dill','thyme','basil','mint'],'rosemary'),
 }
 # Protect existing fantasy words, including species names that contain 닭/대구/홍합.
 protected={short_name(data,x) for x in aliases.values()}|{item_name(data,x) for x in aliases.values()}|{'굴라시','콩피','밀푀유'}
 for x in protected:
  if x:replacements.setdefault(x,x)
 pattern=re.compile('|'.join(re.escape(x) for x in sorted(replacements,key=len,reverse=True)))
 result=pattern.sub(lambda m:replacements[m.group()],original)
 result=re.sub(r'\s+',' ',result).strip()
 if prefix and result==original:
  primary=next((id for id in ids if not re.search(r'소금|기름|향신|설탕|시럽|발효종',item_name(data,id))),ids[0] if ids else None)
  if primary:
   material=short_name(data,primary)
   if material and material not in result:result=material+' '+result
 return result

def apply_names(data):
 goods=data['tables']['goods'];before={id:g['name'] for id,g in goods.items()}
 for id,g in goods.items():
  if not g.get('cookingIngredients'):continue
  if g.get('arrangedCollection')==500:g['name']=recipe_name(data,g['inspiration'],g['cookingIngredients'])
  else:g['name']=recipe_name(data,g['name'],g['cookingIngredients'],False)
  if g.get('arrangedCollection')==500:
   g['description']=re.sub(r'(?m)^원형 요리:.*\n?','',g.get('description',''))
 # Distinguish newly overlapping names by an ingredient that is actually in that recipe.
 used={g['name'].replace(' ','') for g in goods.values() if not g.get('arrangedCollection')}
 for id,g in goods.items():
  if g.get('arrangedCollection')!=500:continue
  if g['name'].replace(' ','') in used:
   for ingredient in g['cookingIngredients']:
    material=short_name(data,ingredient)
    if material in g['name'] or re.search('소금|기름|설탕|향신',material):continue
    candidate=material+' '+g['name']
    if candidate.replace(' ','') not in used:g['name']=candidate;break
  used.add(g['name'].replace(' ',''))
 if goods.get('food_apricotJam',{}).get('name')=='초롱씨잼':goods['food_apricotJam']['name']='초롱씨 과육잼'
 aliases=data['settings']['cookingEngine'].setdefault('nameAliases',{})
 aliases.update({name:goods[id]['name'] for id,name in before.items() if name!=goods[id]['name']})
 # Resolve aliases directly, rather than depending on the order of prior releases.
 for old in list(aliases):
  seen={old};new=aliases[old]
  while new in aliases and new not in seen:seen.add(new);new=aliases[new]
  if new==old:aliases.pop(old,None)
  else:aliases[old]=new
 data['settings']['cookingEngine']['recipeNamingVersion']=1
 return {id:(old,goods[id]['name']) for id,old in before.items() if old!=goods[id]['name']}
