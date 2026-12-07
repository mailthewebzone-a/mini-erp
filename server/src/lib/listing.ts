import type { Request } from 'express';

// Reads ?page=&limit= from the URL with safe bounds.
export function paging(req: Request, defaultLimit = 10) {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

// Case-insensitive "contains" search that is safe for any user input.
export function searchRegex(value: unknown) {
  if (!value) return null;
  return new RegExp(String(value).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

export function pagedResult<T>(items: T[], total: number, page: number, limit: number) {
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
}
