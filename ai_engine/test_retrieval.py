from decimal import Decimal
import json
from pathlib import Path

from django.core.management import call_command
from django.test import TestCase

from ai_engine.services.retrieval import (
    HybridRetriever,
    INDEX_VERSION,
    compute_retrieval_metrics,
    evaluate_retrieval_benchmark,
)
from store.models import Brand, Category, HardwareSpecProfile, Inventory, Product


def _create_product(slot: str, name: str, price: str, stock: int = 5, status: str = 'published', brand_name: str = 'Acme', description: str = '', **spec_fields) -> Product:
    cat, _ = Category.objects.get_or_create(
        component_slot=slot,
        defaults={'name': slot.title(), 'slug': f'ret-{slot}', 'is_pc_component': True},
    )
    brand, _ = Brand.objects.get_or_create(name=brand_name, defaults={'slug': brand_name.lower().replace(' ', '-')})
    idx = Product.objects.count() + 1
    product = Product.objects.create(
        name=name,
        slug=f'ret-{slot}-{idx}',
        sku=f'RET-{idx:04d}',
        category=cat,
        brand=brand,
        price=Decimal(price),
        status=status,
        is_active=(status == 'published'),
        description=description,
        spec_verified=True,
    )
    Inventory.objects.create(product=product, quantity=stock)
    if spec_fields:
        HardwareSpecProfile.objects.create(product=product, **spec_fields)
    return product


class HybridRetrievalTests(TestCase):
    def setUp(self):
        self.retriever = HybridRetriever()

    def test_hard_filters_cannot_be_bypassed_by_semantic_similarity(self):
        # Exact keyword/semantic match but violates price, stock, socket, and status
        over_budget = _create_product(
            'cpu', 'Quiet Gaming Workstation CPU Ultra', '50000.00',
            socket='AM5', target_use_cases=['gaming', 'workstation'],
            description='quiet gaming workstation cpu silent',
        )
        out_of_stock = _create_product(
            'cpu', 'Quiet Gaming Workstation CPU OOS', '15000.00', stock=0,
            socket='AM5', target_use_cases=['gaming', 'workstation'],
        )
        wrong_socket = _create_product(
            'cpu', 'Quiet Gaming Workstation CPU Intel', '15000.00',
            socket='LGA1700', target_use_cases=['gaming', 'workstation'],
        )
        draft_cpu = _create_product(
            'cpu', 'Quiet Gaming Workstation CPU Draft', '15000.00', status='draft',
            socket='AM5', target_use_cases=['gaming', 'workstation'],
        )
        eligible = _create_product(
            'cpu', 'AMD Ryzen 5 7600', '18000.00',
            socket='AM5', target_use_cases=['gaming'],
            description='balanced desktop processor',
        )

        trace = self.retriever.search(
            query='quiet gaming workstation cpu',
            category_slot='cpu',
            hard_filters={'socket': 'AM5'},
            max_price='25000.00',
            in_stock_only=True,
            limit=10,
        )
        result_ids = [r['product_id'] for r in trace.results]
        self.assertEqual(result_ids, [eligible.id])
        self.assertNotIn(over_budget.id, result_ids)
        self.assertNotIn(out_of_stock.id, result_ids)
        self.assertNotIn(wrong_socket.id, result_ids)
        self.assertNotIn(draft_cpu.id, result_ids)
        self.assertEqual(trace.index_version, INDEX_VERSION)
        self.assertEqual(trace.removed_by_reason.get('over_max_price'), 1)
        self.assertEqual(trace.removed_by_reason.get('out_of_stock'), 1)
        self.assertEqual(trace.removed_by_reason.get('socket_mismatch'), 1)
        self.assertEqual(trace.removed_by_reason.get('inactive_or_unpublished'), 1)

    def test_no_match_returns_explicit_empty_result_without_relaxing_constraints(self):
        _create_product('gpu', 'RTX 4070 Super', '58000.00', tdp_watts=220)
        trace = self.retriever.search(
            query='gaming gpu',
            category_slot='gpu',
            max_price='500.00',
        )
        self.assertTrue(trace.no_match)
        self.assertEqual(trace.results, [])
        self.assertEqual(trace.eligible_count, 0)
        self.assertIn('relaxing', trace.message.lower())

    def test_score_breakdown_reason_codes_and_typo_tolerance(self):
        ryzen = _create_product(
            'cpu', 'AMD Ryzen 5 5600', '12000.00', brand_name='AMD',
            socket='AM4', target_use_cases=['gaming', 'mixed'],
        )
        _create_product(
            'cpu', 'Intel Core i5-12400', '13500.00', brand_name='Intel',
            socket='LGA1700', target_use_cases=['gaming'],
        )

        trace = self.retriever.search(
            query='amd ryzn procesor',
            category_slot='cpu',
            use_case='gaming',
            preferred_brands=['AMD'],
            limit=5,
        )
        self.assertFalse(trace.no_match)
        self.assertEqual(trace.results[0]['product_id'], ryzen.id)
        self.assertEqual(trace.results[0]['rank'], 1)
        scores = trace.results[0]['scores']
        for key in ('lexical_score', 'semantic_score', 'intent_match', 'use_case_fit', 'budget_value', 'preference_match', 'final_score'):
            self.assertIn(key, scores)
        self.assertIn('preferred_brand_match', trace.results[0]['reason_codes'])
        self.assertIn('use_case_fit', trace.results[0]['reason_codes'])

    def test_retrieval_metrics_calculation(self):
        m = compute_retrieval_metrics(retrieved_ids=[10, 20, 30, 40, 50], relevant_ids={20, 50}, k=5)
        self.assertEqual(m['recall@5'], 1.0)
        self.assertEqual(m['precision@5'], 0.4)
        self.assertGreater(m['ndcg@5'], 0.0)
        self.assertLessEqual(m['ndcg@5'], 1.0)

        empty_m = compute_retrieval_metrics(retrieved_ids=[], relevant_ids=set(), k=5)
        self.assertEqual(empty_m['ndcg@5'], 1.0)

    def test_seeded_catalog_benchmark_zero_hard_filter_violations(self):
        call_command('seed_hardware_catalog')
        bench_path = Path(__file__).resolve().parent / 'eval' / 'retrieval_benchmark.json'
        raw_cases = json.loads(bench_path.read_text(encoding='utf-8'))

        # Hydrate relevant/forbidden IDs from the live seeded catalogue
        eval_cases = []
        for c in raw_cases:
            item = dict(c)
            slot = c.get('category_slot')
            substrings = c.get('expected_name_substrings') or []
            if substrings and not c.get('expect_no_match'):
                qs = Product.objects.filter(is_active=True)
                if slot:
                    qs = qs.filter(category__component_slot=slot)
                rel_ids = [
                    p.id for p in qs
                    if any(s.lower() in p.name.lower() for s in substrings)
                ]
                item['relevant_product_ids'] = rel_ids
            if c.get('id') == 'ret-05-hard-filter-ddr5-mobo':
                item['forbidden_product_ids'] = list(
                    Product.objects.filter(category__component_slot='motherboard')
                    .exclude(spec_profile__memory_type__iexact='DDR5')
                    .values_list('id', flat=True)
                )
            eval_cases.append(item)

        report = evaluate_retrieval_benchmark(eval_cases, k=5, retriever=self.retriever)
        self.assertEqual(report['hard_filter_violations'], 0)
        for case_report in report['cases']:
            if case_report['no_match_expected']:
                self.assertTrue(case_report['no_match_actual'], f"Expected no-match for {case_report['id']}")
