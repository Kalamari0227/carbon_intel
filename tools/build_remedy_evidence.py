"""Index public Commerce decision-memo text; candidate excerpts are not adjudicated claims.
Usage: python tools/build_remedy_evidence.py --memos ../usadc/memos --revision <verified PDF revision>
Requires pdftotext. Does not download, authenticate, or send private documents.
"""
import argparse, hashlib, json, re, subprocess
from pathlib import Path
PARTIES=[
 ('Nucor',r'Nucor(?: Corporation)?'),('Cleveland-Cliffs',r'Cleveland[- ]Cliffs(?: Steel LLC)?'),
 ('U.S. Steel',r'(?:U\.?S\.? Steel|United States Steel Corporation)'),('Steel Dynamics',r'Steel Dynamics(?:,? Inc\.?)?'),
 ('SSAB',r'SSAB(?: Enterprises(?:,? LLC)?)?'),('ArcelorMittal',r'ArcelorMittal(?: USA(?: LLC)?)?'),
 ('AK Steel',r'AK Steel(?: Corporation)?'),
 ('제소업체(개별명 미확인)',r'Petitioners?'),('미국 이해관계자(개별명 미확인)',r'Domestic (?:Interested Parties|Producers|Interested Party)')]
PARTY='|'.join('(?P<p%d>%s)'%(i,x[1]) for i,x in enumerate(PARTIES))
POSSESS=r"(?:[’']s|s[’']|[’'])?"
HEADING=re.compile(r'^\s*(?:'+PARTY+r')'+POSSESS+r'\s+(?:Case Brief|Rebuttal Brief|Comments|Arguments|Position)\s*:?\s*\d*\s*$',re.I)
SENTENCE=re.compile(r'(?<![\w])(?:'+PARTY+r')\s+(?:argue[sd]?|assert[sd]?|contend[sd]?|maintain[sd]?|request[sd]?|claim[sd]?|allege[sd]?|submitted (?:a |timely )?(?:case brief|rebuttal brief|comments|new subsidy allegation))\b',re.I)
def norm(x):return ' '.join(x.replace('\ufffe','').split())
def party(m):return next(PARTIES[i][0] for i in range(len(PARTIES)) if m.group('p%d'%i) is not None)
def excerpt(s,limit=180):
 s=norm(s)
 # Avoid absorbing a separate party's position when the paragraph is short.
 s=re.split(r'Commerce[’\']s Position:',s,maxsplit=1)[0].strip()
 if len(s)>limit:s=s[:limit].rsplit(' ',1)[0]+'…'
 return s
def candidates(barcode,pages):
 out=[];seen=set()
 for page,text in enumerate(pages,1):
  lines=text.splitlines()
  body='\n'.join(l for l in lines if not re.match(r'^\s*(?:Barcode:|Filed By:|\d+\s*$)',l))
  for i,l in enumerate(lines):
   m=HEADING.match(l)
   if not m:continue
   tail=[]
   for nextline in lines[i+1:i+20]:
    if re.match(r"^\s*(?:Commerce[’']s Position:|Barcode:|Filed By:|Comment \d|\d+\s+See\b)",nextline,re.I) or HEADING.match(nextline):break
    if nextline.strip():tail.append(nextline.strip())
    if len(' '.join(tail))>350:break
   x=excerpt(' '.join(tail))
   if len(x)<25:continue
   name=party(m);key=(page,name,x[:90])
   if key not in seen:seen.add(key);out.append(dict(b=barcode,page=page,party=name,kind='서면·주장 단락',excerpt=x))
  for m in SENTENCE.finditer(body):
   name=party(m);x=excerpt(body[m.start():m.start()+280]);key=(page,name,x[:90])
   if len(x)<25 or key in seen or re.search(r'\b(?:did not|no parties)\b',x[:45],re.I):continue
   # Citation-like references and same-page duplicate party sections are not separate claims.
   prefix=body[max(0,m.start()-15):m.start()]
   if re.search(r'\bSee\s*$',prefix,re.I) or any(r['page']==page and r['party']==name for r in out):continue
   seen.add(key);out.append(dict(b=barcode,page=page,party=name,kind='원문 문구 검토 후보',excerpt=x))
 return out
# Explicitly reviewed public examples. Anchors must survive exact whitespace-normalized PDF extraction.
REVIEWED=[
 dict(b='4958649-02',p=19,p2=20,identityPage=19,identity='Steel Dynamics requests that Commerce adjust',party='Steel Dynamics, Inc.',title='도금강판 AD | 열연·냉연 소재비 PMS 조정',claim='미국 SteelBenchmarker 열연·냉연 가격을 기준으로 조사 대상 기업의 직접 소재비를 조정할 것을 요구했다.',result='상무부는 원가 기반 PMS와 판매 기반 PMS의 존재를 예비 인정하고 원가 조정 및 내수판매 배제 방침을 적용했다. 제안한 벤치마크가 그대로 채택됐는지는 별도 산정 자료를 확인해야 한다.',outcome='예비 PMS 인정',anchor='Steel Dynamics requests that Commerce adjust the respondents’ direct material costs to reflect the U.S. HRS and CRS prices from SteelBenchmarker.',decision='we preliminarily find that a cost-based PMS regarding CORE from Korea existed during the POR.'),

 dict(b='4678906-02',p=5,p2=5,identityPage=2,identity='Steel Dynamics, Inc. (the petitioner)',party='Steel Dynamics, Inc.',title='도금강판 AD | 동국 G&A·이자비용 계산 오류',claim='동국제강의 일반관리비와 이자비용 적용 오류를 최종 판정에서 수정할 것을 요구했다.',result='상무부가 적용 필드 오류를 인정하고 제조원가 기준으로 다시 계산했다.',outcome='수용',anchor='Commerce inadvertently miscalculated general and administrative',decision='We agree with the petitioner.'),
 dict(b='4911559-02',p=10,p2=13,identityPage=9,identity='Cleveland-Cliffs’ Comments:',party='Cleveland-Cliffs',title='무방향성 전기강판 AD | 한국산 수입 감소와 명령 존속',claim='한국산 NOES 수입량이 명령 전보다 크게 감소했다는 근거로 덤핑 재발 가능성을 주장했다.',result='상무부는 한국 명령 철회 시 덤핑 지속·재발 가능성을 인정했다. 복수 국가 일몰재심 중 한국 부분이며 새 연례재심 세율 판정은 아니다.',outcome='결론 방향 일치',anchor='For Korea, average annual import quantities during 2020-2024 were down 99.6 percent',decision='we find that revocation of the Korea Order is likely to lead to the continuation or recurrence of dumping.'),
 dict(b='4911559-02',p=10,p2=13,identityPage=10,identity='U.S. Steel’s Comments:',party='United States Steel Corporation',title='무방향성 전기강판 AD | 수입량 급감과 덤핑 재발',claim='한국을 포함한 5개국에서 명령 이후 수입이 감소했으므로 명령 철회 시 덤핑이 재개될 가능성이 크다고 주장했다.',result='상무부는 한국에 대해 명령 철회 시 덤핑 지속·재발 가능성이 있다고 판단했다. 기업별 주장에 대한 단독 수용 여부는 구분하지 않는다.',outcome='결론 방향 일치',anchor='The substantial decline in import volumes following imposition of the Orders warrants a determination that dumping would likely continue',decision='we find that revocation of the Korea Order is likely to lead to the continuation or recurrence of dumping.'),
 dict(b='4933418-02',p=17,p2=17,identityPage=15,identity='Nucor’s Case Brief:',party='Nucor Corporation',title='도금강판 CVD | KG동부 출자전환 보조금',claim='2015·2016·2018년 1~3차 출자전환의 혜택을 상계하지 않은 결정을 바꾸고 4차 출자전환의 기존 판단은 유지할 것을 주장했다.',result='상무부는 1~3차 출자전환에 혜택이 있었다고 보아 Nucor 의견을 수용하고 4차 출자전환의 혜택 판단도 유지했다. 포스코 직접 수혜 판정은 아니다.',outcome='수용',anchor='reverse its decision not to countervail the first three debt-to-equity conversions.',decision='conversions in February 2015, May 2016, and April 2018, we agree with Nucor.'),
]
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--memos',required=True,type=Path);ap.add_argument('--revision',required=True);ap.add_argument('--remedies',type=Path,default=Path('docs/remedies.json'));ap.add_argument('--out',type=Path,default=Path('docs/remedy-evidence.json'));a=ap.parse_args()
 data=json.loads(a.remedies.read_text()); records=[r for r in data['records'] if r.get('barcode')]
 if a.revision!=data['revision']:raise ValueError('PDF revision must match public index')
 docs=[];rows=[];texts={}
 for r in records:
  b=r['barcode'];pdf=a.memos/(b+'.pdf')
  raw=pdf.read_bytes(); text=subprocess.check_output(['pdftotext','-layout',str(pdf),'-'],text=True,errors='replace')
  pages=text.split('\f');pages=pages[:-1] if pages and not pages[-1].strip() else pages
  if not pages or not any(norm(x) for x in pages):raise ValueError('empty PDF '+b)
  found=candidates(b,pages);rows.extend(found);texts[b]=pages
  docs.append(dict(b=b,case=r['cases'],per=r['per'],stage=r['k'],day=r['d'],pages=len(pages),sha256=hashlib.sha256(raw).hexdigest(),candidates=len(found)))
 reviewed=[]
 for v in REVIEWED:
  p=texts[v['b']]
  for page,term in [(v['p'],v['anchor']),(v['p2'],v['decision']),(v['identityPage'],v['identity'])]:
   if norm(term) not in norm(p[page-1]):raise ValueError('reviewed anchor missing: '+v['b']+' '+str(page)+' '+term)
  reviewed.append({k:x for k,x in v.items() if k not in ('anchor','decision','identity','identityPage')})
 out=dict(revision=a.revision,documents=docs,candidates=rows,reviewed=reviewed)
 a.out.write_text(json.dumps(out,ensure_ascii=False,separators=(',',':'))+'\n')
 print('documents',len(docs),'pages',sum(r['pages'] for r in docs),'candidates',len(rows),'reviewed additions',len(reviewed))
if __name__=='__main__':main()
