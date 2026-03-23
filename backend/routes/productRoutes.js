const express  = require('express');
const router   = express.Router();
const sharp    = require('sharp');
const Product  = require('../models/Product');
const upload   = require('../middleware/upload');
const { protect, adminOnly } = require('../middleware/auth');
const { THUMBNAIL_WIDTH } = require('../config/constants');

// Strip binary before sending JSON
const toSafe = (p) => {
  const obj = p.toObject({ virtuals: true });
  // Count images BEFORE deleting (so slider knows how many slides)
  obj.imageCount = Array.isArray(obj.images) ? obj.images.length : 0;
  delete obj.images;
  delete obj.thumbnail;
  return obj;
};

// ── GET /api/products ─────────────────────────────────────────────────
router.get('/', async (req, res, next) => {
  try {
    const {
      category, badge, search,
      sort = 'createdAt', order = 'desc',
      page = 1, limit = 20,
      minPrice, maxPrice,
    } = req.query;

    const filter = { isActive: true };
    if (category && category !== 'all') filter.category = category;
    if (badge    && badge    !== 'all') filter.badge    = badge;
    if (minPrice || maxPrice) {
      filter.price = {};
      if (minPrice) filter.price.$gte = Number(minPrice);
      if (maxPrice) filter.price.$lte = Number(maxPrice);
    }
    if (search) {
      filter.$or = [
        { name:        { $regex: search, $options: 'i' } },
        { brand:       { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { fabric:      { $regex: search, $options: 'i' } },
        { color:       { $regex: search, $options: 'i' } },
        { occasion:    { $regex: search, $options: 'i' } },
      ];
    }

    const ALLOWED = ['price', 'rating', 'createdAt', 'name'];
    const sortKey = ALLOWED.includes(sort) ? sort : 'createdAt';
    const sortDir = order === 'asc' ? 1 : -1;
    const skip    = (Number(page) - 1) * Number(limit);
    const lim     = Math.min(Number(limit), 100); // hard cap at 100 per request

    const [total, products] = await Promise.all([
      Product.countDocuments(filter),
      Product.find(filter)
        .select('-images -thumbnail')
        .sort({ [sortKey]: sortDir })
        .skip(skip)
        .limit(lim)
        .allowDiskUse(true)  // prevents sort memory error
        .lean(),              // faster, returns plain objects
    ]);

    res.json({
      success: true,
      total,
      page:  Number(page),
      pages: Math.ceil(total / lim),
      products: products.map(p => {
        delete p.images;
        delete p.thumbnail;
        return p;
      }),
    });
  } catch (err) { next(err); }
});

// ── GET /api/products/:id ─────────────────────────────────────────────
router.get('/:id', async (req, res, next) => {
  try {
    // Select images array but only _id field (to get count without binary data)
    const product = await Product.findById(req.params.id)
      .select('-thumbnail')
      .populate('reviews.user','name');
    if (!product) return res.status(404).json({ success:false, message:'Product not found' });
    res.json({ success:true, product: toSafe(product) });
  } catch(err){ next(err); }
});

// ── GET /api/products/:id/image  — primary image ──────────────────────
router.get('/:id/image', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).select('images thumbnail');

    if (!product) return res.status(404).send('Product not found');

    // Try first image, then thumbnail as fallback
    let src = null;
    if (product.images && product.images.length > 0 && product.images[0].data) {
      src = product.images[0];
    } else if (product.thumbnail && product.thumbnail.data) {
      src = product.thumbnail;
    }

    if (!src || !src.data) {
      const emptyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
      res.set('Content-Type', 'image/png');
      return res.send(emptyPng);
    }

    res.set('Content-Type',  src.contentType || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(src.data);
  } catch(err){ next(err); }
});

// ── GET /api/products/:id/image/:index  — image by index ─────────────
router.get('/:id/image/:index', async (req, res, next) => {
  try {
    const idx     = Number(req.params.index);
    const product = await Product.findById(req.params.id).select('images');
    const img     = product?.images?.[idx];
    if (!img?.data) return res.status(404).send('Image not found');
    res.set('Content-Type', img.contentType);
    res.set('Cache-Control', 'public, max-age=86400');
    res.send(img.data);
  } catch(err){ next(err); }
});

// ── GET /api/products/:id/thumbnail ──────────────────────────────────
router.get('/:id/thumbnail', async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id).select('thumbnail images');

    if (!product) {
      return res.status(404).send('Product not found');
    }

    // Try thumbnail first, then fall back to first image
    let src = null;
    if (product.thumbnail && product.thumbnail.data) {
      src = product.thumbnail;
    } else if (product.images && product.images.length > 0 && product.images[0].data) {
      src = product.images[0];
    }

    if (!src || !src.data) {
      // Return a transparent 1x1 pixel PNG so <img> doesn't break
      const emptyPng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
      res.set('Content-Type', 'image/png');
      return res.send(emptyPng);
    }

    res.set('Content-Type',  src.contentType || 'image/jpeg');
    res.set('Cache-Control', 'public, max-age=3600');
    res.send(src.data);
  } catch(err){ next(err); }
});

// ── POST /api/products  (admin) — up to 5 images ─────────────────────
router.post('/', protect, adminOnly, upload.array('images', 5), async (req, res, next) => {
  try {
    const { name, brand, description, fabric, occasion, color, work,
            price, oldPrice, category, sizes, badge, stock, sku,
            freeShipping, shippingFee } = req.body;

    const productData = {
      name, brand, description, fabric, occasion, color, work,
      price:        Number(price),
      oldPrice:     oldPrice ? Number(oldPrice) : null,
      category,
      badge:        badge || null,
      stock:        Number(stock || 10),
      sku:          sku || '',
      sizes:        sizes ? (Array.isArray(sizes) ? sizes : sizes.split(',').map(s=>s.trim()).filter(Boolean)) : [],
      freeShipping: freeShipping !== 'false',
      shippingFee:  shippingFee ? Number(shippingFee) : 0,
    };

    if (req.files && req.files.length) {
      // Compress images before storing (MongoDB 16MB limit)
      productData.images = await Promise.all(req.files.map(async (file, i) => {
        try {
          const compressed = await sharp(file.buffer)
            .resize({ width: 1200, withoutEnlargement: true })
            .jpeg({ quality: 85 })
            .toBuffer();
          return { data: compressed, contentType: 'image/jpeg', filename: file.originalname, isPrimary: i === 0 };
        } catch(e) {
          return { data: file.buffer, contentType: file.mimetype, filename: file.originalname, isPrimary: i === 0 };
        }
      }));

      // Generate thumbnail
      try {
        const thumbBuf = await sharp(req.files[0].buffer)
          .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
          .jpeg({ quality: 82 })
          .toBuffer();
        productData.thumbnail = { data: thumbBuf, contentType: 'image/jpeg' };
      } catch(sharpErr) {
        console.warn('Sharp resize failed, using original:', sharpErr.message);
        productData.thumbnail = { data: req.files[0].buffer, contentType: req.files[0].mimetype };
      }
    }

    const product = await Product.create(productData);
    res.status(201).json({ success:true, product: toSafe(product) });
  } catch(err){ next(err); }
});

// ── PUT /api/products/:id  (admin) ────────────────────────────────────
router.put('/:id', protect, adminOnly, upload.array('images', 5), async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success:false, message:'Product not found' });

    const fields = ['name','brand','description','fabric','occasion','color','work',
                    'price','oldPrice','category','badge','stock','sku','isActive'];
    fields.forEach(f => { if (req.body[f] !== undefined) product[f] = req.body[f]; });

    // Shipping fields
    if (req.body.freeShipping !== undefined) product.freeShipping = req.body.freeShipping !== 'false';
    if (req.body.shippingFee  !== undefined) product.shippingFee  = Number(req.body.shippingFee) || 0;

    if (req.body.sizes) {
      product.sizes = Array.isArray(req.body.sizes)
        ? req.body.sizes
        : req.body.sizes.split(',').map(s=>s.trim()).filter(Boolean);
    }

    if (req.files && req.files.length) {
      // Compress images before storing
      product.images = await Promise.all(req.files.map(async (file, i) => {
        try {
          const compressed = await sharp(file.buffer)
            .resize({ width: 1200, withoutEnlargement: true })
            .jpeg({ quality: 85 })
            .toBuffer();
          return { data: compressed, contentType: 'image/jpeg', filename: file.originalname, isPrimary: i === 0 };
        } catch(e) {
          return { data: file.buffer, contentType: file.mimetype, filename: file.originalname, isPrimary: i === 0 };
        }
      }));

      try {
        const thumbBuf = await sharp(req.files[0].buffer)
          .resize({ width: THUMBNAIL_WIDTH, withoutEnlargement: true })
          .jpeg({ quality: 82 }).toBuffer();
        product.thumbnail = { data: thumbBuf, contentType: 'image/jpeg' };
      } catch(sharpErr) {
        console.warn('Sharp failed on edit:', sharpErr.message);
        product.thumbnail = { data: req.files[0].buffer, contentType: req.files[0].mimetype };
      }
    }

    await product.save();
    res.json({ success:true, product: toSafe(product) });
  } catch(err){ next(err); }
});

// ── DELETE /api/products/:id  (admin) ─────────────────────────────────
router.delete('/:id', protect, adminOnly, async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success:false, message:'Product not found' });
    product.isActive = false;
    await product.save();
    res.json({ success:true, message:'Product deactivated' });
  } catch(err){ next(err); }
});

// ── POST /api/products/:id/reviews ────────────────────────────────────
router.post('/:id/reviews', protect, async (req, res, next) => {
  try {
    const { rating, comment } = req.body;
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success:false, message:'Product not found' });
    if (product.reviews.some(r => r.user?.toString() === req.user._id.toString()))
      return res.status(400).json({ success:false, message:'Already reviewed' });
    product.reviews.push({ user: req.user._id, name: req.user.name, rating: Number(rating), comment });
    product.recalcRating();
    await product.save();
    res.status(201).json({ success:true, message:'Review added' });
  } catch(err){ next(err); }
});

module.exports = router;
