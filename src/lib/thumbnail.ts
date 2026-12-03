import sharp from "sharp";

const WIDTH = 640;
const HEIGHT = 480;

export function thumbnailKey(mediaId: string) {
  return `thumbs/${mediaId}-${WIDTH}x${HEIGHT}.jpg`;
}

export async function makeThumbnail(original: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(original)
      .rotate()
      .resize(WIDTH, HEIGHT, { fit: "cover" })
      .jpeg({ quality: 75, mozjpeg: true })
      .toBuffer();
  } catch {
    return null;
  }
}
