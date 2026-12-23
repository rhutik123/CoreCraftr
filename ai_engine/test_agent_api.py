from django.core.management import call_command
from django.test import TestCase
from rest_framework.test import APIClient


class AgentAPITests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_hardware_catalog')

    def test_agent_api_session_clarify_and_propose_flow(self):
        client = APIClient()

        # 1. Create fresh session
        create_res = client.post('/api/agent/session/', {}, format='json')
        self.assertEqual(create_res.status_code, 201)
        sid = create_res.data['session_id']
        self.assertEqual(create_res.data['status'], 'collecting')

        # 2. First turn missing budget/use_case asks clarification
        msg1 = client.post(
            f'/api/agent/session/{sid}/message/',
            {'message': 'I want a PC'},
            format='json',
        )
        self.assertEqual(msg1.status_code, 200)
        self.assertEqual(msg1.data['status'], 'clarifying')
        self.assertTrue(len(msg1.data['pending_clarifications']) >= 1)

        # 3. Second turn answers requirements -> returns grounded build + tool traces
        msg2 = client.post(
            f'/api/agent/session/{sid}/message/',
            {'message': 'Gaming PC for 75000'},
            format='json',
        )
        self.assertEqual(msg2.status_code, 200)
        self.assertEqual(msg2.data['status'], 'completed')
        self.assertEqual(msg2.data['requirements']['budget']['value'], '75000')
        self.assertTrue(len(msg2.data['proposed_build']) > 0)
        self.assertTrue(len(msg2.data['tool_traces']) > 0)
        self.assertIn('overall_status', msg2.data['compatibility_report'])

        # 4. GET session detail returns same persisted state
        detail = client.get(f'/api/agent/session/{sid}/')
        self.assertEqual(detail.status_code, 200)
        self.assertEqual(detail.data['turn_count'], 2)

        # 5. Empty message rejected cleanly
        bad = client.post(f'/api/agent/session/{sid}/message/', {'message': '   '}, format='json')
        self.assertEqual(bad.status_code, 400)
