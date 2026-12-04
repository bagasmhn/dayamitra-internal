/*
  Warnings:

  - The `status_pid` column on the `site_data` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `pid_year` column on the `site_data` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - The `region` column on the `site_data` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- CreateEnum
CREATE TYPE "SowStatus" AS ENUM ('Batch#1 2026', 'Batch#2 2026', 'Batch#3 2026', 'RECOVERY', 'REFINEMENT', 'RESCOPING');

-- CreateEnum
CREATE TYPE "StatusPid" AS ENUM ('no need', 'pid released', 'ny wo');

-- CreateEnum
CREATE TYPE "PidYear" AS ENUM ('2023', '2025', '2026', 'NO', 'NY');

-- CreateEnum
CREATE TYPE "Portofolio" AS ENUM ('B2S', 'COLO');

-- CreateEnum
CREATE TYPE "Region" AS ENUM ('R05 Jawa Tengah', 'R06 Jawa Timur', 'R07 Bali Nusra', 'R05JAWA TENGAH', 'R06JAWA TIMUR', 'R07BALINUSRA');

-- CreateEnum
CREATE TYPE "ProgressProject" AS ENUM ('03. SIS/SES', '04 SITAC', '05 RFC', '06. CME', '07. SRFI', '08. RFI', '11 -DROP', '1-BAST/BAUF', '2-RFI', '4-CME', '6-SITAC', 'CME', 'DROP', 'RFI', 'SITAC', '#N/A', '1-BAST/BAUST');

-- CreateEnum
CREATE TYPE "StatusIoms" AS ENUM ('1. DRM Manual', '10. DROP', '11. NO NEED', '2. E-DRM', '3. E-RFC', '4. E-RFI', '5. E-BOQ & E-BAPWPP', '7. BAUT', '8. BAST', '9. INVOICE', 'DRM MANUAL', 'DROP', 'NONEED', 'EDRM', 'ERFC', 'ERFI', 'EBOQ-E-BAPWPP', 'BAUT', 'BAST', 'INVOICE');

-- CreateEnum
CREATE TYPE "StatusPo" AS ENUM ('NY PO', 'PO released', 'NO NEED');

-- CreateEnum
CREATE TYPE "UpdateInfraType" AS ENUM ('B2S', 'One Leg', 'Easy Pole', 'Collo TP');

-- CreateEnum
CREATE TYPE "CapexBatch" AS ENUM ('Acceleration Support Rescoping HBTS', 'OPEX RAN New Infra Batch1 2025', 'OPEX RAN New Infra Batch1 2026', 'OPEX RAN New Infra Batch2 2026', 'OPEX RAN New Infra Batch3 2026', 'OPEX RAN Renewal 2026-2027', 'OPEX RAN Site Relocation 2026');

-- CreateEnum
CREATE TYPE "SowEquipment" AS ENUM ('EQP Add Sector LTE 1800 2T2R', 'EQP Add Sector LTE 1800 4T4R', 'EQP Add Sector LTE 900 2T2R', 'EQP eNode B Relocation Service', 'EQP New NE 4G LTE 1800 20 Mhz', 'EQP New NE 4G LTE 700 10 MHz', 'EQP New NE 4G LTE 700 10 Mhz 4T4R', 'EQP New NE 4G LTE 900 10 Mhz tambahan');

-- AlterTable
ALTER TABLE "site_data" ADD COLUMN     "capex_batch" "CapexBatch",
ADD COLUMN     "lat" VARCHAR(50),
ADD COLUMN     "long" VARCHAR(50),
ADD COLUMN     "nomor_po" VARCHAR(100),
ADD COLUMN     "portofolio" "Portofolio",
ADD COLUMN     "progress_project" "ProgressProject",
ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "sow" "SowStatus",
ADD COLUMN     "sow_equipment" "SowEquipment",
ADD COLUMN     "status_ioms" "StatusIoms",
ADD COLUMN     "status_po" "StatusPo",
ADD COLUMN     "tower_provider" VARCHAR(100),
ADD COLUMN     "update_infra_type" "UpdateInfraType",
DROP COLUMN "status_pid",
ADD COLUMN     "status_pid" "StatusPid",
DROP COLUMN "pid_year",
ADD COLUMN     "pid_year" "PidYear",
DROP COLUMN "region",
ADD COLUMN     "region" "Region";
