export class HttpError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(statusCode: number, code: string, message: string) {
    super(message);
    this.name = 'HttpError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function parsePositiveBigInt(raw: string, fieldName: string): bigint {
  if (!/^\d+$/.test(raw)) {
    throw new HttpError(400, 'INVALID_ID', `Giá trị ${fieldName} không hợp lệ.`);
  }
  const value = BigInt(raw);
  if (value <= 0n) {
    throw new HttpError(400, 'INVALID_ID', `Giá trị ${fieldName} phải là số nguyên dương.`);
  }
  return value;
}
