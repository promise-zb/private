import { OpenApiApiServer } from '@packages/openapi';
import type {
  CreateStockRequest,
  DeleteStockRequest,
  DeleteStockResponse,
  StockListPage,
  StockRecord,
} from '@packages/openapi/api-server-gen-types';

const stockServerApi = OpenApiApiServer({
  BASE: import.meta.env.VITE_API_SERVER_BASE?.trim() || 'https://api-server.promise-zb.workers.dev',
  errorHandling: { reporter: () => {}, debounceMs: 200 },
});

export type ServerStockRecord = StockRecord;

function apiMessage(result: unknown): string | undefined {
  const body = result as { error?: { message?: unknown }; response?: { data?: { message?: unknown } } };
  const message = body.error?.message ?? body.response?.data?.message;
  return typeof message === 'string' && message.trim() ? message : undefined;
}

/** GET /getStockList 分页列表 */
export async function getStockList(params?: {
  page?: number;
  pageSize?: number;
  stock_code?: string;
}): Promise<StockListPage> {
  const response = await stockServerApi.getStockList({
    query: {
      page: params?.page,
      pageSize: params?.pageSize,
      stock_code: params?.stock_code,
    },
  });
  if (response.data == null) {
    throw new Error(apiMessage(response) || '加载记录列表失败');
  }
  return response.data;
}

/** POST /createStock */
export async function createStock(payload: CreateStockRequest): Promise<ServerStockRecord> {
  const response = await stockServerApi.createStock({ body: payload });
  if (response.data == null) {
    throw new Error(apiMessage(response) || '保存记录失败');
  }
  return response.data;
}

/** POST /deleteStock */
export async function deleteStock(payload: DeleteStockRequest): Promise<DeleteStockResponse> {
  const response = await stockServerApi.deleteStock({ body: payload });
  if (response.data == null) {
    throw new Error(apiMessage(response) || '删除记录失败');
  }
  return response.data;
}
