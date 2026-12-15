from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class EventChainTests(unittest.TestCase):
    def test_build_dispatch_preserves_downstream_workflow_events(self):
        workflow = (ROOT / '.github/workflows/check-new-version.yml').read_text()
        step = workflow.split('- name: Trigger build for missing versions', 1)[1].split('- name:', 1)[0]
        self.assertIn('github-token: ${{ secrets.PAT_TOKEN }}', step)


if __name__ == '__main__':
    unittest.main()
