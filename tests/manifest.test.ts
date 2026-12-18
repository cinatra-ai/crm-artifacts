// @vitest-environment node
// The authoritative manifest (package.json#cinatra) and its typed mirror agree,
// and the declared tables meet the rules the host refuses a declaration on at
// install preflight (the SDK's `parseDeclaredTables` on cinatra main).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import {
  CRM_COMPANY_MIME,
  CRM_COMPANY_OBJECT_TYPE,
  CRM_CONTACT_MIME,
  CRM_CONTACT_OBJECT_TYPE,
  crmArtifactsManifest,
  crmDeclaredTables,
} from "../src/index";

const pkg = JSON.parse(readFileSync(fileURLToPath(new URL("../package.json", import.meta.url)), "utf8")) as {
  name: string;
  license: string;
  files: string[];
  cinatra: Record<string, unknown> & {
    kind: string;
    apiVersion: string;
    dependencies: unknown[];
    artifact: {
      accepts: unknown;
      ui: { renderers: Record<string, { representations?: string[] }> };
      objectTypes: Array<{ type: string }>;
    };
    declaredTables: Array<{
      name: string;
      organizationColumn: string;
      runColumn: string;
      columns: Array<{ name: string; type: string; notNull?: boolean; default?: string }>;
      indexes: Array<{ name: string; columns: string[] }>;
    }>;
  };
};

// The allowlist of artifact manifest keys and the closed vocabularies, as
// cinatra main states them (packages/sdk-extensions/src/artifact-contract.ts
// ARTIFACT_ALLOWED_CINATRA_KEYS; manifest.ts DECLARED_COLUMN_TYPES,
// DECLARED_COLUMN_DEFAULTS and the identifier rule).
const ALLOWED_KEYS = new Set([
  "kind", "apiVersion", "artifact", "dependencies", "roles", "displayName", "vendor",
  "logo", "views", "fieldRenderers", "dashboardContribution", "declaredTables",
]);
const COLUMN_TYPES = new Set(["text", "uuid", "boolean", "integer", "bigint", "numeric", "jsonb", "timestamptz"]);
const COLUMN_DEFAULTS = new Set(["now()", "gen_random_uuid()", "false", "true"]);
const LOCAL_IDENT = /^[a-z][a-z0-9_]*$/;
const PREFIX = "ext_cinatra_ai_crm_artifacts_";

describe("the package", () => {
  it("is the first-party artifacts pack", () => {
    expect(pkg.name).toBe("@cinatra-ai/crm-artifacts");
    expect(pkg.license).toBe("Apache-2.0");
    expect(pkg.cinatra.kind).toBe("artifact");
    expect(pkg.cinatra.apiVersion).toBe("cinatra.ai/v1");
    expect(pkg.cinatra.dependencies).toEqual([]);
    expect(pkg.files).toEqual(["src"]);
  });

  it("declares only the manifest keys an artifact extension may carry", () => {
    for (const key of Object.keys(pkg.cinatra)) expect(ALLOWED_KEYS.has(key), key).toBe(true);
  });
});

describe("the two item types", () => {
  it("accept the two record forms, and every content slot draws both", () => {
    expect(CRM_CONTACT_MIME).toBe("application/vnd.cinatra.crm-contact+json");
    expect(CRM_COMPANY_MIME).toBe("application/vnd.cinatra.crm-company+json");
    expect(pkg.cinatra.artifact.accepts).toEqual({ file: { mimeTypes: [CRM_CONTACT_MIME, CRM_COMPANY_MIME] } });
    for (const slot of ["detail", "preview"]) {
      expect(pkg.cinatra.artifact.ui.renderers[slot]?.representations).toEqual([CRM_CONTACT_MIME, CRM_COMPANY_MIME]);
    }
  });

  it("claim the Contact and the Company object type", () => {
    expect(pkg.cinatra.artifact.objectTypes.map((c) => c.type)).toEqual([CRM_CONTACT_OBJECT_TYPE, CRM_COMPANY_OBJECT_TYPE]);
  });

  it("are mirrored exactly by the typed manifest", () => {
    expect(crmArtifactsManifest).toEqual(pkg.cinatra.artifact);
  });
});

describe("the declared tables", () => {
  const tables = pkg.cinatra.declaredTables;

  it("are mirrored exactly by the typed declaration", () => {
    expect(crmDeclaredTables).toEqual(tables);
  });

  it("are one table per item type", () => {
    expect(tables.map((t) => t.name)).toEqual(["companies", "contacts"]);
  });

  for (const table of tables) {
    describe(table.name, () => {
      const byName = new Map(table.columns.map((c) => [c.name, c]));

      it("names every table, column and index by the local identifier rule, once each", () => {
        expect(LOCAL_IDENT.test(table.name)).toBe(true);
        expect(byName.size).toBe(table.columns.length);
        for (const c of table.columns) expect(LOCAL_IDENT.test(c.name), c.name).toBe(true);
        for (const i of table.indexes) expect(LOCAL_IDENT.test(i.name), i.name).toBe(true);
      });

      it("stays inside the closed column and default vocabularies", () => {
        for (const c of table.columns) {
          expect(COLUMN_TYPES.has(c.type), `${c.name}: ${c.type}`).toBe(true);
          if (c.default !== undefined) expect(COLUMN_DEFAULTS.has(c.default), c.name).toBe(true);
        }
      });

      it("binds every row to an organization and a run, in text columns that are never null", () => {
        expect(table.organizationColumn).toBe("org_id");
        expect(table.runColumn).toBe("run_id");
        for (const name of [table.organizationColumn, table.runColumn]) {
          expect(byName.get(name)).toMatchObject({ type: "text", notNull: true });
        }
      });

      it("keeps the retrieved original JSON as a cache beside the relational columns", () => {
        expect(byName.get("source_json")).toMatchObject({ type: "jsonb", notNull: true });
        expect(byName.get("source_provider")).toMatchObject({ type: "text", notNull: true });
        expect(byName.get("artifact_id")).toMatchObject({ type: "text" });
        expect(byName.get("artifact_revision_id")).toMatchObject({ type: "text" });
      });

      it("indexes only columns it declares", () => {
        for (const i of table.indexes) for (const c of i.columns) expect(byName.has(c), `${i.name}.${c}`).toBe(true);
      });

      it("fits every derived identifier in PostgreSQL's 63 bytes", () => {
        expect(Buffer.byteLength(PREFIX.slice(0, -1))).toBeLessThanOrEqual(63);
        expect(Buffer.byteLength(PREFIX + table.name)).toBeLessThanOrEqual(63);
        for (const i of table.indexes) expect(Buffer.byteLength(PREFIX + i.name), i.name).toBeLessThanOrEqual(63);
      });
    });
  }

  it("never declares an index name twice across the package", () => {
    const names = tables.flatMap((t) => t.indexes.map((i) => i.name));
    expect(new Set(names).size).toBe(names.length);
  });
});
