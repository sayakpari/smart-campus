import { getPagination, buildMeta } from '../utils/pagination.js';
import { sendSuccess } from '../utils/apiResponse.js';

/** Runs a paginated list service and sends the standard response with meta. */
export async function sendList(req, res, listFn, ...extra) {
  const query = req.validated?.query || {};
  const pg = getPagination(query);
  const { items, total } = await listFn(query, pg, ...extra);
  return sendSuccess(res, { data: items, meta: buildMeta(pg, total) });
}
