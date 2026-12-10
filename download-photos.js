'use strict';
// Downloads only the fixed, attributed reference photos in menu-seed.json.
const fs = require('node:fs');
const path = require('node:path');
const menu = require('./backend/menu-seed.json');
const dir = process.env.PHOTO_DIR || path.join(__dirname, 'frontend', 'public', 'food');
const isJpeg = b => b.length > 100 && b[0] === 255 && b[1] === 216 && b[b.length-2] === 255 && b[b.length-1] === 217;
const wait = ms => new Promise(r => setTimeout(r, ms));
async function main() {
  fs.mkdirSync(dir, {recursive:true});
  let count=0, failures=[];
  for (const item of menu) {
    const target=path.join(dir,item.id+'.jpg');
    if(fs.existsSync(target) && isJpeg(fs.readFileSync(target))) { console.log('Cached: '+item.name); count++; continue; }
    const original = item.image;
    const name = original.split('/').pop();
    const thumbnail = original.replace('/commons/','/commons/thumb/')+'/960px-'+name;
    let last;
    for(const url of [original,thumbnail]) {
      try {
        const r=await fetch(url,{signal:AbortSignal.timeout(20000),headers:{'User-Agent':'JantaDhabaMenu/1.1 (local restaurant demo; Wikimedia Commons photo download)','Accept':'image/jpeg'}});
        if(!r.ok) throw Error('HTTP '+r.status);
        const b=Buffer.from(await r.arrayBuffer());
        if(!isJpeg(b)||b.length>30000000) throw Error('Response is not a supported JPEG');
        fs.writeFileSync(target+'.tmp',b);fs.renameSync(target+'.tmp',target);
        console.log('Downloaded: '+item.name+' ('+Math.round(b.length/1024)+' KB)');count++;last=null;break;
      } catch(e) {last=e.cause?.message||e.message; await wait(1000);}
    }
    if(last){failures.push(item.name);console.error('Could not download '+item.name+': '+last);console.error('Open in browser: '+original);}
    await wait(350);
  }
  console.log(`\n${count}/${menu.length} photos available locally in ${dir}`);
  if(failures.length){console.error('Missing: '+failures.join(', '));console.error('Retry npm run photos on a working internet connection, or use Menu management > Edit > Upload restaurant food photo. You can also save each original JPEG manually into frontend/public/food/M1.jpg etc. (see PHOTO-SETUP.md).');process.exitCode=1;}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
