import * as providerService from "../services/provider.service.js";
import * as providerRequests from "../services/providerRequest.service.js";
import * as offers from "../services/offer.service.js";
import { sendSuccess } from "../utils/response.js";

export async function getMe(req, res, next) {
  try {
    sendSuccess(res, { provider: await providerService.getMyProviderProfile(req.user.id) });
  } catch (error) {
    next(error);
  }
}

export async function updateMe(req, res, next) {
  try {
    sendSuccess(res, { provider: await providerService.updateMyBusiness(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function uploadDocument(req, res, next) {
  try {
    const provider = await providerService.uploadMyDocument(req.user.id, req.params.type, req.file.buffer);
    sendSuccess(res, { provider }, 201);
  } catch (error) {
    next(error);
  }
}

export async function submitVerification(req, res, next) {
  try {
    sendSuccess(res, { provider: await providerService.submitMyVerification(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function setOnline(req, res, next) {
  try {
    sendSuccess(res, await providerService.setMyOnlineStatus(req.user.id, req.body.isOnline));
  } catch (error) {
    next(error);
  }
}

export async function updatePreferences(req, res, next) {
  try {
    sendSuccess(res, await providerRequests.updateMyPreferences(req.user.id, req.body));
  } catch (error) {
    next(error);
  }
}

export async function listIncomingRequests(req, res, next) {
  try {
    sendSuccess(res, await providerRequests.listIncomingRequests(req.user.id));
  } catch (error) {
    next(error);
  }
}

export async function getIncomingRequest(req, res, next) {
  try {
    sendSuccess(res, { request: await providerRequests.getIncomingRequest(req.user.id, req.params.id) });
  } catch (error) {
    next(error);
  }
}

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

export const listRequestWorkers = handle(async (req) => ({ workers: await offers.listWorkersForRequest(req.user.id, req.params.id) }));
export const reserveWorker = handle(async (req) => ({ reservation: await offers.reserveWorkerForRequest(req.user.id, req.params.id, req.body.workerId) }), 201);
export const cancelReservation = handle(async (req) => {
  await offers.cancelReservationForRequest(req.user.id, req.params.id);
  return null;
});
export const submitOffer = handle(async (req) => {
  await offers.submitOfferForRequest(req.user.id, req.params.id, req.body);
  return { request: await providerRequests.getIncomingRequest(req.user.id, req.params.id) };
}, 201);
export const withdrawOffer = handle(async (req) => {
  await offers.withdrawOfferForRequest(req.user.id, req.params.id);
  return { request: await providerRequests.getIncomingRequest(req.user.id, req.params.id) };
});
export const skipRequest = handle(async (req) => {
  await offers.skipRequestForProvider(req.user.id, req.params.id);
  return null;
});
