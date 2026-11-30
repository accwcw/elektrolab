# Security

Elektrolab is a static educational application. It does not offer accounts,
uploads, user-authored lessons, backend APIs or remote code execution. It stores
learning progress only in the visitor's browser. All runtime scripts, fonts and
libraries are hosted with the application; external website links are references.

The browser's Content Security Policy restricts scripts to this origin and
disables network connections, forms and plugins. The repository uses a read-only
CI workflow with SHA-pinned checkout, an explicit publication allowlist, asset
integrity validation and simulation tests. Contributions are proposals only;
they do not automatically change the published site.

To report a security vulnerability, use the repository's **Security → Report a
vulnerability** private reporting feature. Do not include credentials or personal
information in a public pull request.

These controls reduce risk; they do not make account security or careful source
review unnecessary. No software can guarantee the absence of vulnerabilities.
