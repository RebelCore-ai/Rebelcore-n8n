import type { INodeProperties } from 'n8n-workflow';

const show = (resource: string, operation?: string[]) => ({
	show: operation ? { resource: [resource], operation } : { resource: [resource] },
});

/** Return All, and Limit shown only when Return All is off. The node pages for
 * the user, so any limit is honoured, whatever one request may ask for. */
const returnAllAndLimit = (resource: string, operations: string[]): INodeProperties[] => [
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to return all results or only up to a given limit',
		displayOptions: show(resource, operations),
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 50,
		description: 'Max number of results to return',
		displayOptions: { show: { resource: [resource], operation: operations, returnAll: [false] } },
	},
];

export const resourceProperty: INodeProperties = {
	displayName: 'Resource',
	name: 'resource',
	type: 'options',
	noDataExpression: true,
	options: [
		{ name: 'Data', value: 'data', description: 'Ask questions of your datasets and files' },
		{ name: 'File', value: 'file', description: 'Your RebelVault files' },
		{ name: 'Task', value: 'task', description: 'Agent tasks and scheduled reports' },
		{ name: 'Text', value: 'text', description: 'Summarise or ask about text you pass in' },
	],
	default: 'text',
};

// ── Text ────────────────────────────────────────────────────────────────
const textProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: show('text'),
		options: [
			{ name: 'Ask', value: 'ask', action: 'Ask a question about text', description: 'Answer a question from the text alone' },
			{ name: 'Summarise', value: 'summarise', action: 'Summarise text', description: 'Summarise the text alone' },
		],
		default: 'summarise',
	},
	{
		displayName: 'Text',
		name: 'text',
		type: 'string',
		typeOptions: { rows: 6 },
		required: true,
		default: '',
		description: 'The text to work on, for example an email body or a document',
		displayOptions: show('text'),
	},
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('text', ['ask']),
	},
	{
		displayName: 'Options',
		name: 'summaryOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('text', ['summarise']),
		options: [
			{
				displayName: 'Format',
				name: 'format',
				type: 'options',
				options: [
					{ name: 'Bullet Points', value: 'bullets' },
					{ name: 'Paragraph', value: 'paragraph' },
				],
				default: 'paragraph',
			},
			{
				displayName: 'Instructions',
				name: 'instructions',
				type: 'string',
				default: '',
				description: 'Anything else the summary should do, for example "focus on actions and dates"',
			},
			{
				displayName: 'Language',
				name: 'language',
				type: 'string',
				default: '',
				placeholder: 'English',
				description: 'Language of the summary. Leave empty for the language of the text.',
			},
			{
				displayName: 'Length',
				name: 'length',
				type: 'options',
				options: [
					{ name: 'Detailed', value: 'detailed' },
					{ name: 'Medium', value: 'medium' },
					{ name: 'Short', value: 'short' },
				],
				default: 'short',
			},
		],
	},
];

// ── Data ────────────────────────────────────────────────────────────────
const dataProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: show('data'),
		options: [
			{ name: 'Ask', value: 'ask', action: 'Ask a question of datasets', description: 'Ask a question of one or more datasets' },
			{ name: 'List Datasets', value: 'listDatasets', action: 'List datasets', description: 'List the datasets you may query' },
		],
		default: 'ask',
	},
	...returnAllAndLimit('data', ['listDatasets']),
	{
		displayName: 'Question',
		name: 'question',
		type: 'string',
		typeOptions: { rows: 3 },
		required: true,
		default: '',
		displayOptions: show('data', ['ask']),
	},
	{
		displayName: 'Dataset Names or IDs',
		name: 'datasetIds',
		type: 'multiOptions',
		typeOptions: { loadOptionsMethod: 'getDatasets' },
		required: true,
		default: [],
		description:
			'Choose from the list, or specify IDs using an <a href="https://docs.n8n.io/code/expressions/">expression</a>',
		displayOptions: show('data', ['ask']),
	},
	{
		displayName: 'Options',
		name: 'askOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('data', ['ask']),
		options: [
			{
				displayName: 'Conversation ID',
				name: 'sessionId',
				type: 'string',
				default: '',
				description: 'Send the same ID on follow-up questions to keep the conversation together',
			},
			{
				displayName: 'Mask to AI',
				name: 'maskToAi',
				type: 'boolean',
				default: true,
				description:
					'Whether to take names and other personal details out before the AI sees them. Your organisation can require it.',
			},
			{
				displayName: 'Search Files',
				name: 'searchFiles',
				type: 'boolean',
				default: true,
				description: 'Whether to also search the documents attached to the datasets',
			},
			{
				displayName: 'Search My Files',
				name: 'personalFiles',
				type: 'boolean',
				default: false,
				description: 'Whether to also search your own RebelVault files',
			},
			{
				displayName: 'Search the Web',
				name: 'webSearch',
				type: 'boolean',
				default: false,
				description: 'Whether the answer may also use a web search, where your organisation allows it',
			},
		],
	},
];

// ── File ────────────────────────────────────────────────────────────────
const fileId = (operations: string[]): INodeProperties => ({
	displayName: 'File ID',
	name: 'fileId',
	type: 'string',
	required: true,
	default: '',
	displayOptions: show('file', operations),
});

const fileProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: show('file'),
		options: [
			{ name: 'Delete', value: 'delete', action: 'Delete a file', description: 'Delete a file you own' },
			{ name: 'Download', value: 'download', action: 'Download a file', description: 'Download a file as binary data' },
			{ name: 'Get', value: 'get', action: 'Get a file', description: 'Get a file’s details' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many files', description: 'List the files you can use' },
			{ name: 'Upload', value: 'upload', action: 'Upload a file', description: 'Save a file in your own RebelVault' },
		],
		default: 'upload',
	},
	{
		displayName: 'Input Binary Field',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		hint: 'The name of the input binary field holding the file',
		displayOptions: show('file', ['upload']),
	},
	{
		displayName: 'Options',
		name: 'uploadOptions',
		type: 'collection',
		placeholder: 'Add Option',
		default: {},
		displayOptions: show('file', ['upload']),
		options: [
			{
				displayName: 'File Name',
				name: 'fileName',
				type: 'string',
				default: '',
				description: 'The name to save the file under. Leave empty to keep the file’s own name.',
			},
		],
	},
	...returnAllAndLimit('file', ['getAll']),
	fileId(['delete', 'download', 'get']),
	{
		displayName: 'Put Output File in Field',
		name: 'outputBinaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		hint: 'The name of the output binary field to put the file in',
		displayOptions: show('file', ['download']),
	},
];

// ── Task ────────────────────────────────────────────────────────────────
const taskId = (operations: string[]): INodeProperties => ({
	displayName: 'Task ID',
	name: 'taskId',
	type: 'string',
	required: true,
	default: '',
	displayOptions: show('task', operations),
});

const taskProperties: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: show('task'),
		options: [
			{ name: 'Create', value: 'create', action: 'Create a task', description: 'Run a prompt once or on a schedule' },
			{ name: 'Delete', value: 'delete', action: 'Delete a task' },
			{ name: 'Get', value: 'get', action: 'Get a task' },
			{ name: 'Get Many', value: 'getAll', action: 'Get many tasks' },
			{ name: 'Get Runs', value: 'getRuns', action: 'Get the runs of a task', description: 'Get the results of a task’s runs' },
			{ name: 'Update', value: 'update', action: 'Update a task', description: 'Rename, reword, pause or resume a task' },
		],
		default: 'create',
	},
	{
		displayName: 'Title',
		name: 'title',
		type: 'string',
		required: true,
		default: '',
		displayOptions: show('task', ['create']),
	},
	{
		displayName: 'Prompt',
		name: 'prompt',
		type: 'string',
		typeOptions: { rows: 3 },
		required: true,
		default: '',
		description:
			'What the Agent should do on each run. Asking for a spreadsheet ("as an Excel workbook") makes it a scheduled report.',
		displayOptions: show('task', ['create']),
	},
	{
		displayName: 'Schedule',
		name: 'schedule',
		type: 'options',
		options: [
			{ name: 'Once', value: 'once' },
			{ name: 'Repeat', value: 'repeat' },
		],
		default: 'once',
		displayOptions: show('task', ['create']),
	},
	{
		displayName: 'Run At',
		name: 'runAt',
		type: 'dateTime',
		default: '',
		description: 'When to run. Leave empty to run as soon as possible.',
		displayOptions: { show: { resource: ['task'], operation: ['create'], schedule: ['once'] } },
	},
	{
		displayName: 'Every',
		name: 'every',
		type: 'number',
		typeOptions: { minValue: 1 },
		default: 1,
		displayOptions: { show: { resource: ['task'], operation: ['create'], schedule: ['repeat'] } },
	},
	{
		displayName: 'Unit',
		name: 'unit',
		type: 'options',
		options: [
			{ name: 'Days', value: 'days' },
			{ name: 'Hours', value: 'hours' },
			{ name: 'Minutes', value: 'minutes' },
		],
		default: 'days',
		displayOptions: { show: { resource: ['task'], operation: ['create'], schedule: ['repeat'] } },
	},
	{
		displayName: 'Additional Fields',
		name: 'createFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('task', ['create']),
		options: [
			{
				displayName: 'Email Results',
				name: 'emailResults',
				type: 'boolean',
				default: true,
				description: 'Whether to email you each run’s result',
			},
			{
				displayName: 'Maximum Runs',
				name: 'maxRuns',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 10,
				description: 'Stop after this many runs',
			},
		],
	},
	taskId(['delete', 'get', 'getRuns', 'update']),
	{
		displayName: 'Update Fields',
		name: 'updateFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		displayOptions: show('task', ['update']),
		options: [
			{
				displayName: 'Email Results',
				name: 'emailResults',
				type: 'boolean',
				default: true,
				description: 'Whether to email you each run’s result',
			},
			{ displayName: 'Prompt', name: 'prompt', type: 'string', typeOptions: { rows: 3 }, default: '' },
			{
				displayName: 'Repeat Every (Minutes)',
				name: 'everyMinutes',
				type: 'number',
				typeOptions: { minValue: 1 },
				default: 1440,
				description: 'How often the task runs, in minutes (at least 1)',
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'options',
				options: [
					{ name: 'Active', value: 'active' },
					{ name: 'Paused', value: 'paused' },
				],
				default: 'active',
			},
			{ displayName: 'Title', name: 'title', type: 'string', default: '' },
		],
	},
	...returnAllAndLimit('task', ['getAll', 'getRuns']),
];

export const nodeProperties: INodeProperties[] = [
	resourceProperty,
	...dataProperties,
	...fileProperties,
	...taskProperties,
	...textProperties,
];
