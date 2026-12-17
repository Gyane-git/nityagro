ALTER TABLE `categories`
  MODIFY COLUMN `categoryDescription` TEXT NULL,
  ADD COLUMN `canonicalUrl` TEXT NULL,
  ADD COLUMN `openGraphTitle` VARCHAR(255) NULL,
  ADD COLUMN `openGraphDescription` TEXT NULL,
  ADD COLUMN `openGraphImage` TEXT NULL;

ALTER TABLE `comboProduct`
  ADD COLUMN `seoTitle` VARCHAR(255) NULL,
  ADD COLUMN `seoDescription` TEXT NULL,
  ADD COLUMN `focusKeyword` VARCHAR(255) NULL,
  ADD COLUMN `canonicalUrl` TEXT NULL,
  ADD COLUMN `openGraphTitle` VARCHAR(255) NULL,
  ADD COLUMN `openGraphDescription` TEXT NULL,
  ADD COLUMN `openGraphImage` TEXT NULL,
  ADD COLUMN `imageAltText` VARCHAR(500) NULL;

ALTER TABLE `banner`
  MODIFY COLUMN `bannerDescription` TEXT NULL,
  ADD COLUMN `seoTitle` VARCHAR(255) NULL,
  ADD COLUMN `seoDescription` TEXT NULL,
  ADD COLUMN `focusKeyword` VARCHAR(255) NULL;

ALTER TABLE `faqs`
  ADD COLUMN `productId` BIGINT NULL,
  ADD COLUMN `internalLinkLabel` VARCHAR(255) NULL,
  ADD COLUMN `internalLinkUrl` TEXT NULL,
  ADD INDEX `faqs_productId_idx`(`productId`),
  ADD CONSTRAINT `faqs_productId_fkey` FOREIGN KEY (`productId`) REFERENCES `products`(`productId`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `companyInfo`
  MODIFY COLUMN `privacyPolicy` LONGTEXT NOT NULL,
  MODIFY COLUMN `companyInfo` LONGTEXT NULL,
  MODIFY COLUMN `companyDescription` LONGTEXT NULL,
  MODIFY COLUMN `termConditions` LONGTEXT NULL,
  MODIFY COLUMN `returnPolicy` LONGTEXT NULL,
  MODIFY COLUMN `shippingPolicy` LONGTEXT NULL,
  MODIFY COLUMN `companyMission` LONGTEXT NULL,
  ADD COLUMN `aboutContent` LONGTEXT NULL;

CREATE TABLE `blogPosts` (
  `blogPostId` BIGINT NOT NULL AUTO_INCREMENT,
  `title` VARCHAR(255) NOT NULL,
  `slug` VARCHAR(191) NOT NULL,
  `excerpt` TEXT NULL,
  `content` LONGTEXT NOT NULL,
  `coverImage` TEXT NULL,
  `coverImageAlt` VARCHAR(500) NULL,
  `category` VARCHAR(120) NULL,
  `tags` TEXT NULL,
  `authorName` VARCHAR(150) NULL,
  `status` VARCHAR(20) NOT NULL DEFAULT 'draft',
  `publishedAt` DATETIME(3) NULL,
  `seoTitle` VARCHAR(255) NULL,
  `seoDescription` TEXT NULL,
  `focusKeyword` VARCHAR(255) NULL,
  `canonicalUrl` TEXT NULL,
  `openGraphTitle` VARCHAR(255) NULL,
  `openGraphDescription` TEXT NULL,
  `openGraphImage` TEXT NULL,
  `noIndex` BOOLEAN NOT NULL DEFAULT false,
  `noFollow` BOOLEAN NOT NULL DEFAULT false,
  `schemaJson` LONGTEXT NULL,
  `userId` BIGINT NULL,
  `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  `updatedAt` DATETIME(3) NOT NULL,

  UNIQUE INDEX `blogPosts_slug_key`(`slug`),
  INDEX `blogPosts_status_idx`(`status`),
  INDEX `blogPosts_publishedAt_idx`(`publishedAt`),
  INDEX `blogPosts_userId_idx`(`userId`),
  PRIMARY KEY (`blogPostId`),
  CONSTRAINT `blogPosts_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `users`(`userId`) ON DELETE SET NULL ON UPDATE CASCADE
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
