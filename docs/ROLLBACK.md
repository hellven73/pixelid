# Backups, rollout and rollback

No existing production auth changes were made, so no existing-data backup was needed or taken in this session. Inspection is not a backup. Do not claim otherwise.

## Before production integration

- Record exact source commits and current deployment configuration for each product.
- Create a consistent database backup using that engine's supported method. For live SQLite use its backup API or VACUUM INTO, not a copy of an actively written file. Include associated object storage and snapshots. Store sensitive backups outside Git.
- Restore the backup in a separate staging environment and verify account IDs, ownership, mailbox/save counts and representative product access.
- Capture Supabase migrations, RLS, function versions, Auth settings and storage configuration through supported export/management workflows. Keep privileged backups secret.
- Add nullable unique identity mappings additively; retain legacy IDs and login code.
- Deploy PixelID behind a flag; no destructive schema or automatic email-based merges.
- Exercise callback replay, duplicate mappings, wrong identity linking and expired sessions.

## Rollback

1. Disable the product's PixelID login flag and suspend new linking writes.
2. Restore the last verified product source release and environment settings. Keep legacy login available throughout.
3. Revoke that application's OAuth grant/client sessions and investigate any compromised tokens; do not wipe identities.
4. Preserve additive mapping rows and audit events for reconciliation. Do not drop a table that already contains user-created data.
5. Restore a database backup only if a specific incident requires it and the user approves the recovery point and any newer data loss.
6. Verify legacy sign-in, mail/save ownership, password recovery and product links on both custom-domain and GitHub Pages releases.

For the isolated PixelID frontend itself, redeploy the previous source revision. Disabling its static frontend does not revoke existing Supabase sessions. To suspend it securely, use supported Auth/session controls and private-schema restrictions, and verify resource-server behaviour.
