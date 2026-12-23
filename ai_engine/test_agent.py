from django.core.management import call_command
from django.test import TestCase

from ai_engine.models import AgentSession, AgentToolTrace
from ai_engine.services.agent import LocalPCBuilderAgent, MAX_TURNS
from ai_engine.services.tools import ToolDispatcher
from store.models import Product


class AgentAndToolsTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_hardware_catalog')

    def test_fresh_session_asks_meaningful_clarifications_then_builds(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()

        # Turn 1: Missing both budget and use case -> must clarify
        turn1 = agent.handle_message(session, 'I want a new PC build')
        self.assertEqual(turn1['status'], AgentSession.STATUS_CLARIFYING)
        fields_asked = {c['field'] for c in turn1['clarifications']}
        self.assertEqual(fields_asked, {'budget', 'use_case'})

        # Turn 2: Answer clarifications -> confirms fields, calls tools, returns grounded build
        turn2 = agent.handle_message(session, 'Gaming PC for 75000')
        self.assertEqual(turn2['status'], AgentSession.STATUS_COMPLETED)
        self.assertEqual(turn2['requirements']['budget']['value'], '75000')
        self.assertEqual(turn2['requirements']['budget']['status'], 'confirmed')
        self.assertEqual(turn2['requirements']['use_case']['value'], 'gaming')
        self.assertTrue(turn2['proposed_build'])
        self.assertIn(turn2['compatibility_report']['overall_status'], ('compatible', 'warning', 'unknown', 'incompatible'))

        # Verify every proposed product exists in the real DB
        for slot, snap in turn2['proposed_build'].items():
            self.assertTrue(Product.objects.filter(pk=snap['product_id'], is_active=True).exists(), f'Invalid {slot} product')

        # Verify tool traces were persisted and only allow-listed tools ran
        traces = list(AgentToolTrace.objects.filter(session=session))
        self.assertTrue(len(traces) > 0)
        tool_names = {t.tool_name for t in traces}
        self.assertIn('search_catalogue', tool_names)
        self.assertIn('get_product_details', tool_names)
        self.assertIn('check_compatibility', tool_names)
        self.assertIn('get_inventory', tool_names)

    def test_budget_change_reruns_retrieval_and_validation(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()

        agent.handle_message(session, 'Gaming build under 60000')
        first_trace_count = AgentToolTrace.objects.filter(session=session).count()

        agent.handle_message(session, 'Actually increase my budget to 1.2 lakh')
        second_trace_count = AgentToolTrace.objects.filter(session=session).count()
        self.assertGreater(second_trace_count, first_trace_count)
        session.refresh_from_db()
        self.assertEqual(session.requirements['budget']['value'], '120000')

    def test_turn_limit_is_enforced(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()
        session.turn_count = MAX_TURNS
        session.save(update_fields=['turn_count'])

        res = agent.handle_message(session, 'Gaming PC 80000')
        self.assertEqual(res['status'], AgentSession.STATUS_LIMIT_REACHED)

    def test_disallowed_write_tools_and_invalid_arguments_are_blocked(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()
        dispatcher = ToolDispatcher()

        # Non-allow-listed write tools must be blocked
        for bad_tool in ('update_inventory', 'alter_price', 'create_order', 'change_role'):
            res = dispatcher.execute(bad_tool, {'product_id': 1}, session=session)
            self.assertFalse(res['ok'])
            self.assertEqual(res['error_code'], 'TOOL_NOT_ALLOWED')

        # Unknown argument rejected
        res_unknown = dispatcher.execute('get_product_details', {'product_id': 1, 'drop_table': True}, session=session)
        self.assertFalse(res_unknown['ok'])
        self.assertEqual(res_unknown['error_code'], 'UNKNOWN_ARGUMENT')

        # Invalid type rejected
        res_bad_type = dispatcher.execute('get_product_details', {'product_id': 'not-an-int'}, session=session)
        self.assertFalse(res_bad_type['ok'])
        self.assertEqual(res_bad_type['error_code'], 'INVALID_ARGUMENT')

        # Nonexistent product returns structured error
        res_missing = dispatcher.execute('get_product_details', {'product_id': 999999}, session=session)
        self.assertFalse(res_missing['ok'])
        self.assertEqual(res_missing['error_code'], 'PRODUCT_NOT_FOUND')

        # Blocked calls are recorded in AgentToolTrace
        blocked_count = AgentToolTrace.objects.filter(session=session, status=AgentToolTrace.STATUS_BLOCKED).count()
        self.assertEqual(blocked_count, 4)

    def test_compare_products_tool_returns_normalized_fields_and_missing_indicators(self):
        cpus = list(Product.objects.filter(is_active=True, category__component_slot='cpu')[:2])
        self.assertEqual(len(cpus), 2)
        res = ToolDispatcher().execute(
            'compare_products',
            {'product_ids': [cpus[0].id, cpus[1].id], 'fields': ['socket', 'tdp_watts', 'gpu_length_mm']},
        )
        self.assertTrue(res['ok'])
        rows = {row['field']: row for row in res['data']['comparison']}
        self.assertIn('socket', rows)
        # CPUs do not have gpu_length_mm, so both should be explicitly reported missing
        self.assertEqual(set(rows['gpu_length_mm']['missing_product_ids']), {cpus[0].id, cpus[1].id})

    def test_slot_specific_brand_change_rebuilds_with_requested_cpu_brand(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()

        t1 = agent.handle_message(session, 'Gaming PC for 75000')
        self.assertEqual(t1['status'], AgentSession.STATUS_COMPLETED)
        first_traces = AgentToolTrace.objects.filter(session=session).count()

        # Reproduce user's exact follow-up message from screenshot
        t2 = agent.handle_message(session, 'can you change the cpu i want to go with amd')
        self.assertEqual(t2['status'], AgentSession.STATUS_COMPLETED)
        second_traces = AgentToolTrace.objects.filter(session=session).count()
        self.assertGreater(second_traces, first_traces)
        self.assertEqual(t2['requirements']['slot_brands']['value'].get('cpu'), 'AMD')
        self.assertEqual(t2['proposed_build']['cpu']['brand'], 'AMD')
        # Budget wording must never falsely claim "within" when total exceeds 75000
        total = sum(float(p['price']) for p in t2['proposed_build'].values())
        if total > 75000:
            self.assertIn('over your INR 75000 budget', t2['message'])
            self.assertNotIn('within your INR 75000 budget', t2['message'])

    def test_multi_constraint_followup_cpu_ram_ssd_and_remove_cooler(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()

        t1 = agent.handle_message(session, 'i want a office pc and my budget is 60000', mode='local')
        self.assertEqual(t1['status'], AgentSession.STATUS_COMPLETED)

        # Reproduce user's exact Turn 3 message from screenshot
        t2 = agent.handle_message(
            session,
            'switch the cpu to amd and make ram 16 gb also 1tb ssd remove the deepcool cooler i have my own cooler',
            mode='local',
        )
        self.assertEqual(t2['status'], AgentSession.STATUS_COMPLETED)
        self.assertEqual(t2['requirements']['slot_brands']['value'].get('cpu'), 'AMD')
        self.assertEqual(t2['requirements']['min_ram_gb']['value'], 16)
        self.assertEqual(t2['requirements']['min_storage_gb']['value'], 1000)
        self.assertIn('cooler', t2['requirements']['excluded_slots']['value'])
        self.assertNotIn('DeepCool', t2['requirements']['preferred_brands']['value'])
        self.assertEqual(t2['proposed_build']['cpu']['brand'], 'AMD')
        self.assertNotIn('cooler', t2['proposed_build'])

    def test_office_build_selects_igpu_and_budget_scales_consistently(self):
        agent = LocalPCBuilderAgent()
        s_low = agent.create_session()
        s_high = agent.create_session()

        r_office = agent.handle_message(s_low, 'my budget is 60000 build an office pc', mode='local')
        self.assertEqual(r_office['status'], AgentSession.STATUS_COMPLETED)
        cpu_snap = r_office['proposed_build']['cpu']
        # Office build with no dedicated GPU must prefer integrated graphics
        self.assertTrue(cpu_snap['specs'].get('integrated_graphics'))

        r_low_gaming = agent.handle_message(agent.create_session(), 'Gaming PC for 45000', mode='local')
        r_high_gaming = agent.handle_message(s_high, 'Gaming PC for 95000', mode='local')
        total_low = sum(float(p['price']) for p in r_low_gaming['proposed_build'].values())
        total_high = sum(float(p['price']) for p in r_high_gaming['proposed_build'].values())
        self.assertGreater(total_high, total_low)

    def test_soft_over_budget_asks_confirmation_and_accepts_yes(self):
        agent = LocalPCBuilderAgent()
        session = agent.create_session()

        # 35000 office build comes out to ~35094 (+94 INR, well within 15% soft threshold)
        t1 = agent.handle_message(session, 'office pc for 35000', mode='local')
        total = sum(float(p['price']) for p in t1['proposed_build'].values())
        if total > 35000 and total <= 35000 * 1.15:
            self.assertEqual(t1['status'], AgentSession.STATUS_AWAITING_CONFIRMATION)
            self.assertTrue(any(c['field'] == 'budget_confirmation' for c in t1['clarifications']))

            t2 = agent.handle_message(session, 'yes', mode='local')
            self.assertEqual(t2['status'], AgentSession.STATUS_COMPLETED)
            self.assertEqual(int(t2['requirements']['budget']['value']), int(total))
