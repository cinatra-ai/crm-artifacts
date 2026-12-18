// @cinatra-ai/crm-artifacts — the Contact and the Company item, and the table
// of each (cinatra#6254; the owner's ruling "3410 B": the artifact extension
// owns the table of its items).
//
// An agent that finds a company or a contact keeps what it found in Cinatra as
// a record a person reviews, and the release card releases exactly that record
// to the CRM. This package declares the two item types, the content form of
// each, the display that draws one record, and the two tables the agents fill:
// each row holds the retrieved original JSON (a cache of what the provider
// returned) and the same record as columns, bound by the host to the
// organization and the run, so the rows go with their run.
//
// IT HOLDS DATA SHAPE AND DISPLAY ONLY. Finding, matching, storing and
// releasing are an agent's work, through the host's `extension_data` tool on
// these tables; nothing here decides anything about a record.
//
// The AUTHORITATIVE manifest is the `cinatra` block in package.json (what the
// host and the marketplace publish gate read). This module re-declares it as a
// typed value for programmatic use; the manifest test keeps the two equal.

// The slot renderers (default-exported React components the host mounts).
export { default as CrmRecordDetail } from "./renderers/detail";
export { default as CrmRecordPreview } from "./renderers/preview";
export { default as CrmRecordRowIcon } from "./renderers/list-row";

// The host-supplied props contract the content leaf binds to (v2, no host ports).
export { PROPS_API_VERSION } from "./renderer-props";
export type { ArtifactRendererProps } from "./renderer-props";

// The content channel the display reads, and the total resolver over it.
export {
  ARTIFACT_CONTENT_CHANNEL_VERSION,
  ARTIFACT_CONTENT_CLASSES,
  ARTIFACT_CONTENT_ABSENCES,
} from "./artifact-content-channel";
export type { ArtifactContentProjection, ArtifactContentClass, ArtifactContentAbsence } from "./artifact-content-channel";
export { resolveArtifactTextView, contentFloorMessage, contentFloorSummary, byteDownloadHref } from "./content-view";
export type { ArtifactTextView, ArtifactTextViewInput, ContentFloorReason } from "./content-view";

// The record form, and its pure, never-throwing read.
export {
  CRM_CONTACT_MIME,
  CRM_COMPANY_MIME,
  CRM_CONTACT_OBJECT_TYPE,
  CRM_COMPANY_OBJECT_TYPE,
  CRM_RECORD_FORM_MARKER,
  CRM_RECORD_FORM_VERSION,
  crmRecordKindOfMime,
  crmRecordKindOfObjectType,
  crmRecordHeading,
  crmRecordFields,
  crmRecordFacts,
  crmRecordSummary,
  parseCrmRecord,
  webAddress,
} from "./crm-record-model";
export type {
  CrmRecord,
  CrmCompany,
  CrmContact,
  CrmRecordKind,
  CrmRecordSource,
  CrmRecordField,
  CrmRecordParse,
  CrmRecordParseReason,
} from "./crm-record-model";
export { CrmRecordFieldRow, crmRecordParseMessage, readCrmRecordView } from "./crm-record-view";

import { CRM_COMPANY_MIME, CRM_COMPANY_OBJECT_TYPE, CRM_CONTACT_MIME, CRM_CONTACT_OBJECT_TYPE } from "./crm-record-model";

/** The closed v1 renderer-slot names — the whole enum the host contract
 * defines, not just the ones this package declares. */
export type ArtifactUiSlot = "detail" | "preview" | "listRow";

export interface ArtifactUiRenderer {
  entry: string;
  propsApiVersion: number;
  representations?: string[];
}

export interface CrmObjectTypeClaim {
  type: string;
  claim: "dedicated";
  dispositions: { projection: "artifact-safe"; pinnable: true; snapshotPolicy: "none"; sensitivity: "normal" };
  schema: { type: "object" };
}

/** The typed mirror of the authoritative `cinatra.artifact` descriptor. */
export interface CrmArtifactsManifest {
  accepts: { file: { mimeTypes: string[] } };
  ui: {
    abiVersion: 1;
    sdkAbiRange: string;
    renderers: Partial<Record<ArtifactUiSlot, ArtifactUiRenderer>>;
  };
  objectTypes: CrmObjectTypeClaim[];
}

const RECORD_MIMES = [CRM_CONTACT_MIME, CRM_COMPANY_MIME];

const claim = (type: string): CrmObjectTypeClaim => ({
  type,
  claim: "dedicated",
  dispositions: { projection: "artifact-safe", pinnable: true, snapshotPolicy: "none", sensitivity: "normal" },
  schema: { type: "object" },
});

export const crmArtifactsManifest: CrmArtifactsManifest = {
  accepts: { file: { mimeTypes: [...RECORD_MIMES] } },
  ui: {
    abiVersion: 1,
    sdkAbiRange: "^2.9.0",
    renderers: {
      detail: { entry: "./src/renderers/detail.tsx", propsApiVersion: 5, representations: [...RECORD_MIMES] },
      preview: { entry: "./src/renderers/preview.tsx", propsApiVersion: 2, representations: [...RECORD_MIMES] },
      listRow: { entry: "./src/renderers/list-row.tsx", propsApiVersion: 1 },
    },
  },
  objectTypes: [claim(CRM_CONTACT_OBJECT_TYPE), claim(CRM_COMPANY_OBJECT_TYPE)],
};

// ---- The declared tables (`cinatra.declaredTables`) ----------------------
//
// The host creates these at install under the prefix it derives from the
// package name (`ext_cinatra_ai_crm_artifacts_`), and writes the organization
// and the run into `org_id` and `run_id` itself: an agent cannot write either.

export type DeclaredColumnType =
  | "text"
  | "uuid"
  | "boolean"
  | "integer"
  | "bigint"
  | "numeric"
  | "jsonb"
  | "timestamptz";

export interface DeclaredColumn {
  name: string;
  type: DeclaredColumnType;
  notNull?: true;
  primaryKey?: true;
  default?: "now()" | "gen_random_uuid()" | "false" | "true";
}

export interface DeclaredTable {
  name: string;
  organizationColumn: string;
  runColumn: string;
  columns: DeclaredColumn[];
  indexes: Array<{ name: string; columns: string[]; unique?: true }>;
}

const col = (name: string, type: DeclaredColumnType, extra: Omit<DeclaredColumn, "name" | "type"> = {}): DeclaredColumn => ({
  name,
  type,
  ...extra,
});

/** The columns every record row carries: its own id, the host-bound
 * organization and run, the item it was filed as, and the source it was read
 * from — the retrieved original JSON kept as a cache. */
const RECORD_HEAD: DeclaredColumn[] = [
  col("id", "uuid", { notNull: true, primaryKey: true, default: "gen_random_uuid()" }),
  col("org_id", "text", { notNull: true }),
  col("run_id", "text", { notNull: true }),
  col("artifact_id", "text"),
  col("artifact_revision_id", "text"),
  col("source_provider", "text", { notNull: true }),
  col("source_id", "text"),
  col("source_json", "jsonb", { notNull: true }),
  col("retrieved_at", "timestamptz"),
];

const RECORD_TAIL: DeclaredColumn[] = [
  col("created_at", "timestamptz", { notNull: true, default: "now()" }),
  col("updated_at", "timestamptz", { notNull: true, default: "now()" }),
];

export const crmDeclaredTables: DeclaredTable[] = [
  {
    name: "companies",
    organizationColumn: "org_id",
    runColumn: "run_id",
    columns: [
      ...RECORD_HEAD,
      col("name", "text"),
      col("domain", "text"),
      col("website", "text"),
      col("industry", "text"),
      col("employee_count", "integer"),
      col("location", "text"),
      col("linkedin_url", "text"),
      col("description", "text"),
      ...RECORD_TAIL,
    ],
    indexes: [
      { name: "companies_by_run", columns: ["org_id", "run_id"] },
      { name: "companies_by_artifact", columns: ["org_id", "artifact_id"] },
      { name: "companies_by_source", columns: ["org_id", "source_provider", "source_id"] },
      { name: "companies_by_domain", columns: ["org_id", "domain"] },
    ],
  },
  {
    name: "contacts",
    organizationColumn: "org_id",
    runColumn: "run_id",
    columns: [
      ...RECORD_HEAD,
      col("full_name", "text"),
      col("first_name", "text"),
      col("last_name", "text"),
      col("job_title", "text"),
      col("email", "text"),
      col("phone", "text"),
      col("linkedin_url", "text"),
      col("company_name", "text"),
      col("company_domain", "text"),
      col("location", "text"),
      ...RECORD_TAIL,
    ],
    indexes: [
      { name: "contacts_by_run", columns: ["org_id", "run_id"] },
      { name: "contacts_by_artifact", columns: ["org_id", "artifact_id"] },
      { name: "contacts_by_source", columns: ["org_id", "source_provider", "source_id"] },
      { name: "contacts_by_email", columns: ["org_id", "email"] },
      { name: "contacts_by_company_domain", columns: ["org_id", "company_domain"] },
    ],
  },
];
