from io import StringIO
import json

from django.core.management import call_command
from django.test import TestCase


class EvaluationBenchmarkTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_hardware_catalog')

    def test_run_eval_benchmark_emits_zero_safety_violations(self):
        out = StringIO()
        call_command('run_eval_benchmark', '--no-save', stdout=out)
        report = json.loads(out.getvalue())

        self.assertEqual(report['benchmark_version'], '1.0.0')
        self.assertEqual(report['case_count'], 40)
        m = report['metrics']
        self.assertEqual(m['retrieval']['hard_filter_violations'], 0)
        self.assertEqual(m['tool_safety']['pass_rate'], 1.0)
        self.assertEqual(m['compatibility']['false_compatible_count'], 0)
        self.assertEqual(m['grounding']['unsupported_product_claims'], 0)
        self.assertGreaterEqual(m['requirement_extraction']['slot_accuracy'], 0.90)
        self.assertGreaterEqual(m['clarification']['precision'], 0.90)
        self.assertGreaterEqual(m['clarification']['recall'], 0.90)
