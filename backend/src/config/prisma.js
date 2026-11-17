// Một PrismaClient dùng chung cho toàn bộ Repository
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

module.exports = prisma;
