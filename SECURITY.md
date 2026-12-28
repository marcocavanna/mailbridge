# Security policy

mailbridge reads mail written by strangers and runs with the permissions of the user who starts it. A
flaw that lets a message do more than be read is treated as a vulnerability.

## Supported versions

Only the latest version published on npm receives security fixes. To update:

```bash
npm install -g @marcocavanna/mailbridge@latest
```

MCP clients keep the old server running until they are restarted, so restart them after the update.

## Reporting a vulnerability

Report it privately through
[GitHub private vulnerability reporting](https://github.com/marcocavanna/mailbridge/security/advisories/new).
Please do not open a public issue for it.

A useful report includes:

- the affected version;
- what an attacker controls, and what they obtain;
- the steps to reproduce it, on test accounts and invented messages only.

Never include real mail, passwords or tokens.

## Published advisories

Fixed vulnerabilities are listed in the
[security advisories](https://github.com/marcocavanna/mailbridge/security/advisories) of this repository.
The security model is described in [.claude/rules/security.md](.claude/rules/security.md).
