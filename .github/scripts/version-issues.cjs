'use strict';

function missingVersions(body = '') {
    const section = (body || '').split('## Missing versions:')[1]?.split(/\n## /)[0] || '';
    const lines = section.trim().split('\n').filter(line => line.trim());
    if (!lines.length || lines.some(line => !/^- [0-9]+(?:\.[0-9]+){2,3}\s*$/.test(line))) return [];
    return [...new Set(lines.map(line => line.slice(2).trim()))];
}

function newVersions(versions, issues) {
    const tracked = new Set(issues.flatMap(issue => missingVersions(issue.body)));
    return versions.filter(version => !tracked.has(version));
}

function reconcileIssue(issue, tags) {
    const versions = missingVersions(issue.body);
    if (!versions.length) return null;
    const published = versions.filter(version => tags.includes(version));
    const complete = published.length === versions.length;
    const status = complete
        ? `Docker publication verified for ${published.length}/${versions.length} versions. Action release and sample validation are separate downstream stages.`
        : `Docker publication pending: ${published.length}/${versions.length} versions are available. A successful build-only run does not publish an image.`;
    const section = `## Status:\n${status}\n`;
    const body = /## Status:[\s\S]*?(?=\n## |$)/.test(issue.body)
        ? issue.body.replace(/## Status:[\s\S]*?(?=\n## |$)/, section)
        : issue.body + '\n\n' + section;
    const labels = issue.labels.map(label => typeof label === 'string' ? label : label.name)
        .filter(label => !['building', 'failed', 'completed'].includes(label));
    if (complete) labels.push('completed');
    return { body, labels, state: complete ? 'closed' : 'open' };
}

async function reconcile({ github, context, tags }) {
    const issues = await github.paginate(github.rest.issues.listForRepo, {
        ...context.repo, state: 'open', labels: 'new-version', per_page: 100,
    });
    for (const issue of issues.filter(issue => !issue.pull_request)) {
        const update = reconcileIssue(issue, tags);
        if (update && (update.body !== issue.body || update.state !== issue.state ||
            JSON.stringify(update.labels) !== JSON.stringify(issue.labels.map(label => label.name)))) {
            await github.rest.issues.update({ ...context.repo, issue_number: issue.number, ...update });
        }
    }
}

async function discover({ github, context, versions, product }) {
    const issues = await github.paginate(github.rest.issues.listForRepo, {
        ...context.repo, state: 'open', labels: 'new-version', per_page: 100,
    });
    for (const version of newVersions(versions, issues.filter(issue => !issue.pull_request))) {
        if (!/^[0-9]+(?:\.[0-9]+){2,3}$/.test(version)) throw new Error('Invalid version');
        await github.rest.issues.create({
            ...context.repo,
            title: `📦 New ${product} version: ${version}`,
            body: `## Missing versions:\n- ${version}\n\n## Status:\nDetected; publication is not yet verified. Build and test must succeed before the image is published.\n\n## Links:\n- [Build workflow](https://github.com/${context.repo.owner}/${context.repo.repo}/actions/workflows/build-all-versions.yml)`,
            labels: ['automation', 'new-version'],
        });
    }
}

module.exports = { missingVersions, newVersions, reconcileIssue, reconcile, discover };
