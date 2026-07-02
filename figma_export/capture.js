// UTE_SHOP - Figma Export Screenshot Script
// Captures all pages at 1440x900 desktop viewport

const { chromium } = require('playwright');
const path = require('path');

const BASE_URL = 'http://localhost:5173';
const OUTPUT_DIR = path.join(__dirname, 'screenshots');

// All pages to capture
const PAGES = [
  // ===== USER FRONTEND =====
  { name: 'Home', url: '/', category: 'User' },
  { name: 'ProductList', url: '/products', category: 'User' },
  { name: 'Categories', url: '/categories', category: 'User' },
  { name: 'BlogList', url: '/blogs', category: 'User' },
  { name: 'Support', url: '/support', category: 'User' },
  { name: 'Login', url: '/login', category: 'Auth' },
  { name: 'Register', url: '/register', category: 'Auth' },
  { name: 'ForgotPassword', url: '/forgot-password', category: 'Auth' },
  { name: 'Cart', url: '/cart', category: 'User' },
  { name: 'Checkout', url: '/checkout', category: 'User' },
  { name: 'ProfileOverview', url: '/user/profile/overview', category: 'Profile' },
  { name: 'UserOrders', url: '/user/profile/orders', category: 'Profile' },
  { name: 'Addresses', url: '/user/profile/addresses', category: 'Profile' },
  { name: 'Favorites', url: '/user/profile/favorites', category: 'Profile' },
  { name: 'UserNotifications', url: '/user/profile/notifications', category: 'Profile' },
  // ===== ADMIN =====
  { name: 'AdminDashboard', url: '/admin/dashboard', category: 'Admin' },
  { name: 'AdminOrders', url: '/admin/orders', category: 'Admin' },
  { name: 'AdminProducts', url: '/admin/products', category: 'Admin' },
  { name: 'AdminCategories', url: '/admin/categories', category: 'Admin' },
  { name: 'AdminCustomers', url: '/admin/customers', category: 'Admin' },
  { name: 'AdminStaff', url: '/admin/staff', category: 'Admin' },
  { name: 'AdminReports', url: '/admin/reports', category: 'Admin' },
  { name: 'AdminSettings', url: '/admin/settings', category: 'Admin' },
  { name: 'AdminBlogs', url: '/admin/blogs', category: 'Admin' },
  { name: 'AdminReviews', url: '/admin/reviews', category: 'Admin' },
  { name: 'AdminMarketing', url: '/admin/marketing', category: 'Admin' },
  { name: 'AdminChat', url: '/admin/chat', category: 'Admin' },
  { name: 'AdminNotifications', url: '/admin/notifications', category: 'Admin' },
  { name: 'AdminSupport', url: '/admin/support', category: 'Admin' },
  // ===== WAREHOUSE =====
  { name: 'WarehouseDashboard', url: '/warehouse/dashboard', category: 'Warehouse' },
  { name: 'WarehouseStock', url: '/warehouse/stock', category: 'Warehouse' },
  { name: 'WarehouseImport', url: '/warehouse/import', category: 'Warehouse' },
  { name: 'WarehouseRecipes', url: '/warehouse/recipes', category: 'Warehouse' },
  { name: 'WarehouseTransactions', url: '/warehouse/transactions', category: 'Warehouse' },
  // ===== STORE =====
  { name: 'StoreDashboard', url: '/store/dashboard', category: 'Store' },
  { name: 'StoreOrders', url: '/store/orders', category: 'Store' },
  { name: 'StoreCreateOrder', url: '/store/orders/create', category: 'Store' },
];

async function captureAll() {
  console.log(`\n🎨 UTE_SHOP Figma Export — Capturing ${PAGES.length} pages\n`);
  
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
  });

  const results = [];

  for (const page of PAGES) {
    const p = await context.newPage();
    const fullUrl = `${BASE_URL}${page.url}`;
    const fileName = `${page.category}_${page.name}.png`;
    const filePath = path.join(OUTPUT_DIR, fileName);
    
    try {
      console.log(`📸 [${page.category}] ${page.name} → ${page.url}`);
      await p.goto(fullUrl, { waitUntil: 'networkidle', timeout: 15000 });
      await p.waitForTimeout(1500); // allow animations to settle
      
      await p.screenshot({
        path: filePath,
        fullPage: true,
        type: 'png',
      });
      
      results.push({ ...page, filePath, fileName, success: true });
      console.log(`   ✅ Saved: ${fileName}`);
    } catch (err) {
      console.error(`   ❌ Failed: ${err.message}`);
      results.push({ ...page, filePath, fileName, success: false, error: err.message });
    } finally {
      await p.close();
    }
  }

  await browser.close();

  // Write results manifest
  const fs = require('fs');
  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'manifest.json'),
    JSON.stringify(results, null, 2)
  );

  const ok = results.filter(r => r.success).length;
  const fail = results.filter(r => !r.success).length;
  console.log(`\n✨ Done! ${ok} captured, ${fail} failed.`);
  console.log(`📁 Output: ${OUTPUT_DIR}`);
  console.log(`📋 Manifest: ${OUTPUT_DIR}/manifest.json`);
  
  return results;
}

captureAll().catch(console.error);
