require('dotenv/config');
const { PrismaSqlite } = require('prisma-adapter-sqlite');
const { PrismaClient } = require('@prisma/client');

const adapter = new PrismaSqlite({
  url: process.env.DATABASE_URL,
});

const prisma = new PrismaClient({ adapter });

module.exports = { prisma };
