// Local time in the format <input type="datetime-local"> needs (YYYY-MM-DDTHH:mm).
export function toLocalInput(date) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}
