import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	IHttpRequestOptions,
	ILoadOptionsFunctions,
	JsonObject,
} from 'n8n-workflow';
import { NodeApiError } from 'n8n-workflow';

export const CREDENTIAL = 'rebelCoreApi';
export const DEFAULT_BASE_URL = 'https://api.rebelcore.ai';

type Context = IExecuteFunctions | ILoadOptionsFunctions;

export async function apiBase(this: Context): Promise<string> {
	const credentials = await this.getCredentials(CREDENTIAL);
	return String(credentials.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, '') + '/api/v1';
}

/** A call to the RebelCore public API with the node's credential. */
export async function rebelCoreRequest(
	this: Context,
	method: IHttpRequestMethods,
	path: string,
	options: { body?: unknown; qs?: IDataObject; headers?: IDataObject; json?: boolean } = {},
): Promise<unknown> {
	const request: IHttpRequestOptions = {
		method,
		url: (await apiBase.call(this)) + path,
		json: options.json ?? true,
		headers: { Accept: 'application/json', ...(options.headers ?? {}) },
	};
	if (options.body !== undefined) request.body = options.body as IHttpRequestOptions['body'];
	if (options.qs) request.qs = options.qs;
	try {
		return await this.helpers.httpRequestWithAuthentication.call(this, CREDENTIAL, request);
	} catch (error) {
		throw new NodeApiError(this.getNode(), error as JsonObject, { message: errorMessage(error) });
	}
}

/** RebelCore answers errors as {"detail": "..."} or {"detail": {"code", "message"}}. */
export function errorMessage(error: unknown): string {
	const e = error as { response?: { data?: unknown }; cause?: { response?: { data?: unknown } }; message?: string };
	const data = (e?.response?.data ?? e?.cause?.response?.data) as { detail?: unknown } | undefined;
	const detail = data?.detail;
	if (typeof detail === 'string' && detail) return detail;
	if (detail && typeof detail === 'object') {
		const d = detail as { message?: string; code?: string };
		if (d.message) return d.code ? `${d.message} (${d.code})` : d.message;
		if (d.code) return d.code;
	}
	return e?.message || 'RebelCore request failed';
}

/** Same execution and item → same key, so n8n's retries never create twice. */
export function idempotencyKey(this: IExecuteFunctions, itemIndex: number, operation: string): string {
	const execution = String(this.getExecutionId?.() ?? 'manual');
	return `n8n-${execution}-${this.getNode().id}-${itemIndex}-${operation}`.replace(/[^A-Za-z0-9._:-]/g, '').slice(0, 120);
}

/** A list answer ({"files": [...]}, {"tasks": [...]}, {"items": [...]}) as n8n items. */
export function listOf(response: unknown, key: string): IDataObject[] {
	const value = (response as IDataObject | undefined)?.[key];
	return Array.isArray(value) ? (value as IDataObject[]) : [];
}
