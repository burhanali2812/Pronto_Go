// Creates an Error carrying an HTTP status and a client-safe message.
export function httpError(statusCode, message, details) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.expose = true;
  if (details) error.details = details;
  return error;
}
