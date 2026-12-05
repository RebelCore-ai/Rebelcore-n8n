# RebelCore™ workflow templates for n8n

Ready-made n8n workflows that use the RebelCore node. Import one, connect your accounts, and it runs.

| Template | What it does | Needs |
|---|---|---|
| [Summarise new emails to Slack](summarise-new-emails-to-slack.json) | Every new Gmail email is summarised in a few bullet points and posted to a Slack channel, with the subject and sender. | Gmail, Slack, RebelCore |
| [Morning data question to Microsoft Teams](morning-data-question-to-teams.json) | Every weekday at 08:00, RebelCore answers a question about your company data (for example overdue bookings by branch) and posts the answer to a Teams channel. | Microsoft Teams, RebelCore |
| [Save Outlook email attachments to RebelVault](save-email-attachments-to-rebelvault.json) | Every attachment on new Outlook email is saved to your RebelVault, where the RebelCore Agent can search it and answer questions about it with sources. | Microsoft Outlook, RebelCore (full-access token) |
| [AI agent that answers from your company data](ai-agent-with-rebelcore-tools.json) | A chat agent with three RebelCore tools: **Ask Company Data**, **Summarise Text** and **Create Report**. It asks RebelCore whenever a question needs your data. | An OpenAI (or other) chat model, RebelCore (full-access token) |

Every template was tested end to end in n8n 3.4.4 with `@rebelcore/n8n-nodes-rebelcore` 0.1.1, against a live RebelCore organisation. [Watch them run](../README.md#see-it-work).

## Use a template

1. **Install the RebelCore node** in n8n: **Settings → Community Nodes → Install**, then enter `@rebelcore/n8n-nodes-rebelcore`.
2. **Import the template:** open the `.json` file here, copy all of it, and paste it onto an empty n8n canvas (Ctrl+V or ⌘V). Or use **Workflows → Import from File**.
3. **Connect RebelCore:**
   1. Your organisation's Super Admin turns on **Customer Settings → Allow personal access tokens** in RebelCore.
   2. In the RebelCore Agent, open your initials → **Connections** → **Create token**. **Read and ask only** is enough for templates that only read and ask; saving files and creating reports need **Full** access.
   3. In n8n, open a RebelCore step, create a **RebelCore API** credential and paste the token. **Test** confirms it.
4. **Connect the other services** the template uses, as its notes say.
5. **Try it once** with **Execute workflow**, then switch the workflow to **Active**.

Each template has a note on the canvas: **How it works**, **Setup steps** and **Customization**.

## Make it yours

- **Summaries:** choose short, medium or detailed, bullet points or a paragraph, the language, and your own instructions such as "list any dates and amounts".
- **Data questions:** be specific about the period and grouping, and say how you want the answer. Send the same **Conversation ID** to keep follow-up questions together.
- **Destinations:** swap Slack for Microsoft Teams, email or a ticketing system; the RebelCore result is in `{{ $json.summary }}` or `{{ $json.answer }}`.
- **The agent:** edit its system message, give **Ask Company Data** only the datasets the agent should see, and remove **Create Report** if it shouldn't set up reports. On self-hosted n8n, set `N8N_COMMUNITY_PACKAGES_ALLOW_TOOL_USAGE=true` so community nodes can be tools.

## Privacy

Each RebelCore step runs with your own RebelCore access:

- Personal details are masked before any AI model sees them, as your organisation's settings require.
- Dataset access and exposure rules apply.
- Every call is recorded in your organisation's audit, under the **n8n** channel in AI Insights.

## Contributing

Ideas for templates are welcome as issues. Please don't include credentials, IDs or personal data in a template.

More: [setup guide](https://docs.rebelcore.ai/integration/n8n/) · [personal access tokens](https://docs.rebelcore.ai/integration/personal-access-tokens/) · [the RebelCore node](../README.md)
