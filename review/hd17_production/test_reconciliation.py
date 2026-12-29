import unittest, export
class Reconciliation(unittest.TestCase):
 def page(self,ids,count=4,nxt='next'):
  return dict(request={'queryString':export.QUERIES['PHY']},hitCount=count,nextCursorMark=nxt,resultList={'result':[{'source':'MED','id':i} for i in ids]})
 def inspect(self,ids,seen=None,n=2,count=4,nxt='next',visited=None):
  return export.inspect('PHY',n,'cur',seen or {},4,self.page(ids,count,nxt),visited or set(),500)
 def test_boundary(self):
  k,o,u,c,n,t,s=self.inspect(['a','c','d'],{('MED','a'):(1,2),('MED','b'):(1,3)})
  self.assertEqual((len(k),len(o),u,s),(3,1,4,'PARTIAL'))
  self.assertEqual((o[0]['previous_page'],o[0]['position']),(1,1))
 def test_nonadjacent(self):
  with self.assertRaisesRegex(AssertionError,'non-adjacent'):self.inspect(['a'],{('MED','a'):(1,1)},n=3)
 def test_within_page(self):
  with self.assertRaisesRegex(AssertionError,'within-page'):self.inspect(['a','a'])
 def test_drift(self):
  with self.assertRaisesRegex(AssertionError,'drift'):self.inspect(['a'],count=5)
 def test_empty_gap(self):
  self.assertEqual(self.inspect([],{('MED','a'):(1,1)})[-1],'RECONCILIATION_REQUIRED')
 def test_terminal_complete(self):
  self.assertEqual(self.inspect([], {('MED',k):(1,i) for i,k in enumerate('abcd')})[-1],'COMPLETE')
 def test_cycle(self):
  self.assertEqual(self.inspect(['a'],nxt='cur')[-1],'RECONCILIATION_REQUIRED')
 def test_no_next_gap(self):
  self.assertEqual(self.inspect(['a'],nxt=None)[-1],'RECONCILIATION_REQUIRED')
if __name__=='__main__':unittest.main()
