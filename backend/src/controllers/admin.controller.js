import * as verificationService from "../services/verification.service.js";
import { sendSuccess } from "../utils/response.js";

export async function listProviders(req, res, next) {
  try {
    sendSuccess(res, await verificationService.listProviders(req.validatedQuery));
  } catch (error) {
    next(error);
  }
}

export async function getProvider(req, res, next) {
  try {
    sendSuccess(res, { provider: await verificationService.getProviderForAdmin(req.params.id) });
  } catch (error) {
    next(error);
  }
}

export async function approveProvider(req, res, next) {
  try {
    sendSuccess(res, { provider: await verificationService.approveProvider(req.params.id, req.user.id) });
  } catch (error) {
    next(error);
  }
}

export async function rejectProvider(req, res, next) {
  try {
    sendSuccess(res, { provider: await verificationService.rejectProvider(req.params.id, req.user.id, req.body.reason) });
  } catch (error) {
    next(error);
  }
}
