import { openMarketplace } from './store.mjs';
import { createMarketplaceServer } from './http.mjs';
import { resolve } from 'node:path';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const token=process.env.LP_MARKETPLACE_TOKEN;
const database=process.env.LP_MARKETPLACE_DB;
const origin=process.env.LP_MARKETPLACE_ORIGIN;
const port=Number(process.env.LP_MARKETPLACE_PORT||8788);
if(!database||!token||!origin||!Number.isInteger(port)||port<1||port>65535)throw new Error('Configure LP_MARKETPLACE_DB, LP_MARKETPLACE_TOKEN, LP_MARKETPLACE_ORIGIN and a valid port.');
process.umask(0o077);
const dbPath=resolve(database);
mkdirSync(dirname(dbPath),{recursive:true,mode:0o700});
const store=openMarketplace(dbPath);
const server=createMarketplaceServer({store,token,origin});
server.listen(port,'127.0.0.1',()=>console.log('Marketplace listening on loopback:',port));
function stop(){server.close(()=>{store.close();process.exit(0);});}
process.once('SIGINT',stop);
process.once('SIGTERM',stop);
