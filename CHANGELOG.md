# Changelog

## 0.1.2

Changes asked for in n8n's verification review.

- **Return All and Limit** on every list operation: Data → List Datasets, File → Get Many, Task → Get Many and Task → Get Runs. The node pages for you, following RebelCore's offset, so a limit above one request's maximum is still honoured, and no request asks for more than the endpoint allows (tasks and datasets 200, runs 100). File → Get Many: RebelCore returns the whole list in one answer; the limit keeps its first entries.
- **File → Upload**: **File Name** moved into an **Options** collection. A workflow that set it on 0.1.x should set it again under Options.
- The dataset picker lists every dataset, across pages.

## 0.1.1

- First release published from GitHub Actions with npm provenance. No change to the nodes.

## 0.1.0

First release.

- **RebelCore API** credential: a personal access token, or an API user.
- **RebelCore** node, usable as an AI Agent tool:
  - **Text**: summarise, ask about text;
  - **Data**: ask datasets, list datasets;
  - **File** (RebelVault): upload, get, get many, download, delete;
  - **Task**: create (once or repeating), get, get many, get runs, update (pause, resume), delete.
