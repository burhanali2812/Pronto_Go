import { getCategories } from "../services/category.service.js";
import { sendSuccess } from "../utils/response.js";

export async function list(_req, res, next) {
  try {
    sendSuccess(res, { categories: await getCategories() });
  } catch (error) {
    next(error);
  }
}
