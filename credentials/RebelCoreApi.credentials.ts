import type {
	IAuthenticateGeneric,
	ICredentialDataDecryptedObject,
	ICredentialTestRequest,
	ICredentialType,
	IHttpRequestHelper,
	INodeProperties,
} from 'n8n-workflow';

export class RebelCoreApi implements ICredentialType {
	name = 'rebelCoreApi';

	displayName = 'RebelCore API';

	icon = { light: 'file:../nodes/RebelCore/rebelcore.svg', dark: 'file:../nodes/RebelCore/rebelcore.dark.svg' } as const;

	documentationUrl = 'https://docs.rebelcore.ai/integration/personal-access-tokens/';

	properties: INodeProperties[] = [
		{
			displayName: 'Authentication',
			name: 'authType',
			type: 'options',
			options: [
				{
					name: 'Personal Access Token',
					value: 'personalAccessToken',
					description: 'Act as yourself. Make a token in the RebelCore Agent under Connections.',
				},
				{
					name: 'API User',
					value: 'apiUser',
					description: "Your organisation's API user. It can summarise and ask questions of datasets, but has no files or tasks of its own.",
				},
			],
			default: 'personalAccessToken',
		},
		{
			displayName: 'Personal Access Token',
			name: 'accessToken',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			placeholder: 'rcp1_…',
			displayOptions: { show: { authType: ['personalAccessToken'] } },
		},
		{
			displayName: 'Username',
			name: 'username',
			type: 'string',
			default: '',
			displayOptions: { show: { authType: ['apiUser'] } },
		},
		{
			displayName: 'Password',
			name: 'password',
			type: 'string',
			typeOptions: { password: true },
			default: '',
			displayOptions: { show: { authType: ['apiUser'] } },
		},
		{
			displayName: 'API Base URL',
			name: 'baseUrl',
			type: 'string',
			default: 'https://api.rebelcore.ai',
			description: 'Leave as it is unless RebelCore support gives you another address',
		},
		{
			displayName: 'Session Token',
			name: 'sessionToken',
			type: 'hidden',
			typeOptions: { expirable: true, password: true },
			default: '',
		},
	];

	// Runs when the session token is empty or has expired: a personal access
	// token is used as it is; an API user signs in for a 24-hour token.
	async preAuthentication(this: IHttpRequestHelper, credentials: ICredentialDataDecryptedObject) {
		if (credentials.authType !== 'apiUser') {
			return { sessionToken: String(credentials.accessToken ?? '').trim() };
		}
		const base = String(credentials.baseUrl ?? 'https://api.rebelcore.ai').replace(/\/+$/, '');
		const response = (await this.helpers.httpRequest({
			method: 'POST',
			url: `${base}/api/v1/authorize`,
			body: { username: credentials.username, password: credentials.password },
			json: true,
		})) as { token?: string };
		return { sessionToken: String(response?.token ?? '') };
	}

	authenticate: IAuthenticateGeneric = {
		type: 'generic',
		properties: {
			headers: {
				Authorization: '=Bearer {{$credentials.sessionToken}}',
				'X-RebelCore-Client': 'n8n-nodes-rebelcore',
			},
		},
	};

	test: ICredentialTestRequest = {
		request: {
			baseURL: '={{$credentials.baseUrl.replace(/\\/+$/, "")}}/api/v1',
			url: '/me',
			method: 'GET',
		},
	};
}
