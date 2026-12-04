import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createADFEmail, parseADFEmail } from "@toma.com/adf-kit";
const contact =
  '<customer><contact><name part="first">Example</name></contact></customer>';
const date = "<requestdate>2025-05-28T12:00:00-04:00</requestdate>";
const envelope = (body) => `<adf><prospect>${body}</prospect></adf>`;
const parsed = (xml) => {
  const r = parseADFEmail(xml);
  assert.equal(r.success, true, JSON.stringify(r.errors));
  return r.data.prospects[0];
};
const vehicle = {
  year: "2025",
  make: "Example",
  model: "A & B",
  stock: "00042",
  id: [{ source: "dealer", sequence: 1, value: "0017" }],
  price: { currency: "USD", type: "quote", value: 25600 },
  finance: {
    method: "lease",
    amounts: [{ type: "monthly", currency: "USD", value: 189.95 }],
    balance: { type: "residual", currency: "USD", value: 12345 },
  },
  options: [{ optionName: "Seats", weighting: 5 }],
  imageTag: { url: "https://example.org/photo", width: "300" },
};
const prospect = () => ({
  requestDate: new Date("2025-05-28T16:00:00.000Z"),
  status: "new",
  vehicles: [vehicle],
  customer: {
    contact: {
      name: [{ part: "full", value: "Demo & Co." }],
      email: { value: "buyer@example.org" },
      address: {
        postalCode: "00123",
        street: [{ line: "1", value: "Example Way" }],
      },
    },
  },
  source: "Mail",
  vendor: { vendorName: "Example Motors" },
  provider: { name: [{ part: "full", value: "Example Provider" }] },
});

test("read a standard envelope from the middle of a decoded email body", () => {
  const p = parsed(
    'Hello\r\n<?xml version="1.0"?>' + envelope(date + contact) + "\r\nRegards",
  );
  assert.equal(p.customer.contact.name[0].value, "Example");
  assert.ok(p.requestDate instanceof Date);
  assert.equal(p.requestDate.toISOString(), "2025-05-28T16:00:00.000Z");
});
test("typed parse → build → parse preserves identifying strings, parties, price and finance", () => {
  const xml = createADFEmail({ version: "1.0", prospects: [prospect()] });
  const p = parsed(xml);
  assert.equal(p.vehicles[0].stock, "00042");
  assert.equal(p.vehicles[0].id[0].value, "0017");
  assert.equal(p.customer.contact.address.postalCode, "00123");
  assert.equal(p.vehicles[0].price.value, 25600);
  assert.equal(p.vehicles[0].finance.amounts[0].value, 189.95);
  assert.equal(p.vehicles[0].finance.balance.value, 12345);
  assert.equal(p.vehicles[0].imageTag.width, "300");
  assert.equal(p.provider.name[0].value, "Example Provider");
  assert.equal(p.source, "Mail");
  assert.equal(
    parsed(createADFEmail({ version: "1.0", prospects: [p] })).vehicles[0]
      .model,
    "A & B",
  );
});
test("documented inquiry keeps the originating provider distinct from the receiving vendor", () => {
  const xml = readFileSync(
    new URL("../examples/vehicle-inquiry.xml", import.meta.url),
    "utf8",
  );
  const data = parsed(xml);
  assert.equal(data.id[0].value, "L-0042");
  assert.equal(data.vehicles[0].stock, "00017");
  assert.equal(data.customer.comments, "Is it still available?");
  assert.equal(data.vendor.vendorName, "Example Motors");
  assert.equal(data.provider.name[0].value, "Example Listings");
});

test("serializer escapes XML metacharacters without altering rendered text", () => {
  const p = prospect();
  p.customer.comments = "Interest < 3% & options";
  const xml = createADFEmail({ version: "1.0", prospects: [p] });
  assert.ok(xml.includes("&lt;"));
  assert.equal(parsed(xml).customer.comments, p.customer.comments);
});
test("prefers flagged phone numbers and skips blank phones and names", () => {
  const p = parsed(
    envelope(
      date +
        '<customer><contact><name part="full"/><phone type="voice"></phone><phone>00024</phone><phone preferredcontact="1">00017</phone></contact></customer>',
    ),
  );
  assert.deepEqual(
    p.customer.contact.phone.map((x) => x.value),
    ["00017", "00024"],
  );
  assert.deepEqual(p.customer.contact.name, []);
});
test("multiple prospects and vehicles retain order", () => {
  const a = prospect(),
    b = prospect();
  a.vehicles.push({ ...vehicle, model: "Nova" });
  b.source = "Other";
  const p = parseADFEmail(
    createADFEmail({ version: "1.0", prospects: [a, b] }),
  );
  assert.equal(p.success, true);
  assert.equal(p.data.prospects.length, 2);
  assert.deepEqual(
    p.data.prospects[0].vehicles.map((v) => v.model),
    ["A & B", "Nova"],
  );
  assert.equal(p.data.prospects[1].source, "Other");
});
test("invalid vehicle warns without losing the prospect", () => {
  const r = parseADFEmail(
    envelope(date + contact + "<vehicle><year>2025</year></vehicle>"),
  );
  assert.equal(r.success, true);
  assert.equal(r.data.prospects[0].vehicles.length, 0);
  assert.ok(r.warnings.length);
});
test("missing customer, contact, date or prospects returns structured errors", () => {
  for (const input of [
    envelope(date),
    envelope(date + "<customer><comments>none</comments></customer>"),
    envelope("<requestdate>bad</requestdate>" + contact),
    envelope(contact),
    "<adf></adf>",
    "No XML here",
  ]) {
    const r = parseADFEmail(input);
    assert.equal(r.success, false, input);
    assert.ok(r.errors[0].message);
  }
});
test("invalid nesting is reported instead of silently repaired", () => {
  const r = parseADFEmail("<adf><prospect><customer></prospect></adf>");
  assert.equal(r.success, false);
  assert.ok(r.errors[0].line);
});
test("oversized input and document type declarations are rejected", () => {
  assert.equal(parseADFEmail("x".repeat(1048577)).success, false);
  assert.equal(
    parseADFEmail("<!DOCTYPE adf>" + envelope(date + contact)).success,
    false,
  );
});
