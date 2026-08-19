import 'dotenv/config';
import app from './app';
import prisma from './lib/prisma';

const PORT = Number(process.env.PORT) || 4000;

async function main() {
  await prisma.$connect();
  app.listen(PORT, () => {
    console.log(`DentaSync Amethyst API listening on http://localhost:${PORT}`);
  });
}

main().catch((err) => {
  console.error('Failed to start server', err);
  process.exit(1);
});
