-- AlterTable
ALTER TABLE `road_nodes` ADD COLUMN `osm_node_id` BIGINT NULL;

-- AlterTable
ALTER TABLE `roads` ADD COLUMN `osm_highway_tag` VARCHAR(64) NULL,
    ADD COLUMN `osm_way_id` BIGINT NULL,
    ADD COLUMN `segment_index` INTEGER NULL;

-- CreateIndex
CREATE UNIQUE INDEX `road_nodes_osm_node_id_key` ON `road_nodes`(`osm_node_id`);

-- CreateIndex
CREATE INDEX `roads_osm_way_id_idx` ON `roads`(`osm_way_id`);

-- CreateIndex
CREATE UNIQUE INDEX `roads_osm_way_id_segment_index_key` ON `roads`(`osm_way_id`, `segment_index`);

