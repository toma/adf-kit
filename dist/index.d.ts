/**
 * Auto-lead Data Format (ADF): XML for exchanging automotive customer inquiries.
 * These types describe the subset handled by this importer and writer.
 * See the ADF 1.0 specification: https://adfxml.info/adf_spec.pdf
 */
export type ADFNamePart = "first" | "middle" | "last" | "full" | "surname";
export type ADFNameType = "individual" | "business";
export type ADFPhoneType = "voice" | "fax" | "cellphone" | "pager";
export type ADFPhoneTime = "morning" | "afternoon" | "evening" | "nopreference" | "day";
export type ADFAddressType = "work" | "home" | "delivery";
export type ADFPriceType = "quote" | "offer" | "msrp" | "invoice" | "call" | "appraisal" | "asking";
export type ADFPriceDelta = "absolute" | "relative" | "percentage";
export type ADFPriceRelativeTo = "msrp" | "invoice";
export type ADFFinanceMethod = "cash" | "finance" | "lease";
export type ADFFinanceAmountType = "downpayment" | "monthly" | "total";
export type ADFFinanceAmountLimit = "maximum" | "minimum" | "exact";
export type ADFFinanceBalanceType = "finance" | "residual";
export type ADFVehicleInterest = "buy" | "lease" | "sell" | "trade-in" | "test-drive";
export type ADFVehicleStatus = "new" | "used";
export type ADFOdometerStatus = "unknown" | "rolledover" | "replaced" | "original";
export type ADFOdometerUnit = "km" | "mi";
export type ADFVehicleCondition = "excellent" | "good" | "fair" | "poor" | "unknown";
export type ADFProspectStatus = "new" | "resend";
/**
 * Core ADF Interfaces
 */
/**
 * Represents a unique identifier in the ADF format
 */
export interface ADFIdentifier {
    sequence?: number;
    source?: string;
    value: string;
}
/**
 * Represents contact information in the ADF format
 */
export interface ADFContact {
    name?: {
        part: ADFNamePart;
        type?: ADFNameType;
        value: string;
    }[];
    email?: {
        value: string;
        preferredContact?: boolean;
    };
    phone?: {
        value: string;
        type?: ADFPhoneType;
        time?: ADFPhoneTime;
        preferredContact?: boolean;
    }[];
    address?: {
        type?: ADFAddressType;
        street?: {
            line?: string;
            value: string;
        }[];
        apartment?: string;
        city?: string;
        regionCode?: string;
        postalCode?: string;
        country?: string;
    };
}
/**
 * Represents pricing information in the ADF format
 */
export interface ADFPrice {
    type?: ADFPriceType;
    currency?: string;
    delta?: ADFPriceDelta;
    relativeTo?: ADFPriceRelativeTo;
    source?: string;
    value: number;
}
/**
 * Represents a vehicle option in the ADF format
 */
export interface ADFVehicleOption {
    optionName: string;
    manufacturerCode?: string;
    stock?: string;
    weighting?: number;
    price?: ADFPrice;
}
/**
 * Represents financing information in the ADF format
 */
export interface ADFFinance {
    method: ADFFinanceMethod;
    amounts?: {
        type: ADFFinanceAmountType;
        limit?: ADFFinanceAmountLimit;
        currency?: string;
        value: number;
    }[];
    balance?: {
        type: ADFFinanceBalanceType;
        currency?: string;
        value: number;
    };
}
/**
 * Represents a vehicle in the ADF format
 */
export interface ADFVehicle {
    id?: ADFIdentifier[];
    interest?: ADFVehicleInterest;
    status?: ADFVehicleStatus;
    year: string;
    make: string;
    model: string;
    vin?: string;
    stock?: string;
    trim?: string;
    doors?: string;
    bodyStyle?: string;
    transmission?: string;
    odometer?: {
        status?: ADFOdometerStatus;
        units?: ADFOdometerUnit;
        value: number;
    };
    condition?: ADFVehicleCondition;
    colorCombinations?: {
        interiorColor?: string;
        exteriorColor?: string;
        preference?: number;
    }[];
    imageTag?: {
        width?: string;
        height?: string;
        altText?: string;
        url: string;
    };
    price?: ADFPrice;
    priceComments?: string;
    options?: ADFVehicleOption[];
    finance?: ADFFinance;
    comments?: string;
}
/**
 * Represents a customer in the ADF format
 */
export interface ADFCustomer {
    id?: ADFIdentifier[];
    contact: ADFContact;
    timeframe?: {
        description?: string;
        earliestDate?: string;
        latestDate?: string;
    };
    comments?: string;
}
/**
 * Represents a vendor (dealership) in the ADF format
 */
export interface ADFVendor {
    id?: ADFIdentifier[];
    vendorName?: string;
    url?: string;
    contact?: ADFContact;
}
/**
 * Represents the service that originated or supplied the lead (not the receiving dealer)
 */
export interface ADFProvider {
    id?: ADFIdentifier[];
    name: {
        part: ADFNamePart;
        value: string;
    }[];
    service?: string;
    url?: string;
    email?: string;
    phone?: string;
    contact?: ADFContact;
}
/**
 * Represents a prospect (lead) in the ADF format
 */
export interface ADFProspect {
    id?: ADFIdentifier[];
    status?: ADFProspectStatus;
    requestDate: Date;
    vehicles: ADFVehicle[];
    customer: ADFCustomer;
    provider?: ADFProvider;
    vendor?: ADFVendor;
    source?: string;
}
/**
 * Represents the root ADF document
 */
export interface ADFDocument {
    version: string;
    prospects: ADFProspect[];
}
/**
 * Represents a parsing error in the ADF format
 */
export interface ADFParseError {
    message: string;
    element?: string;
    line?: number;
    column?: number;
}
/**
 * Represents the result of parsing an ADF document
 */
export interface ADFParseResult {
    success: boolean;
    data?: ADFDocument;
    errors: ADFParseError[];
    warnings: string[];
}
/**
 * Parses ADF format from email body content
 * @param emailBody The email body content containing ADF XML
 * @returns ADFParseResult containing the parsed data or errors
 */
export declare function parseADFEmail(emailBody: string): ADFParseResult;
export declare function createADFEmail(document: ADFDocument): string;
