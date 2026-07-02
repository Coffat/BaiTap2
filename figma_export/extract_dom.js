const { chromium } = require('playwright');
const fs = require('fs');

async function extractDom() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1080 },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();
  
  console.log("Navigating to Home page...");
  await page.goto("http://localhost:5173/");
  await page.waitForLoadState('networkidle');
  
  console.log("Forcing all elements to be visible (disabling ScrollReveal)...");
  await page.addStyleTag({
    content: `
      * {
        opacity: 1 !important;
        transform: none !important;
        transition: none !important;
        animation: none !important;
        visibility: visible !important;
      }
    `
  });
  
  // Also scroll down to trigger any lazy loading
  console.log("Scrolling to bottom to trigger lazy loading...");
  await page.evaluate(async () => {
    await new Promise((resolve) => {
      let totalHeight = 0;
      const distance = 500;
      const timer = setInterval(() => {
        const scrollHeight = document.body.scrollHeight;
        window.scrollBy(0, distance);
        totalHeight += distance;
        if(totalHeight >= scrollHeight - window.innerHeight){
          clearInterval(timer);
          window.scrollTo(0, 0); // scroll back to top
          resolve();
        }
      }, 100);
    });
  });

  // Wait a bit for images to load
  await page.waitForTimeout(2000);
  
  console.log("Injecting extraction script...");
  const domTree = await page.evaluate(() => {
    
    function rgbToHex(rgbStr) {
      if (!rgbStr || rgbStr === 'rgba(0, 0, 0, 0)') return null;
      const match = rgbStr.match(/^rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      if (!match) return null;
      const r = parseInt(match[1]).toString(16).padStart(2, '0');
      const g = parseInt(match[2]).toString(16).padStart(2, '0');
      const b = parseInt(match[3]).toString(16).padStart(2, '0');
      return `#${r}${g}${b}`;
    }

    function isVisible(node) {
      if (node.nodeType !== Node.ELEMENT_NODE) return true;
      const style = window.getComputedStyle(node);
      if (style.display === 'none') {
        return false;
      }
      return true;
    }

    function serialize(node, parentRect = { x: 0, y: 0 }) {
      if (!isVisible(node)) return null;

      if (node.nodeType === Node.TEXT_NODE) {
        const text = node.textContent.trim();
        if (!text) return null;
        
        const range = document.createRange();
        range.selectNodeContents(node);
        const rect = range.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return null;
        
        const parentStyle = window.getComputedStyle(node.parentElement);
        
        return {
          type: "TEXT",
          text: text,
          rect: {
            x: rect.x - parentRect.x,
            y: rect.y - parentRect.y,
            w: rect.width,
            h: rect.height
          },
          style: {
            color: rgbToHex(parentStyle.color) || '#000000',
            fontSize: parseFloat(parentStyle.fontSize) || 14
          }
        };
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return null;

      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return null;
      
      const style = window.getComputedStyle(node);
      
      const bgImg = style.backgroundImage;
      const hasBgImage = bgImg && bgImg !== 'none' && bgImg.includes('url(');

      if (node.tagName === 'IMG' || node.tagName === 'SVG' || hasBgImage) {
        return {
          type: "IMAGE",
          name: node.tagName,
          rect: {
            x: rect.x - parentRect.x,
            y: rect.y - parentRect.y,
            w: rect.width,
            h: rect.height
          },
          style: {
            backgroundColor: '#e5e7eb', // placeholder color for images
            borderRadius: parseFloat(style.borderRadius) || 0
          }
        };
      }

      const children = [];
      for (const child of node.childNodes) {
        const serializedChild = serialize(child, rect);
        if (serializedChild) {
          children.push(serializedChild);
        }
      }

      const bgHex = rgbToHex(style.backgroundColor);
      const borderHex = rgbToHex(style.borderColor);
      
      return {
        type: "FRAME",
        name: node.tagName + (node.className && typeof node.className === 'string' ? '.' + node.className.split(' ')[0] : ''),
        rect: {
          x: rect.x - parentRect.x,
          y: rect.y - parentRect.y,
          w: rect.width,
          h: rect.height
        },
        style: {
          backgroundColor: bgHex,
          borderRadius: parseFloat(style.borderRadius) || 0,
          hasBorder: style.borderWidth !== '0px' && borderHex !== null,
          borderColor: borderHex
        },
        children: children
      };
    }

    const root = document.getElementById("root") || document.body;
    return serialize(root, { x: 0, y: 0 });
  });

  console.log("Extraction complete! Writing to home_dom.json...");
  fs.writeFileSync('figma_export/home_dom.json', JSON.stringify(domTree, null, 2));
  await browser.close();
  console.log("Done.");
}

extractDom().catch(console.error);
