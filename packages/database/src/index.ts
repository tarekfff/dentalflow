// Prisma 7 connects through a driver adapter; PrismaPg is the node-postgres one.
// Usage: new PrismaClient({ adapter: new PrismaPg({ connectionString }) })
export { PrismaPg } from '@prisma/adapter-pg';
export * from './generated/prisma/client';
