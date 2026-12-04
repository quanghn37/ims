export interface ClientFormPayload {
  ClientID?: number;
  CompanyName: string;
  TaxID: string;
  PhoneMain: string;
  EmailMain: string;
  VenCode: string;
  ClientAlias: string;
  ClientGroup: string | null;
  Address: string;
  IsActive: boolean;
}

export interface ClientRecord extends Omit<ClientFormPayload, "ClientID"> {
  ClientID: number;
  [key: string]: any;
}

export const CLIENT_GROUP_OPTIONS = [
  { value: "NCC", labelVi: "Nhà cung cấp", labelEn: "Supplier" },
  { value: "NTP", labelVi: "Nhà thầu phụ", labelEn: "Subcontractor" },
  { value: "CDT", labelVi: "Chủ đầu tư", labelEn: "Client / Investor" },
  { value: "KHAC", labelVi: "Khác", labelEn: "Other" },
];

export function getClientGroupLabel(group: string | null | undefined, language = "vi"): string {
  const clean = String(group || "").trim();
  if (!clean || clean.toUpperCase() === "NULL") return "";
  const found = CLIENT_GROUP_OPTIONS.find(
    (o) => o.value.toLowerCase() === clean.toLowerCase()
  );
  if (found) return language === "en" ? found.labelEn : found.labelVi;
  return clean;
}

export function normalizeClientRecord(raw: any, fallbackIndex = 0): ClientRecord {
  const cleanStr = (v: any) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.toUpperCase() === "NULL" ? "" : s;
  };

  const clientIdRaw = raw?.ClientID ?? raw?.ClientId ?? raw?.Id ?? raw?.id;
  const clientId =
    clientIdRaw !== undefined && clientIdRaw !== null && !isNaN(Number(clientIdRaw))
      ? Number(clientIdRaw)
      : fallbackIndex + 1;

  // Xác định trạng thái hiệu lực: "Yes" => Đang hiệu lực, "No" => Không hiệu lực
  let isActive = true;
  if (raw?.IsActive !== undefined && raw?.IsActive !== null) {
    const valStr = String(raw.IsActive).trim().toLowerCase();
    isActive =
      raw.IsActive === true ||
      raw.IsActive === 1 ||
      valStr === "yes" ||
      valStr === "true" ||
      valStr === "1";
  } else if (raw?.Active !== undefined && raw?.Active !== null) {
    const valStr = String(raw.Active).trim().toLowerCase();
    isActive =
      raw.Active === true ||
      raw.Active === 1 ||
      valStr === "yes" ||
      valStr === "true" ||
      valStr === "1";
  } else if (raw?.IsDisabled !== undefined && raw?.IsDisabled !== null) {
    const valStr = String(raw.IsDisabled).trim().toLowerCase();
    isActive = !(raw.IsDisabled === true || raw.IsDisabled === 1 || valStr === "yes" || valStr === "true");
  } else if (raw?.Disabled !== undefined && raw?.Disabled !== null) {
    const valStr = String(raw.Disabled).trim().toLowerCase();
    isActive = !(raw.Disabled === true || raw.Disabled === 1 || valStr === "yes" || valStr === "true");
  }

  const rawGroup = cleanStr(raw?.ClientGroup ?? raw?.GroupName ?? raw?.ClientType);

  return {
    ...raw,
    ClientID: clientId,
    CompanyName: cleanStr(raw?.CompanyName ?? raw?.Venname ?? raw?.ClientName),
    TaxID: cleanStr(raw?.TaxID ?? raw?.TaxCode ?? raw?.VATNo),
    PhoneMain: cleanStr(raw?.PhoneMain ?? raw?.Phone ?? raw?.PhoneDirect),
    EmailMain: cleanStr(raw?.EmailMain ?? raw?.Email),
    VenCode: cleanStr(raw?.VenCode ?? raw?.ClientCode ?? raw?.Code),
    ClientAlias: cleanStr(raw?.ClientAlias ?? raw?.ShortName ?? raw?.Alias),
    ClientGroup: rawGroup || null,
    Address: cleanStr(raw?.Address ?? raw?.FullAddress),
    IsActive: isActive,
  };
}

export interface ClientContactRecord {
  ContactID?: number;
  ClientID: number;
  CustomerType?: number | string | null;
  CustomerTypeName?: string;
  DocumentType?: number | string | null;
  DocumentTypeName?: string;
  DocumentNumber: string;
  DocumentIssuedDate: string; // YYYY-MM-DD
  IssueAuthority: string;
  CityCode: string;
  CityName?: string;
  DistrictCode: string;
  DistrictName?: string;
  WardCode: string;
  WardName?: string;
  Address: string;
  Email: string;
  CreatedDate?: string | null;
  ModifiedDate?: string | null;
  [key: string]: any;
}

export function normalizeClientContact(raw: any, fallbackClientId: number): ClientContactRecord {
  const cleanStr = (v: any) => {
    if (v === undefined || v === null) return "";
    const s = String(v).trim();
    return s.toUpperCase() === "NULL" ? "" : s;
  };

  const contactIdRaw = raw?.ContactID ?? raw?.ContactId ?? raw?.Id ?? raw?.id;
  const clientIdRaw = raw?.ClientID ?? raw?.ClientId ?? fallbackClientId;

  return {
    ...raw,
    ContactID:
      contactIdRaw !== undefined && contactIdRaw !== null && !isNaN(Number(contactIdRaw))
        ? Number(contactIdRaw)
        : undefined,
    ClientID: !isNaN(Number(clientIdRaw)) ? Number(clientIdRaw) : fallbackClientId,
    CustomerType: raw?.CustomerType ?? null,
    CustomerTypeName: cleanStr(raw?.CustomerTypeName ?? raw?.CustomerTypeDesc ?? raw?.CustomerTypeDescription),
    DocumentType: raw?.DocumentType ?? null,
    DocumentTypeName: cleanStr(raw?.DocumentTypeName ?? raw?.DocumentTypeDesc ?? raw?.DocumentTypeDescription),
    DocumentNumber: cleanStr(raw?.DocumentNumber),
    DocumentIssuedDate: cleanStr(raw?.DocumentIssuedDate).slice(0, 10),
    IssueAuthority: cleanStr(raw?.IssueAuthority),
    CityCode: cleanStr(raw?.CityCode),
    CityName: cleanStr(raw?.CityName ?? raw?.CityDesc ?? raw?.CityDescription),
    DistrictCode: cleanStr(raw?.DistrictCode),
    DistrictName: cleanStr(raw?.DistrictName ?? raw?.DistrictDesc ?? raw?.DistrictDescription),
    WardCode: cleanStr(raw?.WardCode),
    WardName: cleanStr(raw?.WardName ?? raw?.WardDesc ?? raw?.WardDescription),
    Address: cleanStr(raw?.Address),
    Email: cleanStr(raw?.Email),
    CreatedDate: raw?.CreatedDate ?? null,
    ModifiedDate: raw?.ModifiedDate ?? null,
  };
}
