import unittest,json
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
class AuthoredSprites(unittest.TestCase):
 def test_every_state_matches_original_pixels(self):
  p=root/'assets/guide';data=json.loads((p/'button-sprites.json').read_text())
  for source,entries in [('buttons.png',data['sprites']),('choices.png',{'choice-'+key:rect for key,rect in data['choiceStates'].items()})]:
   image=Image.open(p/source).convert('RGBA')
   for name,rect in entries.items():
    with self.subTest(sprite=name):
     actual=Image.open(p/(name+'.png')).convert('RGBA');expected=image.crop(rect)
     self.assertEqual(actual.size,expected.size);self.assertEqual(actual.tobytes(),expected.tobytes())
 def test_states_are_rows_in_original_sheet(self):
  data=json.loads((root/'assets/guide/button-sprites.json').read_text())['sprites']
  for prefix,x,width in [('button',0,28),('button2',72,28)]:
   for row,state in enumerate(['normal','hover','active']):self.assertEqual(data[prefix+'-'+state],[x,row*16,x+width,(row+1)*16])
if __name__=='__main__':unittest.main()
