"""Extract the user's authored sprite rectangles without drawing or recoloring."""
from pathlib import Path
from PIL import Image
import json
root=Path(__file__).resolve().parents[1]
out=root/'assets/guide'
rects={
 'button-normal':[0,0,28,16], 'button-hover':[0,16,28,32], 'button-active':[0,32,28,48],
 'card-normal':[28,0,50,32], 'card-active':[52,0,72,32],
 'dialogue':[28,32,44,48], 'list-button':[44,32,72,48],
 'button2-normal':[72,0,100,16], 'button2-hover':[72,16,100,32], 'button2-active':[72,32,100,48],
 'settings':[0,48,16,64], 'background-switch':[16,48,40,64]
}
for sheet,entries in [('buttons.png',rects),('choices.png',{'choice-'+state:rects['button-'+state] for state in ['normal','hover','active']})]:
 image=Image.open(out/sheet).convert('RGBA')
 for name,rect in entries.items():image.crop(rect).save(out/(name+'.png'))
(out/'button-sprites.json').write_text(json.dumps({'source':'button.webp / button_guide.webp','rectFormat':'left,top,right,bottom','sprites':rects,'choiceSource':'choice(2).webp / choice_guide.webp','choiceStates':{state:rects['button-'+state] for state in ['normal','hover','active']}},ensure_ascii=False,indent=2)+'\n')
