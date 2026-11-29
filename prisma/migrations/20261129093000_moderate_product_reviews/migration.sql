-- Existing product reviews must be approved again by an administrator.
UPDATE `productReview`
SET `reviewStatus` = false;

ALTER TABLE `productReview`
ALTER COLUMN `reviewStatus` SET DEFAULT false;
