# Security policy

## Report privately

Use **[Report a vulnerability](https://github.com/zevarix/themes/security/advisories/new)**
to send a private report to the repository maintainer. GitHub private
vulnerability reporting is enabled for this project.

Please keep vulnerability details out of public issues, discussions, and pull
requests until the maintainer has assessed the report and coordinated a fix.
For ordinary bugs, questions, or color-contrast feedback, use the routes in
[SUPPORT.md](SUPPORT.md).

Include the affected file or page, a commit or downloaded version if known,
reproduction steps, expected impact, and a small proof of concept when useful.
Use sample data and remove credentials or other people's private information.

If GitHub's reporting form is unavailable, open an issue titled **Private security
contact requested** with no vulnerability details. The maintainer can arrange
a private route.

## What is covered

Reports about the current `main` branch and published theme explorer are welcome.
Relevant areas include unsafe rendering of contributed theme metadata, generated
HTML/CSS/SVG, exported files, build path handling, and repository workflows.

This project currently distributes source files and a GitHub Pages site.
Security fixes are made on `main` and published to the site. There is no promise
to backport fixes to older downloaded snapshots; users should update their
copies after a fix is published.

The project is maintained on a volunteer basis. There is no guaranteed response
time or paid bug-bounty program. The maintainer will coordinate disclosure and
credit with reporters where possible.

## Reviewing contributions

Public pull requests are checked on GitHub-hosted runners with read-only
repository permissions. Workflow changes require careful maintainer review:
untrusted pull request code must not receive deployment credentials, repository
write tokens, or access to personal/self-hosted runners.

