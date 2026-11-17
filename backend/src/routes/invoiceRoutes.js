const express = require('express');
const invoiceController = require('../controllers/InvoiceController');
const contractController = require('../controllers/ContractController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();
const ownerOnly = [authenticate, authorize('OWNER')];

// UC-05: chủ trọ lập và sửa hóa đơn; chủ trọ hoặc người thuê của hợp đồng xem chi tiết
// UC-06: chủ trọ xem danh sách hóa đơn và ghi nhận thanh toán
router.get('/', ownerOnly, (req, res) => invoiceController.listInvoices(req, res));
router.post('/', ownerOnly, (req, res) => invoiceController.createInvoice(req, res));
// UC-14: hóa đơn của người thuê (sơ đồ lớp: ContractController.getInvoices); đặt trước /:id
router.get('/mine', authenticate, authorize('TENANT'), (req, res) => contractController.getInvoices(req, res));
router.get('/:id', authenticate, (req, res) => invoiceController.getInvoice(req, res));
router.put('/:id', ownerOnly, (req, res) => invoiceController.updateInvoice(req, res));
router.patch('/:id/pay', ownerOnly, (req, res) => invoiceController.markPaid(req, res));

module.exports = router;
