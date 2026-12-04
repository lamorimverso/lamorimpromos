import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const routes=['ofertas','cupons','lojas','alertas','gerar-link','comparar'];
function fixture(run){
  const dir=mkdtempSync(join(tmpdir(),'lp-export-'));
  try{
    mkdirSync(join(dir,'_next/static'),{recursive:true});
    writeFileSync(join(dir,'_next/static/base.css'),'.brand-name{color:white}');
    writeFileSync(join(dir,'_next/static/market.css'),'.lp-market{display:flex}.lp-header-inner{display:flex}.lp-sr{position:absolute}');
    writeFileSync(join(dir,'_next/static/app.js'),'console.log("fixture")');
    const global='<link rel="stylesheet" href="/lamorimpromos/_next/static/base.css"><script src="/lamorimpromos/_next/static/app.js"></script>';
    writeFileSync(join(dir,'index.html'),global);
    for(const route of routes){mkdirSync(join(dir,route));writeFileSync(join(dir,route,'index.html'),global+'<link href="/lamorimpromos/_next/static/market.css" rel="stylesheet">');}
    return run(dir);
  }finally{rmSync(dir,{recursive:true,force:true});}
}
test('original home links to the marketplace without removing the original tool',()=>{
  const page=readFileSync(new URL('../app/page.tsx',import.meta.url),'utf8');
  for(const route of ['ofertas','cupons','lojas'])assert.ok(page.includes('href="/'+route+'"'),route);
  assert.match(page,/<ToolSwitcher\s*\/>/);
});
test('export accepts a complete static build and rejects missing marketplace stylesheet',async()=>{
  const {verifyExport}=await import('../scripts/verify-static-export.mjs');
  fixture(dir=>{
    assert.equal(verifyExport(dir,'/lamorimpromos').length,7);
    rmSync(join(dir,'_next/static/market.css'));
    assert.throws(()=>verifyExport(dir,'/lamorimpromos'),/market\.css/);
  });
});
test('export rejects a marketplace without its scoped CSS and missing local scripts',async()=>{
  const {verifyExport}=await import('../scripts/verify-static-export.mjs');
  fixture(dir=>{
    writeFileSync(join(dir,'_next/static/market.css'),'.other{color:red}');
    assert.throws(()=>verifyExport(dir,'/lamorimpromos'),/marketplace styles/);
  });
  fixture(dir=>{
    rmSync(join(dir,'_next/static/app.js'));
    assert.throws(()=>verifyExport(dir,'/lamorimpromos'),/app\.js/);
  });
  fixture(dir=>{
    assert.throws(()=>verifyExport(dir,''),/base path|missing/i);
  });
});
