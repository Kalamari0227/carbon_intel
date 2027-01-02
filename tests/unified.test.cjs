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
test('AD/CVD bookmarks map to a public view or a protected deep link',()=>{
  for (const [from,to] of [
    ['','/#us'],['#compare/all','/#us/compare/all'],['#records','/#us/records'],
    ['#compare/C-580-884','/#us/compare?case=C-580-884'],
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
test('only the public feed is read anonymously',()=>{
  assert.ok(!src('index.html').includes('hstgr.cloud'));
  assert.ok(!src('brief.js').includes('hstgr.cloud'));
  assert.ok(js.includes("fetch('/api/viewer'"));
  assert.doesNotMatch(js,/fetch\(['"]\/api\/(analysis|workbench|adcvd)/);
});
