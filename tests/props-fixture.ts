// One authorized-snapshot fixture, shaped as the host builds one, so every
// suite pins the same shape and a field the host stopped sending fails in one
// place. The record fixtures are the two content forms an agent files.

import type { ArtifactContentProjection } from "../src/artifact-content-channel";
import {
  CRM_COMPANY_MIME,
  CRM_COMPANY_OBJECT_TYPE,
  CRM_CONTACT_MIME,
  CRM_CONTACT_OBJECT_TYPE,
} from "../src/crm-record-model";
import type { ArtifactRendererProps } from "../src/renderer-props";

export const REVISION_ID = "rev_1";

export const COMPANY = {
  cinatraCrmRecord: 1,
  kind: "company",
  name: "Acme Robotics",
  domain: "acme.example",
  website: "https://acme.example",
  industry: "Industrial automation",
  employeeCount: 240,
  location: "Berlin, Germany",
  linkedinUrl: "https://www.linkedin.com/company/acme-robotics",
  description: "Builds pick-and-place robots for small warehouses.",
  source: { provider: "apollo", id: "org_123", retrievedAt: "2026-12-18T08:00:00.000Z" },
};

export const CONTACT = {
  cinatraCrmRecord: 1,
  kind: "contact",
  fullName: "Dana Weber",
  firstName: "Dana",
  lastName: "Weber",
  jobTitle: "Head of Operations",
  email: "dana.weber@acme.example",
  phone: "+49 30 1234567",
  linkedinUrl: "https://www.linkedin.com/in/dana-weber",
  companyName: "Acme Robotics",
  companyDomain: "acme.example",
  location: "Berlin, Germany",
  source: { provider: "apollo", id: "per_456", retrievedAt: "2026-12-18T08:01:00.000Z" },
};

export function textContent(
  text: string,
  overrides: Partial<Extract<ArtifactContentProjection, { kind: "text" }>> = {},
): ArtifactContentProjection {
  const byteLength = Buffer.byteLength(text, "utf8");
  return {
    kind: "text",
    channelVersion: 1,
    representationRevisionId: REVISION_ID,
    text,
    encoding: "utf-8",
    byteLength,
    projectedByteLength: byteLength,
    cap: 256 * 1024,
    truncated: false,
    ...overrides,
  };
}

export function noContent(reason: "unsupported-form" | "absent" | "over-cap"): ArtifactContentProjection {
  return { kind: "none", channelVersion: 1, representationRevisionId: REVISION_ID, reason };
}

/** A first-party snapshot at props version 2 for a record of `kind`. */
export function props(
  kind: "company" | "contact",
  content: ArtifactContentProjection,
  overrides: Partial<ArtifactRendererProps> & Record<string, unknown> = {},
): ArtifactRendererProps {
  const mime = kind === "company" ? CRM_COMPANY_MIME : CRM_CONTACT_MIME;
  const base: ArtifactRendererProps = {
    propsApiVersion: 2,
    artifact: {
      id: "art_1",
      title: kind === "company" ? "Acme Robotics" : "Dana Weber",
      objectType: kind === "company" ? CRM_COMPANY_OBJECT_TYPE : CRM_CONTACT_OBJECT_TYPE,
      mime,
      size: 512,
      createdAt: "2026-12-18T08:02:00.000Z",
      updatedAt: "2026-12-18T08:02:00.000Z",
      ownerLevel: "workspace",
      visibility: "organization",
      sourceUrl: null,
    },
    representation: { revisionId: REVISION_ID, mime },
    urls: {
      preview: "/api/artifacts/art_1/versions/rev_1/preview",
      download: "/api/artifacts/art_1/versions/rev_1/content",
    },
    identity: { kind: "extension", extension: "@cinatra-ai/crm-artifacts" },
    actions: { download: "/api/artifacts/art_1/versions/rev_1/content", openInSource: null },
    content,
    bytes: {
      road: "session",
      preview: "/api/artifacts/art_1/versions/rev_1/preview",
      download: "/api/artifacts/art_1/versions/rev_1/content",
    },
  };
  return { ...base, ...overrides } as ArtifactRendererProps;
}

/** The same snapshot at the review version the detail slot declares (5). */
export function reviewProps(
  kind: "company" | "contact",
  content: ArtifactContentProjection,
  overrides: Partial<ArtifactRendererProps> & Record<string, unknown> = {},
): ArtifactRendererProps {
  return props(kind, content, {
    propsApiVersion: 5,
    edit: { kind: "refused", reason: "review-surface" },
    review: { reading: "pending", openLive: null },
    ...overrides,
  });
}
