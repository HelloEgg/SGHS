export const PHOTO_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
] as const;
export type PhotoMime = (typeof PHOTO_MIME_TYPES)[number];
export const MAX_PHOTOS = 5;
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
export const MAX_PHOTO_TOTAL_BYTES = 15 * 1024 * 1024;
export const MAX_PHOTO_ALT_LENGTH = 200;

export type StoredNewsPhoto = {
  id: string;
  alt: string;
  mime: PhotoMime;
  size?: number;
};

export function newsPhotoUrl(articleId: string, photoId: string) {
  return `/api/news/${encodeURIComponent(articleId)}/photos/${encodeURIComponent(photoId)}`;
}

export function newsPhotoKey(articleId: string, photoId: string) {
  return `news/${articleId}/${photoId}`;
}
