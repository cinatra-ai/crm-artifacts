// The `preview` slot renderer of a Contact item and of a Company item — the
// compact view, drawn where a record appears beside others rather than on its
// own: one muted line with what the record is and the name it goes by.
//
// It reads the same content leaf as the detail slot, at props version 2, and
// draws a short named reason in place of the line when it cannot.

import { type CSSProperties, type ReactNode } from "react";

import { contentFloorSummary, resolveArtifactTextView } from "../content-view";
import { crmRecordSummary, parseCrmRecord } from "../crm-record-model";
import { PROPS_API_VERSION, type ArtifactRendererProps } from "../renderer-props";

const shellStyle: CSSProperties = { display: "flex", alignItems: "center", minWidth: 0, maxWidth: "100%" };

const mutedStyle: CSSProperties = {
  fontFamily:
    'var(--font-mono, ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace)',
  fontSize: "12px",
  color: "var(--muted-foreground, #6b7280)",
  whiteSpace: "nowrap",
  overflow: "hidden",
  textOverflow: "ellipsis",
};

function Line({ props }: { props: ArtifactRendererProps }): ReactNode {
  const view = resolveArtifactTextView(props);
  if (view.kind === "floor") {
    return (
      <span style={mutedStyle} data-crm-preview-floor={view.reason}>
        {contentFloorSummary(view.reason)}
      </span>
    );
  }
  if (view.truncated) {
    return (
      <span style={mutedStyle} data-crm-preview-floor="content-truncated">
        incomplete record
      </span>
    );
  }
  const parsed = parseCrmRecord(view.text, props.representation?.mime ?? props.artifact?.mime);
  if (!parsed.ok) {
    return (
      <span style={mutedStyle} data-crm-preview-floor={parsed.reason}>
        not a readable record
      </span>
    );
  }
  return (
    <span style={mutedStyle} data-crm-preview-summary={parsed.record.kind}>
      {crmRecordSummary(parsed.record)}
    </span>
  );
}

/**
 * The default-exported preview renderer. Mounted in the main realm with the
 * shared React singleton; owns no React root.
 */
export default function CrmRecordPreview(props: ArtifactRendererProps): ReactNode {
  return (
    <div style={shellStyle} data-crm-artifact-preview data-props-api-version={PROPS_API_VERSION}>
      <Line props={props} />
    </div>
  );
}
