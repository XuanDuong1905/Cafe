import type { ApiError, CatalogErrorCode } from '@cafe/contracts';

export class CatalogError extends Error {
  public readonly statusCode: number;
  public readonly code: CatalogErrorCode;
  public readonly details?: Record<string, unknown>;

  constructor(
    statusCode: number,
    code: CatalogErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'CatalogError';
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
