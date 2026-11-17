// Cấu hình Jest cho bộ kiểm thử API. Chạy: npm test (tuần tự --runInBand, database kiểm thử riêng)
module.exports = {
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: ['**/*.test.js'],
  globalSetup: '<rootDir>/tests/setup/globalSetup.js',
  setupFiles: ['<rootDir>/tests/setup/env.js'],
  testTimeout: 30000,
};
