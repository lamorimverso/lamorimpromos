import { readFileSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROUTES=['','ofertas','cupons','lojas','alertas','gerar-link','comparar'];
const ORIGIN='https://static-export.invalid';
const attributes=tag=>Object.fromEntries([...tag.matchAll(/([a-zA-Z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(m=>[m[1].toLowerCase(),m[2]??m[3]]));
function assetPath(root,ref,pageUrl,prefix){
  const url=new URL(ref,pageUrl);
  if(url.origin!==ORIGIN)return null;
  if(prefix&&!url.pathname.startsWith(prefix+'/'))throw Error('Incorrect base path: '+ref);
  const relative=decodeURIComponent(url.pathname.slice(prefix.length)).replace(/^\/+/,'');
  const path=resolve(root,relative);
  if(!path.startsWith(root+sep))throw Error('Unsafe asset path: '+ref);
  try{if(!statSync(path).isFile()||statSync(path).size===0)throw Error('empty');}
  catch{throw Error('Missing or empty asset: '+ref);}
  return path;
}
export function verifyExport(directory,basePath=''){
  const root=resolve(directory);
  const prefix=basePath.replace(/\/+$/,'');
  return ROUTES.map(route=>{
    const page=resolve(root,route,'index.html');
    const html=readFileSync(page,'utf8');
    const pageUrl=ORIGIN+prefix+'/'+(route?route+'/':'');
    const styles=[];
    let scripts=0;
    for(const tag of html.matchAll(/<link\b[^>]*>|<script\b[^>]*>/gi)){
      const a=attributes(tag[0]);
      const stylesheet=tag[0].toLowerCase().startsWith('<link')&&a.rel?.toLowerCase().split(/\s+/).includes('stylesheet');
      const script=tag[0].toLowerCase().startsWith('<script')&&a.src;
      const ref=stylesheet?a.href:script?a.src:null;
      if(!ref)continue;
      const asset=assetPath(root,ref,pageUrl,prefix);
      if(asset&&stylesheet)styles.push(readFileSync(asset,'utf8'));
      if(asset&&script)scripts++;
    }
    if(!styles.length||!scripts)throw Error('Missing local CSS or scripts: '+(route||'/'));
    const css=styles.join('\n');
    if(!css.includes('.brand-name'))throw Error('Missing global styles: '+(route||'/'));
    if(route&&!['.lp-market','.lp-header-inner','.lp-sr'].every(selector=>css.includes(selector)))throw Error('Missing marketplace styles: '+route);
    return {route:route||'/',styles:styles.length,scripts};
  });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const [owner='',repository='']=(process.env.GITHUB_REPOSITORY||'').split('/');
  const prefix=process.env.GITHUB_ACTIONS==='true'&&repository&&repository.toLowerCase()!==owner.toLowerCase()+'.github.io'?'/'+repository:'';
  for(const page of verifyExport(process.argv[2]||'out',prefix))console.log('PASS static export',page.route,page.styles+' CSS',page.scripts+' JS');
}
