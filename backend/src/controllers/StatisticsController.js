const statisticsService = require('../services/StatisticsService');

// Nhận request thống kê (sơ đồ lớp UC-09: getReport cho chủ trọ, getAdminReport cho Admin).
class StatisticsController {
  constructor(service) {
    this.statisticsService = service;
  }

  // GET /api/statistics/owner?from=YYYY-MM&to=YYYY-MM
  async getReport(req, res) {
    const report = await this.statisticsService.generate(req.user.id, req.query);
    res.json({ data: report });
  }

  // GET /api/statistics/admin?from=YYYY-MM&to=YYYY-MM
  async getAdminReport(req, res) {
    const report = await this.statisticsService.generateSystem(req.query);
    res.json({ data: report });
  }
}

module.exports = new StatisticsController(statisticsService);
