import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import path from 'node:path'
import assert from 'node:assert/strict'
let b=await chromium.launch({headless:true,channel:'msedge'}).catch(()=>chromium.launch({headless:true,channel:'chrome'}));try{let p=await b.newPage({viewport:{width:1280,height:800}});p.on('pageerror',e=>{throw e});await p.goto(pathToFileURL(path.resolve('demo.html')).href);for(let j=1;j<=7;j++){await p.click('#next');console.log(j,await p.locator('#v').innerText());if(j===6)await p.screenshot({path:'prototype.png'})}await p.click('#finish');assert((await p.textContent('#f')).includes('5 из 5'));await p.click('#test');assert((await p.textContent('#v')).includes('8 из 8'));await p.click('#reset');assert((await p.textContent('#f')).includes('0 из 5'));console.log('OK')}finally{await b.close()}
