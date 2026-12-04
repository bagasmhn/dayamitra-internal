-- CreateEnum
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN', 'SUPERADMIN');

-- CreateEnum
CREATE TYPE "MktStatus" AS ENUM ('CONTINUE_MKT', 'DROP_MKT', 'CONTINUE_NON_MKT');

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'USER',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "site_data" (
    "id" SERIAL NOT NULL,
    "mkt" VARCHAR(100),
    "mkt_status" "MktStatus",
    "status_pid" VARCHAR(100),
    "pid" VARCHAR(100),
    "pid_year" INTEGER,
    "region" VARCHAR(100),
    "site_id" VARCHAR(100) NOT NULL,
    "site_name" VARCHAR(255),

    CONSTRAINT "site_data_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "site_data_site_id_key" ON "site_data"("site_id");
