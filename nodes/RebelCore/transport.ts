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

/** Safety stop for a list that never ends (1000 pages). */
export const MAX_PAGES = 1000;

/**
 * A list that pages with `limit` and `offset`: every page (Return All) or the
 * first `wanted` entries. Requests ask for at most `pageSize` (the endpoint's
 * own maximum) and follow the offset. A short page is the last one. A page with
 * nothing new (by `idKey`) also ends the list, so a server that ignored the
 * offset can never make the node loop.
 */
export async function getPaged(
	this: Context,
	path: string,
	key: string,
	options: { pageSize: number; wanted?: number; idKey: string; qs?: IDataObject },
): Promise<IDataObject[]> {
	const out: IDataObject[] = [];
	const seen = new Set<string>();
	let offset = 0;
	for (let pages = 0; pages < MAX_PAGES; pages++) {
		const size = options.wanted === undefined ? options.pageSize : Math.min(options.pageSize, options.wanted - out.length);
		if (size <= 0) break;
		const response = await rebelCoreRequest.call(this, 'GET', path, { qs: { ...(options.qs ?? {}), limit: size, offset } });
		const page = listOf(response, key);
		let added = 0;
		for (const entry of page) {
			const id = String(entry[options.idKey] ?? '');
			if (id && seen.has(id)) continue;
			if (id) seen.add(id);
			out.push(entry);
			added++;
		}
		if (page.length < size || added === 0) break;
		offset += page.length;
	}
	return out;
}
