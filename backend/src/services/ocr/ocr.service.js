// Local OCR with Tesseract.js. Language data ships with @tesseract.js-data/eng (no runtime download).
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import sharp from "sharp";
import { createScheduler, createWorker } from "tesseract.js";

const require = createRequire(import.meta.url);
const LANG_PATH = path.join(path.dirname(require.resolve("@tesseract.js-data/eng/package.json")), "4.0.0_best_int");

let schedulerPromise = null;

function getScheduler() {
  if (!schedulerPromise) {
    schedulerPromise = (async () => {
      const scheduler = createScheduler();
      const worker = await createWorker("eng", 1, {
        langPath: LANG_PATH,
        gzip: true,
        cachePath: path.join(os.tmpdir(), "prontogo-tesseract"),
        logger: () => {},
      });
      scheduler.addWorker(worker);
      return scheduler;
    })().catch((error) => {
      schedulerPromise = null;
      throw error;
    });
  }
  return schedulerPromise;
}

// Grayscale + contrast normalisation + upscale small text improves Tesseract accuracy on phone photos.
async function prepareForOcr(buffer) {
  return sharp(buffer)
    .rotate()
    .resize({ width: 2000, withoutEnlargement: false })
    .grayscale()
    .normalize()
    .sharpen()
    .png()
    .toBuffer();
}

export async function recognizeText(buffer) {
  const scheduler = await getScheduler();
  const { data } = await scheduler.addJob("recognize", await prepareForOcr(buffer));
  return { text: data.text ?? "", confidence: typeof data.confidence === "number" ? data.confidence : null };
}

// Loads the OCR engine in the background at start-up so the first document upload isn't slowed down.
export function warmUpOcr() {
  getScheduler().catch((error) => console.error("OCR warm-up failed:", error.message));
}

export async function shutdownOcr() {
  if (!schedulerPromise) return;
  const scheduler = await schedulerPromise.catch(() => null);
  schedulerPromise = null;
  await scheduler?.terminate();
}
