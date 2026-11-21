-- Địa giới hành chính sau sáp nhập (01/07/2025) chỉ còn tỉnh/thành -> phường/xã:
-- quận/huyện cho phép để trống (địa chỉ cũ vẫn giữ nguyên giá trị), chỉ mục tìm kiếm đổi sang tỉnh + phường.
-- DropIndex
DROP INDEX `properties_province_district_idx` ON `properties`;

-- AlterTable
ALTER TABLE `properties` MODIFY `district` VARCHAR(191) NULL;

-- CreateIndex
CREATE INDEX `properties_province_ward_idx` ON `properties`(`province`, `ward`);
