#!/usr/bin/env node
import { createADFEmail, parseADFEmail } from "../dist/index.js";

const usage =
  "Usage: adf-kit parse < decoded-email.txt | adf-kit write < document.json";
async function readInput() {
  const chunks = [];
  let size = 0;
  for await (const chunk of process.stdin) {
    size += chunk.length;
    if (size > 1024 * 1024) throw new Error("Input exceeds 1 MiB");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}
async function main() {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === "--help" || mode === "-h") {
    console.log(usage);
    return;
  }
  if (rest.length || !["parse", "write"].includes(mode)) throw new Error(usage);
  const text = await readInput();
  if (mode === "parse") {
    const { success, data, warnings, errors } = parseADFEmail(text);
    if (!success) throw new Error(errors.map((e) => e.message).join("; "));
    for (const warning of warnings) console.error(warning);
    console.log(JSON.stringify(data, null, 2));
  } else {
    const doc = JSON.parse(text);
    if (
      doc?.version !== "1.0" ||
      !Array.isArray(doc.prospects) ||
      !doc.prospects.length
    )
      throw new Error("Expected an ADF 1.0 document with prospects");
    for (const lead of doc.prospects) {
      if (
        typeof lead?.requestDate !== "string" ||
        !lead.customer?.contact ||
        !Array.isArray(lead.vehicles)
      )
        throw new Error(
          "Each prospect needs a request date, customer contact and vehicles array",
        );
      lead.requestDate = new Date(lead.requestDate);
      if (!Number.isFinite(lead.requestDate.getTime()))
        throw new Error("Invalid request date");
    }
    console.log(createADFEmail(doc));
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
