<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Tontine app rules
- Data access uses the browser Supabase client with association/group-scoped RLS: owners administer invitations, association managers manage groups, finance officers record money, auditors read only and ordinary members read their own rows; why: each account must retain tenant isolation.
- Public tracking page /suivi/$token reads only via the get_public_tontine security-definer RPC, which never returns phone numbers; why: share links are public.
- "Live" tracking polls every 5s with react-query refetchInterval; why: simpler than realtime for a low-traffic page.
- Member notifications are sms:/wa.me links built in src/lib/messages.ts; why: user chose free one-tap sending over a paid SMS provider.
- Governance names are descriptive tontine fields, not authentication roles; why: assigning a name must never grant access.
- Planned and paid disbursements live in payouts; only paid rows reduce the balance, with database locking and ownership validation to prevent overspending.
- Audit entries are append-only database-trigger snapshots of tontines, members, contributions and payouts; why: financial edits and deletions must remain traceable. Public tracking excludes audit snapshots and phone numbers.
- Tontine roles are stored separately in user_roles and granted only by authenticated redemption of owner-created, single-use invitation tokens; why: descriptive officer names and client state cannot grant privileges.

## Pilot architecture
- Associations are the tenant boundary; existing tontines are groups and immutable tenant links are enforced by database triggers to prevent cross-association moves.
- Membership acceptance is a transactional authenticated RPC restricted to association managers; linked members read only their own financial records.
- Global administration reads aggregate statistics through a role-checked database RPC, never financial rows; role assignments stay in a separate locked table.
- Pilot completion requires an explicit status update and closure note; elapsed days never delete data or disable accounts.
- Public tracking is an association-controlled aggregate RPC with rotating tokens; individual financial histories require sign-in.
- Private routes live under the managed _authenticated layout while preserving existing URLs; browser RLS remains the final authorization boundary.
