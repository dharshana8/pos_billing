import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage();
  p.on("pageerror", console.error);
  p.on("request", (r) => {
    if (r.url().includes("/api")) console.log(r.url());
  });
  p.setDefaultTimeout(5000);
  await p.goto("http://127.0.0.1:5173");
  const click = (s) => p.getByText(s, { exact: true }).first().click(),
    key = (s) => p.keyboard.press(s),
    fill = (s) => p.locator("dialog input").fill(s),
    check = async (s) =>
      p
        .waitForFunction((text) => document.body.innerText.includes(text), s)
        .catch(async (err) => {
          console.log((await p.locator("body").innerText()).slice(330, 900));
          throw err;
        });
  for (const [width, height] of [
    [1920, 1080],
    [1366, 768],
  ]) {
    await p.setViewportSize({ width, height });
    for (const theme of ["light", "dark"]) {
      await p.locator("footer").waitFor();
      await p.screenshot({ path: "../screenshots/" + width + theme + ".png" });
      console.log(
        width,
        theme,
        await p.evaluate(() =>
          [...document.querySelectorAll("article,body,.row,.tiles,footer")]
            .filter(
              (e) =>
                e.scrollWidth > e.clientWidth + 1 ||
                e.scrollHeight > e.clientHeight + 1,
            )
            .map((e) => e.className),
        ),
      );
      await p.getByLabel("Switch theme").click();
    }
  }
  if(await p.locator('.row:not(.head)').count()===0){
    for(const code of ['000001','000002','000002','000003','000004','000005']){
      await p.locator('.left input').fill(code);await key('Enter');
      await p.getByText('Scanning…').waitFor({state:'hidden'});
    }
    await p.locator('.pay input').fill('500');
  }
  await check("483.00");
  await check("17.00");
  await key("F3");
  await p.keyboard.type("014000");
  await key("Enter");
  await check("513.00");
  await p.getByText("Scanning…").waitFor({ state: "hidden" });
  await key("F5");
  if(await p.locator('.row:not(.head)').count()===0){
    for(const code of ['000001','000002','000002','000003','000004','000005']){
      await p.locator('.left input').fill(code);await key('Enter');
      await p.getByText('Scanning…').waitFor({state:'hidden'});
    }
    await p.locator('.pay input').fill('500');
  }
  await check("483.00");

  const scan = async (s) => {
    await p.locator(".left input").fill(s);
    await key("Enter");
  };
  await p.route("**/api/products?q=000002*", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 180));
    await route.continue();
  });
  await key("F3");
  await p.keyboard.type("000002");
  await key("Enter");
  await p.keyboard.type("000002");
  await key("Enter");
  await check("531.00");
  await key("F5");
  await check("507.00");
  await p.getByText("Scanning…").waitFor({ state: "hidden" });
  await key("F5");
  if(await p.locator('.row:not(.head)').count()===0){
    for(const code of ['000001','000002','000002','000003','000004','000005']){
      await p.locator('.left input').fill(code);await key('Enter');
      await p.getByText('Scanning…').waitFor({state:'hidden'});
    }
    await p.locator('.pay input').fill('500');
  }
  await check("483.00");
  await scan("999999");
  await check("Unknown barcode");
  await key("F7");
  await fill("000001");
  await check("₹260.00");
  await key("Escape");
  await key("F6");
  await p.locator("aside button").nth(1).click();
  await p.locator("dialog .box").click();
  if(await p.locator('.row:not(.head)').count()===0){
    for(const code of ['000001','000002','000002','000003','000004','000005']){
      await p.locator('.left input').fill(code);await key('Enter');
      await p.getByText('Scanning…').waitFor({state:'hidden'});
    }
    await p.locator('.pay input').fill('500');
  }
  await check("483.00");
  await key("F8");
  await p.getByText("Ponni Rice").first().click();
  await fill("0.25");
  await key("Enter");
  await check("498.00");
  await key("F10");
  await fill("15");
  await key("Enter");
  if(await p.locator('.row:not(.head)').count()===0){
    for(const code of ['000001','000002','000002','000003','000004','000005']){
      await p.locator('.left input').fill(code);await key('Enter');
      await p.getByText('Scanning…').waitFor({state:'hidden'});
    }
    await p.locator('.pay input').fill('500');
  }
  await check("483.00");
  await p.locator(".pay input").fill("480");
  assert(await p.locator(".complete").isDisabled());
  await p.locator(".pay input").fill("500");
  await click("Complete Sale F12");
  await check("DEMO #");
  await key("Escape");
  for (const mode of ["UPI", "Card"]) {
    await p.locator("dialog").waitFor({ state: "hidden" });
    await key("F3");
    await p.keyboard.type("000006");
    await key("Enter");
    await check("57.14");
    await click(mode);
    await key("Control+Enter");
    await p.locator("dialog .box").click();
    await p
      .locator("dialog")
      .getByText("DEMO #", { exact: false })
      .first()
      .waitFor();
    await check("Simulated " + mode);
    await key("Escape");
  }
  console.log("Passed");
} finally {
  await browser.close();
}

