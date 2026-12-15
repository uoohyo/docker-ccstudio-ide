const { test } = require('node:test');
const assert = require('node:assert/strict');
const { missingVersions, reconcileIssue, newVersions } = require('../.github/scripts/version-issues.cjs');

const issue = { number: 40, body: '## Missing versions:\n- 21.1.0.00012\n- 21.2.0.00001\n\n## Status:\nBuilding...\n\n## Links:\nlinks', labels: [{ name: 'new-version' }, { name: 'building' }] };
test('duplicate discovery and changed order reuse tracked versions', () => {
    assert.deepEqual(newVersions(['21.2.0.00001', '21.1.0.00012'], [issue]), []);
});
test('partial publication cannot close a multi-version issue', () => {
    const update = reconcileIssue(issue, ['21.1.0.00012']);
    assert.equal(update.state, 'open');
    assert(!update.labels.includes('completed'));
    assert(!update.labels.includes('building'));
    assert.match(update.body, /1\/2/);
    assert.match(update.body, /## Links:\nlinks/);
});
test('all published closes only the corresponding issue', () => {
    const update = reconcileIssue(issue, ['21.1.0.00012', '21.2.0.00001']);
    assert.equal(update.state, 'closed');
    assert(update.labels.includes('completed'));
    assert.equal(reconcileIssue({ ...issue, body: 'Unrelated issue' }, []), null);
});
test('version parsing excludes unrelated text and rejects malformed sections', () => {
    assert.deepEqual(missingVersions(null), []);
    assert.deepEqual(missingVersions(issue.body), ['21.1.0.00012', '21.2.0.00001']);
    assert.deepEqual(missingVersions('## Missing versions:\n- invalid\n'), []);
});
