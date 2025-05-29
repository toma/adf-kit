# adf-kit

Read an automotive lead from a decoded email body, or generate ADF XML from a typed object. It understands prospects, vehicles, contacts, providers, dealers, options, prices and financing. No mail server, CRM, database or API key. The only direct runtime dependency is [`fast-xml-parser`](https://www.npmjs.com/package/fast-xml-parser).

## Install

```sh
npm install github:toma/adf-kit
```

Import as `@toma.com/adf-kit`. The Git package ships ESM JavaScript and TypeScript declarations. Development and examples use Node 22+.

## Parse → inspect → write

```js
import { parseADFEmail, createADFEmail } from "@toma.com/adf-kit";

const body = `New lead below:
<adf><prospect>
  <requestdate>2025-05-28T16:00:00Z</requestdate>
  <vehicle interest="buy"><year>2025</year><make>Example</make><model>Comet</model><stock>00017</stock></vehicle>
  <customer><contact><name part="full">Sample Buyer</name></contact></customer>
</prospect></adf>`;
const result = parseADFEmail(body);
if (!result.success || !result.data)
  throw new Error(JSON.stringify(result.errors));
const lead = result.data.prospects[0];
console.log(lead.vehicles[0].stock); // '00017', not 17
console.log(lead.requestDate.toISOString()); // 2025-05-28T16:00:00.000Z
console.log(createADFEmail(result.data)); // normalized ADF XML, not an RFC 5322 email
```

**When creating a lead from scratch**, pass `{ version: '1.0', prospects: [...] }`. Each prospect needs `requestDate` as a valid JavaScript `Date`, a `vehicles` array and a `customer.contact`. The exported `ADFDocument`, `ADFProspect`, `ADFVehicle` and `ADFContact` types describe the rest. Dates parse into `Date` objects; after storing a document as JSON, convert date strings back to `Date` before calling the writer.

## Command line

```sh
npx --no-install adf-kit parse < decoded-email.txt > prospect.json
npx --no-install adf-kit write < prospect.json > normalized.xml
```

`parse` writes the document to stdout and warnings to stderr. Both commands exit nonzero on invalid input. JSON dates are ISO strings; `write` restores them automatically. Neither command sends email.

## What the parser guarantees—and what it doesn't

- It reads the **first complete standard `<adf>…</adf>` envelope** from a decoded text body. Decode MIME, base64, quoted-printable or HTML entities at the transport layer. Nonstandard vendor feed layouts are outside scope.
- Check `success` **and** `warnings`. A malformed envelope, missing customer/contact, or invalid request date is an error; a vehicle missing its year, make or model is skipped with a warning. A file can have multiple prospects, and parsed data can be partial on failure.
- Source IDs, stock numbers, postal codes and phone numbers are text. Blank contact entries are dropped; preferred phone numbers sort first. Currency amounts are numeric. XML escaping is handled by the writer.
- Input is limited to 1 MiB of UTF-8 text. Document-type and entity declarations are rejected. This is a typed importer, not a full ADF standards validator or a lossless XML editor: unknown fields, whitespace and attribute order are not preserved. Avoid logging buyer data or returning detailed parse failures to external clients.

## Develop

```sh
npm ci
npm test
npm run demo
```

The demo generates a fictional inquiry, embeds it in an email body and reads it back. Tests exercise escaped text, leading-zero IDs, missing fields, multiple prospects, finance and parse–write–parse behavior. No real lead emails are included.

## Provenance and license

Toma's original ADF parser and writer were introduced May 27–28, 2025, and maintained by Toma contributors afterward. This standalone extraction, safeguards and synthetic tests were assembled in December 2026. MIT; see [LICENSE](./LICENSE). The XML dependency retains its own license.
