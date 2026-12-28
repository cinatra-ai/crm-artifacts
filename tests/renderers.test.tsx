// @vitest-environment node
// Every slot, drawn to static markup from the snapshot the host builds.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CrmRecordFieldRow } from "../src/crm-record-view";
import Detail from "../src/renderers/detail";
import ListRow from "../src/renderers/list-row";
import Preview from "../src/renderers/preview";
import { COMPANY, CONTACT, noContent, props, reviewProps, textContent } from "./props-fixture";

const company = textContent(JSON.stringify(COMPANY));
const contact = textContent(JSON.stringify(CONTACT));

describe("the detail slot", () => {
  it("draws a company from the review snapshot: title, Download, facts and fields", () => {
    const html = renderToStaticMarkup(<Detail {...reviewProps("company", company)} />);
    expect(html).toContain('data-props-api-version="5"');
    expect(html).toContain("Acme Robotics");
    expect(html).toContain("data-crm-download");
    expect(html).toContain('data-crm-record="company"');
    expect(html).toContain("Company · Found via apollo");
    for (const key of ["domain", "website", "industry", "employeeCount", "location", "linkedinUrl", "description"]) {
      expect(html).toContain(`data-crm-field="${key}"`);
    }
    expect(html).toContain("240");
    expect(html).toContain('href="https://acme.example/"');
  });

  it("draws a contact", () => {
    const html = renderToStaticMarkup(<Detail {...reviewProps("contact", contact)} />);
    expect(html).toContain('data-crm-record="contact"');
    expect(html).toContain("Head of Operations");
    expect(html).toContain("dana.weber@acme.example");
  });

  it("draws Update with circling arrows for a record in the CRM, Create with a plus for a new one, and no ID", () => {
    const known = textContent(JSON.stringify({ ...COMPANY, crmId: "crm:example:one:7" }));
    const update = renderToStaticMarkup(<Detail {...reviewProps("company", known)} />);
    expect(update).toMatch(/data-crm-action="update"[^>]*><svg[^>]*lucide-refresh-cw[^>]*>.*?<\/svg>Update</);
    expect(update).not.toContain("crm:example");
    const create = renderToStaticMarkup(<Detail {...reviewProps("company", company)} />);
    expect(create).toMatch(/data-crm-action="create"[^>]*><svg[^>]*lucide-plus[^>]*>.*?<\/svg>Create</);
  });

  it("draws Create and no ID for a new contact whose company is in the CRM", () => {
    const known = textContent(JSON.stringify({ ...CONTACT, companyCrmId: "crm:example:one:3" }));
    const html = renderToStaticMarkup(<Detail {...reviewProps("contact", known)} />);
    expect(html).toMatch(/data-crm-action="create"[^>]*><svg[^>]*lucide-plus[^>]*>.*?<\/svg>Create</);
    expect(html).not.toContain("crm:example");
  });

  it("draws a field without an action, as a caller may pass it, as an ordinary row", () => {
    const html = renderToStaticMarkup(
      <CrmRecordFieldRow field={{ key: "domain", label: "Domain", value: "acme.example", href: null, multiline: false }} />);
    expect(html).toContain("acme.example");
    expect(html).not.toMatch(/data-crm-action|<svg/);
  });

  it("still reads a v2 snapshot", () => {
    const html = renderToStaticMarkup(<Detail {...props("company", company)} />);
    expect(html).toContain('data-props-api-version="2"');
    expect(html).toContain('data-crm-record="company"');
  });

  it("carries no decision control", () => {
    const html = renderToStaticMarkup(<Detail {...reviewProps("company", company)} />);
    expect(html).not.toMatch(/<button|<form|<input|<textarea|<select/);
  });

  it("names a floor, never a blank", () => {
    const cases: Array<[ReturnType<typeof props>, string]> = [
      [reviewProps("company", noContent("absent")), "content-absent"],
      [reviewProps("company", noContent("over-cap")), "content-over-cap"],
      [props("company", company, { propsApiVersion: 1 }), "props-version"],
      [reviewProps("company", textContent(JSON.stringify(COMPANY).slice(0, 20), { byteLength: 999, truncated: true })), "content-truncated"],
      [reviewProps("company", contact), "kind-mismatch"],
      [reviewProps("company", textContent("not json")), "not-json"],
    ];
    for (const [snapshot, reason] of cases) {
      const html = renderToStaticMarkup(<Detail {...snapshot} />);
      expect(html, reason).toMatch(new RegExp(`data-crm-(detail|record)-floor="${reason}"`));
      expect(html).toContain("Acme Robotics");
    }
  });

  it("never throws on a snapshot that is not one", () => {
    expect(() => renderToStaticMarkup(<Detail {...(null as never)} />)).not.toThrow();
    expect(renderToStaticMarkup(<Detail {...({} as never)} />)).toContain("CRM record");
  });
});

describe("the preview slot", () => {
  it("draws one line per record", () => {
    expect(renderToStaticMarkup(<Preview {...props("company", company)} />)).toContain("Company · Acme Robotics · acme.example");
    expect(renderToStaticMarkup(<Preview {...props("contact", contact)} />)).toContain("Contact · Dana Weber · Head of Operations");
  });

  it("names a floor in place of the line", () => {
    expect(renderToStaticMarkup(<Preview {...props("company", noContent("absent"))} />)).toContain('data-crm-preview-floor="content-absent"');
    expect(renderToStaticMarkup(<Preview {...props("company", contact)} />)).toContain('data-crm-preview-floor="kind-mismatch"');
  });
});

describe("the list-row slot", () => {
  it("draws a building for a company and a person for a contact", () => {
    expect(renderToStaticMarkup(<ListRow artifact={{ objectType: "@cinatra-ai/crm-artifacts:company" }} />)).toContain('data-row-glyph="building"');
    expect(renderToStaticMarkup(<ListRow artifact={{ objectType: "@cinatra-ai/crm-artifacts:contact" }} />)).toContain('data-row-glyph="user-round"');
  });
});
