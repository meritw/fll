import { redirect } from "next/navigation";

import { getMeetingMediaFile } from "@/lib/media";
import { requireUser } from "@/lib/session";
import {
  getStorageObjectBytes,
  isImageContentType,
  openStorageObject,
  putStorageObject,
} from "@/lib/storage";
import { makeThumbnail, thumbnailKey } from "@/lib/thumbnail";

export const runtime = "nodejs";

function thumbResponse(body: BodyInit, contentLength: number | undefined) {
  const headers = new Headers({
    "Content-Type": "image/jpeg",
    "Cache-Control": "private, max-age=86400, stale-while-revalidate=604800",
  });
  if (contentLength !== undefined) {
    headers.set("Content-Length", String(contentLength));
  }
  return new Response(body, { headers });
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await requireUser();

  const { id } = await context.params;
  const media = await getMeetingMediaFile(id);
  if (!media) {
    return new Response("That file is missing.", { status: 404 });
  }
  if (!isImageContentType(media.contentType)) {
    redirect(`/media/${id}`);
  }

  const key = thumbnailKey(id);
  const cached = await openStorageObject(key);
  if (cached) {
    return thumbResponse(cached.stream, cached.contentLength);
  }

  const original = await getStorageObjectBytes(media.objectKey);
  if (!original) {
    return new Response("That file is missing.", { status: 404 });
  }
  const thumb = await makeThumbnail(original);
  if (!thumb) {
    redirect(`/media/${id}`);
  }

  try {
    await putStorageObject(key, thumb);
  } catch (error) {
    console.error("Thumbnail cache write failed", error);
  }
  return thumbResponse(new Uint8Array(thumb), thumb.byteLength);
}
