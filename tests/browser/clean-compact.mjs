import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const base='http://127.0.0.1:4173';
const prefix='/lamorimpromos';
const endpoint='https://catalog-test.example/v1/catalog';
const widths=[320,375,390,768,1024,1440];
const pages=[['ofertas','Ofertas'],['cupons','Cupons de desconto'],['lojas','Lojas'],['alertas','Alertas de ofertas'],['gerar-link','Gerar link'],['comparar','Comparar preços']];
const now=Date.now();
const future=new Date(now+86400000).toISOString();
const verified=new Date(now-60000).toISOString();
const shared={store:'Amazon',source:'ci-test-only',state:'active',safeToPublish:true,url:'https://example.com/product',verifiedAt:verified,expiresAt:future};
const records=[
  {...shared,id:'offer-1',kind:'offer',title:'Notebook gamer — teste',category:'pc-gamer',productId:'sku-1',priceCents:299900,previousPriceCents:399900,gtin:'4006381333931',condition:'new',comparisonEligible:true},
  {...shared,id:'offer-2',kind:'offer',title:'Monitor portátil — teste',store:'Magalu',category:'tvs-monitores',productId:'sku-2',priceCents:99900},
  {...shared,id:'offer-3',kind:'offer',title:'Mouse gamer — teste',category:'perifericos',productId:'sku-3',priceCents:12000},
  {...shared,id:'offer-4',kind:'offer',title:'Notebook gamer — segunda loja',store:'Mercado Livre',category:'pc-gamer',productId:'sku-4',priceCents:279900,gtin:'04006381333931',condition:'new',comparisonEligible:true},
  {...shared,id:'coupon-1',kind:'coupon',title:'Cupom de teste',benefit:'R$ 50 OFF',code:'CI-ONLY',automatic:false,conditions:'Somente fixture de CI'}
];
await mkdir('artifacts/visual',{recursive:true});
const browser=await chromium.launch({headless:true});
let checked=0;
try {
  for(const width of widths){
    const context=await browser.newContext({viewport:{width,height:900},colorScheme:'light',reducedMotion:'reduce'});
    await context.route('**/*',async route=>{
      const url=route.request().url();
      if(url===endpoint)return route.fulfill({json:{schemaVersion:1,generatedAt:new Date().toISOString(),records},headers:{'access-control-allow-origin':'*'}});
      if(url.startsWith(base+'/'))return route.continue();
      return route.abort();
    });
    const page=await context.newPage();const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    const home=await page.goto(base+prefix+'/',{waitUntil:'load'});
    assert.equal(home?.status(),200);
    const portalNav=page.getByRole('navigation',{name:'Explorar promoções'});
    for(const [label,path] of [['Ofertas','ofertas'],['Cupons','cupons'],['Lojas','lojas'],['Comparar','comparar']]){
      assert.equal(await portalNav.getByRole('link',{name:label,exact:true}).getAttribute('href'),prefix+'/'+path+'/');
    }
    assert.equal(await page.locator('[role="tablist"]').count(),1,'original converter tool remains');
    await portalNav.getByRole('link',{name:'Ofertas',exact:true}).click();
    await page.getByRole('heading',{level:1,name:'Ofertas',exact:true}).waitFor();
    for(const [path,heading] of pages){
      const response=await page.goto(base+prefix+'/'+path+'/',{waitUntil:'load'});
      assert.equal(response?.status(),200,path);
      await page.getByRole('heading',{level:1,name:heading,exact:true}).waitFor();
      await page.waitForFunction(()=>[...document.querySelectorAll('.lp-brand img')].every(img=>img.complete&&img.naturalWidth>0));
      assert.match(await page.locator('.lp-brand').innerText(),/lamorim das promoções/);
      if(path==='ofertas')await page.getByRole('heading',{name:'Notebook gamer — teste'}).waitFor();
      if(path==='cupons')await page.getByRole('heading',{name:'Cupom de teste'}).waitFor();
      if(path==='comparar'){
        await page.locator('.lp-comparison-group').waitFor();
        assert.equal(await page.locator('.lp-comparison-group').count(),1);
        assert.equal(await page.locator('.lp-compare-row').count(),2);
        assert.match(await page.locator('.lp-compare-row').first().innerText(),/Mercado Livre/);
        await page.getByRole('searchbox').fill('geladeira');
        await page.getByRole('heading',{name:'Nenhuma comparação encontrada'}).waitFor();
        await page.getByRole('searchbox').fill('');
        await page.locator('.lp-comparison-group').waitFor();
      }
      const styled=await page.evaluate(()=>({
        shell:getComputedStyle(document.querySelector('.lp-market')).display,
        header:getComputedStyle(document.querySelector('.lp-header-inner')).display,
        skip:getComputedStyle(document.querySelector('.lp-skip')).position,
        nav:getComputedStyle(document.querySelector('.lp-nav')).display
      }));
      assert.deepEqual(styled,{shell:'flex',header:'flex',skip:'absolute',nav:'flex'},'marketplace stylesheet must be applied: '+path);
      assert.equal(await page.locator('main').count(),1);
      assert.equal(await page.locator('nav[aria-label="Navegação principal"] a[aria-current="page"]').count(),1);
      assert.ok((await page.title()).endsWith(' | lamorim das promoções'));
      const dimensions=await page.evaluate(()=>({viewport:innerWidth,document:document.documentElement.scrollWidth}));
      assert.ok(dimensions.document<=dimensions.viewport+1,path+' overflows at '+width+' '+JSON.stringify(dimensions));
      await page.screenshot({path:'artifacts/visual/'+path+'-'+width+'.png',fullPage:true});
      checked++;
    }
    await page.goto(base+prefix+'/ofertas/');
    await page.getByRole('heading',{name:'Notebook gamer — teste'}).waitFor();
    assert.equal(await page.locator('.lp-categories').count(),0);
    assert.equal(await page.locator('.lp-kicker').count(),0);
    assert.equal(await page.locator('.lp-deal-media').count(),0,'do not reserve empty product images');
    await page.locator('.lp-filter-panel summary').click();
    await page.getByLabel('Categoria',{exact:true}).selectOption('tvs-monitores');
    assert.equal(await page.locator('.lp-catalog-grid .lp-item').count(),1);
    await page.getByLabel('Categoria',{exact:true}).selectOption('');
    await page.getByLabel('Ordenação',{exact:true}).selectOption('price-asc');
    assert.match(await page.locator('.lp-catalog-grid .lp-item').first().innerText(),/Mouse gamer/);
    await page.getByRole('button',{name:'Limpar filtros',exact:true}).click();
    await page.locator('.lp-filter-panel summary').click();
    const detail=page.locator('.lp-deal-details').first();
    assert.equal(await detail.getAttribute('open'),null);
    await detail.locator('summary').click();
    assert.match(await detail.innerText(),/Verificado em/);
    await detail.locator('summary').click();
    await page.getByRole('button',{name:'Lista compacta',exact:true}).click();
    assert.equal(await page.getByRole('button',{name:'Lista compacta',exact:true}).getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('.lp-catalog-list').count(),1);
    assert.equal(await page.locator('.lp-catalog-list .lp-item').count(),4);
    await page.screenshot({path:'artifacts/visual/lista-'+width+'.png',fullPage:true});
    await page.reload();
    await page.getByRole('heading',{name:'Notebook gamer — teste'}).waitFor();
    await page.waitForFunction(()=>document.querySelector('.lp-catalog-list'));
    await page.getByRole('button',{name:'Grade',exact:true}).click();
    assert.equal(await page.locator('.lp-catalog-grid').count(),1);
    await page.getByRole('searchbox').fill('monitor');
    await page.getByRole('heading',{name:'Monitor portátil — teste'}).waitFor();
    assert.equal(await page.locator('.lp-catalog-grid .lp-item').count(),1);
    await page.getByRole('button',{name:'Limpar tudo',exact:true}).click();
    assert.equal(await page.getByRole('searchbox').inputValue(),'');
    await page.getByLabel('Tema',{exact:true}).selectOption('dark');
    await page.waitForFunction(()=>document.querySelector('.lp-market')?.getAttribute('data-theme')==='dark');
    await page.getByRole('link',{name:'Alertas',exact:true}).click();
    await page.getByRole('heading',{level:1,name:'Alertas de ofertas'}).waitFor();
    await page.getByLabel('O que você procura?').fill('notebook');
    await page.getByRole('button',{name:'Testar regra'}).click();
    await page.getByText('Regra válida',{exact:false}).waitFor();
    assert.deepEqual(errors,[],'uncaught browser errors at '+width);
    await context.close();
    console.log('PASS width '+width+' with both catalog layouts');
  }
  console.log('PASS '+checked+' route/viewport combinations; grid/list, filters, theme and alert interactions at six widths');
}finally{await browser.close();}
