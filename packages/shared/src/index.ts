export interface ApiSuccess<T> {
  success: true;
  data: T;
  meta: {
    requestId: string;
  };
}

export interface ApiFailure {
  success: false;
  error: {
    code: string;
    message: string;
    details?: Array<{
      field: string;
      message: string;
    }>;
  };
  meta: {
    requestId: string;
  };
}

export function apiSuccess<T>(data: T, requestId: string): ApiSuccess<T> {
  return {
    success: true,
    data,
    meta: { requestId },
  };
}

export function apiFailure(
  code: string,
  message: string,
  requestId: string,
  details?: Array<{ field: string; message: string }>,
): ApiFailure {
  return {
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
    meta: { requestId },
  };
}
