# THUE — Dashboard hóa đơn mua vào & Agent API

This feature branch introduces a local dashboard for reading and managing imported GDT e-invoice data, with read-only scoped APIs for ChatGPT, Claude, and DeepSeek.

## Running locally

Download the complete implementation archive from the associated ChatGPT delivery, extract, then run from the app directory:

```sh
npm test
THUE_ADMIN_TOKEN=replace-with-a-long-random-token npm start
```

Browse http://127.0.0.1:8787. Node.js 20+ is required.

## Included in the downloadable implementation

- Searchable invoice dashboard with invoice counts, pre-tax, VAT, and total payment values.
- Scoped and revocable per-agent API keys (read, detail, XML).
- Import of invoice-list JSON, API attachments for detail JSON and XML.
- Window planner for up to 30 days per period.
- Standalone, dependency-free Node.js server, browser dashboard, docs, and tests.

**Current status:** This branch is a release note only. The implementation is provided as an accompanying ZIP, and has not yet been committed as individual source files here. Existing SKILL.md, reference.md and captcha scripts remain on main. The feature is NOT a live tax-portal synchronization and does not bypass CAPTCHA.

## Security

Run only on a trusted local computer; it binds to 127.0.0.1 and uses Bearer tokens. Do not commit tax portal credentials, invoice data, or agent API keys. A cloud deployment requires authorization, HTTPS, persistence hardening, tenant isolation, and privacy safeguards.
