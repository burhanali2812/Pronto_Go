import * as userService from "../services/user.service.js";
import { sendSuccess } from "../utils/response.js";

export async function updateMe(req, res, next) {
  try {
    sendSuccess(res, { user: await userService.updateCurrentUser(req.user.id, req.body) });
  } catch (error) {
    next(error);
  }
}

export async function changePassword(req, res, next) {
  try {
    await userService.changePassword(req.user.id, req.body);
    sendSuccess(res, null, 200, "Password updated");
  } catch (error) {
    next(error);
  }
}
