const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = process.env.PORT || 4000;
const PUBLIC = path.join(__dirname, 'public');
const DATA_FILE = path.join(__dirname, 'data.json');
const IS_VERCEL = Boolean(process.env.VERCEL);

const seed = {
  business: { name: 'My Small Business', category: 'Retail', location: 'India' },
  products: [
    { id: 1, name: 'Product A', category: 'General', price: 1200, costPrice: 700, stock: 18, minStock: 5 },
    { id: 2, name: 'Product B', category: 'General', price: 850, costPrice: 480, stock: 34, minStock: 8 },
    { id: 3, name: 'Product C', category: 'General', price: 1600, costPrice: 950, stock: 9, minStock: 3 },
    { id: 4, name: 'Product D', category: 'General', price: 1100, costPrice: 620, stock: 14, minStock: 4 },
    { id: 5, name: 'Product E', category: 'General', price: 700, costPrice: 390, stock: 27, minStock: 6 },
    { id: 6, name: 'Product F', category: 'General', price: 2200, costPrice: 1300, stock: 4, minStock: 2 }
  ],
  customers: [
    { id: 1, name: 'Priya Sharma', phone: '9876543210', totalPurchased: 8796, pendingAmount: 3798 },
    { id: 2, name: 'Rahul Sharma', phone: '9876501234', totalPurchased: 9096, pendingAmount: 9096 },
    { id: 3, name: 'Ananya Gupta', phone: '9898989898', totalPurchased: 2199, pendingAmount: 0 },
    { id: 4, name: 'Neha Singh', phone: '9811112233', totalPurchased: 2499, pendingAmount: 0 }
  ],
  sales: [
    { id: 1, productId: 1, customerId: 1, quantity: 2, sellingPrice: 2499, paymentStatus: 'Paid', dateDaysAgo: 6 },
    { id: 2, productId: 2, customerId: 2, quantity: 3, sellingPrice: 1699, paymentStatus: 'Pending', dateDaysAgo: 5 },
    { id: 3, productId: 4, customerId: 3, quantity: 1, sellingPrice: 2199, paymentStatus: 'Paid', dateDaysAgo: 4 },
    { id: 4, productId: 5, customerId: 1, quantity: 2, sellingPrice: 1899, paymentStatus: 'Pending', dateDaysAgo: 2 },
    { id: 5, productId: 1, customerId: 4, quantity: 1, sellingPrice: 2499, paymentStatus: 'Paid', dateDaysAgo: 1 },
    { id: 6, productId: 3, customerId: 2, quantity: 1, sellingPrice: 3999, paymentStatus: 'Pending', dateDaysAgo: 0 }
  ],
  expenses: [
    { id: 1, title: 'Shop Rent', category: 'Rent', amount: 3500, dateDaysAgo: 12 },
    { id: 2, title: 'Supplier Payment', category: 'Suppliers', amount: 4500, dateDaysAgo: 5 },
    { id: 3, title: 'Utilities', category: 'Utilities', amount: 1200, dateDaysAgo: 2 }
  ]
};

function load() {
  if (!fs.existsSync(DATA_FILE)) {
    if (!IS_VERCEL) fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2));
    return JSON.parse(JSON.stringify(seed));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
}
function save(db) {
  if (!IS_VERCEL) fs.writeFileSync(DATA_FILE, JSON.stringify(db, null, 2));
}
function idNext(arr) { return arr.length ? Math.max(...arr.map(x => x.id)) + 1 : 1; }
function dateAgo(days) { return new Date(Date.now() - days * 864e5).toISOString(); }
function normalize(db) {
  db.sales.forEach(s => { if (!s.date) s.date = dateAgo(s.dateDaysAgo || 0); });
  db.expenses.forEach(e => { if (!e.date) e.date = dateAgo(e.dateDaysAgo || 0); });
}
function money(n) { return Math.round((Number(n) || 0) * 100) / 100; }
function numberField(value, name, { min = 0, integer = false } = {}) {
  const n = Number(value);
  if (!Number.isFinite(n) || (integer && !Number.isInteger(n)) || n < min) {
    throw new Error(`${name} must be a valid ${integer ? 'whole ' : ''}number${min !== undefined ? ` >= ${min}` : ''}`);
  }
  return n;
}
function daysAgo(date) { return (Date.now() - new Date(date).getTime()) / 864e5; }
function within(date, days) { return daysAgo(date) <= days && daysAgo(date) >= 0; }
function sum(list, fn) { return list.reduce((a, x) => a + fn(x), 0); }

function periodReport(db, days) {
  normalize(db);
  const sales = db.sales.filter(s => within(s.date, days));
  const expenses = db.expenses.filter(e => within(e.date, days));
  const revenue = sum(sales, s => s.quantity * s.sellingPrice);
  const cogs = sum(sales, s => s.quantity * (db.products.find(p => p.id === s.productId)?.costPrice || 0));
  const expenseTotal = sum(expenses, e => e.amount);
  const units = sum(sales, s => s.quantity);
  const pending = sum(db.customers, c => c.pendingAmount);
  const profit = revenue - cogs - expenseTotal;
  const prevSales = db.sales.filter(s => daysAgo(s.date) > days && daysAgo(s.date) <= days * 2);
  const prevRevenue = sum(prevSales, s => s.quantity * s.sellingPrice);
  const growth = prevRevenue === 0 ? null : money(((revenue - prevRevenue) / prevRevenue) * 100);
  const productMap = {};
  sales.forEach(s => {
    const p = db.products.find(x => x.id === s.productId);
    const key = p?.id || 0;
    if (!productMap[key]) productMap[key] = { name: p?.name || 'Unknown', units: 0, revenue: 0 };
    productMap[key].units += s.quantity;
    productMap[key].revenue += s.quantity * s.sellingPrice;
  });
  const topProducts = Object.values(productMap).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  const expenseByCategory = {};
  expenses.forEach(e => { expenseByCategory[e.category] = (expenseByCategory[e.category] || 0) + e.amount; });
  return {
    days,
    revenue: money(revenue),
    expenses: money(expenseTotal),
    cogs: money(cogs),
    profit: money(profit),
    units,
    pendingPayments: money(pending),
    growth,
    topProducts,
    expenseByCategory,
    saleCount: sales.length
  };
}

function dashboard(db) {
  normalize(db);
  const today = new Date().toISOString().slice(0, 10);
  const todaySales = db.sales.filter(s => s.date.slice(0, 10) === today);
  const week = periodReport(db, 7);
  const month = periodReport(db, 30);
  const lowStock = db.products.filter(p => p.stock <= p.minStock);
  const topProducts = month.topProducts;
  return {
    todaySales: money(sum(todaySales, s => s.quantity * s.sellingPrice)),
    week,
    month,
    pendingPayments: money(sum(db.customers, c => c.pendingAmount)),
    lowStock,
    topProducts,
    totalCustomers: db.customers.length,
    totalProducts: db.products.length
  };
}

function recommendations(db) {
  normalize(db);
  const out = [];
  db.products.filter(p => p.stock <= p.minStock).sort((a, b) => a.stock - b.stock).forEach(p => {
    const units = sum(db.sales.filter(s => s.productId === p.id && within(s.date, 30)), s => s.quantity);
    out.push({ priority: p.stock <= Math.max(1, Math.floor(p.minStock / 2)) ? 'urgent' : 'important', type: 'restock', title: 'Restock', text: `${p.name} has ${p.stock} units left.${units ? ` It sold ${units} units in the last 30 days.` : ''}` });
  });
  db.customers.filter(c => c.pendingAmount > 0).sort((a, b) => b.pendingAmount - a.pendingAmount).slice(0, 5).forEach(c => {
    out.push({ priority: c.pendingAmount >= 3000 ? 'urgent' : 'important', type: 'payment', title: 'Payment follow-up', text: `₹${Math.round(c.pendingAmount).toLocaleString('en-IN')} is pending from ${c.name}.` });
  });
  db.products.forEach(p => {
    const units = sum(db.sales.filter(s => s.productId === p.id && within(s.date, 30)), s => s.quantity);
    if (p.stock >= 10 && units <= 2) out.push({ priority: 'watch', type: 'stock', title: 'Slow-moving stock', text: `${p.name} has ${p.stock} units in stock but only ${units} sold in 30 days.` });
  });
  const last7 = sum(db.expenses.filter(e => within(e.date, 7)), e => e.amount);
  const prev7 = sum(db.expenses.filter(e => daysAgo(e.date) > 7 && daysAgo(e.date) <= 14), e => e.amount);
  if (prev7 > 0 && last7 > prev7 * 1.15) out.push({ priority: 'watch', type: 'expense', title: 'Expense watch', text: `Expenses are up ${Math.round((last7 / prev7 - 1) * 100)}% versus the previous 7 days.` });
  const month = periodReport(db, 30);
  const week = periodReport(db, 7);
  if (month.growth !== null && month.growth >= 10) out.push({ priority: 'good', type: 'growth', title: 'Sales momentum', text: `Sales are up ${month.growth}% versus the previous 30-day period.` });
  if (week.revenue > 0 && week.profit > 0) out.push({ priority: 'good', type: 'profit', title: 'Positive week', text: `This week generated ₹${Math.round(week.profit).toLocaleString('en-IN')} estimated operating profit.` });
  return out.slice(0, 12);
}

function json(res, status, data) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Cache-Control': 'no-store'
  });
  res.end(JSON.stringify(data));
}
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => b += c);
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch (e) { reject(e); } });
  });
}
function sendFile(res, file) {
  const ext = path.extname(file);
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' };
  res.writeHead(200, { 'Content-Type': types[ext] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}
function routeId(pathname, base) {
  const m = pathname.match(new RegExp(`^${base}/(\\d+)$`));
  return m ? Number(m[1]) : null;
}

const database = load();

const server = http.createServer(async (req, res) => {
  const u = url.parse(req.url, true);
  if (req.method === 'OPTIONS') {
    res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS' });
    return res.end();
  }
  const db = database;
  normalize(db);
  save(db);

  try {
    if (u.pathname === '/api/health') return json(res, 200, { ok: true });
    if (u.pathname === '/api/dashboard') return json(res, 200, dashboard(db));
    if (u.pathname === '/api/recommendations') return json(res, 200, recommendations(db));
    if (u.pathname === '/api/insights') return json(res, 200, { items: recommendations(db), week: periodReport(db, 7), month: periodReport(db, 30) });
    if (u.pathname === '/api/reports') {
      const period = u.query.period === 'week' ? 7 : 30;
      return json(res, 200, { period, report: periodReport(db, period) });
    }

    if (u.pathname === '/api/business' && req.method === 'GET') return json(res, 200, db.business);
    if (u.pathname === '/api/business' && req.method === 'PUT') {
      const b = await parseBody(req);
      if (!b.name || !b.category) return json(res, 400, { error: 'Business name and type are required' });
      db.business = { ...db.business, name: String(b.name), category: String(b.category), location: String(b.location || '') };
      save(db);
      return json(res, 200, db.business);
    }

    if (u.pathname === '/api/products' && req.method === 'GET') return json(res, 200, db.products);
    if (u.pathname === '/api/products' && req.method === 'POST') {
      const b = await parseBody(req);
      if (!String(b.name || '').trim()) return json(res, 400, { error: 'Name is required' });
      let price, costPrice, stock, minStock;
      try {
        price = numberField(b.price, 'Price');
        costPrice = numberField(b.costPrice, 'Cost');
        stock = numberField(b.stock, 'Stock');
        minStock = numberField(b.minStock ?? 5, 'Minimum level', { min: 1, integer: true });
      } catch (e) { return json(res, 400, { error: e.message }); }
      const p = { id: idNext(db.products), name: String(b.name).trim(), category: String(b.category || 'Other'), price, costPrice, stock, minStock };
      db.products.push(p); save(db); return json(res, 201, p);
    }
    const productId = routeId(u.pathname, '/api/products');
    if (productId && req.method === 'PUT') {
      const p = db.products.find(x => x.id === productId); if (!p) return json(res, 404, { error: 'Item not found' });
      const b = await parseBody(req);
      if (b.name !== undefined && !String(b.name).trim()) return json(res, 400, { error: 'Name is required' });
      try {
        const next = {
          name: b.name !== undefined ? String(b.name).trim() : p.name,
          category: b.category !== undefined ? String(b.category) : p.category,
          price: b.price !== undefined ? numberField(b.price, 'Price') : p.price,
          costPrice: b.costPrice !== undefined ? numberField(b.costPrice, 'Cost') : p.costPrice,
          stock: b.stock !== undefined ? numberField(b.stock, 'Stock') : p.stock,
          minStock: b.minStock !== undefined ? numberField(b.minStock, 'Minimum level', { min: 1, integer: true }) : p.minStock
        };
        Object.assign(p, next);
      } catch (e) { return json(res, 400, { error: e.message }); }
      save(db); return json(res, 200, p);
    }
    if (productId && req.method === 'DELETE') {
      if (db.sales.some(s => s.productId === productId)) return json(res, 409, { error: 'This item has sales history. Edit it instead of deleting it.' });
      db.products = db.products.filter(p => p.id !== productId); save(db); return json(res, 200, { ok: true });
    }

    if (u.pathname === '/api/customers' && req.method === 'GET') return json(res, 200, [...db.customers].sort((a, b) => b.pendingAmount - a.pendingAmount));
    if (u.pathname === '/api/customers' && req.method === 'POST') {
      const b = await parseBody(req); if (!String(b.name || '').trim()) return json(res, 400, { error: 'Name is required' });
      const c = { id: idNext(db.customers), name: String(b.name).trim(), phone: String(b.phone || ''), totalPurchased: 0, pendingAmount: 0 };
      db.customers.push(c); save(db); return json(res, 201, c);
    }
    const customerId = routeId(u.pathname, '/api/customers');
    const settleMatch = u.pathname.match(/^\/api\/customers\/(\d+)\/settle$/);
    if (settleMatch && req.method === 'POST') {
      const id = Number(settleMatch[1]);
      const c = db.customers.find(x => x.id === id); if (!c) return json(res, 404, { error: 'Customer not found' });
      db.sales.filter(s => s.customerId === id && s.paymentStatus === 'Pending').forEach(s => { s.paymentStatus = 'Paid'; });
      c.pendingAmount = 0; save(db); return json(res, 200, { ok: true, customer: c });
    }
    if (customerId && req.method === 'PUT') {
      const c = db.customers.find(x => x.id === customerId); if (!c) return json(res, 404, { error: 'Customer not found' });
      const b = await parseBody(req);
      if (b.name !== undefined && !String(b.name).trim()) return json(res, 400, { error: 'Name is required' });
      Object.assign(c, { name: b.name !== undefined ? String(b.name).trim() : c.name, phone: b.phone !== undefined ? String(b.phone).trim() : c.phone });
      save(db); return json(res, 200, c);
    }
    if (customerId && req.method === 'DELETE') {
      if (db.sales.some(s => s.customerId === customerId)) return json(res, 409, { error: 'This customer has sales history. Keep the record for reporting.' });
      db.customers = db.customers.filter(c => c.id !== customerId); save(db); return json(res, 200, { ok: true });
    }

    if (u.pathname === '/api/expenses' && req.method === 'GET') return json(res, 200, [...db.expenses].sort((a, b) => new Date(b.date) - new Date(a.date)));
    if (u.pathname === '/api/expenses' && req.method === 'POST') {
      const b = await parseBody(req);
      if (!String(b.title || '').trim()) return json(res, 400, { error: 'Title is required' });
      let amount;
      try { amount = numberField(b.amount, 'Amount'); } catch (e) { return json(res, 400, { error: e.message }); }
      if (b.date && Number.isNaN(new Date(b.date).getTime())) return json(res, 400, { error: 'Invalid date' });
      const e = { id: idNext(db.expenses), title: String(b.title).trim(), category: String(b.category || 'Other'), amount, date: b.date || new Date().toISOString() };
      db.expenses.push(e); save(db); return json(res, 201, e);
    }
    const expenseId = routeId(u.pathname, '/api/expenses');
    if (expenseId && req.method === 'DELETE') { db.expenses = db.expenses.filter(e => e.id !== expenseId); save(db); return json(res, 200, { ok: true }); }

    if (u.pathname === '/api/sales' && req.method === 'GET') {
      return json(res, 200, [...db.sales].sort((a, b) => new Date(b.date) - new Date(a.date)).map(s => ({
        ...s,
        product_name: db.products.find(p => p.id === s.productId)?.name || 'Unknown',
        customer_name: db.customers.find(c => c.id === s.customerId)?.name || 'Walk-in',
        totalAmount: s.quantity * s.sellingPrice,
        costAmount: s.quantity * (db.products.find(p => p.id === s.productId)?.costPrice || 0)
      })));
    }
    if (u.pathname === '/api/sales' && req.method === 'POST') {
      const b = await parseBody(req);
      const productIdValue = Number(b.productId);
      const p = db.products.find(p => p.id === productIdValue);
      if (!p) return json(res, 404, { error: 'Product / service not found' });
      let qty, price;
      try {
        qty = numberField(b.quantity, 'Quantity', { min: 1, integer: true });
        price = numberField(b.sellingPrice, 'Selling price');
      } catch (e) { return json(res, 400, { error: e.message }); }
      if (qty > p.stock) return json(res, 400, { error: `Only ${p.stock} units / capacity available` });
      const customerId = b.customerId ? Number(b.customerId) : null;
      if (customerId !== null && !Number.isInteger(customerId)) return json(res, 400, { error: 'Invalid customer' });
      if (customerId !== null && !db.customers.some(c => c.id === customerId)) return json(res, 404, { error: 'Customer not found' });
      const paymentStatus = b.paymentStatus || 'Paid';
      if (!['Paid', 'Pending'].includes(paymentStatus)) return json(res, 400, { error: 'Payment status must be Paid or Pending' });
      if (b.date && Number.isNaN(new Date(b.date).getTime())) return json(res, 400, { error: 'Invalid date' });
      const sale = { id: idNext(db.sales), productId: p.id, customerId, quantity: qty, sellingPrice: price, paymentStatus, date: b.date || new Date().toISOString() };
      db.sales.push(sale); p.stock -= qty;
      if (sale.customerId) {
        const c = db.customers.find(c => c.id === sale.customerId);
        if (c) { c.totalPurchased += qty * price; if (sale.paymentStatus === 'Pending') c.pendingAmount += qty * price; }
      }
      save(db); return json(res, 201, { ok: true, sale });
    }
    const saleId = routeId(u.pathname, '/api/sales');
    if (saleId && req.method === 'PUT') {
      const s = db.sales.find(x => x.id === saleId); if (!s) return json(res, 404, { error: 'Sale not found' });
      const b = await parseBody(req);
      if (b.paymentStatus !== undefined && !['Paid', 'Pending'].includes(b.paymentStatus)) {
        return json(res, 400, { error: 'Payment status must be Paid or Pending' });
      }
      if (b.paymentStatus && b.paymentStatus !== s.paymentStatus) {
        const c = s.customerId ? db.customers.find(c => c.id === s.customerId) : null;
        const amount = s.quantity * s.sellingPrice;
        if (c) {
          if (s.paymentStatus === 'Pending' && b.paymentStatus === 'Paid') c.pendingAmount = Math.max(0, c.pendingAmount - amount);
          if (s.paymentStatus === 'Paid' && b.paymentStatus === 'Pending') c.pendingAmount += amount;
        }
        s.paymentStatus = b.paymentStatus;
      }
      save(db); return json(res, 200, s);
    }
    if (saleId && req.method === 'DELETE') {
      const idx = db.sales.findIndex(s => s.id === saleId); if (idx < 0) return json(res, 404, { error: 'Sale not found' });
      const s = db.sales[idx];
      const p = db.products.find(p => p.id === s.productId); if (p) p.stock += s.quantity;
      const c = s.customerId ? db.customers.find(c => c.id === s.customerId) : null;
      if (c) { c.totalPurchased = Math.max(0, c.totalPurchased - s.quantity * s.sellingPrice); if (s.paymentStatus === 'Pending') c.pendingAmount = Math.max(0, c.pendingAmount - s.quantity * s.sellingPrice); }
      db.sales.splice(idx, 1); save(db); return json(res, 200, { ok: true });
    }

    if (req.method === 'GET') {
      const clean = path.normalize(u.pathname === '/' ? '/index.html' : u.pathname).replace(/^\.\.[/\\]/, '');
      const file = path.join(PUBLIC, clean);
      if (file.startsWith(PUBLIC) && fs.existsSync(file) && fs.statSync(file).isFile()) return sendFile(res, file);
    }
    return json(res, 404, { error: 'Not found' });
  } catch (e) {
    console.error(e);
    return json(res, 500, { error: 'Server error', detail: e.message });
  }
});

if (require.main === module) {
  server.listen(PORT, () => console.log(`Smart Business running at http://localhost:${PORT}`));
}

module.exports = (req, res) => server.emit('request', req, res);
