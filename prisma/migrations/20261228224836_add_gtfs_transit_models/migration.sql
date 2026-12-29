-- CreateTable
CREATE TABLE `transit_feed_imports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_key` VARCHAR(100) NOT NULL,
    `source_url` VARCHAR(500) NOT NULL,
    `dataset_version` VARCHAR(100) NULL,
    `publisher_name` VARCHAR(200) NULL,
    `import_status` ENUM('STAGING', 'ACTIVE', 'FAILED', 'ARCHIVED') NOT NULL DEFAULT 'STAGING',
    `is_active` BOOLEAN NOT NULL DEFAULT false,
    `agency_count` INTEGER NOT NULL DEFAULT 0,
    `route_count` INTEGER NOT NULL DEFAULT 0,
    `stop_count` INTEGER NOT NULL DEFAULT 0,
    `trip_count` INTEGER NOT NULL DEFAULT 0,
    `stop_time_count` INTEGER NOT NULL DEFAULT 0,
    `shape_count` INTEGER NOT NULL DEFAULT 0,
    `validation_summary` JSON NULL,
    `imported_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `transit_feed_imports_feed_key_is_active_idx`(`feed_key`, `is_active`),
    INDEX `transit_feed_imports_import_status_idx`(`import_status`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_agencies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `agency_id` VARCHAR(100) NOT NULL,
    `agency_name` VARCHAR(255) NOT NULL,
    `agency_url` VARCHAR(500) NULL,
    `agency_timezone` VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
    `agency_phone` VARCHAR(64) NULL,
    `agency_lang` VARCHAR(16) NULL,

    UNIQUE INDEX `transit_agencies_feed_import_id_agency_id_key`(`feed_import_id`, `agency_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_routes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `route_id` VARCHAR(100) NOT NULL,
    `agency_db_id` INTEGER NULL,
    `agency_id` VARCHAR(100) NULL,
    `route_short_name` VARCHAR(100) NULL,
    `route_long_name` VARCHAR(500) NULL,
    `route_desc` TEXT NULL,
    `route_type` INTEGER NOT NULL,
    `route_color` VARCHAR(16) NULL,
    `route_text_color` VARCHAR(16) NULL,

    INDEX `transit_routes_feed_import_id_route_short_name_idx`(`feed_import_id`, `route_short_name`),
    INDEX `transit_routes_feed_import_id_route_type_idx`(`feed_import_id`, `route_type`),
    UNIQUE INDEX `transit_routes_feed_import_id_route_id_key`(`feed_import_id`, `route_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_stops` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `stop_id` VARCHAR(100) NOT NULL,
    `stop_code` VARCHAR(100) NULL,
    `stop_name` VARCHAR(255) NOT NULL,
    `stop_desc` TEXT NULL,
    `stop_lat` DECIMAL(10, 7) NOT NULL,
    `stop_lon` DECIMAL(10, 7) NOT NULL,
    `location_type` INTEGER NOT NULL DEFAULT 0,
    `parent_station` VARCHAR(100) NULL,
    `wheelchair_boarding` INTEGER NULL,

    INDEX `transit_stops_feed_import_id_stop_name_idx`(`feed_import_id`, `stop_name`),
    INDEX `transit_stops_feed_import_id_stop_lat_stop_lon_idx`(`feed_import_id`, `stop_lat`, `stop_lon`),
    UNIQUE INDEX `transit_stops_feed_import_id_stop_id_key`(`feed_import_id`, `stop_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_service_calendars` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `service_id` VARCHAR(120) NOT NULL,
    `monday` BOOLEAN NOT NULL,
    `tuesday` BOOLEAN NOT NULL,
    `wednesday` BOOLEAN NOT NULL,
    `thursday` BOOLEAN NOT NULL,
    `friday` BOOLEAN NOT NULL,
    `saturday` BOOLEAN NOT NULL,
    `sunday` BOOLEAN NOT NULL,
    `start_date` VARCHAR(8) NOT NULL,
    `end_date` VARCHAR(8) NOT NULL,

    UNIQUE INDEX `transit_service_calendars_feed_import_id_service_id_key`(`feed_import_id`, `service_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_calendar_exceptions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `service_id` VARCHAR(120) NOT NULL,
    `date` VARCHAR(8) NOT NULL,
    `exception_type` INTEGER NOT NULL,

    INDEX `transit_calendar_exceptions_feed_import_id_date_idx`(`feed_import_id`, `date`),
    UNIQUE INDEX `transit_calendar_exceptions_feed_import_id_service_id_date_key`(`feed_import_id`, `service_id`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_shapes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `shape_id` VARCHAR(100) NOT NULL,

    UNIQUE INDEX `transit_shapes_feed_import_id_shape_id_key`(`feed_import_id`, `shape_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_shape_points` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `shape_db_id` INTEGER NOT NULL,
    `shape_pt_lat` DECIMAL(10, 7) NOT NULL,
    `shape_pt_lon` DECIMAL(10, 7) NOT NULL,
    `shape_pt_sequence` INTEGER NOT NULL,
    `shape_dist_traveled` DOUBLE NULL,

    UNIQUE INDEX `transit_shape_points_shape_db_id_shape_pt_sequence_key`(`shape_db_id`, `shape_pt_sequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_trips` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `trip_id` VARCHAR(120) NOT NULL,
    `route_db_id` INTEGER NOT NULL,
    `service_id` VARCHAR(120) NOT NULL,
    `trip_headsign` VARCHAR(255) NULL,
    `trip_short_name` VARCHAR(100) NULL,
    `direction_id` INTEGER NULL,
    `shape_db_id` INTEGER NULL,

    INDEX `transit_trips_feed_import_id_route_db_id_idx`(`feed_import_id`, `route_db_id`),
    INDEX `transit_trips_feed_import_id_service_id_idx`(`feed_import_id`, `service_id`),
    UNIQUE INDEX `transit_trips_feed_import_id_trip_id_key`(`feed_import_id`, `trip_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_stop_times` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `trip_db_id` INTEGER NOT NULL,
    `stop_db_id` INTEGER NOT NULL,
    `stop_sequence` INTEGER NOT NULL,
    `arrival_time` VARCHAR(16) NOT NULL,
    `departure_time` VARCHAR(16) NOT NULL,
    `arrival_seconds` INTEGER NOT NULL,
    `departure_seconds` INTEGER NOT NULL,
    `pickup_type` INTEGER NULL,
    `drop_off_type` INTEGER NULL,

    INDEX `transit_stop_times_stop_db_id_departure_seconds_idx`(`stop_db_id`, `departure_seconds`),
    INDEX `transit_stop_times_feed_import_id_stop_db_id_idx`(`feed_import_id`, `stop_db_id`),
    UNIQUE INDEX `transit_stop_times_trip_db_id_stop_sequence_key`(`trip_db_id`, `stop_sequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_frequencies` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `trip_db_id` INTEGER NOT NULL,
    `start_time` VARCHAR(16) NOT NULL,
    `end_time` VARCHAR(16) NOT NULL,
    `start_seconds` INTEGER NOT NULL,
    `end_seconds` INTEGER NOT NULL,
    `headway_secs` INTEGER NOT NULL,
    `exact_times` INTEGER NULL,

    INDEX `transit_frequencies_trip_db_id_idx`(`trip_db_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `transit_transfers` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `feed_import_id` INTEGER NOT NULL,
    `from_stop_db_id` INTEGER NOT NULL,
    `to_stop_db_id` INTEGER NOT NULL,
    `transfer_type` INTEGER NOT NULL,
    `min_transfer_time` INTEGER NULL,

    INDEX `transit_transfers_feed_import_id_from_stop_db_id_idx`(`feed_import_id`, `from_stop_db_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `transit_agencies` ADD CONSTRAINT `transit_agencies_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_routes` ADD CONSTRAINT `transit_routes_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_routes` ADD CONSTRAINT `transit_routes_agency_db_id_fkey` FOREIGN KEY (`agency_db_id`) REFERENCES `transit_agencies`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_stops` ADD CONSTRAINT `transit_stops_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_service_calendars` ADD CONSTRAINT `transit_service_calendars_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_calendar_exceptions` ADD CONSTRAINT `transit_calendar_exceptions_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_shapes` ADD CONSTRAINT `transit_shapes_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_shape_points` ADD CONSTRAINT `transit_shape_points_shape_db_id_fkey` FOREIGN KEY (`shape_db_id`) REFERENCES `transit_shapes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_trips` ADD CONSTRAINT `transit_trips_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_trips` ADD CONSTRAINT `transit_trips_route_db_id_fkey` FOREIGN KEY (`route_db_id`) REFERENCES `transit_routes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_trips` ADD CONSTRAINT `transit_trips_shape_db_id_fkey` FOREIGN KEY (`shape_db_id`) REFERENCES `transit_shapes`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_stop_times` ADD CONSTRAINT `transit_stop_times_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_stop_times` ADD CONSTRAINT `transit_stop_times_trip_db_id_fkey` FOREIGN KEY (`trip_db_id`) REFERENCES `transit_trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_stop_times` ADD CONSTRAINT `transit_stop_times_stop_db_id_fkey` FOREIGN KEY (`stop_db_id`) REFERENCES `transit_stops`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_frequencies` ADD CONSTRAINT `transit_frequencies_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_frequencies` ADD CONSTRAINT `transit_frequencies_trip_db_id_fkey` FOREIGN KEY (`trip_db_id`) REFERENCES `transit_trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_transfers` ADD CONSTRAINT `transit_transfers_feed_import_id_fkey` FOREIGN KEY (`feed_import_id`) REFERENCES `transit_feed_imports`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_transfers` ADD CONSTRAINT `transit_transfers_from_stop_db_id_fkey` FOREIGN KEY (`from_stop_db_id`) REFERENCES `transit_stops`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `transit_transfers` ADD CONSTRAINT `transit_transfers_to_stop_db_id_fkey` FOREIGN KEY (`to_stop_db_id`) REFERENCES `transit_stops`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
