const fs = require('fs');

const WS_URL = "ws://localhost:3055";
const CHANNEL = "b1w3rgs5";

function genId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

const pending = new Map();
let ws;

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
        reject(new Error(`Timeout (30s): ${command}`));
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

async function connect() {
  return new Promise((resolve, reject) => {
    ws = new WebSocket(WS_URL);
    ws.onopen = () => {
      console.log("✅ WebSocket connected");
      const id = genId();
      ws.send(JSON.stringify({
        id, type: "join", channel: CHANNEL,
        message: { id, command: "join", params: { channel: CHANNEL, commandId: id } },
      }));
      setTimeout(resolve, 1500);
    };
    ws.onmessage = (e) => handleMessage(typeof e.data === "string" ? e.data : e.data.toString());
    ws.onerror = reject;
    ws.onclose = () => console.log("WebSocket closed");
  });
}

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
  if (hexColor) {
    colorObj = hexToRgb(hexColor);
  }
  try {
    const res = await sendCmd("create_text", { parentId, x, y, text, fontSize, color: colorObj });
    return res?.id ?? res?.nodeId ?? res?.data?.id;
  } catch (e) {
    console.log(`    ⚠️ Text skipped: ${text.slice(0, 20)} - ${e.message.slice(0, 60)}`);
    return null;
  }
}

async function setFillColor(nodeId, hexColor) {
  if (!hexColor) {
    // transparent
    await sendCmd("set_fill_color", { nodeId, color: { r: 1, g: 1, b: 1, a: 0 } });
  } else {
    const { r, g, b } = hexToRgb(hexColor);
    await sendCmd("set_fill_color", { nodeId, color: { r, g, b, a: 1 } });
  }
}

async function setCornerRadius(nodeId, radius) {
  if (radius > 0) {
    await sendCmd("set_corner_radius", { nodeId, radius });
  }
}

// ──────────────────────────────────────────────

let createdNodes = 0;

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
    // for now we render a rectangle with a gray placeholder background
    nodeId = await createRect(parentId, name || "Image", rect.x, rect.y, rect.w, rect.h);
    if (nodeId) {
      await setFillColor(nodeId, "#e5e7eb");
      if (style.borderRadius) await setCornerRadius(nodeId, style.borderRadius);
    }
  } else if (type === "TEXT") {
    nodeId = await createText(parentId, rect.x, rect.y, text, style.fontSize, style.color);
  }

  if (nodeId) {
    createdNodes++;
    process.stdout.write(`\rNodes created: ${createdNodes}`);
    
    if (children && children.length > 0) {
      for (const child of children) {
        await renderNode(child, nodeId);
      }
    }
  }
  
  // Throttle
  await new Promise(r => setTimeout(r, 100));
}

async function main() {
  console.log("Loading home_dom.json...");
  const domTree = JSON.parse(fs.readFileSync(require("path").join(__dirname, "home_dom.json")));

  await connect();
  console.log(`✅ Ready on channel ${CHANNEL}\n`);

  const pageId = await getParentId();
  console.log(`✅ Parent ID (Page): ${pageId}`);

  // Create a master frame for the entire web page to hold everything
  const masterId = await createFrame(pageId, "Home_Editable", 0, 0, domTree.rect.w, domTree.rect.h);
  await setFillColor(masterId, domTree.style.backgroundColor || "#ffffff");

  console.log(`✅ Master Frame created. Rendering DOM Tree...`);
  
  if (domTree.children) {
    for (const child of domTree.children) {
      await renderNode(child, masterId);
    }
  }

  console.log(`\n🎉 Done! ${createdNodes} nodes generated successfully.`);
  ws.close();
  process.exit(0);
}

main().catch(e => { console.error("Fatal:", e); process.exit(1); });
