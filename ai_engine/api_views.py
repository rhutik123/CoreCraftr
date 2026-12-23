from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from ai_engine.models import AgentSession, AgentToolTrace
from ai_engine.services.agent import LocalPCBuilderAgent, VALID_AGENT_MODES
from ai_engine.services.recommender import AIProviderClient


def _ensure_session_key(request) -> str:
    if not request.session.session_key:
        request.session.create()
    return request.session.session_key or ''


def _serialize_session(session: AgentSession) -> dict:
    traces = [
        {
            'id': tr.id,
            'turn': tr.turn_number,
            'tool_name': tr.tool_name,
            'arguments': tr.arguments,
            'result_summary': tr.result_summary,
            'status': tr.status,
            'error_code': tr.error_code,
            'duration_ms': tr.duration_ms,
        }
        for tr in AgentToolTrace.objects.filter(session=session).order_by('turn_number', 'id')
    ]
    ai = AIProviderClient()
    return {
        'session_id': str(session.session_id),
        'status': session.status,
        'turn_count': session.turn_count,
        'tool_call_count': session.tool_call_count,
        'ai_configured': ai.is_configured,
        'ai_provider': ai.provider,
        'requirements': session.requirements,
        'pending_clarifications': session.pending_clarifications,
        'answered_clarifications': session.answered_clarifications,
        'proposed_build': session.proposed_build,
        'compatibility_report': session.compatibility_report,
        'conversation_log': session.conversation_log,
        'tool_traces': traces,
    }


def _get_accessible_session(request, session_id) -> AgentSession | None:
    session = AgentSession.objects.filter(session_id=session_id).first()
    if session is None:
        return None
    if session.user_id is not None:
        if request.user.is_authenticated and request.user.id == session.user_id:
            return session
        return None
    # Guest session: verify matching session_key when present
    if session.session_key:
        current_key = request.session.session_key or ''
        if current_key and current_key != session.session_key:
            return None
    return session


class AgentSessionCreateAPIView(APIView):
    """Create a fresh requirement-gathering agent session."""

    permission_classes = [AllowAny]

    def post(self, request):
        session_key = _ensure_session_key(request)
        agent = LocalPCBuilderAgent()
        session = agent.create_session(user=request.user, session_key=session_key)
        return Response(_serialize_session(session), status=201)


class AgentSessionDetailAPIView(APIView):
    """Retrieve persisted state and tool traces for an agent session."""

    permission_classes = [AllowAny]

    def get(self, request, session_id):
        session = _get_accessible_session(request, session_id)
        if session is None:
            return Response({'detail': 'Agent session not found.'}, status=404)
        return Response(_serialize_session(session))


class AgentSessionMessageAPIView(APIView):
    """Send a natural-language turn to the bounded local agent orchestrator."""

    permission_classes = [AllowAny]

    def post(self, request, session_id):
        session = _get_accessible_session(request, session_id)
        if session is None:
            return Response({'detail': 'Agent session not found.'}, status=404)
        message = (request.data.get('message') or '').strip()
        if not message:
            return Response({'detail': 'Message text is required.'}, status=400)
        if len(message) > 1000:
            return Response({'detail': 'Message is too long (max 1000 characters).'}, status=400)

        mode = (request.data.get('mode') or 'auto').strip().lower()
        if mode not in VALID_AGENT_MODES:
            return Response({'detail': f'Invalid mode "{mode}". Choose auto, local, or api.'}, status=400)

        agent = LocalPCBuilderAgent()
        result = agent.handle_message(session, message, mode=mode)
        session.refresh_from_db()
        payload = _serialize_session(session)
        payload['reply'] = result.get('message', '')
        payload['no_match_slots'] = result.get('no_match_slots', [])
        payload['unknown_specs'] = result.get('unknown_specs', [])
        payload['engine_used'] = result.get('engine_used', 'local')
        payload['api_status'] = result.get('api_status', {'state': 'skipped', 'fallback_used': False})
        return Response(payload)
