import * as providerService from "../services/provider.service.js";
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
