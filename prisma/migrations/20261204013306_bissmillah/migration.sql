/*
  Warnings:

  - You are about to drop the `data_all_wo` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "Bulan" AS ENUM ('01. Januari', '02. Februari', '03. Maret', '04. April', '05. Mei', '06. Juni', '07. Juli', '08. Agustus', '09. September', '10. Oktober', '11. November', '12. Desember');

-- CreateEnum
CREATE TYPE "CustomerTable" AS ENUM ('XL', 'Tsel', 'Telkom', 'Surge', 'Others', 'MyRep', 'IoH');

-- CreateEnum
CREATE TYPE "SOWKOM" AS ENUM ('B2S', 'COLO', 'Collo TP', 'Easy Pole', 'One Leg');

-- CreateEnum
CREATE TYPE "Daerah" AS ENUM ('Jawa Tengah', 'Jawa Timur', 'Balinusra');

-- CreateEnum
CREATE TYPE "Province" AS ENUM ('Provinsi Jawa Tengah', 'Provinsi Jawa Timur', 'Provinsi Bali', 'DI Yogyakarta', 'Provinsi Nusa Tengara Barat', 'Provinsi Nusa Tengara Timur');

-- CreateEnum
CREATE TYPE "ScopeTable" AS ENUM ('NEWBS2S', 'NEWCOLO', 'NEWRESELLER', 'RELOCATION', 'SOLUSION');

-- CreateEnum
CREATE TYPE "CatalogTable" AS ENUM ('B2S', 'COLO', 'RESELLER');

-- DropTable
DROP TABLE "data_all_wo";

-- DropEnum
DROP TYPE "WoBulan";

-- DropEnum
DROP TYPE "WoCatalogTable";

-- DropEnum
DROP TYPE "WoCustomerTable";

-- DropEnum
DROP TYPE "WoProvince";

-- DropEnum
DROP TYPE "WoRegion";

-- DropEnum
DROP TYPE "WoReleaseMonth";

-- DropEnum
DROP TYPE "WoScopeTable";

-- DropEnum
DROP TYPE "WoSowKom";

-- CreateTable
CREATE TABLE "work_order" (
    "id" SERIAL NOT NULL,
    "bulan" "Bulan",
    "Customer Table" "CustomerTable",
    "TG / ETG" TEXT,
    "batch" TEXT,
    "SOW KOM" "SOWKOM",
    "name" TEXT,
    "WO Release Date" DATE,
    "Sales Order" TEXT,
    "Project ID" TEXT,
    "PID Reference" TEXT,
    "Old Site ID" TEXT,
    "Site ID Tenant" TEXT,
    "Site Name Tenant" TEXT,
    "daerah" "Daerah",
    "area" TEXT,
    "District or City" TEXT,
    "province" "Province",
    "Product Scope" TEXT,
    "Scope Table" "ScopeTable",
    "Catalog Table" "CatalogTable",
    "Deployment Status" TEXT,
    "Detail Deployment" TEXT,
    "IOMS Status" TEXT,

    CONSTRAINT "work_order_pkey" PRIMARY KEY ("id")
);
