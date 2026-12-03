import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const browser = await chromium.launch({headless: true});
const page = await browser.newPage({viewport: {width: 1600, height: 1000}, deviceScaleFactor: 2});
const errors = [];
page.on('pageerror', error => errors.push(error.message));
await page.route('https://tile.openstreetmap.org/**', route => route.abort());
await page.route('https://router.project-osrm.org/**', route => route.fulfill({
  status: 200, contentType: 'application/json', body: JSON.stringify({code:'Ok', routes:[{geometry:{type:'LineString', coordinates:[[23.69,37.975],[23.728,37.983],[23.774,37.991]]}}]})
}));
try {
  await page.goto(pathToFileURL(resolve('prototypes/contextual-map-workspace.html')).href);
  await page.getByText('Road geometry loaded', {exact:false}).waitFor();
  for (const [button, heading] of [['#showferry','Ferry service'],['#showcourier','Courier coverage'],['#addroute','Add a route'],['#showbus','Bus — line 45']]) {
    await page.locator(button).click();
    assert.equal(await page.locator('#context h2').innerText(), heading);
  }
  await page.getByRole('button',{name:'Move Demo Centre up'}).click();
  assert.match(await page.locator('#rows .name').first().innerText(), /^Demo Centre/);
  await page.locator('#place').click();
  const box = await page.locator('#map').boundingBox();
  const x=box.x+box.width/2, y=box.y+box.height/2;
  await page.mouse.click(x,y);
  const first = await page.locator('#draftPosition').innerText();
  assert.match(first,/unsaved/);
  // The second click is inside the preview marker's 8px radius.
  await page.mouse.click(x+3,y);
  const second = await page.locator('#draftPosition').innerText();
  assert.notEqual(second,first,'A preview marker must not intercept a replacement placement');
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#context h2').innerText(),'Bus — line 45');
  assert.deepEqual(errors,[]);
  console.log('Prototype contextual modes, station reorder, repeated placement and Escape: PASS');
} finally { await browser.close(); }
