const express = require('express');
const propertyController = require('../controllers/PropertyController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();
const ownerOnly = [authenticate, authorize('OWNER')];

router.post('/', ownerOnly, (req, res) => propertyController.createProperty(req, res));
router.get('/', ownerOnly, (req, res) => propertyController.listMyProperties(req, res));

module.exports = router;
