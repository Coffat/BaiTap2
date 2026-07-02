const { chromium } = require('playwright');

const WS_URL = "ws://localhost:3055";
const CHANNEL = "b1w3rgs5";
const BASE_URL = "http://localhost:5173";

const routes = [
  { name: 'Home', path: '/' },
  { name: 'Products', path: '/products' },
  { name: 'Categories', path: '/categories' },
  { name: 'Cart', path: '/cart' },
  { name: 'Checkout', path: '/checkout' },
  { name: 'Blogs', path: '/blogs' },
  { name: 'Support', path: '/support' },
  { name: 'Login', path: '/login' },
  { name: 'Register', path: '/register' },
  { name: 'ForgotPassword', path: '/forgot-password' }
];

const FRAME_OFFSET_X = 1600;

// -- WebSocket setup --
const pending = new Map();
let ws;

function genId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function sendCmd(command, params) {
  const id = genId();
  const payload = JSON.stringify({
    id,
    type: "message",
    channel: CHANNEL,
    message: { id, command, params: { ...params, commandId: id } },
  });
  ws.send(payload);

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id);
        reject(new Error(`Timeout: ${command}`));
      }
    }, 30000);

    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject:  (e) => { clearTimeout(timer); reject(e); },
    });
  });
}

function handleMessage(raw) {
  let outer;
  try { outer = JSON.parse(raw); } catch { return; }
  console.log("RCV:", outer);
  if (outer.sender === "You") return;

  const inner = outer.message ?? outer;
  const cmdId = inner?.id ?? inner?.commandId;
  if (!cmdId || !pending.has(cmdId)) return;

  if (inner.result === undefined && inner.error === undefined && inner.command !== 'join') return;

  const { resolve, reject } = pending.get(cmdId);
  pending.delete(cmdId);

  if (inner.error) {
    reject(new Error(inner.error));
  } else {
    resolve(inner.result ?? inner);
  }
}

async function connectWebSocket() {
  return new Promise((resolve, reject) => {
    ws = new WebSocket(WS_URL);
    ws.onopen = () => {
      console.log("WebSocket connected. Joining channel...");
      const id = genId();
      ws.send(JSON.stringify({
        id, type: "join", channel: CHANNEL,
        message: { id, command: "join", params: { channel: CHANNEL, commandId: id } },
      }));
      setTimeout(resolve, 1500);
    };
    ws.onmessage = (e) => handleMessage(e.data.toString());
    ws.onerror = reject;
  });
}

// -- Figma Helpers --
function hexToRgb(hex) {
  if (!hex) return null;
  return {
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255,
  };
}

async function getParentId() {
  const res = await sendCmd("get_pages", {});
  return res?.currentPageId;
}
async function createFrame(parentId, name, x, y, w, h) {
  const res = await sendCmd("create_frame", { parentId, name, x, y, width: w, height: h });
  return res?.id ?? res?.nodeId ?? res?.data?.id;
}
async function createRect(parentId, name, x, y, w, h) {
  const res = await sendCmd("create_rectangle", { parentId, name, x, y, width: w, height: h });
  return res?.id ?? res?.nodeId ?? res?.data?.id;
}
async function createText(parentId, x, y, text, fontSize, hexColor) {
  let colorObj = { r: 0, g: 0, b: 0 };
  if (hexColor) colorObj = hexToRgb(hexColor);
  try {
    const res = await sendCmd("create_text", { parentId, x, y, text, fontSize, color: colorObj });
    return res?.id ?? res?.nodeId ?? res?.data?.id;
  } catch (e) {
    return null;
  }
}
async function setFillColor(nodeId, hexColor) {
  if (!hexColor) {
    await sendCmd("set_fill_color", { nodeId, color: { r: 1, g: 1, b: 1, a: 0 } });
  } else {
    const { r, g, b } = hexToRgb(hexColor);
    await sendCmd("set_fill_color", { nodeId, color: { r, g, b, a: 1 } });
  }
}
async function setCornerRadius(nodeId, radius) {
  if (radius > 0) await sendCmd("set_corner_radius", { nodeId, radius });
}

async function renderNode(node, parentId) {
  if (!node) return;
  
  const { type, name, rect, style, text, children } = node;
  let nodeId = null;
  
  if (type === "FRAME") {
    nodeId = await createFrame(parentId, name || "Frame", rect.x, rect.y, rect.w, rect.h);
    if (nodeId) {
      await setFillColor(nodeId, style.backgroundColor);
      if (style.borderRadius) await setCornerRadius(nodeId, style.borderRadius);
    }
  } else if (type === "IMAGE") {
    nodeId = await createRect(parentId, name || "Image", rect.x, rect.y, rect.w, rect.h);
    if (nodeId) {
      await setFillColor(nodeId, "#e5e7eb");
      if (style.borderRadius) await setCornerRadius(nodeId, style.borderRadius);
    }
  } else if (type === "TEXT") {
    nodeId = await createText(parentId, rect.x, rect.y, text, style.fontSize, style.color);
  }

  if (nodeId) {
    if (children && children.length > 0) {
      for (const child of children) {
        await renderNode(child, nodeId);
      }
    }
  }
  
  await new Promise(r => setTimeout(r, 60)); // slightly faster throttle
}

// -- Playwright Extractor --
async function extractDomForRoute(page, routePath) {
  console.log(`[${routePath}] Navigating...`);
  await page.goto(`${BASE_URL}${routePath}`);
  await page.waitForLoadState('networkidle');
  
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
  
  console.log(`[${routePath}] Scrolling...`);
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
          window.scrollTo(0, 0);
          resolve();
        }
      }, 50);
    });
  });

  await page.waitForTimeout(1000);
  
  console.log(`[${routePath}] Extracting DOM...`);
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
      if (style.display === 'none') return false;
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
            backgroundColor: '#e5e7eb',
            borderRadius: parseFloat(style.borderRadius) || 0
          }
        };
      }

      const children = [];
      for (const child of node.childNodes) {
        const serializedChild = serialize(child, rect);
        if (serializedChild) children.push(serializedChild);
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

  return domTree;
}

// -- Main Runner --
async function main() {
  console.log("Connecting to Figma...");
  await connectWebSocket();
  const pageId = await getParentId();
  console.log(`✅ Parent ID (Page): ${pageId}`);

  console.log("Launching Browser...");
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 1080 },
    deviceScaleFactor: 1
  });
  const page = await context.newPage();

  for (let i = 0; i < routes.length; i++) {
    const route = routes[i];
    console.log(`\n=== Processing [${i+1}/${routes.length}]: ${route.name} ===`);
    
    // 1. Extract DOM
    const domTree = await extractDomForRoute(page, route.path);
    
    // 2. Render to Figma
    console.log(`[${route.name}] Generating Figma Nodes...`);
    const xOffset = i * FRAME_OFFSET_X;
    const masterId = await createFrame(pageId, `Page_${route.name}`, xOffset, 0, domTree.rect.w, domTree.rect.h);
    await setFillColor(masterId, domTree.style.backgroundColor || "#ffffff");

    if (domTree.children) {
      for (const child of domTree.children) {
        await renderNode(child, masterId);
      }
    }
    console.log(`✅ [${route.name}] Render complete.`);
  }

  console.log("\n🎉 All 10 primary routes exported automatically!");
  await browser.close();
  ws.close();
  process.exit(0);
}

main().catch(e => { console.error("Fatal:", e); process.exit(1); });
