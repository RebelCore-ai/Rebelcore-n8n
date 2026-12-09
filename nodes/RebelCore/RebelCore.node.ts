import type {
	IDataObject,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodePropertyOptions,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';

import { nodeProperties } from './properties';
import { CREDENTIAL, getPaged, idempotencyKey, listOf, rebelCoreRequest } from './transport';

// The most one request may ask for; the node pages past it (offset).
export const PAGE_SIZE = { datasets: 200, tasks: 200, runs: 100 };

/** undefined = Return All; otherwise the Limit. */
function wanted(this: IExecuteFunctions, i: number): number | undefined {
	return (this.getNodeParameter('returnAll', i, false) as boolean)
		? undefined
		: (this.getNodeParameter('limit', i, 50) as number);
}

const SUMMARY_LENGTH: Record<string, string> = {
	short: 'in two or three sentences',
	medium: 'in one or two short paragraphs',
	detailed: 'in detail, keeping every important point',
};
const UNIT_SECONDS: Record<string, number> = { minutes: 60, hours: 3600, days: 86400 };

export function summaryPrompt(text: string, options: IDataObject): string {
	const length = SUMMARY_LENGTH[String(options.length || 'short')] ?? SUMMARY_LENGTH.short;
	const format = options.format === 'bullets' ? ' as bullet points' : '';
	const language = options.language ? ` in ${String(options.language)}` : '';
	const extra = options.instructions ? `\n${String(options.instructions)}` : '';
	return (
		`Summarise the text below ${length}${format}${language}. Use only the text itself.${extra}\n\n` +
		`TEXT:\n"""\n${text}\n"""`
	);
}

export function askPrompt(text: string, question: string): string {
	return `Answer the question from the text below alone.\n\nQUESTION: ${question}\n\nTEXT:\n"""\n${text}\n"""`;
}

export class RebelCore implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'RebelCore',
		name: 'rebelCore',
		icon: { light: 'file:rebelcore.svg', dark: 'file:rebelcore.dark.svg' },
		group: ['transform'],
		version: [1],
		subtitle: '={{$parameter["operation"] + ": " + $parameter["resource"]}}',
		description: 'Summarise text, ask your data, and work with your RebelVault files and Agent tasks',
		defaults: { name: 'RebelCore' },
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		credentials: [{ name: CREDENTIAL, required: true }],
		properties: nodeProperties,
	};

	methods = {
		loadOptions: {
			async getDatasets(this: ILoadOptionsFunctions): Promise<INodePropertyOptions[]> {
				const datasets = await getPaged.call(this, '/datasets', 'items', { pageSize: PAGE_SIZE.datasets, idKey: 'spec_id' });
				return datasets.map((d) => ({
					name: String(d.name ?? d.spec_id),
					value: String(d.spec_id),
					description: [d.status, d.row_count !== undefined ? `${d.row_count} rows` : ''].filter(Boolean).join(' · '),
				}));
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			try {
				const resource = this.getNodeParameter('resource', i) as string;
				const operation = this.getNodeParameter('operation', i) as string;
				const results = await run.call(this, resource, operation, i);
				for (const r of results) out.push({ ...r, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [out];
	}
}

async function run(this: IExecuteFunctions, resource: string, operation: string, i: number): Promise<INodeExecutionData[]> {
	const one = (json: unknown): INodeExecutionData[] => [{ json: (json ?? {}) as IDataObject }];
	const many = (list: IDataObject[]): INodeExecutionData[] => list.map((json) => ({ json }));

	if (resource === 'text') {
		const text = this.getNodeParameter('text', i) as string;
		const prompt =
			operation === 'summarise'
				? summaryPrompt(text, this.getNodeParameter('summaryOptions', i, {}) as IDataObject)
				: askPrompt(text, this.getNodeParameter('question', i) as string);
		const response = (await rebelCoreRequest.call(this, 'POST', '/infer', {
			body: { prompt, context_only: true },
		})) as IDataObject;
		return one({ [operation === 'summarise' ? 'summary' : 'answer']: response.result, ...response });
	}

	if (resource === 'data') {
		if (operation === 'listDatasets') {
			return many(
				await getPaged.call(this, '/datasets', 'items', {
					pageSize: PAGE_SIZE.datasets,
					idKey: 'spec_id',
					wanted: wanted.call(this, i),
				}),
			);
		}
		const options = this.getNodeParameter('askOptions', i, {}) as IDataObject;
		const body: IDataObject = {
			prompt: this.getNodeParameter('question', i) as string,
			spec_ids: this.getNodeParameter('datasetIds', i) as string[],
			mask_to_ai: options.maskToAi ?? true,
			vault_search_enabled: options.searchFiles ?? true,
			personal_files_enabled: options.personalFiles ?? false,
			web_search_enabled: options.webSearch ?? false,
		};
		if (options.sessionId) body.session_id = String(options.sessionId);
		const response = (await rebelCoreRequest.call(this, 'POST', '/infer', { body })) as IDataObject;
		return one({ answer: response.result, ...response });
	}

	if (resource === 'file') {
		if (operation === 'getAll') {
			// GET /files always answers with the whole list (it does not page);
			// Limit keeps the first entries of it.
			const files = listOf(await rebelCoreRequest.call(this, 'GET', '/files'), 'files');
			const limit = wanted.call(this, i);
			return many(limit === undefined ? files : files.slice(0, limit));
		}
		if (operation === 'upload') {
			const field = this.getNodeParameter('binaryPropertyName', i) as string;
			const binary = this.helpers.assertBinaryData(i, field);
			const buffer = await this.helpers.getBinaryDataBuffer(i, field);
			const options = this.getNodeParameter('uploadOptions', i, {}) as IDataObject;
			const name = (options.fileName ? String(options.fileName) : '') || binary.fileName || 'upload.bin';
			const form = new FormData();
			form.append('file', new Blob([new Uint8Array(buffer)], { type: binary.mimeType || 'application/octet-stream' }), name);
			return one(
				await rebelCoreRequest.call(this, 'POST', '/files', {
					body: form,
					headers: { 'Idempotency-Key': idempotencyKey.call(this, i, 'file-upload') },
				}),
			);
		}
		const fileId = encodeURIComponent(this.getNodeParameter('fileId', i) as string);
		if (operation === 'get') return one(await rebelCoreRequest.call(this, 'GET', `/files/${fileId}`));
		if (operation === 'delete') return one(await rebelCoreRequest.call(this, 'DELETE', `/files/${fileId}`));
		if (operation === 'download') {
			const detail = (await rebelCoreRequest.call(this, 'GET', `/files/${fileId}`)) as IDataObject;
			const link = (await rebelCoreRequest.call(this, 'GET', `/files/${fileId}/download`)) as IDataObject;
			// A short-lived signed link to the file itself: no credential is sent to it.
			const data = (await this.helpers.httpRequest({
				method: 'GET',
				url: String(link.download_url),
				encoding: 'arraybuffer',
				json: false,
			})) as ArrayBuffer;
			const field = this.getNodeParameter('outputBinaryPropertyName', i) as string;
			const fileName = String(detail.file_name ?? detail.FileName ?? detail.name ?? 'file');
			const mimeType = detail.mime_type ?? detail.MimeType;
			const binary = await this.helpers.prepareBinaryData(
				Buffer.from(data),
				fileName,
				mimeType ? String(mimeType) : undefined,
			);
			return [{ json: detail, binary: { [field]: binary } }];
		}
	}

	if (resource === 'task') {
		if (operation === 'getAll') {
			return many(
				await getPaged.call(this, '/tasks', 'tasks', { pageSize: PAGE_SIZE.tasks, idKey: 'task_id', wanted: wanted.call(this, i) }),
			);
		}
		if (operation === 'create') {
			const fields = this.getNodeParameter('createFields', i, {}) as IDataObject;
			const body: IDataObject = {
				title: this.getNodeParameter('title', i) as string,
				prompt: this.getNodeParameter('prompt', i) as string,
				email_results: fields.emailResults ?? true,
			};
			if (fields.maxRuns) body.max_runs = Number(fields.maxRuns);
			if (this.getNodeParameter('schedule', i) === 'repeat') {
				const every = this.getNodeParameter('every', i) as number;
				body.cadence_seconds = Math.max(60, Math.round(every * (UNIT_SECONDS[this.getNodeParameter('unit', i) as string] ?? 86400)));
			} else {
				const runAt = this.getNodeParameter('runAt', i, '') as string;
				body.run_at = runAt ? new Date(runAt).toISOString() : new Date().toISOString();
			}
			return one(
				await rebelCoreRequest.call(this, 'POST', '/tasks', {
					body,
					headers: { 'Idempotency-Key': idempotencyKey.call(this, i, 'task-create') },
				}),
			);
		}
		const taskId = encodeURIComponent(this.getNodeParameter('taskId', i) as string);
		if (operation === 'get') return one(await rebelCoreRequest.call(this, 'GET', `/tasks/${taskId}`));
		if (operation === 'delete') return one(await rebelCoreRequest.call(this, 'DELETE', `/tasks/${taskId}`));
		if (operation === 'getRuns') {
			return many(
				await getPaged.call(this, `/tasks/${taskId}/runs`, 'runs', {
					pageSize: PAGE_SIZE.runs,
					idKey: 'run_id',
					wanted: wanted.call(this, i),
				}),
			);
		}
		if (operation === 'update') {
			const fields = this.getNodeParameter('updateFields', i, {}) as IDataObject;
			const body: IDataObject = {};
			if (fields.title) body.title = fields.title;
			if (fields.prompt) body.prompt = fields.prompt;
			if (fields.status) body.status = fields.status;
			if (fields.emailResults !== undefined) body.email_results = fields.emailResults;
			if (fields.everyMinutes) body.cadence_seconds = Math.max(60, Math.round(Number(fields.everyMinutes) * 60));
			return one(await rebelCoreRequest.call(this, 'PATCH', `/tasks/${taskId}`, { body }));
		}
	}

	throw new NodeOperationError(this.getNode(), `Unsupported operation "${operation}" for "${resource}"`, { itemIndex: i });
}
