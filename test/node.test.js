// Tests for the RebelCore n8n node and credential, run against the built
// package (npm test builds first). n8n's request helpers are stood in, so
// these check what the node sends and what it gives back to the workflow.
const { test } = require('node:test');
const assert = require('node:assert/strict');

const { RebelCore, summaryPrompt } = require('../dist/nodes/RebelCore/RebelCore.node.js');
const { RebelCoreApi } = require('../dist/credentials/RebelCoreApi.credentials.js');

function context({ params = {}, items = [{ json: {} }], responses = [], continueOnFail = false, binary } = {}) {
	const calls = [];
	const queue = [...responses];
	const ctx = {
		calls,
		getInputData: () => items,
		getNodeParameter: (name, _i, fallback) => (name in params ? params[name] : fallback),
		getCredentials: async () => ({ baseUrl: 'https://api.example.test/' }),
		getNode: () => ({ id: 'node-1', name: 'RebelCore', type: 'rebelCore', typeVersion: 1, parameters: {} }),
		getExecutionId: () => 'exec-42',
		continueOnFail: () => continueOnFail,
		helpers: {
			httpRequestWithAuthentication: async (credential, options) => {
				calls.push({ credential, ...options });
				const next = queue.shift();
				if (next instanceof Error) throw next;
				return next;
			},
			httpRequest: async (options) => {
				calls.push({ raw: true, ...options });
				return new Uint8Array([1, 2, 3]).buffer;
			},
			assertBinaryData: () => binary,
			getBinaryDataBuffer: async () => Buffer.from('hello'),
			prepareBinaryData: async (buffer, fileName, mimeType) => ({ data: buffer.toString('base64'), fileName, mimeType }),
		},
	};
	return ctx;
}

const node = new RebelCore();
const run = (ctx) => node.execute.call(ctx);

test('summarise sends only the text, as a context-only question', async () => {
	const ctx = context({
		params: { resource: 'text', operation: 'summarise', text: 'The pump failed twice.', summaryOptions: { format: 'bullets', length: 'short' } },
		responses: [{ result: '- Pump failed twice', correlation_id: 'n8n:1' }],
	});
	const [[out]] = await run(ctx);
	const call = ctx.calls[0];
	assert.equal(call.credential, 'rebelCoreApi');
	assert.equal(call.method, 'POST');
	assert.equal(call.url, 'https://api.example.test/api/v1/infer');
	assert.equal(call.body.context_only, true);
	assert.match(call.body.prompt, /bullet points/);
	assert.match(call.body.prompt, /The pump failed twice\./);
	assert.equal(out.json.summary, '- Pump failed twice');
	assert.deepEqual(out.pairedItem, { item: 0 });
});

test('the summary prompt follows the options', () => {
	assert.match(summaryPrompt('x', { length: 'detailed', language: 'Afrikaans' }), /in detail, keeping every important point in Afrikaans/);
	assert.match(summaryPrompt('x', {}), /two or three sentences/);
});

test('asking datasets sends the datasets and the privacy switches', async () => {
	const ctx = context({
		params: { resource: 'data', operation: 'ask', question: 'Overdue bookings?', datasetIds: ['a1', 'b2'], askOptions: { sessionId: 'conv-1', webSearch: true } },
		responses: [{ result: '12 overdue' }],
	});
	const [[out]] = await run(ctx);
	assert.deepEqual(ctx.calls[0].body, {
		prompt: 'Overdue bookings?',
		spec_ids: ['a1', 'b2'],
		mask_to_ai: true,
		vault_search_enabled: true,
		personal_files_enabled: false,
		web_search_enabled: true,
		session_id: 'conv-1',
	});
	assert.equal(out.json.answer, '12 overdue');
});

test('a list becomes one item per entry', async () => {
	const ctx = context({
		params: { resource: 'data', operation: 'listDatasets', returnAll: false, limit: 50 },
		responses: [{ items: [{ spec_id: 'a' }, { spec_id: 'b' }] }],
	});
	const [out] = await run(ctx);
	assert.deepEqual(out.map((o) => o.json.spec_id), ['a', 'b']);
	assert.deepEqual(ctx.calls[0].qs, { limit: 50, offset: 0 });
	assert.equal(ctx.calls.length, 1); // a short page is the last
});

// ── paging (n8n review, 2026-12-09) ─────────────────────────────────────
const ids = (prefix, from, count, key) => Array.from({ length: count }, (_, n) => ({ [key]: `${prefix}${from + n}` }));

test('Return All follows the offset until a short page (tasks, 200 a page)', async () => {
	const ctx = context({
		params: { resource: 'task', operation: 'getAll', returnAll: true },
		responses: [{ tasks: ids('t', 0, 200, 'task_id') }, { tasks: ids('t', 200, 200, 'task_id') }, { tasks: ids('t', 400, 7, 'task_id') }],
	});
	const [out] = await run(ctx);
	assert.equal(out.length, 407);
	assert.deepEqual(ctx.calls.map((c) => c.qs), [{ limit: 200, offset: 0 }, { limit: 200, offset: 200 }, { limit: 200, offset: 400 }]);
	assert.ok(ctx.calls.every((c) => c.url.endsWith('/api/v1/tasks')));
});

test('a Limit above one page pages to exactly that many (runs, 100 a page)', async () => {
	const ctx = context({
		params: { resource: 'task', operation: 'getRuns', taskId: 'task 1', returnAll: false, limit: 150 },
		responses: [{ runs: ids('r', 0, 100, 'run_id') }, { runs: ids('r', 100, 50, 'run_id') }],
	});
	const [out] = await run(ctx);
	assert.equal(out.length, 150);
	assert.deepEqual(ctx.calls.map((c) => c.qs), [{ limit: 100, offset: 0 }, { limit: 50, offset: 100 }]);
	assert.ok(ctx.calls[0].url.endsWith('/api/v1/tasks/task%201/runs'));
	// No request ever asks for more than the endpoint allows.
	assert.ok(ctx.calls.every((c) => c.qs.limit <= 100));
});

test('a Limit within one page is one request', async () => {
	const ctx = context({ params: { resource: 'task', operation: 'getAll', returnAll: false, limit: 20 }, responses: [{ tasks: ids('t', 0, 20, 'task_id') }] });
	const [out] = await run(ctx);
	assert.equal(out.length, 20);
	assert.deepEqual(ctx.calls.map((c) => c.qs), [{ limit: 20, offset: 0 }]);
});

test('datasets page too, and an exact last page ends on the empty page after it', async () => {
	const ctx = context({
		params: { resource: 'data', operation: 'listDatasets', returnAll: true },
		responses: [{ items: ids('s', 0, 200, 'spec_id') }, { items: [] }],
	});
	const [out] = await run(ctx);
	assert.equal(out.length, 200);
	assert.deepEqual(ctx.calls.map((c) => c.qs), [{ limit: 200, offset: 0 }, { limit: 200, offset: 200 }]);
});

test('a server that ignores the offset cannot make the node loop', async () => {
	const page = { items: ids('s', 0, 200, 'spec_id') };
	const ctx = context({ params: { resource: 'data', operation: 'listDatasets', returnAll: true }, responses: [page, page, page] });
	const [out] = await run(ctx);
	assert.equal(out.length, 200); // the repeated page added nothing, so paging stopped
	assert.equal(ctx.calls.length, 2);
});

test('file Get Many: the endpoint returns the whole list; Limit keeps the first entries', async () => {
	const files = { files: ids('f', 0, 30, 'file_id') };
	const limited = context({ params: { resource: 'file', operation: 'getAll', returnAll: false, limit: 5 }, responses: [files] });
	const [first] = await run(limited);
	assert.deepEqual(first.map((o) => o.json.file_id), ['f0', 'f1', 'f2', 'f3', 'f4']);
	assert.equal(limited.calls.length, 1);
	assert.equal(limited.calls[0].qs, undefined);
	const all = context({ params: { resource: 'file', operation: 'getAll', returnAll: true }, responses: [files] });
	const [everything] = await run(all);
	assert.equal(everything.length, 30);
});

test('the dataset picker lists every dataset across pages', async () => {
	const ctx = context({ responses: [{ items: ids('s', 0, 200, 'spec_id') }, { items: [{ spec_id: 'last', name: 'Last' }] }] });
	const options = await node.methods.loadOptions.getDatasets.call(ctx);
	assert.equal(options.length, 201);
	assert.equal(options[200].value, 'last');
});

test('list operations offer Return All and a Limit shown only without it, in the form', () => {
	const props = node.description.properties;
	for (const [resource, operation] of [['task', 'getAll'], ['task', 'getRuns'], ['data', 'listDatasets'], ['file', 'getAll']]) {
		const shownFor = (p) => p.displayOptions?.show?.resource?.includes(resource) && p.displayOptions?.show?.operation?.includes(operation);
		const returnAll = props.find((p) => p.name === 'returnAll' && shownFor(p));
		const limit = props.find((p) => p.name === 'limit' && shownFor(p));
		assert.ok(returnAll, `${resource} ${operation}: Return All`);
		assert.ok(limit, `${resource} ${operation}: Limit`);
		assert.deepEqual(limit.displayOptions.show.returnAll, [false]);
		// The node pages, so a Limit has no ceiling that a single request would cut.
		assert.equal(limit.typeOptions.maxValue, undefined);
		assert.equal(limit.typeOptions.minValue, 1);
	}
});

test('optional upload settings sit in an Options collection, not the top of the form', () => {
	const props = node.description.properties;
	assert.equal(props.find((p) => p.name === 'fileName'), undefined);
	const options = props.find((p) => p.name === 'uploadOptions');
	assert.equal(options.type, 'collection');
	assert.deepEqual(options.options.map((o) => o.name), ['fileName']);
});

test('upload saves under the name given in Options', async () => {
	const ctx = context({
		params: { resource: 'file', operation: 'upload', binaryPropertyName: 'data', uploadOptions: { fileName: 'March invoice.pdf' } },
		binary: { fileName: 'scan001.pdf', mimeType: 'application/pdf' },
		responses: [{ file_id: 'f1' }],
	});
	await run(ctx);
	assert.equal(ctx.calls[0].body.get('file').name, 'March invoice.pdf');
});

test('upload sends the file as multipart with a key that makes retries safe', async () => {
	const params = { resource: 'file', operation: 'upload', binaryPropertyName: 'data', uploadOptions: {} };
	const binary = { fileName: 'invoice.pdf', mimeType: 'application/pdf' };
	const first = context({ params, binary, responses: [{ file_id: 'f1' }] });
	const again = context({ params, binary, responses: [{ file_id: 'f1' }] });
	await run(first);
	await run(again);
	const call = first.calls[0];
	assert.equal(call.url, 'https://api.example.test/api/v1/files');
	assert.ok(call.body instanceof FormData);
	assert.equal(call.body.get('file').name, 'invoice.pdf');
	assert.equal(call.headers['Idempotency-Key'], again.calls[0].headers['Idempotency-Key']);
	assert.match(call.headers['Idempotency-Key'], /^n8n-exec-42-node-1-0-file-upload$/);
});

test('download fetches the signed link without the credential and returns binary', async () => {
	const ctx = context({
		params: { resource: 'file', operation: 'download', fileId: 'f 1', outputBinaryPropertyName: 'data' },
		responses: [{ file_id: 'f 1', file_name: 'report.xlsx', mime_type: 'application/vnd.ms-excel' }, { download_url: 'https://blob.example.test/x?sig=1' }],
	});
	const [[out]] = await run(ctx);
	assert.equal(ctx.calls[0].url, 'https://api.example.test/api/v1/files/f%201');
	assert.equal(ctx.calls[1].url, 'https://api.example.test/api/v1/files/f%201/download');
	assert.equal(ctx.calls[2].raw, true);
	assert.equal(ctx.calls[2].url, 'https://blob.example.test/x?sig=1');
	assert.equal(ctx.calls[2].credential, undefined);
	assert.equal(out.binary.data.fileName, 'report.xlsx');
});

test('a repeating task becomes a cadence in seconds; a one-off runs now if no time is given', async () => {
	const repeat = context({
		params: { resource: 'task', operation: 'create', title: 'Weekly', prompt: 'Report', schedule: 'repeat', every: 7, unit: 'days', createFields: {} },
		responses: [{ task_id: 't1' }],
	});
	await run(repeat);
	assert.equal(repeat.calls[0].body.cadence_seconds, 604800);
	assert.equal(repeat.calls[0].body.email_results, true);
	assert.ok(repeat.calls[0].headers['Idempotency-Key']);
	const once = context({
		params: { resource: 'task', operation: 'create', title: 'Now', prompt: 'Report', schedule: 'once', runAt: '', createFields: { maxRuns: 1 } },
		responses: [{ task_id: 't2' }],
	});
	await run(once);
	assert.ok(!Number.isNaN(Date.parse(once.calls[0].body.run_at)));
	assert.equal(once.calls[0].body.max_runs, 1);
});

test('pausing a task sends only what changes', async () => {
	const ctx = context({ params: { resource: 'task', operation: 'update', taskId: 't1', updateFields: { status: 'paused' } }, responses: [{ status: 'paused' }] });
	await run(ctx);
	assert.equal(ctx.calls[0].method, 'PATCH');
	assert.deepEqual(ctx.calls[0].body, { status: 'paused' });
});

function apiError(status, detail) {
	const error = new Error(`Request failed with status code ${status}`);
	error.response = { status, data: { detail } };
	return error;
}

test("RebelCore's own error message reaches the workflow", async () => {
	const ctx = context({
		params: { resource: 'task', operation: 'delete', taskId: 't1' },
		responses: [apiError(403, { code: 'read_only_token', message: 'This token can only read and ask.' })],
	});
	await assert.rejects(run(ctx), /This token can only read and ask\. \(read_only_token\)/);
});

test('with Continue on fail, a failed item becomes an error item', async () => {
	const ctx = context({
		params: { resource: 'task', operation: 'get', taskId: 'missing' },
		responses: [apiError(404, 'task not found')],
		continueOnFail: true,
	});
	const [[out]] = await run(ctx);
	assert.match(out.json.error, /task not found/);
});

test('the dataset picker lists name and id', async () => {
	const ctx = context({ responses: [{ items: [{ spec_id: 's1', name: 'Fleet bookings', status: 'ready', row_count: 1543 }] }] });
	const options = await node.methods.loadOptions.getDatasets.call(ctx);
	assert.deepEqual(options, [{ name: 'Fleet bookings', value: 's1', description: 'ready · 1543 rows' }]);
});

test('the credential uses a personal access token as it is, and signs an API user in', async () => {
	const credential = new RebelCoreApi();
	const pat = await credential.preAuthentication.call({ helpers: {} }, { authType: 'personalAccessToken', accessToken: ' rcp1_abc ' });
	assert.deepEqual(pat, { sessionToken: 'rcp1_abc' });
	const seen = [];
	const helper = { helpers: { httpRequest: async (o) => { seen.push(o); return { token: 'api-token' }; } } };
	const api = await credential.preAuthentication.call(helper, { authType: 'apiUser', username: 'u', password: 'p', baseUrl: 'https://api.example.test/' });
	assert.deepEqual(api, { sessionToken: 'api-token' });
	assert.equal(seen[0].url, 'https://api.example.test/api/v1/authorize');
	assert.equal(credential.authenticate.properties.headers.Authorization, '=Bearer {{$credentials.sessionToken}}');
	assert.equal(credential.authenticate.properties.headers['X-RebelCore-Client'], 'n8n-nodes-rebelcore');
});
