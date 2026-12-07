// Smaller copies of product images: uploads/w500/<name> (cards, thumbnails) and uploads/w1000/<name>
// (product page, banners). The file name stays the same so the front end can pick a size from the path.
export const SIZES = [500, 1000]

let sharpMod
export async function resizeImage(buf, width) {
  sharpMod ||= (await import('sharp')).default // loaded only when an image is processed
  return sharpMod(buf).rotate().resize({ width, height: width, fit: 'inside', withoutEnlargement: true }).webp({ quality: 78, effort: 4 }).toBuffer()
}
