/**
 * ReshamRachna — Shop Module (Category-first → product page)
 */
import * as API from './api.js';
import { cart, wishlist } from './store.js';
import { $, showToast } from './utils.js';
import { addToCart, setProductsMap as setCartMap, renderCart } from './cart.js';
import { setProductsMap as setCheckoutMap } from './checkout.js';

/* ── State ── */
let _allProducts = [];
let _productsMap = {};
let _categories  = [];

/* ── Category metadata ── */
const CAT_TYPES = {
  sakhi:'Short Kurti', sundari:'Short Kurti',
  priya:'Coord Set', geet:'Coord Set', geet2:'Coord Set',
  fanna:'Pakistani Kurta Set', masakali:'Pakistani Kurta Set',
};

const CAT_COLORS = {
  sakhi:    ['#7B3F20','#C4A265'],
  priya:    ['#1a3a6e','#4a7abf'],
  sundari:  ['#2C4A3E','#7B9E87'],
  fanna:    ['#6e1a3a','#bf4a7a'],
  masakali: ['#3a1a6e','#7a4abf'],
  geet:     ['#1a6e3a','#4abf7a'],
  geet2:    ['#6e5a1a','#bfa04a'],
};

/* ── Hardcoded 7 collections in order ── */
const ALL_COLLECTIONS = [
  { id:'sakhi',    label:'Sakhi' },
  { id:'sundari',  label:'Sundari' },
  { id:'priya',    label:'Priya' },
  { id:'geet',     label:'Geet' },
  { id:'geet2',    label:'Geet 2.0' },
  { id:'fanna',    label:'Fanna' },
  { id:'masakali', label:'Masakali' },
];

/* ═══════════════════════════════════
   INIT
═══════════════════════════════════ */
export async function initShop() {
  await loadData();
  buildCategoryLanding();

  // Wire search inputs
  ['search-input','mob-search-input'].forEach(id => {
    document.getElementById(id)?.addEventListener('input', e => {
      const q = e.target.value.trim();
      if (q.length > 1) handleSearch(q);
    });
  });
}

/* ── Load all products + categories ── */
async function loadData() {
  try {
    const [catRes, prodRes] = await Promise.all([
      API.fetchCategories(),
      API.fetchProducts({ limit: 100, sort: 'createdAt', order: 'desc' }),
    ]);

    if (prodRes.success) _allProducts = prodRes.products || [];

    if (catRes.success && catRes.categories?.length) {
      _categories = catRes.categories;
    }

    // Add any product category not in DB categories
    const knownIds = new Set(_categories.map(c => c.id));
    _allProducts.forEach(p => {
      if (p.isActive !== false && !knownIds.has(p.category)) {
        const label = p.category === 'geet2' ? 'Geet 2.0'
          : p.category.charAt(0).toUpperCase() + p.category.slice(1);
        _categories.push({ id: p.category, label });
        knownIds.add(p.category);
      }
    });
  } catch(e) {
    console.error('Shop load error:', e);
  }

  _productsMap = {};
  _allProducts.forEach(p => { _productsMap[p._id] = p; });
  setCartMap(_productsMap);
  setCheckoutMap(_productsMap);
}

/* ═══════════════════════════════════
   BUILD CATEGORY GRID
═══════════════════════════════════ */
function buildCategoryLanding() {
  const grid = document.getElementById('cat-landing-grid');
  if (!grid) return;

  // Merge hardcoded list + any extra from DB products
  const known = new Set(ALL_COLLECTIONS.map(c => c.id));
  const extra = [...new Set(_allProducts.map(p => p.category))]
    .filter(id => !known.has(id))
    .map(id => ({ id, label: id.charAt(0).toUpperCase() + id.slice(1) }));
  const allCats = [...ALL_COLLECTIONS, ...extra];

  grid.innerHTML = allCats.map(c => {
    const prods    = _allProducts.filter(p => p.category === c.id && p.isActive !== false);
    const type     = CAT_TYPES[c.id] || '';
    const [c1, c2] = CAT_COLORS[c.id] || ['#B8862A','#D4A853'];
    const first    = prods[0];
    const hasProds = prods.length > 0;

    return `<div class="cat-l-card${hasProds ? '' : ' cat-l-soon'}"
      ${hasProds ? `onclick="window.__shop.openCategory('${c.id}')"` : ''}>
      <div class="cat-l-img" style="background:linear-gradient(160deg,${c1},${c2})">
        ${first ? `<img src="/api/products/${first._id}/thumbnail" alt="${c.label}"
          onerror="this.style.display='none'"
          style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block">` : ''}
      </div>
      <div class="cat-l-overlay">
        <div class="cat-l-name">${c.label}</div>
        ${type ? `<div class="cat-l-type">${type}</div>` : ''}
        ${!hasProds ? '<div class="cat-l-soon-tag">Coming Soon</div>' : ''}
      </div>
    </div>`;
  }).join('');
}

/* ═══════════════════════════════════
   OPEN CATEGORY → product page
═══════════════════════════════════ */
function openCategory(catId) {
  const prods = _allProducts.filter(p => p.category === catId && p.isActive !== false);

  if (!prods.length) {
    showToast('No products in this collection yet', '⚠️');
    return;
  }

  // Navigate to the dedicated product page
  window.location.href = `/product/${prods[0]._id}`;
}

/* ── Search ── */
function handleSearch(q) {
  const lower = q.toLowerCase();
  const match = _allProducts.find(p =>
    p.name.toLowerCase().includes(lower) ||
    p.category.toLowerCase().includes(lower)
  );
  if (match) window.location.href = `/product/${match._id}`;
}

/* ── Expose globally ── */
window.__shop = {
  openCategory,
  setCategory: (c) => openCategory(c),
  showToast:   (msg) => showToast(msg),
  addToCart:   (id) => addToCart(id),
};
