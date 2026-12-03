import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";

import { makeThumbnail } from "./thumbnail";

const RED = [255, 0, 0];
const BLUE = [0, 0, 255];

async function sidewaysPhoto() {
  const width = 1600;
  const height = 800;
  const pixels = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels.set(x < width / 2 ? RED : BLUE, (y * width + x) * 3);
    }
  }
  return sharp(pixels, { raw: { width, height, channels: 3 } })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
}

function isNear(actual: number[], expected: number[]) {
  return actual.every((value, index) => Math.abs(value - expected[index]) < 40);
}

describe("makeThumbnail", () => {
  it("makes an upright 640x480 JPEG from a phone photo stored sideways", async () => {
    const thumb = await makeThumbnail(await sidewaysPhoto());
    assert.ok(thumb);

    const meta = await sharp(thumb).metadata();
    assert.equal(meta.format, "jpeg");
    assert.equal(meta.orientation, undefined);

    const { data, info } = await sharp(thumb).raw().toBuffer({ resolveWithObject: true });
    assert.deepEqual([info.width, info.height], [640, 480]);
    const pixel = (x: number, y: number) => {
      const at = (y * info.width + x) * info.channels;
      return [data[at], data[at + 1], data[at + 2]];
    };
    assert.ok(isNear(pixel(320, 0), RED), `top center is ${pixel(320, 0)}`);
    assert.ok(isNear(pixel(320, 479), BLUE), `bottom center is ${pixel(320, 479)}`);
  });

  it("returns null for bytes it cannot decode", async () => {
    assert.equal(await makeThumbnail(Buffer.from("not an image")), null);
  });
});
