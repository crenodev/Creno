-- AlterTable
ALTER TABLE `studios` ADD COLUMN `geocodedAt` DATETIME(3) NULL,
    ADD COLUMN `geocodingStatus` ENUM('PENDING', 'GEOCODED', 'FAILED', 'MANUAL') NOT NULL DEFAULT 'PENDING',
    ADD COLUMN `latitude` DOUBLE NULL,
    ADD COLUMN `longitude` DOUBLE NULL;

-- CreateIndex
CREATE INDEX `studios_geocodingStatus_idx` ON `studios`(`geocodingStatus`);
