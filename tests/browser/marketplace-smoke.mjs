import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const origin='http://127.0.0.1:4173';
const prefix='/lamorimpromos';
const widths=[320,375,390,768,1024,1440];
const pages=[['ofertas','Ofertas'],['cupons','Cupons de desconto'],['lojas','Lojas'],['alertas','Alertas de ofertas'],['gerar-link','Gerar link']];
await mkdir('artifacts/visual',{recursive:true});
const browser=await chromium.launch({headless:true});
let checked=0;
try{
  for(const width of widths){
    const context=await browser.newContext({viewport:{width,height:900},colorScheme:'light',reducedMotion:'reduce'});
    await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
    const page=await context.newPage();
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    for(const [path,heading] of pages){
      const response=await page.goto(origin+prefix+'/'+path+'/',{waitUntil:'load'});
      assert.equal(response?.status(),200,path);
      await page.getByRole('heading',{level:1,name:heading,exact:true}).waitFor({state:'visible'});
      await page.waitForFunction(()=>[...document.querySelectorAll('.lp-brand img')].every(img=>img.complete&&img.naturalWidth>0));
      assert.match(await page.locator('.lp-brand').innerText(),/Lamorim das Promoções/);
      assert.equal(await page.title(),(path==='cupons'?'Cupons':path==='gerar-link'?'Gerar link':path==='alertas'?'Alertas':heading)+' | Lamorim das Promoções');
      const dimensions=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
      assert.ok(dimensions.document<=dimensions.viewport+1,path+' overflows at '+width+': '+JSON.stringify(dimensions));
      assert.equal(await page.locator('main').count(),1);
      assert.equal(await page.locator('nav[aria-label="Navegação principal"] a[aria-current="page"]').count(),1);
      await page.screenshot({path:'artifacts/visual/'+path+'-'+width+'.png',fullPage:true});
      checked++;
      console.log('PASS',path,width);
    }
    await page.goto(origin+prefix+'/ofertas/');
    await page.getByLabel('Tema',{exact:true}).selectOption('dark');
    await page.waitForFunction(()=>document.querySelector('.lp-market')?.getAttribute('data-theme')==='dark');
    await page.getByRole('searchbox').fill('notebook');
    await page.getByRole('button',{name:'Limpar tudo',exact:true}).click();
    assert.equal(await page.getByRole('searchbox').inputValue(),'');
    await page.locator('.lp-filter-panel summary').click();
    assert.equal(await page.locator('.lp-filter-panel').getAttribute('open'),'');
    await page.getByRole('link',{name:'Alertas',exact:true}).click();
    await page.getByRole('heading',{level:1,name:'Alertas de ofertas'}).waitFor();
    await page.waitForFunction(()=>document.querySelector('.lp-market')?.getAttribute('data-theme')==='dark');
    await page.getByLabel('O que você procura?').fill('notebook +rtx -usado');
    await page.getByRole('button',{name:'Testar regra'}).click();
    await page.getByText('Regra válida',{exact:false}).waitFor();
    assert.deepEqual(errors,[],'uncaught browser errors at '+width);
    await context.close();
  }
  console.log('PASS '+checked+' route/viewport combinations and six interaction suites');
}finally{await browser.close();}
