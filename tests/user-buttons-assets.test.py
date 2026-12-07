import unittest,json,hashlib
from pathlib import Path
from PIL import Image
root=Path(__file__).resolve().parents[1]
class AuthoredSprites(unittest.TestCase):
 def test_original_bytes_and_rectangles(self):
  folder=root/'assets/sheets';data=json.loads((folder/'manifest.json').read_text())
  for source in data['files']:
   self.assertEqual(hashlib.sha256((folder/source['file']).read_bytes()).hexdigest(),source['sha256'])
  for sheet,rects in [('buttons.webp',data['buttons']),('choices.webp',data['choices'])]:
   with Image.open(folder/sheet) as image:w,h=image.size
   for name,(l,t,r,b) in rects.items():
    with self.subTest(sprite=name):self.assertTrue(0<=l<r<=w and 0<=t<b<=h)
 def test_no_legacy_crops(self):
  for folder in ['guide','coins']:self.assertFalse(any((root/'assets'/folder).glob('*.png')))
if __name__=='__main__':unittest.main()
