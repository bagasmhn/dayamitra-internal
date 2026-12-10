const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
async function run() {
  try {
    await prisma.$executeRawUnsafe('UPDATE site_data SET status_ioms = NULL;');
    await prisma.$executeRawUnsafe('ALTER TABLE "site_data" ALTER COLUMN "status_ioms" DROP DEFAULT;');
    await prisma.$executeRawUnsafe('ALTER TABLE "site_data" ALTER COLUMN "status_ioms" TYPE TEXT USING "status_ioms"::TEXT;');
    await prisma.$executeRawUnsafe('DROP TYPE IF EXISTS "StatusIoms" CASCADE;');
    await prisma.$executeRawUnsafe('CREATE TYPE "StatusIoms" AS ENUM (\'1.    Manual\', \'10. Drop\', \'11. No Need\', \'2. e-DRM\', \'3. e-RFC\', \'4. e-RFI\', \'5. e-BOQ & e-BAPWPP\', \'7. BAUT\', \'BAST\', \'9. Invoice\');');
    await prisma.$executeRawUnsafe('ALTER TABLE "site_data" ALTER COLUMN "status_ioms" TYPE "StatusIoms" USING "status_ioms"::TEXT::"StatusIoms";');
    console.log('Fixed StatusIoms enum successfully!');
  } catch (e) {
    console.error('Error:', e);
  } finally {
    await prisma.$disconnect();
  }
}
run();
