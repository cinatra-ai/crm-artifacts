# CRM records

Contact and company records an agent found, kept in Cinatra for a person to review before they go to the CRM: the package `@cinatra-ai/crm-artifacts`. It declares two item types, `@cinatra-ai/crm-artifacts:contact` and `@cinatra-ai/crm-artifacts:company`, the display that draws one record, and two tables, `companies` and `contacts`. Each table row holds the original JSON the provider returned, kept as a cache, and the same record as columns. The rows belong to the organization and the run that wrote them. No agent files these items yet.

A Contact item is a JSON document of content type `application/vnd.cinatra.crm-contact+json`, and a Company item one of `application/vnd.cinatra.crm-company+json`. Both hold `cinatraCrmRecord` (1), `kind`, the record's fields and `source` (`provider`, `id`, `retrievedAt`).

A record that is already in the CRM also holds `crmId`, its ID as the CRM connector gave it, and a contact holds `companyCrmId`, the ID of its company in the CRM. The connector's write reads both from the released version of the item, so an item with `crmId` is an update and one without it is a new record. The view says "Update" with two circling arrows for an item with `crmId`, "Create" with a plus for one without it, and never shows an ID.

Once a release of this package is published, install it from the Cinatra marketplace by searching for "CRM records" and clicking **Add**. No credentials or configuration are required.

## Works with

- Agents that find companies and contacts, which store what they found in these tables through the `extension_data` tool
- The artifact-review surface, where a person reads the record before the release card releases exactly that record to the CRM

## Capabilities

- Read a company or a contact as one view: its name, where it was found, and each field the agent stored
- See whether the write creates the record in the CRM or updates it
- See a building or a person as the row icon in the Artifacts list
- Read a named reason, never a blank panel, when a record cannot be drawn
