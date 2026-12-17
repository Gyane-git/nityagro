ALTER TABLE `categories`
  ADD COLUMN `seoTitle` VARCHAR(255) NULL,
  ADD COLUMN `seoDescription` TEXT NULL,
  ADD COLUMN `focusKeyword` VARCHAR(255) NULL,
  ADD COLUMN `imageAltText` VARCHAR(500) NULL,
  ADD COLUMN `logoAltText` VARCHAR(500) NULL,
  ADD COLUMN `bannerAltText` VARCHAR(500) NULL;

ALTER TABLE `products`
  ADD COLUMN `seoTitle` VARCHAR(255) NULL,
  ADD COLUMN `seoDescription` TEXT NULL,
  ADD COLUMN `focusKeyword` VARCHAR(255) NULL,
  ADD COLUMN `canonicalUrl` TEXT NULL,
  ADD COLUMN `openGraphTitle` VARCHAR(255) NULL,
  ADD COLUMN `openGraphDescription` TEXT NULL,
  ADD COLUMN `openGraphImage` TEXT NULL,
  ADD COLUMN `imageAltText` VARCHAR(500) NULL,
  ADD COLUMN `productFaqs` LONGTEXT NULL;

ALTER TABLE `banner`
  ADD COLUMN `webImageAltText` VARCHAR(500) NULL,
  ADD COLUMN `mobileImageAltText` VARCHAR(500) NULL,
  ADD COLUMN `cardImageAltText` VARCHAR(500) NULL;

ALTER TABLE `faqs`
  ADD COLUMN `seoTitle` VARCHAR(255) NULL,
  ADD COLUMN `seoDescription` TEXT NULL,
  ADD COLUMN `focusKeyword` VARCHAR(255) NULL;

ALTER TABLE `ProductImage`
  ADD COLUMN `altText` VARCHAR(500) NULL;
