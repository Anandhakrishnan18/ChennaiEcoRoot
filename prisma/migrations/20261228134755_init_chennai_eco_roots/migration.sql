-- CreateTable
CREATE TABLE `users` (
    `id` VARCHAR(191) NOT NULL,
    `name` VARCHAR(120) NOT NULL,
    `email` VARCHAR(255) NOT NULL,
    `password_hash` VARCHAR(255) NOT NULL,
    `phone` VARCHAR(20) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `users_email_key`(`email`),
    INDEX `users_email_idx`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_preferences` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(191) NOT NULL,
    `preferred_transport_mode` ENUM('WALKING', 'TWO_WHEELER', 'CAR', 'BUS', 'MULTIMODAL') NOT NULL DEFAULT 'MULTIMODAL',
    `preferred_route_priority` ENUM('FASTEST', 'SHORTEST', 'BALANCED', 'ECO_FRIENDLY') NOT NULL DEFAULT 'FASTEST',
    `avoid_tolls` BOOLEAN NOT NULL DEFAULT false,
    `avoid_restricted_roads` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `user_preferences_user_id_key`(`user_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `locations` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(200) NOT NULL,
    `description` TEXT NULL,
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `address` VARCHAR(500) NOT NULL,
    `area` VARCHAR(120) NOT NULL,
    `city` VARCHAR(100) NOT NULL DEFAULT 'Chennai',
    `postal_code` VARCHAR(20) NULL,
    `location_type` ENUM('LANDMARK', 'BUS_TERMINAL', 'RAILWAY_STATION', 'METRO_STATION', 'JUNCTION', 'LOCALITY', 'USER_PLACE', 'OTHER') NOT NULL DEFAULT 'OTHER',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `locations_name_idx`(`name`),
    INDEX `locations_latitude_longitude_idx`(`latitude`, `longitude`),
    INDEX `locations_area_location_type_idx`(`area`, `location_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_nodes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(200) NULL,
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `node_type` ENUM('INTERSECTION', 'JUNCTION', 'TERMINAL', 'DEAD_END', 'ROUNDABOUT', 'ENTRY_EXIT', 'OTHER') NOT NULL DEFAULT 'INTERSECTION',
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `road_nodes_latitude_longitude_idx`(`latitude`, `longitude`),
    INDEX `road_nodes_node_type_is_active_idx`(`node_type`, `is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `roads` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(200) NOT NULL,
    `from_node_id` INTEGER NOT NULL,
    `to_node_id` INTEGER NOT NULL,
    `distance_meters` INTEGER NOT NULL,
    `road_type` ENUM('HIGHWAY', 'ARTERIAL', 'SUB_ARTERIAL', 'COLLECTOR', 'LOCAL_STREET', 'SHORTCUT', 'SERVICE_ROAD', 'PEDESTRIAN_PATH') NOT NULL DEFAULT 'LOCAL_STREET',
    `surface_type` ENUM('ASPHALT', 'CONCRETE', 'PAVED', 'UNPAVED', 'GRAVEL', 'COBBLESTONE', 'UNKNOWN') NOT NULL DEFAULT 'UNKNOWN',
    `geometry` JSON NOT NULL,
    `is_one_way` BOOLEAN NOT NULL DEFAULT false,
    `is_accessible` BOOLEAN NOT NULL DEFAULT true,
    `is_toll_road` BOOLEAN NOT NULL DEFAULT false,
    `source_type` ENUM('OFFICIAL', 'IMPORTED', 'COMMUNITY', 'OSM', 'OTHER') NOT NULL DEFAULT 'IMPORTED',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `roads_from_node_id_idx`(`from_node_id`),
    INDEX `roads_to_node_id_idx`(`to_node_id`),
    INDEX `roads_from_node_id_to_node_id_idx`(`from_node_id`, `to_node_id`),
    INDEX `roads_is_accessible_road_type_idx`(`is_accessible`, `road_type`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `shortcuts` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `road_id` INTEGER NOT NULL,
    `submitted_by` VARCHAR(191) NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `verification_status` ENUM('PENDING', 'VERIFIED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
    `accessibility_status` ENUM('PUBLIC', 'RESTRICTED', 'PRIVATE', 'TEMPORARILY_UNAVAILABLE') NOT NULL DEFAULT 'PUBLIC',
    `verified_by` VARCHAR(191) NULL,
    `verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `shortcuts_verification_status_idx`(`verification_status`),
    INDEX `shortcuts_verification_status_accessibility_status_idx`(`verification_status`, `accessibility_status`),
    INDEX `shortcuts_road_id_idx`(`road_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_restrictions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `road_id` INTEGER NOT NULL,
    `restriction_type` ENUM('CONSTRUCTION', 'CLOSURE', 'ACCIDENT', 'PUBLIC_EVENT', 'VEHICLE_ACCESS', 'WEATHER', 'OTHER') NOT NULL,
    `reason` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ends_at` DATETIME(3) NULL,
    `status` ENUM('ACTIVE', 'SCHEDULED', 'EXPIRED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `reported_by` VARCHAR(191) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `road_restrictions_road_id_status_idx`(`road_id`, `status`),
    INDEX `road_restrictions_status_starts_at_ends_at_idx`(`status`, `starts_at`, `ends_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bus_routes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `route_number` VARCHAR(50) NOT NULL,
    `route_name` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `origin_stop_id` INTEGER NULL,
    `destination_stop_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bus_routes_route_number_key`(`route_number`),
    INDEX `bus_routes_route_number_idx`(`route_number`),
    INDEX `bus_routes_is_active_idx`(`is_active`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bus_stops` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `stop_code` VARCHAR(50) NULL,
    `stop_name` VARCHAR(255) NOT NULL,
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `address` VARCHAR(500) NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bus_stops_stop_code_key`(`stop_code`),
    INDEX `bus_stops_stop_name_idx`(`stop_name`),
    INDEX `bus_stops_latitude_longitude_idx`(`latitude`, `longitude`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bus_trips` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `route_id` INTEGER NOT NULL,
    `trip_code` VARCHAR(100) NOT NULL,
    `service_id` VARCHAR(100) NOT NULL,
    `headsign` VARCHAR(255) NULL,
    `direction_id` INTEGER NULL,
    `is_active` BOOLEAN NOT NULL DEFAULT true,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    UNIQUE INDEX `bus_trips_trip_code_key`(`trip_code`),
    INDEX `bus_trips_route_id_idx`(`route_id`),
    INDEX `bus_trips_service_id_idx`(`service_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bus_stop_times` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `trip_id` INTEGER NOT NULL,
    `stop_id` INTEGER NOT NULL,
    `stop_sequence` INTEGER NOT NULL,
    `arrival_time` VARCHAR(16) NOT NULL,
    `departure_time` VARCHAR(16) NOT NULL,
    `pickup_type` INTEGER NULL,
    `drop_off_type` INTEGER NULL,

    INDEX `bus_stop_times_trip_id_idx`(`trip_id`),
    INDEX `bus_stop_times_stop_id_idx`(`stop_id`),
    INDEX `bus_stop_times_trip_id_stop_id_idx`(`trip_id`, `stop_id`),
    UNIQUE INDEX `bus_stop_times_trip_id_stop_sequence_key`(`trip_id`, `stop_sequence`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `bus_shapes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `trip_id` INTEGER NOT NULL,
    `geometry` JSON NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `bus_shapes_trip_id_idx`(`trip_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `journeys` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(191) NULL,
    `origin_location_id` INTEGER NULL,
    `destination_location_id` INTEGER NULL,
    `origin_latitude` DECIMAL(10, 7) NOT NULL,
    `origin_longitude` DECIMAL(10, 7) NOT NULL,
    `destination_latitude` DECIMAL(10, 7) NOT NULL,
    `destination_longitude` DECIMAL(10, 7) NOT NULL,
    `selected_transport_mode` ENUM('WALKING', 'TWO_WHEELER', 'CAR', 'BUS', 'MULTIMODAL') NOT NULL DEFAULT 'MULTIMODAL',
    `priority` ENUM('FASTEST', 'SHORTEST', 'BALANCED', 'ECO_FRIENDLY') NOT NULL DEFAULT 'FASTEST',
    `requested_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `journeys_user_id_idx`(`user_id`),
    INDEX `journeys_user_id_requested_at_idx`(`user_id`, `requested_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `journey_routes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `journey_id` INTEGER NOT NULL,
    `route_rank` INTEGER NOT NULL,
    `total_distance_meters` INTEGER NOT NULL,
    `estimated_duration_seconds` INTEGER NOT NULL,
    `estimated_arrival_time` DATETIME(3) NULL,
    `route_type` ENUM('ROAD_ONLY', 'BUS_ONLY', 'MULTIMODAL', 'WALKING_ONLY', 'SHORTCUT_ALTERNATIVE') NOT NULL,
    `route_geometry` JSON NOT NULL,
    `recommendation_score` DOUBLE NULL,
    `recommendation_reason` VARCHAR(500) NULL,
    `is_recommended` BOOLEAN NOT NULL DEFAULT false,
    `is_selected` BOOLEAN NOT NULL DEFAULT false,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `journey_routes_journey_id_route_rank_idx`(`journey_id`, `route_rank`),
    INDEX `journey_routes_is_recommended_idx`(`is_recommended`),
    UNIQUE INDEX `journey_routes_journey_id_route_rank_key`(`journey_id`, `route_rank`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `journey_segments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `journey_route_id` INTEGER NOT NULL,
    `segment_type` ENUM('WALKING', 'ROAD', 'BUS', 'OTHER') NOT NULL,
    `sequence_number` INTEGER NOT NULL,
    `road_id` INTEGER NULL,
    `bus_trip_id` INTEGER NULL,
    `boarding_stop_id` INTEGER NULL,
    `dropping_stop_id` INTEGER NULL,
    `distance_meters` INTEGER NOT NULL,
    `estimated_duration_seconds` INTEGER NOT NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `journey_segments_journey_route_id_idx`(`journey_route_id`),
    UNIQUE INDEX `journey_segments_journey_route_id_sequence_number_key`(`journey_route_id`, `sequence_number`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `traffic_conditions` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `road_id` INTEGER NOT NULL,
    `congestion_level` ENUM('LOW', 'MODERATE', 'HIGH', 'SEVERE') NOT NULL,
    `average_speed_kmh` DOUBLE NULL,
    `estimated_delay_seconds` INTEGER NULL,
    `data_source` ENUM('OFFICIAL', 'SENSOR', 'USER_REPORT', 'ESTIMATED', 'EXTERNAL_API', 'OTHER') NOT NULL DEFAULT 'ESTIMATED',
    `recorded_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `expires_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `traffic_conditions_road_id_recorded_at_idx`(`road_id`, `recorded_at`),
    INDEX `traffic_conditions_road_id_expires_at_idx`(`road_id`, `expires_at`),
    INDEX `traffic_conditions_congestion_level_idx`(`congestion_level`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `road_closures` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `road_id` INTEGER NOT NULL,
    `closure_reason` VARCHAR(255) NOT NULL,
    `description` TEXT NULL,
    `starts_at` DATETIME(3) NOT NULL,
    `ends_at` DATETIME(3) NULL,
    `closure_status` ENUM('ACTIVE', 'SCHEDULED', 'LIFTED', 'CANCELLED') NOT NULL DEFAULT 'ACTIVE',
    `source` ENUM('OFFICIAL', 'IMPORTED', 'COMMUNITY', 'OSM', 'OTHER') NOT NULL DEFAULT 'OFFICIAL',
    `verified_at` DATETIME(3) NULL,
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `road_closures_road_id_closure_status_idx`(`road_id`, `closure_status`),
    INDEX `road_closures_closure_status_starts_at_ends_at_idx`(`closure_status`, `starts_at`, `ends_at`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_reports` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` VARCHAR(191) NOT NULL,
    `report_type` ENUM('TRAFFIC', 'ROAD_BLOCKAGE', 'SHORTCUT', 'ROAD_DAMAGE', 'OTHER') NOT NULL,
    `road_id` INTEGER NULL,
    `location_id` INTEGER NULL,
    `latitude` DECIMAL(10, 7) NOT NULL,
    `longitude` DECIMAL(10, 7) NOT NULL,
    `title` VARCHAR(200) NOT NULL,
    `description` TEXT NOT NULL,
    `report_status` ENUM('PENDING', 'VERIFIED', 'REJECTED', 'RESOLVED') NOT NULL DEFAULT 'PENDING',
    `created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updated_at` DATETIME(3) NOT NULL,

    INDEX `user_reports_user_id_idx`(`user_id`),
    INDEX `user_reports_report_status_report_type_idx`(`report_status`, `report_type`),
    INDEX `user_reports_road_id_idx`(`road_id`),
    INDEX `user_reports_latitude_longitude_idx`(`latitude`, `longitude`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_preferences` ADD CONSTRAINT `user_preferences_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `roads` ADD CONSTRAINT `roads_from_node_id_fkey` FOREIGN KEY (`from_node_id`) REFERENCES `road_nodes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `roads` ADD CONSTRAINT `roads_to_node_id_fkey` FOREIGN KEY (`to_node_id`) REFERENCES `road_nodes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shortcuts` ADD CONSTRAINT `shortcuts_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shortcuts` ADD CONSTRAINT `shortcuts_submitted_by_fkey` FOREIGN KEY (`submitted_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `shortcuts` ADD CONSTRAINT `shortcuts_verified_by_fkey` FOREIGN KEY (`verified_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_restrictions` ADD CONSTRAINT `road_restrictions_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_restrictions` ADD CONSTRAINT `road_restrictions_reported_by_fkey` FOREIGN KEY (`reported_by`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bus_routes` ADD CONSTRAINT `bus_routes_origin_stop_id_fkey` FOREIGN KEY (`origin_stop_id`) REFERENCES `bus_stops`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bus_routes` ADD CONSTRAINT `bus_routes_destination_stop_id_fkey` FOREIGN KEY (`destination_stop_id`) REFERENCES `bus_stops`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bus_trips` ADD CONSTRAINT `bus_trips_route_id_fkey` FOREIGN KEY (`route_id`) REFERENCES `bus_routes`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bus_stop_times` ADD CONSTRAINT `bus_stop_times_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `bus_trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bus_stop_times` ADD CONSTRAINT `bus_stop_times_stop_id_fkey` FOREIGN KEY (`stop_id`) REFERENCES `bus_stops`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `bus_shapes` ADD CONSTRAINT `bus_shapes_trip_id_fkey` FOREIGN KEY (`trip_id`) REFERENCES `bus_trips`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journeys` ADD CONSTRAINT `journeys_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journeys` ADD CONSTRAINT `journeys_origin_location_id_fkey` FOREIGN KEY (`origin_location_id`) REFERENCES `locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journeys` ADD CONSTRAINT `journeys_destination_location_id_fkey` FOREIGN KEY (`destination_location_id`) REFERENCES `locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journey_routes` ADD CONSTRAINT `journey_routes_journey_id_fkey` FOREIGN KEY (`journey_id`) REFERENCES `journeys`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journey_segments` ADD CONSTRAINT `journey_segments_journey_route_id_fkey` FOREIGN KEY (`journey_route_id`) REFERENCES `journey_routes`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journey_segments` ADD CONSTRAINT `journey_segments_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journey_segments` ADD CONSTRAINT `journey_segments_bus_trip_id_fkey` FOREIGN KEY (`bus_trip_id`) REFERENCES `bus_trips`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journey_segments` ADD CONSTRAINT `journey_segments_boarding_stop_id_fkey` FOREIGN KEY (`boarding_stop_id`) REFERENCES `bus_stops`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `journey_segments` ADD CONSTRAINT `journey_segments_dropping_stop_id_fkey` FOREIGN KEY (`dropping_stop_id`) REFERENCES `bus_stops`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `traffic_conditions` ADD CONSTRAINT `traffic_conditions_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `road_closures` ADD CONSTRAINT `road_closures_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_reports` ADD CONSTRAINT `user_reports_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_reports` ADD CONSTRAINT `user_reports_road_id_fkey` FOREIGN KEY (`road_id`) REFERENCES `roads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `user_reports` ADD CONSTRAINT `user_reports_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
