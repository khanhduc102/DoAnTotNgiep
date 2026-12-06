const express = require('express');
const prisma = require('../config/prisma');

const router = express.Router();

// Kiểm tra server và kết nối database
router.get('/health', async (req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ data: { server: 'ok', db: 'ok' } });
});

// Các route theo use case
router.use('/auth', require('./authRoutes'));
router.use('/users', require('./userRoutes'));
router.use('/properties', require('./propertyRoutes'));
router.use('/rooms', require('./roomRoutes'));
router.use('/posts', require('./postRoutes'));
router.use('/amenities', require('./amenityRoutes'));
router.use('/locations', require('./locationRoutes'));
router.use('/rental-requests', require('./rentalRequestRoutes'));
router.use('/contracts', require('./contractRoutes'));
router.use('/invoices', require('./invoiceRoutes'));
router.use('/statistics', require('./statisticsRoutes'));
router.use('/admin/posts', require('./adminPostRoutes'));
router.use('/admin/users', require('./adminUserRoutes'));
router.use('/reviews', require('./reviewRoutes'));
router.use('/admin/reviews', require('./adminReviewRoutes'));
router.use('/assistant', require('./assistantRoutes'));

module.exports = router;
