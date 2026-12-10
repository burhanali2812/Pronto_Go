import { listActiveCategories } from "../repositories/category.repository.js";

export function getCategories() {
  return listActiveCategories();
}
