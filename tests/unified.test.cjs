'use strict';
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const assert = require('node:assert/strict');
const src = name => readFileSync(join(__dirname,'../docs',name),'utf8');
const js = src('public.js');
const ctx = vm.createContext({finlit:true});
vm.runInContext(src('remedies.js')+'\n'+js.slice(js.indexOf('const usViews='),js.indexOf('function accountMenu('))+'\nthis.memo=recordUrl;',ctx);
test('AD/CVD bookmarks map to the full public explorer',()=>{
  for (const [from,to] of [
    ['','/adcvd#cases'],['#compare/all','/adcvd#compare/all'],['#records','/adcvd#records'],
    ['#compare/C-580-884','/adcvd#compare/C-580-884'],
    ['#lex/act771(5A)(D)(iii)(III)','/adcvd#lex/act771(5A)(D)(iii)(III)'],
    ['#alerts','/adcvd#alerts'],['#risk/C-580-884','/adcvd#risk/C-580-884'],
    ['#issues/carbon/123','/adcvd#issues/carbon/123'],
    ['#https://example.invalid','/#us'],['#//other','/#us'],['#constructor','/#us']
  ])assert.equal(ctx.legacyUS(from),to);
});
test('all published decision memo paths stay on the unified host',()=>{
  const rows=JSON.parse(src('remedies.json')).records.filter(r=>r.barcode);
  assert.ok(rows.length>=75);
  for(const r of rows)assert.equal(ctx.memo(r),'/memos/'+r.barcode+'.pdf');
});
test('the static page links to live reports without embedding them',()=>{
  const html=src('index.html');
  assert.doesNotMatch(html,/업무 로그인|id="work-menu" hidden|hstgr.cloud/);
  for(const path of ['analysis','briefing','adcvd#cases','adcvd#procedures'])
    assert.ok(html.includes('https://carbon-intelligence.finlit-ai.cloud/'+path));
  for(const k of ['alerts','signals','peers','claims','green','petitions','references','policy','notices','court','lex','issues','compare','risk','program','logic','audit']){
    assert.equal(ctx.legacyUS('#'+k+'/all'),'/adcvd#'+k+'/all');
  }
  assert.ok(!src('brief.js').includes('hstgr.cloud'));
  assert.ok(js.includes("fetch('/api/viewer'"));
  assert.doesNotMatch(js,/fetch\(['"]\/api\/(analysis|workbench|adcvd)/);
});
