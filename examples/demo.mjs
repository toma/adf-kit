import { createADFEmail, parseADFEmail } from "@toma.com/adf-kit";

const xml = createADFEmail({
  version: "1.0",
  prospects: [
    {
      requestDate: new Date("2025-05-28T12:00:00Z"),
      vehicles: [
        { year: "2025", make: "Example", model: "Comet", stock: "00017" },
      ],
      customer: {
        contact: {
          name: [{ part: "full", value: "Sample Buyer" }],
          email: { value: "buyer@example.org" },
        },
      },
    },
  ],
});
const parsed = parseADFEmail(`A new inquiry follows.\n${xml}\nEnd of message.`);
if (!parsed.success) throw new Error(JSON.stringify(parsed.errors));
const lead = parsed.data.prospects[0];
console.log(
  `${lead.customer.contact.name[0].value} asked about ${lead.vehicles[0].model}, stock ${lead.vehicles[0].stock}`,
);
