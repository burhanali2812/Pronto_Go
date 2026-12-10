import * as notifications from "../services/notifications/notification.service.js";
import { sendSuccess } from "../utils/response.js";

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    sendSuccess(res, await fn(req), status);
  } catch (error) {
    next(error);
  }
};

export const list = handle((req) => notifications.listMyNotifications(req.user.id, req.validatedQuery));
export const read = handle((req) => notifications.readNotification(req.user.id, req.params.id));
export const readAll = handle((req) => notifications.readAllNotifications(req.user.id));
export const registerDevice = handle(async (req) => {
  await notifications.registerDevice(req.user.id, req.body.token, req.get("user-agent"));
  return null;
}, 201);
export const unregisterDevice = handle(async (req) => {
  await notifications.unregisterDevice(req.user.id, req.body.token);
  return null;
});
