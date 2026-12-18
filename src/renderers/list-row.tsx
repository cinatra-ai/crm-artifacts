// The `listRow` display: the row icon of this package's two types in the
// Artifacts list — a building for a Company item, a person for a Contact item —
// at 17 pixels inside the application's cell, whose size and tint stay the
// application's. It reads nothing but the object type on its props, requests
// no host port and fetches nothing.

import { Building2, UserRound } from "lucide-react";
import type { ReactElement } from "react";

import { crmRecordKindOfObjectType } from "../crm-record-model";
import type { ArtifactRendererProps } from "../renderer-props";

export interface ListRowProps {
  artifact: Pick<ArtifactRendererProps["artifact"], "objectType">;
}

export default function CrmRecordRowIcon(props: ListRowProps): ReactElement {
  const kind = crmRecordKindOfObjectType(props?.artifact?.objectType);
  if (kind === "company") {
    return <Building2 aria-hidden size={17} strokeWidth={2} data-row-glyph="building" />;
  }
  return <UserRound aria-hidden size={17} strokeWidth={2} data-row-glyph="user-round" />;
}
