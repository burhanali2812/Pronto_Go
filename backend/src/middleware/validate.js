import { httpError } from "../utils/httpError.js";

// Validates req[source] against a Zod schema and replaces it with the parsed value.
export function validate(schema, source = "body") {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join("."), message: i.message }));
      return next(httpError(400, "Validation failed", details));
    }
    if (source === "query") {
      Object.defineProperty(req, "validatedQuery", { value: result.data, enumerable: true });
    } else {
      req[source] = result.data;
    }
    next();
  };
}
