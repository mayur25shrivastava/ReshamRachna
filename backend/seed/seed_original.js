/**
 * ReshamRachna — Database Seeder
 * Run: npm run seed
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const sharp    = require('sharp');
const Product  = require('../models/Product');
const User     = require('../models/User');
const Category = require('../models/Category');

/* ── Products ── */
const SEED_PRODUCTS = [
  // SAKHI — Sarees
  { name:'Banarasi Pure Silk Saree',       category:'sakhi',    price:5499,  oldPrice:8999,  badge:'sale',       emoji:'🥻', bg:'#2e0d14', accent:'#d4a853', fabric:'Pure Banarasi Silk', occasion:'Wedding',  color:'Red & Gold',      sizes:['Free Size'] },
  { name:'Chanderi Cotton Silk Saree',     category:'sakhi',    price:2899,  oldPrice:null,  badge:'new',        emoji:'🥻', bg:'#0a1f2e', accent:'#52c48a', fabric:'Chanderi Cotton Silk',occasion:'Casual',   color:'Mint Green',      sizes:['Free Size'] },
  { name:'Kanjivaram Silk Saree',          category:'sakhi',    price:9999,  oldPrice:14999, badge:'bestseller', emoji:'🥻', bg:'#1a0a2e', accent:'#e88fa3', fabric:'Pure Kanjivaram Silk',occasion:'Festival', color:'Magenta & Gold',  sizes:['Free Size'] },

  // PRIYA — Salwar Suits
  { name:'Georgette Anarkali Suit',        category:'priya',    price:3299,  oldPrice:4999,  badge:'sale',       emoji:'👗', bg:'#1a0a2e', accent:'#d4a853', fabric:'Georgette',          occasion:'Festival', color:'Magenta & Gold',  sizes:['S','M','L','XL','XXL'] },
  { name:'Cotton Palazzo Set',             category:'priya',    price:2199,  oldPrice:null,  badge:'new',        emoji:'👗', bg:'#0a1a2e', accent:'#4aada8', fabric:'Cotton',             occasion:'Office',   color:'Navy Blue',       sizes:['S','M','L','XL'] },
  { name:'Silk Straight Suit with Dupatta',category:'priya',    price:4499,  oldPrice:6500,  badge:'sale',       emoji:'👗', bg:'#0a2410', accent:'#52c48a', fabric:'Pure Silk',          occasion:'Wedding',  color:'Bottle Green',    sizes:['S','M','L','XL','XXL'] },

  // SUNDARI — Lehengas
  { name:'Heavy Bridal Lehenga Choli',     category:'sundari',  price:18999, oldPrice:28000, badge:'bestseller', emoji:'👘', bg:'#2e0a1a', accent:'#e88fa3', fabric:'Heavy Silk & Net',   occasion:'Bridal',   color:'Maroon & Gold',   sizes:['S','M','L','XL'] },
  { name:'Party Wear Lehenga',             category:'sundari',  price:6999,  oldPrice:10500, badge:'sale',       emoji:'👘', bg:'#2e1a0a', accent:'#d4a853', fabric:'Net & Georgette',    occasion:'Party',    color:'Peach & Silver',  sizes:['S','M','L','XL'] },
  { name:'Navratri Chaniya Choli',         category:'sundari',  price:3999,  oldPrice:null,  badge:'new',        emoji:'👘', bg:'#1f0a2e', accent:'#b07af0', fabric:'Rayon & Cotton',     occasion:'Festival', color:'Multicolor',      sizes:['S','M','L','XL','XXL'] },

  // FANNA — Dupattas
  { name:'Phulkari Embroidered Dupatta',   category:'fanna',    price:1499,  oldPrice:null,  badge:'new',        emoji:'🧣', bg:'#0a2e1a', accent:'#52c48a', fabric:'Pure Cotton',        occasion:'Any',      color:'Yellow & Red',    sizes:['Free Size'] },
  { name:'Zari Silk Dupatta',              category:'fanna',    price:2199,  oldPrice:2999,  badge:'sale',       emoji:'🧣', bg:'#2e2a0a', accent:'#e8cc9a', fabric:'Pure Silk',          occasion:'Wedding',  color:'Golden Yellow',   sizes:['Free Size'] },

  // MASAKALI — Kurtis
  { name:'Lucknowi Chikankari Kurti',      category:'masakali', price:1999,  oldPrice:2799,  badge:'sale',       emoji:'🧕', bg:'#0a1a2e', accent:'#4aada8', fabric:'Cotton',             occasion:'Casual',   color:'White & Pastels', sizes:['S','M','L','XL','XXL'] },
  { name:'Rayon Printed Kurti Set',        category:'masakali', price:1699,  oldPrice:null,  badge:'new',        emoji:'🧕', bg:'#1a0a2e', accent:'#d4a853', fabric:'Rayon',              occasion:'Office',   color:'Rust Orange',     sizes:['S','M','L','XL','XXL'] },
  { name:'Bandhani Kurti with Palazzo',    category:'masakali', price:2499,  oldPrice:3299,  badge:'bestseller', emoji:'🧕', bg:'#2e0a0a', accent:'#e88fa3', fabric:'Bandhani Cotton',    occasion:'Festival', color:'Pink & Blue',     sizes:['S','M','L','XL'] },

  // GEET — Accessories / Bags
  { name:'Embroidered Potli Bag',          category:'geet',     price:1299,  oldPrice:1899,  badge:'sale',       emoji:'👜', bg:'#2e0a2e', accent:'#e88fa3', fabric:'Velvet',             occasion:'Party',    color:'Purple & Gold',   sizes:[] },
  { name:'Zardozi Work Clutch',            category:'geet',     price:1599,  oldPrice:null,  badge:'new',        emoji:'👛', bg:'#0a2e2e', accent:'#4aada8', fabric:'Silk',               occasion:'Wedding',  color:'Teal & Silver',   sizes:[] },

  // GEET 2.0 — Premium
  { name:'Pure Tussar Silk Saree',         category:'geet2',    price:10999, oldPrice:15999, badge:'bestseller', emoji:'✨', bg:'#1a1a0a', accent:'#ffd700', fabric:'Pure Tussar Silk',   occasion:'Special',  color:'Ivory & Gold',    sizes:['Free Size'] },
  { name:'Organza Embroidered Lehenga',    category:'geet2',    price:22999, oldPrice:null,  badge:'hot',        emoji:'✨', bg:'#0a0a2e', accent:'#d4a853', fabric:'Pure Organza Silk',  occasion:'Wedding',  color:'Midnight Blue',   sizes:['S','M','L','XL'] },
];

const DESCRIPTIONS = {
  sakhi:    'Handwoven on traditional looms by master weavers of Varanasi and Kanchipuram. Each saree tells a story of heritage and artistry — drape yourself in India\'s most treasured textile tradition.',
  priya:    'Crafted for the modern Indian woman who carries tradition with confidence. Comfortable enough for long celebrations, elegant enough for every occasion — from office hours to festival evenings.',
  sundari:  'Exquisite bridal and occasion wear, handcrafted with premium fabrics and intricate zari-embroidery. Each lehenga is a work of art that makes every moment unforgettable.',
  fanna:    'Our premium dupatta collection features hand-embroidered pieces in pure silk, chiffon and georgette. The perfect finishing touch for any ethnic ensemble.',
  masakali: 'Everyday elegance redefined. Comfortable fabrics, thoughtful cuts and timeless designs that carry you effortlessly from morning meetings to evening festivities.',
  geet:     'Handcrafted ethnic accessories that complete your look. From intricate potli bags to embroidered clutches — every piece is made to be cherished.',
  geet2:    'Our most exclusive collection. Limited pieces, extraordinary craftsmanship, premium fabrics — made for women who believe that every detail matters.',
};

/* ── Generate product image ── */
async function makeImage(p, size) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <defs>
      <radialGradient id="g" cx="50%" cy="40%" r="65%">
        <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.3"/>
        <stop offset="100%" stop-color="${p.bg}" stop-opacity="1"/>
      </radialGradient>
      <radialGradient id="g2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${p.accent}" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="transparent" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${size}" height="${size}" fill="${p.bg}"/>
    <rect width="${size}" height="${size}" fill="url(#g)"/>
    <rect width="${size}" height="${size}" fill="url(#g2)"/>
    <!-- decorative border -->
    <rect x="12" y="12" width="${size-24}" height="${size-24}"
      fill="none" stroke="${p.accent}" stroke-opacity="0.2" stroke-width="1"/>
    <!-- main emoji -->
    <text x="50%" y="44%" text-anchor="middle" dominant-baseline="middle"
      font-size="${Math.round(size * 0.44)}">${p.emoji}</text>
    <!-- product name -->
    <text x="50%" y="76%" text-anchor="middle" dominant-baseline="middle"
      font-family="Georgia,serif" font-size="${Math.round(size * 0.045)}"
      fill="${p.accent}" opacity="0.9" font-style="italic">
      ${p.name.split(' ').slice(0,3).join(' ')}
    </text>
    <!-- fabric tag -->
    <text x="50%" y="86%" text-anchor="middle" dominant-baseline="middle"
      font-family="Georgia,serif" font-size="${Math.round(size * 0.032)}"
      fill="${p.accent}" opacity="0.55">
      ${p.fabric}
    </text>
    <!-- corner accents -->
    <line x1="12" y1="12" x2="40" y2="12" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="1.5"/>
    <line x1="12" y1="12" x2="12" y2="40" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="1.5"/>
    <line x1="${size-12}" y1="${size-12}" x2="${size-40}" y2="${size-12}" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="1.5"/>
    <line x1="${size-12}" y1="${size-12}" x2="${size-12}" y2="${size-40}" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="1.5"/>
  </svg>`;

  return sharp(Buffer.from(svg)).resize(size, size).jpeg({ quality: 90 }).toBuffer();
}

/* ── Default categories ── */
const DEFAULT_CATS = [
  { id:'sakhi',    label:'Sakhi',    emoji:'🥻', subtitle:'Sarees · Silk · Handwoven',       order:0 },
  { id:'priya',    label:'Priya',    emoji:'👗', subtitle:'Suits · Anarkali · Palazzo',       order:1 },
  { id:'sundari',  label:'Sundari',  emoji:'👘', subtitle:'Lehengas · Bridal · Party',        order:2 },
  { id:'fanna',    label:'Fanna',    emoji:'🧣', subtitle:'Dupattas · Silk · Embroidered',    order:3 },
  { id:'masakali', label:'Masakali', emoji:'🧕', subtitle:'Kurtis · Casual · Festive',        order:4 },
  { id:'geet',     label:'Geet',     emoji:'👜', subtitle:'Accessories · Bags · Clutches',    order:5 },
  { id:'geet2',    label:'Geet 2.0', emoji:'✨', subtitle:'Premium · Limited Edition',         order:6 },
];

/* ── Seed ── */
async function seed() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('✅  Connected to MongoDB\n');

    // Admin
    const adminExists = await User.findOne({ email:'admin@luxe.com' });
    if (!adminExists) {
      await User.create({ name:'Admin', email:'admin@luxe.com', password:'admin123', role:'admin' });
      console.log('👤  Admin created: admin@luxe.com / admin123');
    } else {
      console.log('👤  Admin already exists');
    }

    // Categories
    const catCount = await Category.countDocuments();
    if (catCount === 0) {
      await Category.insertMany(DEFAULT_CATS);
      console.log(`📂  ${DEFAULT_CATS.length} categories created`);
    } else {
      console.log(`📂  Categories already exist (${catCount})`);
    }

    // Products
    const prodCount = await Product.countDocuments();
    if (prodCount > 0) {
      console.log(`📦  ${prodCount} products already exist — skipping`);
    } else {
      console.log(`\n📦  Creating ${SEED_PRODUCTS.length} products…\n`);
      for (const p of SEED_PRODUCTS) {
        const desc     = DESCRIPTIONS[p.category];
        const imgBuf   = await makeImage(p, 800);
        const thumbBuf = await makeImage(p, 480);
        await Product.create({
          name: p.name, brand: 'ReshamRachna', description: desc,
          fabric: p.fabric, occasion: p.occasion, color: p.color,
          category: p.category, price: p.price, oldPrice: p.oldPrice || null,
          badge: p.badge || null, stock: 20, sizes: p.sizes || [],
          images:    [{ data: imgBuf,   contentType:'image/jpeg', isPrimary:true }],
          thumbnail: { data: thumbBuf, contentType:'image/jpeg' },
        });
        console.log(`  ✦ ${p.name} [${p.category}] ₹${p.price}`);
      }
      console.log(`\n✅  ${SEED_PRODUCTS.length} products created!`);
    }

    console.log('\n🚀  npm run dev → http://localhost:3000');
    console.log('🔐  Admin: /admin → admin@luxe.com / admin123\n');
  } catch (err) {
    console.error('❌  Seed error:', err.message);
  } finally {
    process.exit(0);
  }
}

seed();
