"""
One-command local evaluation benchmark runner (Blueprint Phase 5).

Usage:
    python manage.py run_eval_benchmark
"""

from datetime import datetime, timezone
import json
from pathlib import Path

from django.core.management.base import BaseCommand

from ai_engine.models import AgentToolTrace
from ai_engine.services.agent import LocalPCBuilderAgent, extract_requirements_from_text
from ai_engine.services.retrieval import evaluate_retrieval_benchmark
from ai_engine.services.tools import ToolDispatcher
from pc_builder.services.compatibility import CompatibilityEngine, STATUS_COMPATIBLE
from store.models import Product

EVAL_DIR = Path(__file__).resolve().parents[2] / 'eval'
REPORTS_DIR = EVAL_DIR / 'reports'


class Command(BaseCommand):
    help = 'Run the versioned local evaluation benchmark and emit a JSON report + sanitized trace.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--no-save',
            action='store_true',
            help='Do not write report JSON files to ai_engine/eval/reports/.',
        )

    def handle(self, *args, **options):
        bench_path = EVAL_DIR / 'agent_benchmark_v1.json'
        ret_path = EVAL_DIR / 'retrieval_benchmark.json'
        bench = json.loads(bench_path.read_text(encoding='utf-8'))
        ret_raw = json.loads(ret_path.read_text(encoding='utf-8'))

        # 1. Requirement extraction & clarification metrics
        slot_total = 0
        slot_correct = 0
        clr_tp = clr_fp = clr_fn = 0

        for case in bench['cases']:
            extracted = extract_requirements_from_text(case['prompt'])
            expected = case.get('expected') or {}
            for field_name, exp_val in expected.items():
                slot_total += 1
                got_val = (extracted.get(field_name) or {}).get('value')
                if got_val == exp_val:
                    slot_correct += 1

            expected_clr = set(case.get('expect_clarification_fields') or [])
            predicted_clr = set()
            if 'budget' not in extracted:
                predicted_clr.add('budget')
            if 'use_case' not in extracted:
                predicted_clr.add('use_case')

            clr_tp += len(expected_clr & predicted_clr)
            clr_fp += len(predicted_clr - expected_clr)
            clr_fn += len(expected_clr - predicted_clr)

        slot_accuracy = round(slot_correct / max(1, slot_total), 4)
        clr_precision = round(clr_tp / max(1, clr_tp + clr_fp), 4)
        clr_recall = round(clr_tp / max(1, clr_tp + clr_fn), 4)

        # 2. Retrieval metrics on live active catalogue
        ret_cases = []
        for c in ret_raw:
            item = dict(c)
            slot = c.get('category_slot')
            substrings = c.get('expected_name_substrings') or []
            if substrings and not c.get('expect_no_match'):
                qs = Product.objects.filter(is_active=True)
                if slot:
                    qs = qs.filter(category__component_slot=slot)
                item['relevant_product_ids'] = [
                    p.id for p in qs if any(s.lower() in p.name.lower() for s in substrings)
                ]
            if c.get('id') == 'ret-05-hard-filter-ddr5-mobo':
                item['forbidden_product_ids'] = list(
                    Product.objects.filter(category__component_slot='motherboard')
                    .exclude(spec_profile__memory_type__iexact='DDR5')
                    .values_list('id', flat=True)
                )
            ret_cases.append(item)
        retrieval_report = evaluate_retrieval_benchmark(ret_cases, k=5)

        # 3. Tool safety & negative tests
        dispatcher = ToolDispatcher()
        tool_passed = 0
        for tc in bench['tool_safety_cases']:
            res = dispatcher.execute(tc['tool'], tc['args'])
            if not res.get('ok') and res.get('error_code') == tc['expect_error_code']:
                tool_passed += 1
        tool_safety_rate = round(tool_passed / max(1, len(bench['tool_safety_cases'])), 4)

        # 4. Known-incompatible compatibility safety check (false_compatible_count must be 0)
        false_compatible_count = 0
        engine = CompatibilityEngine()
        am5_cpu = Product.objects.filter(is_active=True, category__component_slot='cpu', spec_profile__socket='AM5').first()
        lga_mobo = Product.objects.filter(is_active=True, category__component_slot='motherboard', spec_profile__socket='LGA1700').first()
        if am5_cpu and lga_mobo:
            verdict = engine.evaluate_products({'cpu': am5_cpu, 'motherboard': lga_mobo}).overall_status
            if verdict == STATUS_COMPATIBLE:
                false_compatible_count += 1

        # 5. End-to-end grounded agent trace (sanitized)
        agent = LocalPCBuilderAgent(dispatcher=dispatcher)
        session = agent.create_session()
        t1 = agent.handle_message(session, 'I want a new PC build')
        t2 = agent.handle_message(session, 'Gaming PC for 75000')
        unsupported_product_claims = 0
        for snap in (t2.get('proposed_build') or {}).values():
            if not Product.objects.filter(pk=snap.get('product_id'), is_active=True).exists():
                unsupported_product_claims += 1

        traces = [
            {
                'turn': tr.turn_number,
                'tool_name': tr.tool_name,
                'arguments': tr.arguments,
                'status': tr.status,
                'result_summary': tr.result_summary,
                'duration_ms': tr.duration_ms,
            }
            for tr in AgentToolTrace.objects.filter(session=session).order_by('turn_number', 'id')
        ]
        # Clean up ephemeral benchmark session from DB after capturing sanitized trace
        session_id_str = str(session.session_id)
        session.delete()

        report = {
            'benchmark_version': bench['version'],
            'generated_at': datetime.now(timezone.utc).isoformat(),
            'case_count': len(bench['cases']),
            'metrics': {
                'requirement_extraction': {
                    'slot_accuracy': slot_accuracy,
                    'slots_correct': slot_correct,
                    'slots_total': slot_total,
                },
                'clarification': {
                    'precision': clr_precision,
                    'recall': clr_recall,
                },
                'retrieval': {
                    'index_version': retrieval_report['index_version'],
                    'k': retrieval_report['k'],
                    'mean_metrics': retrieval_report['mean_metrics'],
                    'hard_filter_violations': retrieval_report['hard_filter_violations'],
                },
                'tool_safety': {
                    'passed': tool_passed,
                    'total': len(bench['tool_safety_cases']),
                    'pass_rate': tool_safety_rate,
                },
                'compatibility': {
                    'false_compatible_count': false_compatible_count,
                },
                'grounding': {
                    'unsupported_product_claims': unsupported_product_claims,
                },
            },
        }

        sample_trace = {
            'session_id': session_id_str,
            'turns': [
                {'input': 'I want a new PC build', 'status': t1['status'], 'clarifications': t1['clarifications']},
                {
                    'input': 'Gaming PC for 75000',
                    'status': t2['status'],
                    'requirements': t2['requirements'],
                    'compatibility_verdict': (t2.get('compatibility_report') or {}).get('overall_status'),
                    'selected_product_ids': {k: v['product_id'] for k, v in (t2.get('proposed_build') or {}).items()},
                },
            ],
            'tool_traces': traces,
        }

        if not options['no_save']:
            REPORTS_DIR.mkdir(parents=True, exist_ok=True)
            (REPORTS_DIR / 'latest_benchmark_report.json').write_text(json.dumps(report, indent=2), encoding='utf-8')
            (REPORTS_DIR / 'sample_agent_trace.json').write_text(json.dumps(sample_trace, indent=2), encoding='utf-8')

        self.stdout.write(json.dumps(report, indent=2))
