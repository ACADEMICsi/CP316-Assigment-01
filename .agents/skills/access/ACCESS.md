# Document access rules
Default deny. Every document is in exactly one collection.

## Principals and permissions
Principals: user, group, API client.
- SUBMIT: upload; see own submissions.
- READ: view, search, download accepted documents.
- MANAGE: READ, edit, move, delete, manage that collection's grants.

## Rules
1. A caller can read a document if it has READ or MANAGE on the collection, OR it uploaded it and still holds a grant there, OR the user is the document's subject and the collection has subject_can_view.
2. System admins manage settings but need a grant to read content. Audit self-grants.
3. Software clients get only their own grants.
4. One AccessPolicy service decides. Apply it to list, search (inside the query), details, text and download.
5. Return 404 for documents the caller may not see.
6. Only ACCEPTED files are downloadable, for everyone.
7. Moving a document needs MANAGE on both collections.
8. Notifications and webhooks never contain document text. Webhooks go to the submitting client.
9. Only the backend holds storage credentials.
10. Only collection MANAGE holders or a client with SUBMIT may set the subject user.
