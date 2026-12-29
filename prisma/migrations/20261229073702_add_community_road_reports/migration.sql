-- CreateTable
CREATE TABLE `community_road_reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `report_number` VARCHAR(40) NOT NULL,
    `user_id` VARCHAR(191) NULL,
    `category` ENUM('POTHOLE', 'DAMAGED_ROAD', 'WATERLOGGING', 'FLOODING', 'ROAD_CONSTRUCTION', 'FALLEN_TREE', 'ROAD_OBSTRUCTION', 'BROKEN_STREETLIGHT', 'BLOCKED_FOOTPATH', 'PEDESTRIAN_HAZARD', 'OTHER') NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `road_id` INTEGER NULL,
    `road_name` VARCHAR(200) NULL,
    `match_confidence` DOUBLE NULL,
    `severity` ENUM('LOW', 'MODERATE', 'HIGH', 'CRITICAL') NOT NULL DEFAULT 'MODERATE',
    `verification_status` ENUM('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED') NOT NULL DEFAULT 'PENDING',
    `report_status` ENUM('OPEN', 'INVESTIGATING', 'RESOLVED', 'CLOSED') NOT NULL DEFAULT 'OPEN',
    `photo_url` VARCHAR(500) NULL,
    `source` VARCHAR(64) NOT NULL DEFAULT 'COMMUNITY',
    `trust_score` DOUBLE NOT NULL DEFAULT 0,
    `confirmation_count` INTEGER NOT NULL DEFAULT 0,
    `last_confirmed_at` DATETIME(3) NULL,
    `expires_at` DATETIME(3) NULL,
    `resolved_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `community_road_reports_report_number_key`(`report_number`),
    INDEX `community_road_reports_latitude_longitude_idx`(`latitude`, `longitude`),
    INDEX `community_road_reports_road_id_idx`(`road_id`),
    INDEX `community_road_reports_verification_status_report_status_idx`(`verification_status`, `report_status`),
    INDEX `community_road_reports_category_severity_idx`(`category`, `severity`),
    INDEX `community_road_reports_created_at_idx`(`created_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_report_verifications` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `report_id` INTEGER NOT NULL,
    `reviewer_id` VARCHAR(100) NOT NULL,
    `verification_decision` ENUM('PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED') NOT NULL,
    `verification_notes` TEXT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `road_report_verifications_report_id_idx`(`report_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_report_confirmations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `report_id` INTEGER NOT NULL,
    `user_id` VARCHAR(100) NOT NULL,
    `confirmation_type` ENUM('STILL_PRESENT', 'RESOLVED', 'INCORRECT') NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `road_report_confirmations_report_id_idx`(`report_id`),
    UNIQUE INDEX `road_report_confirmations_report_id_user_id_key`(`report_id`, `user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_condition_history` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `road_id` INTEGER NOT NULL,
    `report_id` INTEGER NULL,
    `condition_type` ENUM('POTHOLE', 'DAMAGED_ROAD', 'WATERLOGGING', 'FLOODING', 'ROAD_CONSTRUCTION', 'FALLEN_TREE', 'ROAD_OBSTRUCTION', 'BROKEN_STREETLIGHT', 'BLOCKED_FOOTPATH', 'PEDESTRIAN_HAZARD', 'OTHER') NOT NULL,
    `condition_score` DOUBLE NOT NULL,
    `severity` ENUM('LOW', 'MODERATE', 'HIGH', 'CRITICAL') NOT NULL,
    `source` VARCHAR(64) NOT NULL DEFAULT 'COMMUNITY_VERIFIED',
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `road_condition_history_road_id_recorded_at_idx`(`road_id`, `recorded_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_report_photos` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `report_id` INTEGER NOT NULL,
    `storage_key` VARCHAR(255) NOT NULL,
    `photo_url` VARCHAR(500) NOT NULL,
    `mime_type` VARCHAR(64) NOT NULL,
    `size_bytes` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `road_report_photos_report_id_idx`(`report_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `community_road_reports` ADD CONSTRAINT `community_road_reports_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_report_verifications` ADD CONSTRAINT `road_report_verifications_report_id_fkey` FOREIGN KEY (`report_id`) REFERENCES `community_road_reports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_report_confirmations` ADD CONSTRAINT `road_report_confirmations_report_id_fkey` FOREIGN KEY (`report_id`) REFERENCES `community_road_reports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_condition_history` ADD CONSTRAINT `road_condition_history_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_condition_history` ADD CONSTRAINT `road_condition_history_report_id_fkey` FOREIGN KEY (`report_id`) REFERENCES `community_road_reports`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_report_photos` ADD CONSTRAINT `road_report_photos_report_id_fkey` FOREIGN KEY (`report_id`) REFERENCES `community_road_reports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
