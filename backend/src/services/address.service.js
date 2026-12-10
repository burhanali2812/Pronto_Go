import {
  countAddressesByUser,
  createAddress,
  deleteAddress,
  findAddressForUser,
  listAddressesByUser,
  updateAddress,
} from "../repositories/address.repository.js";
import { httpError } from "../utils/httpError.js";

export const MAX_ADDRESSES = 10;

export function listAddresses(userId) {
  return listAddressesByUser(userId);
}

export async function addAddress(userId, data) {
  const count = await countAddressesByUser(userId);
  if (count >= MAX_ADDRESSES) throw httpError(400, `You can save up to ${MAX_ADDRESSES} addresses`);
  const { isDefault, ...fields } = data;
  // The first address is always the default.
  return createAddress(userId, fields, count === 0 || isDefault === true);
}

async function getOwnedAddress(id, userId) {
  // Same 404 whether the address is missing or belongs to someone else.
  const address = await findAddressForUser(id, userId);
  if (!address) throw httpError(404, "Address not found");
  return address;
}

export async function editAddress(userId, id, data) {
  const address = await getOwnedAddress(id, userId);
  if (data.isDefault === false && address.isDefault) {
    throw httpError(400, "Choose another address as default instead");
  }
  return updateAddress(id, userId, data);
}

export async function removeAddress(userId, id) {
  await getOwnedAddress(id, userId);
  await deleteAddress(id, userId);
}
