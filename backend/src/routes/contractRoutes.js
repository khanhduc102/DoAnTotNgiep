const express = require('express');
const contractController = require('../controllers/ContractController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

// UC-05: hợp đồng đang hiệu lực của chủ trọ (để nhập chỉ số, lập hóa đơn)
router.get('/active', authenticate, authorize('OWNER'), (req, res) => contractController.getActiveContracts(req, res));
// UC-14: hợp đồng của tôi (người thuê hoặc chủ trọ) và chi tiết một hợp đồng
router.get('/mine', authenticate, authorize('TENANT', 'OWNER'), (req, res) => contractController.getContracts(req, res));
router.get('/:id', authenticate, (req, res) => contractController.getContract(req, res));
// UC-18: kết thúc hợp đồng (trả phòng) - người thuê hoặc chủ trọ của hợp đồng
router.patch('/:id/terminate', authenticate, authorize('TENANT', 'OWNER'), (req, res) =>
  contractController.terminateContract(req, res),
);

module.exports = router;
