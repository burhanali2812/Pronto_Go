import * as requestService from "../services/request.service.js";
import { transcribeToUrdu } from "../services/speech/speech.service.js";
import { sendSuccess } from "../utils/response.js";

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

export const options = handle(async (req) => ({ options: await requestService.getRequestOptions(req.user.id) }));
export const uploadImage = handle(async (req) => ({ image: await requestService.uploadRequestImage(req.user.id, req.file.buffer) }), 201);
export const deleteImage = handle(async (req) => {
  await requestService.removePendingImage(req.user.id, req.params.id);
  return null;
});
export const create = handle(async (req) => ({ request: await requestService.createRequest(req.user.id, req.body) }), 201);
export const list = handle(async (req) => ({ requests: await requestService.listMyRequests(req.user.id) }));
export const get = handle(async (req) => ({ request: await requestService.getMyRequest(req.user.id, req.params.id) }));
export const expand = handle(async (req) => ({ request: await requestService.expandMyRequest(req.user.id, req.params.id, req.body.radiusKm) }));
export const acceptOffer = handle(async (req) => ({ request: await requestService.acceptMyOffer(req.user.id, req.params.id, req.params.offerId) }));
export const rejectOffer = handle(async (req) => ({ request: await requestService.rejectMyOffer(req.user.id, req.params.id, req.params.offerId) }));
export const cancel = handle(async (req) => ({ request: await requestService.cancelMyRequest(req.user.id, req.params.id, req.body) }));

export const combinable = handle(async (req) => requestService.getCombinableServices(req.validatedQuery.categoryIds));

export const transcribe = handle(async (req) =>
  transcribeToUrdu(req.file.buffer, { mimeType: req.file.mimetype, filename: req.file.originalname || "voice.webm" }),
);

export async function imageFile(req, res, next) {
  try {
    const file = await requestService.getRequestImageFile(req.params.id, req.user);
    res.set({ "Content-Type": file.contentType, "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-site" });
    res.send(file.buffer);
  } catch (error) {
    next(error);
  }
}
