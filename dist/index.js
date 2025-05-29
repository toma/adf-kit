import { XMLBuilder, XMLParser, XMLValidator } from "fast-xml-parser";
/**
 * XML Parser Configuration
 */
const XML_PARSER_CONFIG = {
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    parseAttributeValue: false,
    parseTagValue: false,
};
/**
 * XML Builder Configuration
 */
const XML_BUILDER_CONFIG = {
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    format: true,
};
/**
 * Parses ADF format from email body content
 * @param emailBody The email body content containing ADF XML
 * @returns ADFParseResult containing the parsed data or errors
 */
export function parseADFEmail(emailBody) {
    const result = {
        success: false,
        errors: [],
        warnings: [],
    };
    try {
        if (emailBody.length > 1024 * 1024 ||
            new TextEncoder().encode(emailBody).length > 1024 * 1024) {
            throw new RangeError("Message body exceeds 1 MiB");
        }
        if (/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(emailBody))
            throw new Error("XML declarations for DTDs and entities are not supported");
        // Extract XML content from email body
        const xmlContent = extractXMLFromEmail(emailBody);
        if (!xmlContent) {
            result.errors.push({
                message: "No valid ADF XML content found in email body",
            });
            return result;
        }
        const valid = XMLValidator.validate(xmlContent);
        if (valid !== true) {
            result.errors.push({
                message: valid.err.msg,
                line: valid.err.line,
                column: valid.err.col,
            });
            return result;
        }
        // Parse XML
        const parser = new XMLParser(XML_PARSER_CONFIG);
        const parsedData = parser.parse(xmlContent);
        if (!parsedData.adf) {
            result.errors.push({ message: "Missing required <adf> root element" });
            return result;
        }
        // Parse ADF document
        const adfData = parseADFDocument(parsedData.adf, result);
        if (adfData) {
            result.data = adfData;
            result.success = result.errors.length === 0;
        }
        return result;
    }
    catch (error) {
        result.errors.push({
            message: `Unexpected parsing error: ${error instanceof Error ? error.message : String(error)}`,
        });
        return result;
    }
}
export function createADFEmail(document) {
    // Create the ADF structure
    const adfStructure = {
        adf: {
            "@_version": document.version,
            prospect: document.prospects.map((prospect) => ({
                "@_status": prospect.status,
                id: prospect.id?.map((id) => ({
                    "@_sequence": id.sequence,
                    "@_source": id.source,
                    "#text": id.value,
                })),
                requestdate: prospect.requestDate.toISOString(),
                vehicle: prospect.vehicles.map((vehicle) => ({
                    "@_interest": vehicle.interest,
                    "@_status": vehicle.status,
                    id: vehicle.id?.map((id) => ({
                        "@_sequence": id.sequence,
                        "@_source": id.source,
                        "#text": id.value,
                    })),
                    year: vehicle.year,
                    make: vehicle.make,
                    model: vehicle.model,
                    vin: vehicle.vin,
                    stock: vehicle.stock,
                    trim: vehicle.trim,
                    doors: vehicle.doors,
                    bodystyle: vehicle.bodyStyle,
                    transmission: vehicle.transmission,
                    odometer: vehicle.odometer
                        ? {
                            "@_status": vehicle.odometer.status,
                            "@_units": vehicle.odometer.units,
                            "#text": vehicle.odometer.value,
                        }
                        : undefined,
                    condition: vehicle.condition,
                    colorcombination: vehicle.colorCombinations?.map((cc) => ({
                        interiorcolor: cc.interiorColor,
                        exteriorcolor: cc.exteriorColor,
                        preference: cc.preference,
                    })),
                    imagetag: vehicle.imageTag
                        ? {
                            "@_width": vehicle.imageTag.width,
                            "@_height": vehicle.imageTag.height,
                            "@_alttext": vehicle.imageTag.altText,
                            "#text": vehicle.imageTag.url,
                        }
                        : undefined,
                    price: vehicle.price
                        ? {
                            "@_type": vehicle.price.type,
                            "@_currency": vehicle.price.currency,
                            "@_delta": vehicle.price.delta,
                            "@_relativeto": vehicle.price.relativeTo,
                            "@_source": vehicle.price.source,
                            "#text": vehicle.price.value,
                        }
                        : undefined,
                    pricecomments: vehicle.priceComments,
                    option: vehicle.options?.map((opt) => ({
                        optionname: opt.optionName,
                        manufacturercode: opt.manufacturerCode,
                        stock: opt.stock,
                        weighting: opt.weighting,
                        price: opt.price
                            ? {
                                "@_type": opt.price.type,
                                "@_currency": opt.price.currency,
                                "@_delta": opt.price.delta,
                                "@_relativeto": opt.price.relativeTo,
                                "@_source": opt.price.source,
                                "#text": opt.price.value,
                            }
                            : undefined,
                    })),
                    finance: vehicle.finance
                        ? {
                            method: vehicle.finance.method,
                            amount: vehicle.finance.amounts?.map((amount) => ({
                                "@_type": amount.type,
                                "@_limit": amount.limit,
                                "@_currency": amount.currency,
                                "#text": amount.value,
                            })),
                            balance: vehicle.finance.balance
                                ? {
                                    "@_type": vehicle.finance.balance.type,
                                    "@_currency": vehicle.finance.balance.currency,
                                    "#text": vehicle.finance.balance.value,
                                }
                                : undefined,
                        }
                        : undefined,
                    comments: vehicle.comments,
                })),
                customer: {
                    id: prospect.customer.id?.map((id) => ({
                        "@_sequence": id.sequence,
                        "@_source": id.source,
                        "#text": id.value,
                    })),
                    contact: {
                        name: prospect.customer.contact.name?.map((name) => ({
                            "@_part": name.part,
                            "@_type": name.type,
                            "#text": name.value,
                        })),
                        email: prospect.customer.contact.email
                            ? {
                                "@_preferredcontact": prospect.customer.contact.email
                                    .preferredContact
                                    ? "1"
                                    : "0",
                                "#text": prospect.customer.contact.email.value,
                            }
                            : undefined,
                        phone: prospect.customer.contact.phone?.map((phone) => ({
                            "@_type": phone.type,
                            "@_time": phone.time,
                            "@_preferredcontact": phone.preferredContact ? "1" : "0",
                            "#text": phone.value,
                        })),
                        address: prospect.customer.contact.address
                            ? {
                                "@_type": prospect.customer.contact.address.type,
                                street: prospect.customer.contact.address.street?.map((street) => ({
                                    "@_line": street.line,
                                    "#text": street.value,
                                })),
                                apartment: prospect.customer.contact.address.apartment,
                                city: prospect.customer.contact.address.city,
                                regioncode: prospect.customer.contact.address.regionCode,
                                postalcode: prospect.customer.contact.address.postalCode,
                                country: prospect.customer.contact.address.country,
                            }
                            : undefined,
                    },
                    timeframe: prospect.customer.timeframe
                        ? {
                            description: prospect.customer.timeframe.description,
                            earliestdate: prospect.customer.timeframe.earliestDate,
                            latestdate: prospect.customer.timeframe.latestDate,
                        }
                        : undefined,
                    comments: prospect.customer.comments,
                },
                provider: prospect.provider
                    ? {
                        id: prospect.provider.id?.map((id) => ({
                            "@_sequence": id.sequence,
                            "@_source": id.source,
                            "#text": id.value,
                        })),
                        name: prospect.provider.name.map((name) => ({
                            "@_part": name.part,
                            "#text": name.value,
                        })),
                        service: prospect.provider.service,
                        url: prospect.provider.url,
                        email: prospect.provider.email,
                        phone: prospect.provider.phone,
                        contact: prospect.provider.contact
                            ? {
                                name: prospect.provider.contact.name?.map((name) => ({
                                    "@_part": name.part,
                                    "@_type": name.type,
                                    "#text": name.value,
                                })),
                                email: prospect.provider.contact.email
                                    ? {
                                        "@_preferredcontact": prospect.provider.contact.email
                                            .preferredContact
                                            ? "1"
                                            : "0",
                                        "#text": prospect.provider.contact.email.value,
                                    }
                                    : undefined,
                                phone: prospect.provider.contact.phone?.map((phone) => ({
                                    "@_type": phone.type,
                                    "@_time": phone.time,
                                    "@_preferredcontact": phone.preferredContact ? "1" : "0",
                                    "#text": phone.value,
                                })),
                                address: prospect.provider.contact.address
                                    ? {
                                        "@_type": prospect.provider.contact.address.type,
                                        street: prospect.provider.contact.address.street?.map((street) => ({
                                            "@_line": street.line,
                                            "#text": street.value,
                                        })),
                                        apartment: prospect.provider.contact.address.apartment,
                                        city: prospect.provider.contact.address.city,
                                        regioncode: prospect.provider.contact.address.regionCode,
                                        postalcode: prospect.provider.contact.address.postalCode,
                                        country: prospect.provider.contact.address.country,
                                    }
                                    : undefined,
                            }
                            : undefined,
                    }
                    : undefined,
                vendor: prospect.vendor
                    ? {
                        id: prospect.vendor.id?.map((id) => ({
                            "@_sequence": id.sequence,
                            "@_source": id.source,
                            "#text": id.value,
                        })),
                        vendorname: prospect.vendor.vendorName,
                        url: prospect.vendor.url,
                        contact: prospect.vendor.contact
                            ? {
                                name: prospect.vendor.contact.name?.map((name) => ({
                                    "@_part": name.part,
                                    "@_type": name.type,
                                    "#text": name.value,
                                })),
                                email: prospect.vendor.contact.email
                                    ? {
                                        "@_preferredcontact": prospect.vendor.contact.email
                                            .preferredContact
                                            ? "1"
                                            : "0",
                                        "#text": prospect.vendor.contact.email.value,
                                    }
                                    : undefined,
                                phone: prospect.vendor.contact.phone?.map((phone) => ({
                                    "@_type": phone.type,
                                    "@_time": phone.time,
                                    "@_preferredcontact": phone.preferredContact ? "1" : "0",
                                    "#text": phone.value,
                                })),
                                address: prospect.vendor.contact.address
                                    ? {
                                        "@_type": prospect.vendor.contact.address.type,
                                        street: prospect.vendor.contact.address.street?.map((street) => ({
                                            "@_line": street.line,
                                            "#text": street.value,
                                        })),
                                        apartment: prospect.vendor.contact.address.apartment,
                                        city: prospect.vendor.contact.address.city,
                                        regioncode: prospect.vendor.contact.address.regionCode,
                                        postalcode: prospect.vendor.contact.address.postalCode,
                                        country: prospect.vendor.contact.address.country,
                                    }
                                    : undefined,
                            }
                            : undefined,
                    }
                    : undefined,
                source: prospect.source ? { sourcename: prospect.source } : undefined,
            })),
        },
    };
    // Create XML builder instance
    const builder = new XMLBuilder(XML_BUILDER_CONFIG);
    // Build and return the XML string
    return builder.build(adfStructure);
}
/** Extract the first complete ADF envelope from an already-decoded message body. */
function extractXMLFromEmail(body) {
    const start = /<adf(?=[\s>])/i.exec(body);
    if (!start)
        return null;
    const rest = body.slice(start.index);
    const end = /<\/adf\s*>/i.exec(rest);
    return end ? rest.slice(0, end.index + end[0].length) : null;
}
/**
 * Parses the main ADF document element
 * @param adfElement The parsed ADF element
 * @param result The parse result to update
 * @returns The parsed ADF document or undefined if parsing failed
 */
function parseADFDocument(adfElement, result) {
    const prospects = [];
    const prospectElements = Array.isArray(adfElement.prospect)
        ? adfElement.prospect
        : adfElement.prospect
            ? [adfElement.prospect]
            : [];
    if (prospectElements.length === 0) {
        result.errors.push({
            message: "No prospect elements found in ADF document",
        });
        return undefined;
    }
    for (const prospectEl of prospectElements) {
        const prospect = parseProspect(prospectEl, result);
        if (prospect) {
            prospects.push(prospect);
        }
    }
    return {
        version: "1.0",
        prospects,
    };
}
/**
 * Parses a prospect element
 * @param prospectEl The prospect element to parse
 * @param result The parse result to update
 * @returns The parsed prospect or undefined if parsing failed
 */
function parseProspect(prospectEl, result) {
    try {
        // Required: at least one vehicle
        const vehicleElements = Array.isArray(prospectEl.vehicle)
            ? prospectEl.vehicle
            : prospectEl.vehicle
                ? [prospectEl.vehicle]
                : [];
        // Required: customer
        if (!prospectEl.customer) {
            result.errors.push({
                message: "Missing required customer element",
                element: "prospect",
            });
            return;
        }
        const requestDate = new Date(prospectEl.requestdate);
        if (!Number.isFinite(requestDate.getTime())) {
            result.errors.push({
                message: "Missing or invalid request date",
                element: "requestdate",
            });
            return;
        }
        const prospect = {
            status: prospectEl["@_status"] || "new",
            requestDate,
            source: prospectEl.source?.sourcename,
            vehicles: [],
            customer: parseCustomer(prospectEl.customer, result),
            vendor: parseVendor(prospectEl.vendor, result),
        };
        // Parse optional fields
        prospect.id = parseIds(prospectEl);
        // Parse vehicles
        for (const vehicleEl of vehicleElements) {
            const vehicle = parseVehicle(vehicleEl, result);
            if (vehicle) {
                prospect.vehicles.push(vehicle);
            }
        }
        // Parse optional provider
        prospect.provider = parseProvider(prospectEl.provider, result);
        return prospect;
    }
    catch (error) {
        result.errors.push({
            message: `Error parsing prospect: ${error instanceof Error ? error.message : String(error)}`,
            element: "prospect",
        });
        return;
    }
}
/**
 * Parses a vehicle element
 * @param vehicleEl The vehicle element to parse
 * @param result The parse result to update
 * @returns The parsed vehicle or undefined if parsing failed
 */
function parseVehicle(vehicleEl, result) {
    try {
        if (!vehicleEl.year || !vehicleEl.make || !vehicleEl.model) {
            result.warnings.push("Skipping vehicle with missing required fields (year, make, model)");
            return;
        }
        const vehicle = {
            interest: vehicleEl["@_interest"] || "buy",
            status: vehicleEl["@_status"] || "new",
            year: vehicleEl.year,
            make: vehicleEl.make,
            model: vehicleEl.model,
        };
        // Parse optional fields
        vehicle.id = parseIds(vehicleEl);
        vehicle.vin = vehicleEl.vin;
        vehicle.stock = vehicleEl.stock;
        vehicle.trim = vehicleEl.trim;
        vehicle.doors = vehicleEl.doors;
        vehicle.bodyStyle = vehicleEl.bodystyle;
        vehicle.transmission = vehicleEl.transmission;
        vehicle.comments = vehicleEl.comments;
        vehicle.priceComments = vehicleEl.pricecomments;
        // Parse odometer
        if (vehicleEl.odometer) {
            const odometer = vehicleEl.odometer;
            vehicle.odometer = {
                status: odometer["@_status"],
                units: odometer["@_units"],
                value: parseInt(typeof odometer === "object" ? odometer["#text"] : odometer, 10),
            };
        }
        // Parse condition
        if (vehicleEl.condition) {
            vehicle.condition = vehicleEl.condition;
        }
        // Parse color combinations
        if (vehicleEl.colorcombination) {
            const colorCombinations = Array.isArray(vehicleEl.colorcombination)
                ? vehicleEl.colorcombination
                : [vehicleEl.colorcombination];
            vehicle.colorCombinations = colorCombinations.map((cc) => ({
                interiorColor: cc.interiorcolor,
                exteriorColor: cc.exteriorcolor,
                preference: parseInt(cc.preference || "0", 10),
            }));
        }
        // Parse price
        if (vehicleEl.price) {
            vehicle.price = parsePrice(vehicleEl.price);
        }
        // Parse options
        if (vehicleEl.option) {
            const optionElements = Array.isArray(vehicleEl.option)
                ? vehicleEl.option
                : [vehicleEl.option];
            const options = optionElements
                .map((opt) => parseOption(opt))
                .filter((opt) => opt !== undefined);
            if (options.length > 0) {
                vehicle.options = options;
            }
        }
        if (vehicleEl.imagetag) {
            const tag = vehicleEl.imagetag;
            vehicle.imageTag = {
                url: String(tag["#text"] ?? tag),
                width: tag["@_width"],
                height: tag["@_height"],
                altText: tag["@_alttext"],
            };
        }
        // Parse finance
        if (vehicleEl.finance) {
            const finance = parseFinance(vehicleEl.finance);
            if (finance) {
                vehicle.finance = finance;
            }
        }
        return vehicle;
    }
    catch (error) {
        result.warnings.push(`Skipping vehicle due to parse error: ${error instanceof Error ? error.message : String(error)}`);
        return;
    }
}
/**
 * Parses a customer element
 * @param customerEl The customer element to parse
 * @param result The parse result to update
 * @returns The parsed customer or undefined if parsing failed
 */
function parseCustomer(customerEl, result) {
    try {
        if (!customerEl.contact) {
            result.errors.push({
                message: "Missing required contact element in customer",
                element: "customer",
            });
            return;
        }
        const contact = parseContact(customerEl.contact, result);
        if (!contact)
            return;
        const customer = { contact };
        // Parse optional fields
        customer.id = parseIds(customerEl);
        customer.comments = customerEl.comments;
        // Parse timeframe
        if (customerEl.timeframe) {
            customer.timeframe = {
                description: customerEl.timeframe.description,
                earliestDate: customerEl.timeframe.earliestdate,
                latestDate: customerEl.timeframe.latestdate,
            };
        }
        return customer;
    }
    catch (error) {
        result.errors.push({
            message: `Error parsing customer: ${error instanceof Error ? error.message : String(error)}`,
            element: "customer",
        });
        return;
    }
}
/**
 * Parses a vendor element
 * @param vendorEl The vendor element to parse
 * @param result The parse result to update
 * @returns The parsed vendor or undefined if parsing failed
 */
function parseVendor(vendorEl, result) {
    try {
        if (!vendorEl) {
            return;
        }
        const contact = vendorEl.contact
            ? parseContact(vendorEl.contact, result)
            : undefined;
        return {
            id: parseIds(vendorEl),
            vendorName: vendorEl.vendorname,
            url: vendorEl.url,
            contact,
        };
    }
    catch (error) {
        result.errors.push({
            message: `Error parsing vendor: ${error instanceof Error ? error.message : String(error)}`,
            element: "vendor",
        });
        return;
    }
}
/**
 * Parses a provider element
 * @param providerEl The provider element to parse
 * @param result The parse result to update
 * @returns The parsed provider or undefined if parsing failed
 */
function parseProvider(providerEl, result) {
    try {
        if (!providerEl) {
            return;
        }
        if (!providerEl.name) {
            result.errors.push({
                message: "Missing required name in provider",
                element: "provider",
            });
            return;
        }
        const nameElements = Array.isArray(providerEl.name)
            ? providerEl.name
            : [providerEl.name];
        const provider = {
            id: parseIds(providerEl),
            name: nameElements.map((nameEl) => ({
                part: nameEl["@_part"] || "full",
                value: nameEl["#text"] || nameEl,
            })),
            service: providerEl.service,
            url: providerEl.url,
            email: providerEl.email,
            phone: providerEl.phone,
        };
        if (providerEl.contact) {
            const contact = parseContact(providerEl.contact, result);
            if (contact) {
                provider.contact = contact;
            }
        }
        return provider;
    }
    catch (error) {
        result.errors.push({
            message: `Error parsing provider: ${error instanceof Error ? error.message : String(error)}`,
            element: "provider",
        });
        return;
    }
}
function parseContact(contactEl, result) {
    try {
        const contact = {};
        // Parse names
        if (contactEl.name) {
            const nameElements = Array.isArray(contactEl.name)
                ? contactEl.name
                : [contactEl.name];
            const names = nameElements.map((nameEl) => {
                const isObj = typeof nameEl === "object" && nameEl !== null;
                return {
                    part: (isObj ? nameEl["@_part"] : undefined) ?? "full",
                    type: isObj ? nameEl["@_type"] : undefined,
                    value: String((isObj ? nameEl["#text"] : nameEl) ?? "").trim(),
                };
            });
            contact.name = names.filter((name) => name.value.length > 0);
        }
        // Parse email
        if (contactEl.email) {
            const isObj = typeof contactEl.email === "object" && contactEl.email !== null;
            if (isObj) {
                contact.email = {
                    value: contactEl.email["#text"] || "",
                    preferredContact: String(contactEl.email["@_preferredcontact"]) === "1",
                };
            }
            else {
                contact.email = {
                    value: contactEl.email,
                    preferredContact: false,
                };
            }
        }
        // Parse phones
        if (contactEl.phone) {
            const phoneElements = Array.isArray(contactEl.phone)
                ? contactEl.phone
                : [contactEl.phone];
            const phones = phoneElements.map((phoneEl) => {
                const isObj = typeof phoneEl === "object" && phoneEl !== null;
                const rawValue = isObj ? (phoneEl["#text"] ?? "") : phoneEl;
                return {
                    value: String(rawValue).trim(),
                    type: isObj ? phoneEl["@_type"] || "voice" : "voice",
                    time: isObj ? phoneEl["@_time"] : undefined,
                    preferredContact: isObj && String(phoneEl["@_preferredcontact"]) === "1",
                };
            });
            contact.phone = phones
                .filter((phone) => phone.value.length > 0)
                .sort((a, b) => Number(Boolean(b.preferredContact)) -
                Number(Boolean(a.preferredContact)));
        }
        // Parse address
        if (contactEl.address) {
            const streetElements = Array.isArray(contactEl.address.street)
                ? contactEl.address.street
                : contactEl.address.street
                    ? [contactEl.address.street]
                    : [];
            contact.address = {
                type: contactEl.address["@_type"],
                street: streetElements.map((streetEl) => ({
                    line: streetEl["@_line"] === undefined
                        ? undefined
                        : Number(streetEl["@_line"]),
                    value: typeof streetEl === "object" ? streetEl["#text"] || "" : streetEl,
                })),
                apartment: contactEl.address.apartment,
                city: contactEl.address.city,
                regionCode: contactEl.address.regioncode,
                postalCode: contactEl.address.postalcode,
                country: contactEl.address.country,
            };
        }
        return contact;
    }
    catch (error) {
        result.errors.push({
            message: `Error parsing contact: ${error instanceof Error ? error.message : String(error)}`,
            element: "contact",
        });
        return;
    }
}
/**
 * Helper Functions
 */
/**
 * Parses ID elements
 * @param element The element containing IDs
 * @returns Array of parsed IDs or undefined if none found
 */
function parseIds(element) {
    if (!element.id)
        return undefined;
    const idElements = Array.isArray(element.id) ? element.id : [element.id];
    return idElements.map((idEl) => ({
        sequence: parseInt(idEl["@_sequence"] || "0", 10) || undefined,
        source: idEl["@_source"],
        value: String(typeof idEl === "object" ? (idEl["#text"] ?? "") : idEl),
    }));
}
/**
 * Parses a price element
 * @param priceEl The price element to parse
 * @returns The parsed price
 */
function parsePrice(priceEl) {
    const isObj = typeof priceEl === "object" && priceEl !== null;
    const getAttr = (attr) => (isObj ? priceEl[`@_${attr}`] : undefined);
    const rawValue = isObj ? (priceEl["#text"] ?? "") : priceEl;
    return {
        type: getAttr("type") || "quote",
        currency: getAttr("currency"),
        delta: getAttr("delta"),
        relativeTo: getAttr("relativeto"),
        source: getAttr("source"),
        value: parseFloat(String(rawValue)),
    };
}
/**
 * Parses an option element
 * @param optionEl The option element to parse
 * @returns The parsed option or undefined if parsing failed
 */
function parseOption(optionEl) {
    if (!optionEl.optionname)
        return;
    const option = {
        optionName: optionEl.optionname,
        manufacturerCode: optionEl.manufacturercode,
        stock: optionEl.stock,
    };
    if (optionEl.weighting) {
        option.weighting = parseInt(optionEl.weighting, 10);
    }
    if (optionEl.price) {
        option.price = parsePrice(optionEl.price);
    }
    return option;
}
/**
 * Parses a finance element
 * @param financeEl The finance element to parse
 * @returns The parsed finance or undefined if parsing failed
 */
function parseFinance(financeEl) {
    if (!financeEl.method)
        return;
    const finance = {
        method: financeEl.method,
    };
    // Parse amounts
    if (financeEl.amount) {
        const amountElements = Array.isArray(financeEl.amount)
            ? financeEl.amount
            : [financeEl.amount];
        finance.amounts = amountElements.map((amountEl) => ({
            type: amountEl["@_type"] || "total",
            limit: amountEl["@_limit"],
            currency: amountEl["@_currency"],
            value: parseFloat(String(amountEl["#text"] ?? amountEl)),
        }));
    }
    // Parse balance
    if (financeEl.balance) {
        finance.balance = {
            type: financeEl.balance["@_type"] || "finance",
            currency: financeEl.balance["@_currency"],
            value: parseFloat(String(financeEl.balance["#text"] ?? financeEl.balance)),
        };
    }
    return finance;
}
