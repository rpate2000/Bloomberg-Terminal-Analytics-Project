import unittest,json
from pathlib import Path
from candles import candles

class CandleTest(unittest.TestCase):
    def test_all_bars(self):
        bars=candles()
        self.assertEqual(bars,json.loads(Path('bars.js').read_text()[12:-2]))
        data=json.loads(Path('tape-data.js').read_text()[17:-2])
        for event in data['events']:
            for key,asset in event['assets'].items():
                series=bars[event['id']][key]
                self.assertEqual(len(series),60)
                self.assertEqual([row[3] for row in series],asset['event'][1:])
                for o,h,l,c in series:
                    self.assertTrue(l<=min(o,c)<=max(o,c)<=h)
