-- DropIndex
DROP INDEX `road_closures_closure_status_starts_at_ends_at_idx` ON `road_closures`;

-- AlterTable
ALTER TABLE `road_closures` ADD COLUMN `actual_end_at` DATETIME(3) NULL,
    ADD COLUMN `direction` VARCHAR(16) NOT NULL DEFAULT 'BOTH',
    ADD COLUMN `severity` VARCHAR(24) NOT NULL DEFAULT 'HIGH',
    ADD COLUMN `verification_status` ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE `traffic_snapshots` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(64) NOT NULL,
    `status` VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    `is_latest_valid` BOOLEAN NOT NULL DEFAULT false,
    `observation_count` INTEGER NOT NULL DEFAULT 0,
    `incident_count` INTEGER NOT NULL DEFAULT 0,
    `observed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,
    `error_message` VARCHAR(500) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `traffic_snapshots_is_latest_valid_observed_at_idx`(`is_latest_valid`, `observed_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_traffic_conditions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `snapshot_id` INTEGER NOT NULL,
    `road_id` INTEGER NOT NULL,
    `classification` ENUM('FREE_FLOW', 'LIGHT', 'MODERATE', 'HEAVY', 'SEVERE', 'UNKNOWN') NOT NULL DEFAULT 'UNKNOWN',
    `current_speed_kmh` DOUBLE NULL,
    `free_flow_speed_kmh` DOUBLE NULL,
    `speed_ratio` DOUBLE NULL,
    `provider_duration_seconds` INTEGER NULL,
    `confidence` DOUBLE NULL,
    `direction` VARCHAR(16) NOT NULL DEFAULT 'BOTH',
    `source` VARCHAR(64) NOT NULL,
    `observed_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `road_traffic_conditions_road_id_observed_at_idx`(`road_id`, `observed_at`),
    INDEX `road_traffic_conditions_classification_expires_at_idx`(`classification`, `expires_at`),
    UNIQUE INDEX `road_traffic_conditions_snapshot_id_road_id_direction_key`(`snapshot_id`, `road_id`, `direction`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `traffic_incidents` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `road_id` INTEGER NULL,
    `incident_type` ENUM('ACCIDENT', 'ROAD_CONSTRUCTION', 'WATERLOGGING', 'FLOODING', 'VEHICLE_BREAKDOWN', 'PUBLIC_EVENT', 'ROAD_BLOCK', 'OTHER') NOT NULL,
    `severity` VARCHAR(24) NOT NULL DEFAULT 'MODERATE',
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `source` VARCHAR(64) NOT NULL,
    `verification_status` ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `reported_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expected_resolution_at` DATETIME(3) NULL,
    `actual_resolution_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `traffic_incidents_is_active_incident_type_idx`(`is_active`, `incident_type`),
    INDEX `traffic_incidents_latitude_longitude_idx`(`latitude`, `longitude`),
    INDEX `traffic_incidents_road_id_idx`(`road_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `traffic_provider_statuses` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `provider_name` VARCHAR(64) NOT NULL,
    `is_enabled` BOOLEAN NOT NULL DEFAULT false,
    `last_attempt_at` DATETIME(3) NULL,
    `last_success_at` DATETIME(3) NULL,
    `last_error` VARCHAR(500) NULL,
    `consecutive_failures` INTEGER NOT NULL DEFAULT 0,
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `traffic_provider_statuses_provider_name_key`(`provider_name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateIndex
CREATE INDEX `road_closures_closure_status_verification_status_starts_at_e_idx` ON `road_closures`(`closure_status`, `verification_status`, `starts_at`, `ends_at`);

-- AddForeignKey
ALTER TABLE `road_traffic_conditions` ADD CONSTRAINT `road_traffic_conditions_snapshot_id_fkey` FOREIGN KEY (`snapshot_id`) REFERENCES `traffic_snapshots`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_traffic_conditions` ADD CONSTRAINT `road_traffic_conditions_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `traffic_incidents` ADD CONSTRAINT `traffic_incidents_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
