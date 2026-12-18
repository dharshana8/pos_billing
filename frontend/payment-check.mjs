import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'msedge'});
try{
const p=await b.newPage();await p.goto('http://127.0.0.1:5173');
await p.keyboard.type('8901088726023');await p.locator('.row').filter({hasText:'Parachute Oil'}).waitFor();
await p.keyboard.press('Alt+u');assert.equal(await p.locator('.pay .active').innerText(),'UPI');
await p.keyboard.press('Alt+d');assert.equal(await p.locator('.pay .active').innerText(),'Card');
await p.keyboard.press('Alt+c');await p.waitForFunction(()=>document.activeElement===document.querySelector('.pay input'));
await p.keyboard.type('50');assert.equal(await p.locator('.pay input').inputValue(),'50');
assert.equal(await p.locator('.row:not(.head)').count(),1);
await p.keyboard.press('Control+Enter');
await p.locator('dialog').getByText('DEMO #',{exact:false}).first().waitFor();
console.log('PASS payment selection, cash focus, keyboard tender, Ctrl+Enter simulated cash sale');
}finally{await b.close()}
