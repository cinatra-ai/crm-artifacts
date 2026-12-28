// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  CRM_COMPANY_MIME,
  CRM_COMPANY_OBJECT_TYPE,
  CRM_CONTACT_MIME,
  CRM_CONTACT_OBJECT_TYPE,
  crmRecordFacts,
  crmRecordFields,
  crmRecordKindOfMime,
  crmRecordKindOfObjectType,
  crmRecordSummary,
  parseCrmRecord,
  webAddress,
} from "../src/crm-record-model";
import { COMPANY, CONTACT } from "./props-fixture";

describe("the record form", () => {
  it("names the kind by content form and by object type, and nothing else", () => {
    expect(crmRecordKindOfMime(CRM_CONTACT_MIME)).toBe("contact");
    expect(crmRecordKindOfMime(`${CRM_COMPANY_MIME}; charset=utf-8`)).toBe("company");
    expect(crmRecordKindOfMime("application/json")).toBeNull();
    expect(crmRecordKindOfObjectType(CRM_CONTACT_OBJECT_TYPE)).toBe("contact");
    expect(crmRecordKindOfObjectType(CRM_COMPANY_OBJECT_TYPE)).toBe("company");
    expect(crmRecordKindOfObjectType("@cinatra-ai/other:thing")).toBeNull();
  });

  it("reads a company and a contact exactly as stored, trimmed only", () => {
    const company = parseCrmRecord(JSON.stringify({ ...COMPANY, industry: "  Industrial automation  " }), CRM_COMPANY_MIME);
    expect(company).toMatchObject({ ok: true, record: { kind: "company", name: "Acme Robotics", industry: "Industrial automation", employeeCount: 240 } });
    const contact = parseCrmRecord(JSON.stringify(CONTACT), CRM_CONTACT_MIME);
    expect(contact).toMatchObject({ ok: true, record: { kind: "contact", fullName: "Dana Weber", email: "dana.weber@acme.example" } });
  });

  it("reads a blank or a missing field as the same absence, and draws no row for it", () => {
    const parsed = parseCrmRecord(JSON.stringify({ ...COMPANY, website: "   ", industry: undefined, employeeCount: -3 }), CRM_COMPANY_MIME);
    if (!parsed.ok) throw new Error("expected a record");
    expect(parsed.record).toMatchObject({ website: null, industry: null, employeeCount: null });
    const keys = crmRecordFields(parsed.record).map((f) => f.key);
    expect(keys).not.toContain("website");
    expect(keys).not.toContain("industry");
    expect(keys).not.toContain("employeeCount");
  });

  it.each([
    ["company", COMPANY, CRM_COMPANY_MIME],
    ["contact", CONTACT, CRM_CONTACT_MIME],
  ])("says first whether a %s is created in the CRM or updated there", (_kind, stored, mime) => {
    const fields = (extra: Record<string, unknown>) => {
      const parsed = parseCrmRecord(JSON.stringify({ ...stored, ...extra }), mime);
      if (!parsed.ok) throw new Error(parsed.reason);
      return { crmId: parsed.record.crmId, rows: crmRecordFields(parsed.record) };
    };
    const known = fields({ crmId: " crm:example:one:7 " });
    expect(known.crmId).toBe("crm:example:one:7");
    expect(known.rows[0]).toMatchObject({ key: "action", label: "Action", value: "Update", action: "update" });
    expect(known.rows.slice(1).every((row) => row.action === null)).toBe(true);
    for (const crmId of [undefined, null, "  ", 7]) {
      const fresh = fields({ crmId });
      expect(fresh.crmId).toBeNull();
      expect(fresh.rows[0]).toMatchObject({ key: "action", label: "Action", value: "Create", action: "create" });
    }
  });

  it("takes a record without the ID fields, as a caller may pass it, as a new one", () => {
    for (const [stored, mime] of [[COMPANY, CRM_COMPANY_MIME], [CONTACT, CRM_CONTACT_MIME]] as const) {
      const parsed = parseCrmRecord(JSON.stringify(stored), mime);
      if (!parsed.ok) throw new Error(parsed.reason);
      const { crmId: _id, ...record } = parsed.record;
      if (record.kind === "contact") delete record.companyCrmId;
      expect(crmRecordFields(record)[0]).toMatchObject({ key: "action", value: "Create", action: "create" });
      expect(crmRecordFields({ ...record, crmId: "  " })[0]).toMatchObject({ value: "Create", action: "create" });
    }
  });

  it("reads the company of a contact by its ID in the CRM and draws no ID", () => {
    const parsed = parseCrmRecord(
      JSON.stringify({ ...CONTACT, crmId: "crm:example:one:7", companyCrmId: "crm:example:one:3" }), CRM_CONTACT_MIME);
    if (!parsed.ok) throw new Error(parsed.reason);
    expect(parsed.record).toMatchObject({ companyCrmId: "crm:example:one:3" });
    expect(JSON.stringify(crmRecordFields(parsed.record))).not.toContain("crm:example");
    const without = parseCrmRecord(JSON.stringify(CONTACT), CRM_CONTACT_MIME);
    expect(without).toMatchObject({ ok: true, record: { companyCrmId: null } });
  });

  it("names every case it cannot read", () => {
    expect(parseCrmRecord(JSON.stringify(COMPANY), "application/json")).toEqual({ ok: false, reason: "unknown-form" });
    expect(parseCrmRecord("{", CRM_COMPANY_MIME)).toEqual({ ok: false, reason: "not-json" });
    expect(parseCrmRecord("[1]", CRM_COMPANY_MIME)).toEqual({ ok: false, reason: "not-an-object" });
    expect(parseCrmRecord(JSON.stringify({ kind: "company", name: "x" }), CRM_COMPANY_MIME)).toEqual({ ok: false, reason: "not-this-form" });
    expect(parseCrmRecord(JSON.stringify({ ...COMPANY, cinatraCrmRecord: 2 }), CRM_COMPANY_MIME)).toEqual({ ok: false, reason: "form-version" });
    expect(parseCrmRecord(JSON.stringify(CONTACT), CRM_COMPANY_MIME)).toEqual({ ok: false, reason: "kind-mismatch" });
    expect(parseCrmRecord(JSON.stringify({ cinatraCrmRecord: 1, kind: "contact", phone: "1" }), CRM_CONTACT_MIME)).toEqual({ ok: false, reason: "no-identity" });
  });

  it("names a contact by its full name, then its first and last name, then its email", () => {
    const named = (extra: Record<string, unknown>) => {
      const parsed = parseCrmRecord(JSON.stringify({ cinatraCrmRecord: 1, kind: "contact", ...extra }), CRM_CONTACT_MIME);
      return parsed.ok ? crmRecordSummary(parsed.record) : parsed.reason;
    };
    expect(named({ firstName: "Dana", lastName: "Weber" })).toBe("Contact · Dana Weber");
    expect(named({ email: "d@acme.example" })).toBe("Contact · d@acme.example");
  });

  it("links only an http or https address without credentials", () => {
    expect(webAddress("https://acme.example")).toBe("https://acme.example/");
    expect(webAddress("acme.example")).toBeNull();
    expect(webAddress("javascript:alert(1)")).toBeNull();
    expect(webAddress("https://user:pw@acme.example")).toBeNull();
  });

  it("states where the record came from", () => {
    const parsed = parseCrmRecord(JSON.stringify(CONTACT), CRM_CONTACT_MIME);
    if (!parsed.ok) throw new Error("expected a record");
    expect(crmRecordFacts(parsed.record)).toBe("Contact · Found via apollo · 2026-12-18T08:01:00.000Z");
  });
});
