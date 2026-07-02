const { chromium } = require('playwright');
const fs = require('fs');

async function check() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1080 },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  
  console.log("Navigating...");
  await page.goto("http://localhost:5173/");
  
  // Wait for 5 seconds to ensure products load
  console.log("Waiting 5s...");
  await page.waitForTimeout(5000);
  
  console.log("Taking screenshot...");
  await page.screenshot({ path: 'debug_home.png', fullPage: true });
  
  await browser.close();
  console.log("Done.");
}

check().catch(console.error);
