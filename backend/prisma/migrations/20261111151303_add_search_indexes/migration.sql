-- CreateIndex
CREATE INDEX `posts_status_publishedAt_idx` ON `posts`(`status`, `publishedAt`);

-- CreateIndex
CREATE INDEX `properties_province_district_idx` ON `properties`(`province`, `district`);

-- CreateIndex
CREATE INDEX `rooms_status_price_idx` ON `rooms`(`status`, `price`);

-- CreateIndex
CREATE INDEX `rooms_area_idx` ON `rooms`(`area`);
