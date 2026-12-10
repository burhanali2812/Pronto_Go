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
    sendSuccess(res, { provider: await providerService.updateMyProviderProfile(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}
