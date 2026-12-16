CREATE TABLE `mcpOAuthClients` (
    `clientId` VARCHAR(80) NOT NULL,
    `clientName` VARCHAR(255) NULL,
    `redirectUris` JSON NOT NULL,
    `tokenEndpointAuthMethod` VARCHAR(30) NOT NULL DEFAULT 'none',
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    PRIMARY KEY (`clientId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `mcpOAuthAuthorizationCodes` (
    `codeHash` CHAR(64) NOT NULL,
    `clientId` VARCHAR(80) NOT NULL,
    `userId` BIGINT NOT NULL,
    `redirectUri` VARCHAR(2048) NOT NULL,
    `scope` VARCHAR(255) NOT NULL,
    `resource` VARCHAR(512) NOT NULL,
    `codeChallenge` VARCHAR(128) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `consumedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `mcpOAuthAuthorizationCodes_clientId_idx`(`clientId`),
    INDEX `mcpOAuthAuthorizationCodes_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`codeHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `mcpOAuthRefreshTokens` (
    `tokenHash` CHAR(64) NOT NULL,
    `clientId` VARCHAR(80) NOT NULL,
    `userId` BIGINT NOT NULL,
    `scope` VARCHAR(255) NOT NULL,
    `resource` VARCHAR(512) NOT NULL,
    `expiresAt` DATETIME(3) NOT NULL,
    `revokedAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    INDEX `mcpOAuthRefreshTokens_clientId_idx`(`clientId`),
    INDEX `mcpOAuthRefreshTokens_userId_idx`(`userId`),
    INDEX `mcpOAuthRefreshTokens_expiresAt_idx`(`expiresAt`),
    PRIMARY KEY (`tokenHash`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
