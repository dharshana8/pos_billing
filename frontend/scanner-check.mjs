import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const b=await chromium.launch({channel:'msedge'});
try {
 const p=await b.newPage();
 await p.goto('http://127.0.0.1:5173');
 assert.equal(await p.locator('.row:not(.head)').count(),0);
 const row=p.locator('.row').filter({hasText:'Parachute Oil'});
 await p.keyboard.type('8901088726023');
 await row.waitFor();
 assert.equal(await p.locator('.row:not(.head)').count(),1);
 await p.keyboard.type('8901088726023');
 await p.keyboard.press('Enter');
 await p.waitForFunction(()=>document.querySelector('.step')?.textContent.includes('2'));
 await p.waitForTimeout(400);
 assert((await p.locator('.step').innerText()).includes('2'));
 await p.getByLabel('Switch theme').click();
 await p.keyboard.type('8901088726023');
 await p.waitForFunction(()=>document.querySelector('.step')?.textContent.includes('3'));
 await p.locator('.pay input').fill('500');
 await p.waitForTimeout(350);
 assert.equal(await p.locator('.pay input').inputValue(),'500');
 assert((await p.locator('.step').innerText()).includes('3'));
 console.log('PASS empty startup, automatic scan without Enter, Enter no duplicate, scan after theme click, cash field preserved');
} finally {await b.close()}
