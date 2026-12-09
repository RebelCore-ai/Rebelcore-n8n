# RebelCore™ nodes for n8n

Use [RebelCore™](https://www.rebelcore.ai) in your n8n workflows and AI agents:

- **Text**: summarise text, or answer a question about it, such as an email, a ticket or a document.
- **Data**: ask questions of your RebelCore datasets in plain language, and list the datasets you may use.
- **File**: save files to your RebelVault, list, download and delete them.
- **Task**: create Agent tasks and scheduled reports, follow their runs, pause and resume them.

Every call goes through the RebelCore public API with your own access. Your organisation's privacy settings apply as they do in the RebelCore Agent: Mask to AI, dataset exposure rules and human review.

## See it work

[![RebelCore nodes in n8n: an AI agent answers from company data](media/rebelcore-n8n-demo-poster.png)](media/rebelcore-n8n-demo.mp4)

**[Watch the 2-minute demo (MP4)](media/rebelcore-n8n-demo.mp4)**, recorded in n8n 3.4.4 against a live RebelCore organisation:

- **Summarise new emails to Slack:** an email goes in, and RebelCore returns a bullet summary.
- **An AI agent with RebelCore tools:** the agent answers a data question from the company's dataset, and summarises a note.

## Install

**Self-hosted n8n:** **Settings → Community Nodes → Install**, then enter `@rebelcore/n8n-nodes-rebelcore`.

See n8n's [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) for other ways.

**Installing by hand** (for example with `npm` in `~/.n8n/nodes`): add `--legacy-peer-deps`. n8n already supplies `n8n-workflow`, and installing it again needs a native build:

```
npm install --legacy-peer-deps @rebelcore/n8n-nodes-rebelcore
```

## Credentials

Add a **RebelCore API** credential and choose how it signs in.

### Personal access token (recommended)

The node acts as you: your datasets, your RebelVault files, your tasks.

1. Your organisation's Super Admin turns on **Customer Settings → Allow personal access tokens** in RebelCore.
2. In the RebelCore Agent, open your initials (top right) → **Connections** → **Create token**.
   - Choose **Read and ask only** if the workflow doesn't need to change anything.
3. Copy the token (it starts with `rcp1_` and is shown once) and paste it into the credential.

Revoke a token at any time under **Connections**. See [Personal access tokens](https://docs.rebelcore.ai/integration/personal-access-tokens/).

### API user

Your organisation's [API user](https://docs.rebelcore.ai/integration/api-users/) (username and password). The node signs in and renews its token itself. An API user can **summarise**, **ask about text** and **ask datasets** (by dataset ID). It has no files or tasks of its own, so **File**, **Task** and **List Datasets** need a personal access token.

The credential's **Test** button calls `GET /api/v1/me` and shows whether the connection works.

## Operations

| Resource | Operation | What it does |
|---|---|---|
| Text | Summarise | Summarises the text you pass in: short, medium or detailed, as a paragraph or bullet points, in any language. Uses only that text. |
| Text | Ask | Answers a question from the text you pass in alone. |
| Data | Ask | Asks a question of one or more datasets (picked from your list, or IDs by expression). It can also search the datasets' documents, your own files and, where your organisation allows, the web. Send a **Conversation ID** to keep follow-up questions together. |
| Data | List Datasets | The datasets you may query, with their IDs. |
| File | Upload | Saves a binary file from the workflow in your own RebelVault, where the Agent can search it. Retries never upload twice. Under **Options**, **File Name** saves it under another name. |
| File | Get / Get Many | A file's details, or every file you can use. |
| File | Download | Downloads a file into a binary field. |
| File | Delete | Deletes a file you own. |
| Task | Create | Runs a prompt once (now or at a time) or repeatedly (every N minutes, hours or days). Asking for an Excel workbook makes it a scheduled report. Results can be emailed to you. |
| Task | Get / Get Many / Get Runs | A task, your tasks, or a task's run results. |
| Task | Update | Renames, rewords, pauses, resumes or reschedules a task. |
| Task | Delete | Deletes a task. |

The list operations (**List Datasets**, file **Get Many**, task **Get Many** and **Get Runs**) have **Return All**, or a **Limit** when it is off. The node fetches page after page for you, so any limit is honoured. File **Get Many** comes back from RebelCore as one whole list; the limit keeps its first entries.

The node can also be used as a **tool by n8n's AI Agent**. On self-hosted n8n, community nodes as tools may need the environment variable `N8N_COMMUNITY_PACKAGES_ALLOW_TOOL_USAGE=true`.

## Templates

Four ready-made, tested workflows to import: summarise new emails to Slack, a morning data question to Microsoft Teams, saving Outlook attachments to RebelVault, and an AI agent with RebelCore tools. See [templates/](templates/).

## Example workflows

- **Summarise incoming email:** Gmail Trigger → RebelCore *Text: Summarise* (Text: `{{ $json.text }}`, Format: bullet points) → Slack.
- **Daily data question:** Schedule Trigger (08:00) → RebelCore *Data: Ask* ("How many bookings are overdue, by branch?") → Microsoft Teams.
- **Keep attachments in RebelVault:** Outlook Trigger (with attachments) → RebelCore *File: Upload* (Input Binary Field: `attachment_0`).
- **Weekly report:** Manual Trigger → RebelCore *Task: Create* (Prompt: "Every Monday, an Excel workbook of last week's workshop bookings by branch", Repeat every 7 days).

## Privacy and security

- The credential is stored encrypted by n8n. The node sends it only to the RebelCore API address in the credential.
- **Text** operations send the text you pass in to RebelCore, which answers from that text alone.
- RebelCore applies your organisation's rules to every call: Mask to AI, dataset exposure, human review, audit and limits.
- Calls from these nodes show as their own channel, **n8n**, in RebelCore's AI Insights.

## Errors

The node shows RebelCore's own message, for example:

| Message | Meaning |
|---|---|
| `invalid token` / `token expired` | Make a new personal access token, or check the API user's password. |
| `personal_access_tokens_disabled` | Your organisation has turned tokens off. |
| `read_only_token` | The token is read-and-ask only. |
| `standard_user_token_required` | Files, tasks and listing datasets need a personal access token, not an API user. |

Turn on **Settings → On Error → Continue** to keep a workflow running past a failed item.

## Compatibility

Tested with n8n 2.x. Requires Node.js 20 or later.

## Links

- [Setup guide for these nodes](https://docs.rebelcore.ai/integration/n8n/)
- [RebelCore documentation](https://docs.rebelcore.ai)
- [RebelCore public API](https://docs.rebelcore.ai/integration/overview/)
- [n8n community nodes](https://docs.n8n.io/integrations/community-nodes/)

## Licence

[MIT](LICENSE). Published by RebelCore™, owned by GoRebel.
