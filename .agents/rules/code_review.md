# Code Review

1. Confirm the branch is a feature/bugfix/PR branch (not `main`/`develop`), up to date with its target (`main`); list changed/added/deleted files.
2. For each change read the commit message and the connected code — never assume a fix is correct without checking the implementation. Fetch docs when unsure of a library's best practice.
3. Be objective: no default praise; argue the devil's-advocate case. If something stays unclear after real effort, say so.
4. Per file check: correct location and naming; clear responsibility; readable names; logic and edge cases; duplication; error handling; security (input validation, secrets); obvious performance issues; docs for public/complex code; project style; generated files not hand-edited.
5. Change set is scoped to its stated purpose; PR description matches the diff.
6. New/changed logic has tests, and those tests could actually fail if the code broke (not just exercising mocks). CI is green.
7. Output in chat: conclusions and concrete recommendations per file.
