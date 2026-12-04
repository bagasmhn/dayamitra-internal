/*
  Warnings:

  - The values [CONTINUE_MKT,DROP_MKT,CONTINUE_NON_MKT] on the enum `MktStatus` will be removed. If these variants are still used in the database, this will fail.
  - The values [04 SITAC,05 RFC,11 -DROP,DROP] on the enum `ProgressProject` will be removed. If these variants are still used in the database, this will fail.
  - The values [R07BALINUSRA] on the enum `Region` will be removed. If these variants are still used in the database, this will fail.
  - The values [10. DROP,11. NO NEED,2. E-DRM,3. E-RFC,4. E-RFI,5. E-BOQ & E-BAPWPP,8. BAST,9. INVOICE,DRM MANUAL,DROP,NONEED,EDRM,ERFC,ERFI,EBOQ-E-BAPWPP,BAUT,INVOICE] on the enum `StatusIoms` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the `User` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "WoBulan" AS ENUM ('01. Januari', '02. Februari', '03. Maret', '04. April', '05. Mei', '06. Juni', '07. Juli', '08. Agustus', '09. September', '10. Oktober', '11. November', '12. Desember');

-- CreateEnum
CREATE TYPE "WoCustomerTable" AS ENUM ('XL', 'Tsel', 'Telkom', 'Surge', 'Others', 'MyRep', 'IoH');

-- CreateEnum
CREATE TYPE "WoSowKom" AS ENUM ('B2S', 'COLO', 'Collo TP', 'Easy Pole', 'One Leg');

-- CreateEnum
CREATE TYPE "WoReleaseMonth" AS ENUM ('January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December');

-- CreateEnum
CREATE TYPE "WoRegion" AS ENUM ('Jawa Tengah', 'Jawa Timur', 'Balinusra');

-- CreateEnum
CREATE TYPE "WoProvince" AS ENUM ('Provinsi Jawa Tengah', 'Provinsi Jawa Timur', 'Provinsi Bali', 'DI Yogyakarta', 'Provinsi Nusa Tengara Barat', 'Provinsi Nusa Tengara Timur');

-- CreateEnum
CREATE TYPE "WoScopeTable" AS ENUM ('NEWBS2S', 'NEWCOLO', 'NEWRESELLER', 'RELOCATION', 'SOLUSION');

-- CreateEnum
CREATE TYPE "WoCatalogTable" AS ENUM ('B2S', 'colo', 'Reseller');

-- AlterEnum
BEGIN;
CREATE TYPE "MktStatus_new" AS ENUM ('CONTINUE MKT', 'DROP MKT', 'CONTINUE - NON MKT');
ALTER TABLE "site_data" ALTER COLUMN "mkt_status" TYPE "MktStatus_new" USING ("mkt_status"::text::"MktStatus_new");
ALTER TYPE "MktStatus" RENAME TO "MktStatus_old";
ALTER TYPE "MktStatus_new" RENAME TO "MktStatus";
DROP TYPE "MktStatus_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "ProgressProject_new" AS ENUM ('03. SIS/SES', '04. SITAC', '05. RFC', '06. CME', '07. SRFI', '08. RFI', '11 -Drop', '1-BAST/BAUF', '1-BAST/BAUST', '2-RFI', '4-CME', '6-SITAC', 'CME', 'Drop', 'RFI', 'SITAC', '#N/A');
ALTER TABLE "site_data" ALTER COLUMN "progress_project" TYPE "ProgressProject_new" USING ("progress_project"::text::"ProgressProject_new");
ALTER TYPE "ProgressProject" RENAME TO "ProgressProject_old";
ALTER TYPE "ProgressProject_new" RENAME TO "ProgressProject";
DROP TYPE "ProgressProject_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "Region_new" AS ENUM ('R05 Jawa Tengah', 'R06 Jawa Timur', 'R07 Bali Nusra', 'R05JAWA TENGAH', 'R06JAWA TIMUR');
ALTER TABLE "site_data" ALTER COLUMN "region" TYPE "Region_new" USING ("region"::text::"Region_new");
ALTER TYPE "Region" RENAME TO "Region_old";
ALTER TYPE "Region_new" RENAME TO "Region";
DROP TYPE "Region_old";
COMMIT;

-- AlterEnum
BEGIN;
CREATE TYPE "StatusIoms_new" AS ENUM ('1. DRM Manual', '10. Drop', '11. No Need', '2. e-DRM', '3. e-RFC', '4. e-RFI', '5. e-BOQ & e-BAPWPP', '7. BAUT', 'BAST', '9. Invoice');
ALTER TABLE "site_data" ALTER COLUMN "status_ioms" TYPE "StatusIoms_new" USING ("status_ioms"::text::"StatusIoms_new");
ALTER TYPE "StatusIoms" RENAME TO "StatusIoms_old";
ALTER TYPE "StatusIoms_new" RENAME TO "StatusIoms";
DROP TYPE "StatusIoms_old";
COMMIT;

-- DropTable
DROP TABLE "User";

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_all_wo" (
    "id" SERIAL NOT NULL,
    "bulan" TEXT,
    "customer_table" TEXT,
    "tg_etg" TEXT,
    "batch" TEXT,
    "sow_kom" TEXT,
    "name" TEXT,
    "wo_release_date" TEXT,
    "sales_order" TEXT,
    "project_id" TEXT,
    "pid_reference" TEXT,
    "old_site_id" TEXT,
    "site_id_tenant" TEXT,
    "site_name_tenant" TEXT,
    "region" TEXT,
    "area" TEXT,
    "district_or_city" TEXT,
    "province" TEXT,
    "product_scope" TEXT,
    "scope_table" TEXT,
    "catalog_table" TEXT,
    "deployment_status" TEXT,
    "detail_deployment" TEXT,
    "status_ioms" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "data_all_wo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
