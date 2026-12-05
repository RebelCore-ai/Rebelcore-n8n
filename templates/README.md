# RebelCore™ workflow templates for n8n

Ready-made n8n workflows that use the RebelCore node. Import one, connect your accounts, and it runs.

| Template | What it does | Needs |
|---|---|---|
| [Summarise new emails to Slack](summarise-new-emails-to-slack.json) | Every new Gmail email is summarised in a few bullet points and posted to a Slack channel, with the subject and sender. | Gmail, Slack, RebelCore |

Each template was tested end to end in n8n 3.4.4 with `@rebelcore/n8n-nodes-rebelcore` 0.1.1, against a live RebelCore organisation.

## Use a template

1. **Install the RebelCore node** in n8n: **Settings → Community Nodes → Install**, then enter `@rebelcore/n8n-nodes-rebelcore`.
2. **Import the template:** open the `.json` file here, copy all of it, and paste it onto an empty n8n canvas (Ctrl+V or ⌘V). Or use **Workflows → Import from File**.
3. **Connect RebelCore:**
   1. Your organisation's Super Admin turns on **Customer Settings → Allow personal access tokens** in RebelCore.
   2. In the RebelCore Agent, open your initials → **Connections** → **Create token**. **Read and ask only** is enough for summaries.
   3. In n8n, open the RebelCore step, create a **RebelCore API** credential and paste the token. **Test** confirms it.
4. **Connect the other services** the template uses (for example Gmail and Slack), and pick the Slack channel.
5. **Try it once** with **Execute workflow**, then switch the workflow to **Active**.

## Make it yours

Each template has notes on the canvas explaining its steps. For example, in *Summarise new emails to Slack*:

- **Length and format:** open **Summarise email** to choose short, medium or detailed, bullet points or a paragraph.
- **Language:** set it to summarise in another language.
- **Instructions:** add your own, such as "list any dates and amounts" or "flag anything urgent".
- **Destination:** swap Slack for Microsoft Teams, email or a ticketing system, using the summary in `{{ $json.summary }}`.
- **Trigger:** swap Gmail for Outlook or an IMAP inbox, and map its subject and body into the RebelCore step's **Text**.

## Privacy

Each RebelCore step runs with your own RebelCore access:

- Personal details are masked before any AI model sees them, as your organisation's settings require.
- Every call is recorded in your organisation's audit, under the **n8n** channel in AI Insights.
- Summaries use only the text sent in. Nothing else of yours is read.

## Contributing

Ideas for templates are welcome as issues. Please don't include credentials, IDs or personal data in a template.

More: [setup guide](https://docs.rebelcore.ai/integration/n8n/) · [personal access tokens](https://docs.rebelcore.ai/integration/personal-access-tokens/) · [the RebelCore node](../README.md)
