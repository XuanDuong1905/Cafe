import type { ApiError, AuthErrorCode } from '@cafe/contracts';

export class AuthError extends Error {
  public readonly statusCode: number;
  public readonly code: AuthErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: AuthErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AuthError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }

  public toApiError(): ApiError {
    return this.details
      ? { code: this.code, message: this.message, details: this.details }
      : { code: this.code, message: this.message };
  }
}
