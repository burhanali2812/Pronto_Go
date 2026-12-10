import * as addressService from "../services/address.service.js";
import { sendSuccess } from "../utils/response.js";

export async function list(req, res, next) {
  try {
    sendSuccess(res, { addresses: await addressService.listAddresses(req.user.id) });
  } catch (error) {
    next(error);
  }
}

export async function create(req, res, next) {
  try {
    sendSuccess(res, { address: await addressService.addAddress(req.user.id, req.body) }, 201);
  } catch (error) {
    next(error);
  }
}

export async function update(req, res, next) {
  try {
    sendSuccess(res, { address: await addressService.editAddress(req.user.id, req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function remove(req, res, next) {
  try {
    await addressService.removeAddress(req.user.id, req.params.id);
    sendSuccess(res, null, 200, "Address deleted");
  } catch (error) {
    next(error);
  }
}
