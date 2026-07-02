/**
 * UTE_SHOP Figma Design Creator v2
 * Run with: bun figma_export/create_figma_design.js
 */

const WS_URL = "ws://localhost:3055";
const CHANNEL = "b1w3rgs5";
const IMG_BASE = "http://localhost:8888";

// Layout constants
const FRAME_W = 1440;
const COL_GAP = 100;
const ROW_GAP = 120;
const SECTION_GAP = 180;
const LABEL_H = 60;
const COLS_PER_ROW = 4;

const PAGES = [
  // USER FRONTEND
  { section: "USER FRONTEND",  name: "Home",             file: "User_Home.png",                       h: 900  },
  { section: "USER FRONTEND",  name: "ProductList",      file: "User_ProductList.png",                h: 3249 },
  { section: "USER FRONTEND",  name: "Categories",       file: "User_Categories.png",                 h: 2188 },
  { section: "USER FRONTEND",  name: "BlogList",         file: "User_BlogList.png",                   h: 1520 },
  { section: "USER FRONTEND",  name: "Support",          file: "User_Support.png",                    h: 1691 },
  { section: "USER FRONTEND",  name: "Cart",             file: "User_Cart.png",                       h: 1993 },
  { section: "USER FRONTEND",  name: "Checkout",         file: "User_Checkout.png",                   h: 1428 },
  // AUTH
  { section: "AUTH",           name: "Login",            file: "Auth_Login.png",                      h: 914  },
  { section: "AUTH",           name: "Register",         file: "Auth_Register.png",                   h: 1156 },
  { section: "AUTH",           name: "ForgotPassword",   file: "Auth_ForgotPassword.png",             h: 900  },
  // PROFILE
  { section: "PROFILE",        name: "ProfileOverview",  file: "Profile_ProfileOverview.png",         h: 914  },
  { section: "PROFILE",        name: "UserOrders",       file: "Profile_UserOrders.png",              h: 914  },
  { section: "PROFILE",        name: "Addresses",        file: "Profile_Addresses.png",               h: 914  },
  { section: "PROFILE",        name: "Favorites",        file: "Profile_Favorites.png",               h: 914  },
  { section: "PROFILE",        name: "UserNotifications",file: "Profile_UserNotifications.png",       h: 914  },
  // ADMIN
  { section: "ADMIN",          name: "AdminDashboard",   file: "Admin_AdminDashboard.png",            h: 914  },
  { section: "ADMIN",          name: "AdminOrders",      file: "Admin_AdminOrders.png",               h: 914  },
  { section: "ADMIN",          name: "AdminProducts",    file: "Admin_AdminProducts.png",             h: 914  },
  { section: "ADMIN",          name: "AdminCategories",  file: "Admin_AdminCategories.png",           h: 914  },
  { section: "ADMIN",          name: "AdminCustomers",   file: "Admin_AdminCustomers.png",            h: 914  },
  { section: "ADMIN",          name: "AdminStaff",       file: "Admin_AdminStaff.png",                h: 914  },
  { section: "ADMIN",          name: "AdminReports",     file: "Admin_AdminReports.png",              h: 914  },
  { section: "ADMIN",          name: "AdminSettings",    file: "Admin_AdminSettings.png",             h: 914  },
  { section: "ADMIN",          name: "AdminBlogs",       file: "Admin_AdminBlogs.png",                h: 914  },
  { section: "ADMIN",          name: "AdminReviews",     file: "Admin_AdminReviews.png",              h: 914  },
  { section: "ADMIN",          name: "AdminMarketing",   file: "Admin_AdminMarketing.png",            h: 914  },
  { section: "ADMIN",          name: "AdminChat",        file: "Admin_AdminChat.png",                 h: 914  },
  { section: "ADMIN",          name: "AdminNotifications",file:"Admin_AdminNotifications.png",        h: 914  },
  { section: "ADMIN",          name: "AdminSupport",     file: "Admin_AdminSupport.png",              h: 914  },
  // WAREHOUSE
  { section: "WAREHOUSE",      name: "WarehouseDashboard",   file:"Warehouse_WarehouseDashboard.png",   h: 914  },
  { section: "WAREHOUSE",      name: "WarehouseStock",       file:"Warehouse_WarehouseStock.png",        h: 914  },
  { section: "WAREHOUSE",      name: "WarehouseImport",      file:"Warehouse_WarehouseImport.png",       h: 914  },
  { section: "WAREHOUSE",      name: "WarehouseRecipes",     file:"Warehouse_WarehouseRecipes.png",      h: 914  },
  { section: "WAREHOUSE",      name: "WarehouseTransactions",file:"Warehouse_WarehouseTransactions.png", h: 914  },
  // STORE
  { section: "STORE",          name: "StoreDashboard",   file: "Store_StoreDashboard.png",            h: 914  },
  { section: "STORE",          name: "StoreOrders",      file: "Store_StoreOrders.png",               h: 914  },
  { section: "STORE",          name: "StoreCreateOrder", file: "Store_StoreCreateOrder.png",          h: 914  },
];

const SECTION_COLORS = {
  "USER FRONTEND": "#c084fc",
  "AUTH":          "#818cf8",
  "PROFILE":       "#34d399",
  "ADMIN":         "#f97316",
  "WAREHOUSE":     "#06b6d4",
  "STORE":         "#f43f5e",
};

const SECTION_ICONS = {
  "USER FRONTEND": "🛍️",
  "AUTH":          "🔐",
  "PROFILE":       "👤",
  "ADMIN":         "🛠️",
  "WAREHOUSE":     "🏭",
  "STORE":         "🏪",
};

// ──────────────────────────────────────────────
// Layout calculation
// ──────────────────────────────────────────────
function calcLayout() {
  const items = [];
  const sections = [...new Set(PAGES.map(p => p.section))];
  let globalY = 0;

  for (const sec of sections) {
    const secPages = PAGES.filter(p => p.section === sec);
    const color = SECTION_COLORS[sec] || "#c084fc";
    const icon = SECTION_ICONS[sec] || "📄";
    const totalCols = COLS_PER_ROW;
    const bannerW = totalCols * (FRAME_W + COL_GAP);

    // Section banner
    items.push({ type: "rect",  x: 0, y: globalY, w: bannerW, h: LABEL_H, color });
    items.push({ type: "text",  x: 24, y: globalY + 16, text: `${icon}  ${sec}`, fs: 24, color: "#ffffff" });
    globalY += LABEL_H + 24;

    // Pages in rows
    let col = 0;
    let rowY = globalY;
    let rowMaxH = 0;

    for (const page of secPages) {
      const x = col * (FRAME_W + COL_GAP);
      items.push({
        type: "page",
        name: page.name,
        file: page.file,
        x, y: rowY,
        w: FRAME_W, h: page.h,
        section: sec,
      });
      items.push({ type: "text", x, y: rowY + page.h + 8, text: page.name, fs: 14, color: "#311b92" });

      rowMaxH = Math.max(rowMaxH, page.h);
      col++;

      if (col >= totalCols) {
        rowY += rowMaxH + ROW_GAP;
        rowMaxH = 0;
        col = 0;
      }
    }

    if (col > 0) globalY = rowY + rowMaxH + ROW_GAP;
    else globalY = rowY;
    globalY += SECTION_GAP;
  }

  return items;
}

// ──────────────────────────────────────────────
// WebSocket client
// ──────────────────────────────────────────────
const pending = new Map();

function genId() {
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function hexToRgb(hex) {
  return {
    r: parseInt(hex.slice(1, 3), 16) / 255,
    g: parseInt(hex.slice(3, 5), 16) / 255,
    b: parseInt(hex.slice(5, 7), 16) / 255,
  };
}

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

  // Ignore echo messages from ourselves
  if (outer.sender === "You") return;

  const inner = outer.message ?? outer;
  const cmdId = inner?.id ?? inner?.commandId;
  if (!cmdId || !pending.has(cmdId)) return;

  // Only process messages that contain a result or error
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
      // Join channel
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

// ──────────────────────────────────────────────
// Figma operations
// ──────────────────────────────────────────────
let parentId = null;

async function getParentId() {
  const res = await sendCmd("get_pages", {});
  return res?.currentPageId;
}

async function createFrame(name, x, y, w, h) {
  const res = await sendCmd("create_frame", { parentId, name, x, y, width: w, height: h });
  return res?.id ?? res?.nodeId ?? res?.data?.id;
}

async function setCornerRadius(nodeId, r) {
  await sendCmd("set_corner_radius", { nodeId, radius: r });
}

const fs = require("fs");

async function setImageFromFile(nodeId, fileName, scaleMode = "FILL") {
  const filePath = require("path").join(__dirname, fileName);
  if (!fs.existsSync(filePath)) {
    console.log(`    ⚠️ Image not found: ${fileName}`);
    return;
  }
  const buffer = fs.readFileSync(filePath);
  const base64 = buffer.toString("base64");
  await sendCmd("set_image_fill", { nodeId, imageSource: base64, sourceType: "base64", scaleMode });
}

async function createRect(name, x, y, w, h, hexColor) {
  const res = await sendCmd("create_rectangle", { parentId, name, x, y, width: w, height: h });
  const id = res?.id ?? res?.nodeId ?? res?.data?.id;
  if (id) {
    const { r, g, b } = hexToRgb(hexColor);
    await sendCmd("set_fill_color", { nodeId: id, color: { r, g, b, a: 1 } });
  }
  return id;
}

async function createLabel(text, x, y, fontSize, hexColor) {
  const { r, g, b } = hexToRgb(hexColor);
  try {
    await sendCmd("create_text", { parentId, x, y, text, fontSize, color: { r, g, b } });
  } catch (e) {
    // text creation errors are non-fatal
    console.log(`    ⚠️ Text skipped: ${e.message.slice(0, 60)}`);
  }
}

// ──────────────────────────────────────────────
// Main
// ──────────────────────────────────────────────
async function main() {
  console.log("🚀 UTE_SHOP Figma Design Creator v2");
  console.log(`   Channel: ${CHANNEL}`);
  console.log(`   Pages:   ${PAGES.length}\n`);

  await connect();
  console.log(`✅ Ready on channel ${CHANNEL}\n`);

  console.log("Fetching parentId (currentPageId)...");
  parentId = await getParentId();
  if (!parentId) {
    console.error("❌ Failed to get parentId. Aborting.");
    process.exit(1);
  }
  console.log(`✅ Parent ID: ${parentId}`);

  const layout = calcLayout();
  let done = 0, errors = 0;

  for (const item of layout) {
    try {
      if (item.type === "rect") {
        await createRect(`§ ${item.color}`, item.x, item.y, item.w, item.h, item.color);

      } else if (item.type === "text") {
        await createLabel(item.text, item.x, item.y, item.fs, item.color);

      } else if (item.type === "page") {
        process.stdout.write(`  [${done + 1}/${PAGES.length}] ${item.name}...`);

        // Create frame
        const frameId = await createFrame(item.name, item.x, item.y, item.w, item.h);
        if (!frameId) throw new Error("No frameId returned");

        // Round corners
        await setCornerRadius(frameId, 12);

        await setImageFromFile(frameId, "screenshots/" + item.file);

        process.stdout.write(` ✅\n`);
        done++;
      }
    } catch (e) {
      process.stdout.write(` ❌ ${e.message.slice(0, 80)}\n`);
      errors++;
    }

    // Throttle to avoid overwhelming Figma
    await Bun.sleep(400);
  }

  console.log(`\n🎉 Done! ${done}/${PAGES.length} frames created, ${errors} errors`);
  ws.close();
  process.exit(0);
}

main().catch(e => { console.error("Fatal:", e); process.exit(1); });
