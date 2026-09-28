import { Cloudinary } from '@cloudinary/url-gen';

const cloudName = process.env.EXPO_PUBLIC_CLOUDINARY_CLOUD_NAME?.trim();

/**
 * Public Cloudinary delivery client. Upload signing must stay on a trusted server;
 * never expose a Cloudinary API secret through an EXPO_PUBLIC variable.
 */
export const cloudinary = cloudName
  ? new Cloudinary({ cloud: { cloudName }, url: { secure: true } })
  : null;

export function cloudinaryImageUrl(publicId: string) {
  if (!cloudinary || !publicId.trim()) return null;
  return cloudinary.image(publicId.trim()).toURL();
}
