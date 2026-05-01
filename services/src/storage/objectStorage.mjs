import { createS3ObjectStorageV4 } from "./s3ObjectStorage.mjs";

export function createObjectStorageV4(config) {
  if (config.storageDriver === "s3") {
    return createS3ObjectStorageV4({
      endpoint: config.storageEndpoint,
      region: config.storageRegion,
      bucket: config.storageBucket,
      accessKeyId: config.storageAccessKeyId,
      secretAccessKey: config.storageSecretAccessKey,
      publicBaseUrl: config.storagePublicBaseUrl,
      keyPrefix: config.storagePrefix,
      forcePathStyle: config.storageForcePathStyle
    });
  }

  throw new Error(`Unsupported storage driver: ${config.storageDriver}`);
}
