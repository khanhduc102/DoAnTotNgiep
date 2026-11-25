-- AlterTable
ALTER TABLE `users` ADD COLUMN `bio` VARCHAR(300) NULL,
    ADD COLUMN `birthDate` DATE NULL,
    ADD COLUMN `contactHours` VARCHAR(11) NULL,
    ADD COLUMN `gender` ENUM('MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED') NULL,
    ADD COLUMN `occupation` ENUM('STUDENT', 'EMPLOYEE', 'FREELANCER', 'OTHER') NULL;

-- CreateTable
CREATE TABLE `user_habits` (
    `userId` INTEGER NOT NULL,
    `habit` ENUM('NON_SMOKER', 'HAS_PET', 'LATE_NIGHT', 'COOKS') NOT NULL,

    PRIMARY KEY (`userId`, `habit`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tenant_preferences` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `userId` INTEGER NOT NULL,
    `minPrice` INTEGER NULL,
    `maxPrice` INTEGER NULL,
    `province` VARCHAR(100) NULL,
    `ward` VARCHAR(100) NULL,
    `minArea` DOUBLE NULL,
    `moveInDate` DATE NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `tenant_preferences_userId_key`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `tenant_preference_amenities` (
    `preferenceId` INTEGER NOT NULL,
    `amenityId` INTEGER NOT NULL,

    PRIMARY KEY (`preferenceId`, `amenityId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `user_habits` ADD CONSTRAINT `user_habits_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tenant_preferences` ADD CONSTRAINT `tenant_preferences_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tenant_preference_amenities` ADD CONSTRAINT `tenant_preference_amenities_preferenceId_fkey` FOREIGN KEY (`preferenceId`) REFERENCES `tenant_preferences`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `tenant_preference_amenities` ADD CONSTRAINT `tenant_preference_amenities_amenityId_fkey` FOREIGN KEY (`amenityId`) REFERENCES `amenities`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
