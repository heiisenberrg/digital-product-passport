import {
  oneOf,
  pageFrom,
  pageSizeFrom,
  type Params,
  queryOf,
  searchFrom,
} from '@/lib/search/list-params';
import type { PassportListQuery, PassportStatus } from './api';

const STATUSES = [
  'ACTIVE',
  'WITHDRAWN',
] as const satisfies readonly PassportStatus[];

/** The Passports page's search, status tab and page. */
export interface PassportListState {
  q: string;
  /** Undefined is the All tab. */
  status?: PassportStatus;
  page: number;
  pageSize: number;
}

/** From the address bar: ?q=jacket&status=WITHDRAWN&page=2&rows=50. */
export function readPassportList(params: Params): PassportListState {
  return {
    q: searchFrom(params),
    status: oneOf(params.get('status'), STATUSES),
    page: pageFrom(params),
    pageSize: pageSizeFrom(params),
  };
}

export function writePassportList(state: PassportListState): URLSearchParams {
  return queryOf({
    q: state.q,
    status: state.status,
    page: state.page,
    rows: state.pageSize,
  });
}

/** The API query for this state. */
export function passportQuery(state: PassportListState): PassportListQuery {
  return {
    q: state.q || undefined,
    status: state.status,
    page: state.page,
    pageSize: state.pageSize,
  };
}
