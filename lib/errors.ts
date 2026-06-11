export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = "ApiError";
  }
}

export function unauthorized(): ApiError {
  return new ApiError(401, "Unauthorized");
}

export function forbidden(): ApiError {
  return new ApiError(403, "Forbidden");
}

export function notFound(what = "Resource"): ApiError {
  return new ApiError(404, `${what} not found`);
}

export function badRequest(message: string): ApiError {
  return new ApiError(400, message);
}
