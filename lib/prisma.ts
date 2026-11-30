import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createPrismaClient() {
  const client = new PrismaClient();
  if (typeof client.goal?.findMany !== "function") {
    throw new Error(
      "Prisma Client устарел (нет модели Goal). Остановите npm run dev и выполните: npx prisma generate && npx prisma db push",
    );
  }
  return client;
}

/** Один клиент на процесс — важно для serverless (Vercel), чтобы не плодить соединения. */
export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
