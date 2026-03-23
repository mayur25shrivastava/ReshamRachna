const multer = require('multer');
const { MAX_IMAGE_SIZE_MB } = require('../config/constants');

const ALLOWED = ['image/jpeg','image/jpg','image/png','image/webp'];

const upload = multer({
  storage: multer.memoryStorage(),
  fileFilter: (req, file, cb) => {
    ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only JPEG, PNG, WebP allowed'), false);
  },
  limits: { fileSize: MAX_IMAGE_SIZE_MB * 1024 * 1024 },
});

module.exports = upload;
