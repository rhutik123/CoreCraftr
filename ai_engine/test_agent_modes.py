from unittest.mock import MagicMock

from django.core.management import call_command
from django.test import TestCase

from ai_engine.models import AgentSession
from ai_engine.services.agent import LocalPCBuilderAgent


class HybridLocalAndAPIModeTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command('seed_hardware_catalog')

    def test_local_mode_never_calls_llm_api(self):
        mock_ai = MagicMock()
        mock_ai.is_configured = True
        mock_ai.provider = 'gemini'

        agent = LocalPCBuilderAgent(ai_client=mock_ai)
        session = agent.create_session()
        res = agent.handle_message(session, 'Gaming PC for 75000', mode='local')

        mock_ai.send_json_prompt.assert_not_called()
        self.assertEqual(res['engine_used'], 'local')
        self.assertEqual(res['status'], AgentSession.STATUS_COMPLETED)

    def test_auto_mode_falls_back_smoothly_on_429_rate_limit(self):
        mock_ai = MagicMock()
        mock_ai.is_configured = True
        mock_ai.provider = 'gemini'
        mock_ai.send_json_prompt.return_value = None
        mock_ai.last_error = 'HTTP 429 Resource Exhausted: rate limit exceeded'

        agent = LocalPCBuilderAgent(ai_client=mock_ai)
        session = agent.create_session()

        t1 = agent.handle_message(session, 'Gaming PC for 75000', mode='auto')
        self.assertEqual(t1['status'], AgentSession.STATUS_COMPLETED)
        self.assertEqual(t1['engine_used'], 'local')
        self.assertEqual(t1['api_status']['state'], 'rate_limited')
        self.assertTrue(t1['api_status']['fallback_used'])
        self.assertTrue(len(t1['proposed_build']) > 0)

        # Switching to local on next turn continues the same session seamlessly
        t2 = agent.handle_message(session, 'can you change the cpu i want to go with amd', mode='local')
        self.assertEqual(t2['status'], AgentSession.STATUS_COMPLETED)
        self.assertEqual(t2['proposed_build']['cpu']['brand'], 'AMD')
        self.assertEqual(len(t2['requirements']['budget']['value']), 5)

    def test_auto_mode_accepts_mocked_api_extraction(self):
        mock_ai = MagicMock()
        mock_ai.is_configured = True
        mock_ai.provider = 'gemini'
        mock_ai.last_error = ''
        mock_ai.send_json_prompt.return_value = {
            'budget': 85000,
            'use_case': 'gaming',
            'slot_brands': {'cpu': 'AMD'},
        }

        agent = LocalPCBuilderAgent(ai_client=mock_ai)
        session = agent.create_session()
        res = agent.handle_message(session, 'I want something fast with team red cpu around 85k', mode='auto')

        self.assertEqual(res['engine_used'], 'gemini')
        self.assertEqual(res['api_status']['state'], 'ok')
        self.assertEqual(res['requirements']['budget']['value'], '85000')
        self.assertEqual(res['proposed_build']['cpu']['brand'], 'AMD')

    def test_api_mode_when_unconfigured_preserves_chat_and_flags_fallback(self):
        mock_ai = MagicMock()
        mock_ai.is_configured = False
        mock_ai.provider = 'none'

        agent = LocalPCBuilderAgent(ai_client=mock_ai)
        session = agent.create_session()
        res = agent.handle_message(session, 'Gaming PC for 75000', mode='api')

        self.assertEqual(res['status'], AgentSession.STATUS_COMPLETED)
        self.assertEqual(res['engine_used'], 'local')
        self.assertEqual(res['api_status']['state'], 'unconfigured')
        self.assertTrue(res['api_status']['fallback_used'])
