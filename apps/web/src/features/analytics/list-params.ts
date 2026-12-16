import { oneOf, type Params } from '@/lib/search/list-params';
import type { Period } from './api';

const PERIODS = ['7', '30', '90'] as const satisfies readonly Period[];
const DEFAULT_PERIOD: Period = '7';
const UUID = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

/** The Analytics page's period, and the product it's narrowed to, if any. */
export interface AnalyticsState {
  days: Period;
  productId?: string;
}

/** From the address bar: ?days=30&product=…; the last 7 days by default. */
export function readAnalytics(params: Params): AnalyticsState {
  const product = params.get('product');
  return {
    days: oneOf(params.get('days'), PERIODS) ?? DEFAULT_PERIOD,
    productId: product && UUID.test(product) ? product : undefined,
  };
}

export function writeAnalytics(state: AnalyticsState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.days !== DEFAULT_PERIOD) params.set('days', state.days);
  if (state.productId) params.set('product', state.productId);
  return params;
}

/** The Analytics page for this state: a Most viewed product's link. */
export function analyticsHref(state: AnalyticsState): string {
  const query = writeAnalytics(state).toString();
  return query ? `/analytics?${query}` : '/analytics';
}
