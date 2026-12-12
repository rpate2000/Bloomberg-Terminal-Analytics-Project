from pathlib import Path
import datetime as dt,json,random,unittest
import macro_tape as m

class Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls): cls.data=m.run()
    def test_release_vintage_is_available_at_timestamp(self):
        for e in self.data['events']:
            first=dt.datetime.fromisoformat(e['asOf'])
            self.assertLess(dt.datetime.fromisoformat(e['consensusAt']),first)
            self.assertGreater(dt.datetime.fromisoformat(e['revisedAt']),first)
            self.assertIsNone(m.visible_surprise(e,(first-dt.timedelta(minutes=1)).isoformat(timespec='minutes')))
            expected=m.visible_surprise(e,e['asOf'])
            self.assertAlmostEqual(expected,e['first']-e['consensus'])
            # Revisions never change the labeled sign, even if their value flips it.
            changed=dict(e,revised=1e9)
            self.assertEqual(m.visible_surprise(changed,e['revisedAt']),expected)
    def test_placebo_is_earlier_same_clock(self):
        for e in self.data['events']:
            event=dt.datetime.fromisoformat(e['asOf'])
            self.assertEqual(len(set(e['sessions'])),5)
            self.assertEqual(e['sessions'][0],e['asOf'])
            for v in e['sessions'][1:]:
                tick=dt.datetime.fromisoformat(v)
                self.assertLess(tick,event)
                self.assertEqual(tick.time(),event.time())
    def test_total_and_projection(self):
        self.assertEqual(self.data['tickRows'],1038240)
        z='window.TAPE_DATA='
        static=(Path(__file__).parent/'tape-data.js').read_text().strip()
        self.assertTrue(static.startswith(z) and static.endswith(';'))
        self.assertEqual(json.loads(static[len(z):-1]),json.loads(json.dumps(self.data)))
        for e in self.data['events']:
            for a in e['assets'].values():
                self.assertEqual((len(a['event']),len(a['controls'])),(61,61))
                for lo,mid,hi in a['controls']: self.assertLessEqual(lo,mid);self.assertLessEqual(mid,hi)
                for i,h in enumerate(m.HORIZONS):self.assertEqual(a['event'][30+h],a['moves'][i][0])
    def test_raw_return_transform_and_pre_release(self):
        v=[0.]*721;v[359]=100;v[360]=500
        for h in m.HORIZONS:v[360+h*12]=110
        self.assertEqual(m.deltas(v,'yield2y'),[10]*4)
        for x in m.deltas(v,'dollar'):
            self.assertAlmostEqual(x,(101.1/101-1)*10000)
    def test_inference_counts_and_permutation_bounds(self):
        for family,values in self.data['stats'].items():
            for vals in values.values():
                for d in vals.values():
                    self.assertEqual(d['n'],96 if family=='All' else 24)
                    self.assertLessEqual(d['lo'],d['hi'])
                    self.assertGreater(d['p'],0)
                    self.assertLessEqual(d['p'],1)
        self.assertEqual(m.estimate([(0,[0]*5)]*8,random.Random(1),100)['p'],1.0)
    def test_reported_point_from_matched_samples(self):
        es=[e for e in self.data['events'] if e['family']=='Inflation']
        aligned=[(1 if e['first']>=e['consensus'] else -1)*(e['assets']['yield2y']['moves'][1][0]-sum(e['assets']['yield2y']['moves'][1][1:])/4) for e in es]
        self.assertAlmostEqual(sum(aligned)/len(es),self.data['stats']['Inflation']['yield2y']['5']['effect'],places=3)

if __name__=='__main__':unittest.main()
