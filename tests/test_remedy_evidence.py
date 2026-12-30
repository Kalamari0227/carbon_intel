import importlib.util, pathlib, unittest
p=pathlib.Path(__file__).resolve().parents[1]/'tools'/'build_remedy_evidence.py'
spec=importlib.util.spec_from_file_location('evidence',p); mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod)
class Evidence(unittest.TestCase):
 def test_candidates_classify_actual_heading_and_not_citation(self):
  pages=["See Nucor’s Letter, ‘Case Brief,’ dated yesterday.\nCleveland-Cliffs’ Comments:45\n\n• In each year since the imposition of the orders, imports have declined.\nCommerce’s Position: The record supports the findings."]
  rows=mod.candidates("test",pages)
  self.assertEqual(len(rows),1);self.assertEqual(rows[0]['party'],'Cleveland-Cliffs');self.assertIn('imports have declined',rows[0]['excerpt']);self.assertEqual(rows[0]['page'],1)
 def test_generic_party_not_reassigned(self):
  rows=mod.candidates('test',["Petitioners argue that the margin was incorrectly calculated."])
  self.assertEqual(rows[0]['party'],'제소업체(개별명 미확인)')
 def test_named_arguments_detected_but_not_outcome(self):
  rows=mod.candidates('test',["Nucor argues that the benefit was understated. Commerce's Position: We disagree."])
  self.assertEqual(rows[0]['party'],'Nucor');self.assertNotIn('outcome',rows[0])
 def test_zero_candidate_not_absence(self):
  self.assertEqual(mod.candidates('test',["No parties submitted comments."]),[])
if __name__=='__main__':unittest.main()
