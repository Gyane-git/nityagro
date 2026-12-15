CREATE TABLE `seoPages` (
    `seoPageId` BIGINT NOT NULL AUTO_INCREMENT,
    `path` VARCHAR(191) NOT NULL,
    `pageType` VARCHAR(40) NOT NULL DEFAULT 'website',
    `status` VARCHAR(20) NOT NULL DEFAULT 'published',
    `seoTitle` VARCHAR(255) NULL,
    `seoDescription` TEXT NULL,
    `focusKeyword` VARCHAR(255) NULL,
    `keywords` TEXT NULL,
    `canonicalUrl` TEXT NULL,
    `noIndex` BOOLEAN NOT NULL DEFAULT false,
    `noFollow` BOOLEAN NOT NULL DEFAULT false,
    `openGraphTitle` VARCHAR(255) NULL,
    `openGraphDescription` TEXT NULL,
    `openGraphImage` TEXT NULL,
    `twitterCard` VARCHAR(40) NOT NULL DEFAULT 'summary_large_image',
    `schemaJson` LONGTEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `seoPages_path_key`(`path`),
    INDEX `seoPages_status_idx`(`status`),
    PRIMARY KEY (`seoPageId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
