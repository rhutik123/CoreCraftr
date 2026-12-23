"""
Bounded Local Requirement-Gathering PC Builder Agent (Blueprint Phase 4).

Workflow:
1. Extract   - Parse natural-language request into typed fields with explicit
               status (confirmed | inferred | unknown | not_applicable).
2. Clarify   - Ask only for materially missing fields (budget, use_case).
3. Confirm   - Return structured requirement summary for user review.
4. Retrieve  - Call allow-listed `search_catalogue` and `get_product_details` tools.
5. Validate  - Call allow-listed `check_compatibility` and `get_inventory` tools.
6. Explain   - Return catalogue-grounded parts, deterministic verdict, reasons,
               data freshness, and unresolved unknown specs.

Zero external API keys required. Every compatibility verdict comes strictly
from CompatibilityEngine via the `check_compatibility` tool.
"""

from decimal import Decimal
import json
import re
from typing import Optional

from ai_engine.models import AgentSession
from ai_engine.services.recommender import AIProviderClient, USE_CASE_ALLOCATIONS
from ai_engine.services.tools import ToolDispatcher
from store.models import Product

MAX_TURNS = 10
MAX_TOTAL_TOOL_CALLS = 40
OVER_BUDGET_SOFT_THRESHOLD = Decimal('0.15')
VALID_AGENT_MODES = frozenset({'auto', 'local', 'api'})

KNOWN_BRANDS = (
    'AMD', 'Intel', 'ASUS', 'MSI', 'Gigabyte', 'ASRock', 'ZOTAC', 'Sapphire',
    'Corsair', 'G.Skill', 'Crucial', 'Kingston', 'Samsung', 'Western Digital',
    'Seagate', 'Cooler Master', 'DeepCool', 'Lian Li', 'Ant Esports', 'Noctua',
    'Arctic', 'LG', 'BenQ', 'Dell', 'Logitech', 'Keychron', 'Redragon',
)

USE_CASE_KEYWORDS = {
    'gaming': ('gaming', 'game', 'games', 'esports', 'valorant', 'cyberpunk', 'fps'),
    'video_editing': ('video editing', 'premiere', 'davinci', 'editing', 'render', 'rendering', 'creator'),
    'streaming': ('streaming', 'stream', 'obs', 'twitch'),
    'programming': ('programming', 'coding', 'developer', 'dev', 'software', 'docker', 'ml', 'ai'),
    'office': ('office', 'study', 'basic', 'browsing', 'home', 'excel', 'word'),
    'mixed': ('mixed', 'all-rounder', 'all rounder', 'workstation', 'productivity'),
}

CORE_BUILD_SLOTS = ('cpu', 'motherboard', 'ram', 'gpu', 'storage', 'psu', 'case', 'cooler')


def _default_requirements() -> dict:
    return {
        'budget': {'value': None, 'status': 'unknown'},
        'currency': {'value': 'INR', 'status': 'inferred'},
        'use_case': {'value': None, 'status': 'unknown'},
        'resolution': {'value': None, 'status': 'unknown'},
        'form_factor': {'value': None, 'status': 'unknown'},
        'preferred_brands': {'value': [], 'status': 'not_applicable'},
        'avoid_brands': {'value': [], 'status': 'not_applicable'},
        'slot_brands': {'value': {}, 'status': 'not_applicable'},
        'excluded_slots': {'value': [], 'status': 'not_applicable'},
        'min_ram_gb': {'value': None, 'status': 'unknown'},
        'min_storage_gb': {'value': None, 'status': 'unknown'},
        'existing_parts': {'value': {}, 'status': 'not_applicable'},
        'parts_needed': {'value': list(CORE_BUILD_SLOTS), 'status': 'inferred'},
    }


SLOT_ALIASES = {
    'cpu': ('cpu', 'processor', 'processors'),
    'motherboard': ('motherboard', 'mobo', 'board'),
    'ram': ('ram', 'memory'),
    'gpu': ('gpu', 'graphics card', 'graphics', 'video card'),
    'storage': ('storage', 'ssd', 'nvme', 'hdd'),
    'psu': ('psu', 'power supply'),
    'case': ('case', 'cabinet', 'chassis'),
    'cooler': ('cooler', 'cooling', 'aio'),
}


def extract_requirements_from_text(message: str) -> dict:
    """
    Deterministic requirement extractor from natural language.
    Returns only fields that were explicitly detected in `message`.
    """
    text = (message or '').strip()
    lower = text.lower()
    extracted: dict = {}

    # Budget detection: supports "75000", "75,000", "75k", "1.2 lakh", "₹80000", "for 500"
    lakh_match = re.search(r'(\d+(?:\.\d+)?)\s*(?:lakh|lakhs|lac|l)\b', lower)
    num_match = re.search(r'(?:budget\s*(?:is|of|:)?\s*|under\s*|around\s*|for\s*|₹|rs\.?\s*|inr\s*)(\d[\d,]{2,6})', lower)
    k_match = re.search(r'(?:₹|rs\.?|inr|\$)?\s*(\d+(?:\.\d+)?)\s*k\b', lower)
    bare_num = re.fullmatch(r'\s*(?:₹|rs\.?\s*|inr\s*)?(\d[\d,]{3,6})\s*', lower)
    standalone_inr = re.search(r'\b(\d{5,6})\b', lower)

    budget_val: Optional[Decimal] = None
    if lakh_match:
        budget_val = Decimal(lakh_match.group(1)) * Decimal('100000')
    elif num_match:
        budget_val = Decimal(num_match.group(1).replace(',', ''))
    elif k_match and k_match.group(0).strip() not in ('2k', '4k', '8k'):
        budget_val = Decimal(k_match.group(1)) * Decimal('1000')
    elif bare_num:
        budget_val = Decimal(bare_num.group(1).replace(',', ''))
    elif standalone_inr:
        budget_val = Decimal(standalone_inr.group(1))

    if budget_val is not None and budget_val > 0:
        extracted['budget'] = {'value': str(int(budget_val)), 'status': 'confirmed'}

    # Use case detection
    for uc, keywords in USE_CASE_KEYWORDS.items():
        if any(kw in lower for kw in keywords):
            extracted['use_case'] = {'value': uc, 'status': 'confirmed'}
            break

    # Resolution detection
    res_match = re.search(r'\b(1080p|1440p|4k|2k)\b', lower)
    if res_match:
        res_val = res_match.group(1).upper() if res_match.group(1) != '2k' else '1440P'
        extracted['resolution'] = {'value': res_val, 'status': 'confirmed'}

    # Form factor detection
    if 'mini-itx' in lower or 'mini itx' in lower or 'itx' in lower or 'sff' in lower or 'compact' in lower:
        extracted['form_factor'] = {'value': 'Mini-ITX', 'status': 'inferred' if 'compact' in lower else 'confirmed'}
    elif 'micro-atx' in lower or 'micro atx' in lower or 'matx' in lower:
        extracted['form_factor'] = {'value': 'Micro-ATX', 'status': 'confirmed'}
    elif re.search(r'\batx\b', lower):
        extracted['form_factor'] = {'value': 'ATX', 'status': 'confirmed'}

    # Brand preferences / avoids (ignore brands mentioned inside remove/own clauses)
    preferred, avoided = [], []
    for brand in KNOWN_BRANDS:
        bl = brand.lower()
        if re.search(rf'(?:no|avoid|without|not)\s+{re.escape(bl)}\b', lower):
            avoided.append(brand)
        elif re.search(rf'(?:remove|drop|skip|own)\s+(?:the\s+|my\s+)?{re.escape(bl)}\b', lower):
            continue
        elif re.search(rf'\b{re.escape(bl)}\b', lower):
            preferred.append(brand)
    if preferred:
        extracted['preferred_brands'] = {'value': preferred, 'status': 'confirmed'}
    if avoided:
        extracted['avoid_brands'] = {'value': avoided, 'status': 'confirmed'}

    # Slot-specific brand intent: works even when multiple slots appear in one message
    # e.g., "switch the cpu to amd and make ram 16 gb also 1tb ssd remove the deepcool cooler"
    slot_brands: dict[str, str] = {}
    for slot, aliases in SLOT_ALIASES.items():
        alias_pat = '|'.join(re.escape(a) for a in aliases)
        for brand in KNOWN_BRANDS:
            bl = re.escape(brand.lower())
            if re.search(rf'\b(?:{alias_pat})\b\s+(?:to|with|as|from|be|should be)?\s*\b{bl}\b', lower):
                slot_brands[slot] = brand
                break
            if re.search(rf'\b{bl}\b\s+(?:{alias_pat})\b', lower) and not re.search(rf'(?:remove|drop|skip|no|avoid)\s+(?:the\s+|my\s+)?{bl}\s+(?:{alias_pat})\b', lower):
                slot_brands[slot] = brand
                break
    if not slot_brands:
        mentioned_slots = [
            slot for slot, aliases in SLOT_ALIASES.items()
            if any(re.search(rf'\b{re.escape(alias)}\b', lower) for alias in aliases)
        ]
        if len(mentioned_slots) == 1 and len(preferred) == 1:
            slot_brands[mentioned_slots[0]] = preferred[0]
    if slot_brands:
        extracted['slot_brands'] = {'value': slot_brands, 'status': 'confirmed'}

    # Excluded / owned slots, e.g., "remove the deepcool cooler", "i have my own cooler"
    excluded_slots = []
    for slot, aliases in SLOT_ALIASES.items():
        alias_pat = '|'.join(re.escape(a) for a in aliases)
        if re.search(rf'(?:remove|drop|skip|without|exclude|already have|have my own|my own)\s+(?:the\s+|a\s+|my\s+)?(?:\w+\s+){{0,2}}(?:{alias_pat})\b', lower):
            excluded_slots.append(slot)
    if excluded_slots:
        extracted['excluded_slots'] = {'value': sorted(set(excluded_slots)), 'status': 'confirmed'}

    # RAM capacity intent, e.g., "make ram 16 gb", "32gb ram"
    ram_match = re.search(r'\b(?:ram|memory)\s+(?:to|of|at|around|minimum|min)?\s*(\d{1,3})\s*gb\b|\b(\d{1,3})\s*gb\s+(?:ram|memory)\b', lower)
    if ram_match:
        ram_gb = int(ram_match.group(1) or ram_match.group(2))
        if ram_gb in (4, 8, 16, 32, 64, 128):
            extracted['min_ram_gb'] = {'value': ram_gb, 'status': 'confirmed'}

    # Storage capacity intent, e.g., "1tb ssd", "2 tb nvme", "500gb ssd"
    st_tb = re.search(r'\b(\d+(?:\.\d+)?)\s*tb\s*(?:ssd|nvme|storage|hdd)?\b', lower)
    st_gb = re.search(r'\b(\d{3,4})\s*gb\s*(?:ssd|nvme|storage|hdd)\b', lower)
    if st_tb:
        extracted['min_storage_gb'] = {'value': int(float(st_tb.group(1)) * 1000), 'status': 'confirmed'}
    elif st_gb:
        extracted['min_storage_gb'] = {'value': int(st_gb.group(1)), 'status': 'confirmed'}

    # Detect existing parts mentioned by "already have" / "i have"
    if any(p in lower for p in ('already have', 'i own', 'existing ')):
        for product in Product.objects.filter(is_active=True).select_related('category')[:120]:
            if product.name.lower() in lower and product.category:
                slot = product.category.component_slot
                existing = extracted.setdefault('existing_parts', {'value': {}, 'status': 'confirmed'})
                existing['value'][slot] = product.id

    return extracted


def _is_rate_limit_error(error_text: str) -> bool:
    low = (error_text or '').lower()
    return any(tok in low for tok in ('429', 'rate limit', 'quota', 'resource exhausted', 'too many requests'))


def _extract_with_llm_api(
    user_message: str,
    current_requirements: dict,
    client: Optional[AIProviderClient] = None,
) -> tuple[dict | None, dict]:
    """
    Use the configured LLM provider (Gemini/OpenAI) strictly for structured
    requirement extraction — never for product inventory or compatibility verdicts.
    Returns (extracted_fields_or_None, api_status_dict).
    """
    ai = client or AIProviderClient()
    if not ai.is_configured:
        return None, {
            'state': 'unconfigured',
            'provider': ai.provider,
            'message': 'No LLM API key is configured. Continuing in Local mode.',
            'fallback_used': True,
        }

    system_prompt = (
        'You extract PC build requirements into strict JSON. Do NOT invent products, prices, or compatibility.\n'
        'Return ONLY a JSON object with any keys explicitly mentioned by the user from:\n'
        '- "budget": integer in INR (e.g. 75000)\n'
        '- "use_case": one of "gaming", "video_editing", "streaming", "programming", "office", "mixed"\n'
        '- "resolution": one of "1080P", "1440P", "4K"\n'
        '- "form_factor": one of "ATX", "Micro-ATX", "Mini-ITX"\n'
        '- "preferred_brands": list of brand strings\n'
        '- "avoid_brands": list of brand strings\n'
        '- "slot_brands": object mapping slot ("cpu","motherboard","ram","gpu","storage","psu","case","cooler") to brand string\n'
        '- "excluded_slots": list of slots the user wants removed or already owns (e.g. ["cooler"])\n'
        '- "min_ram_gb": integer RAM capacity requested (e.g. 16 or 32)\n'
        '- "min_storage_gb": integer storage capacity in GB requested (e.g. 1000 for 1TB)\n'
        'Omit keys not mentioned in the latest message.'
    )
    user_prompt = json.dumps({
        'current_requirements': current_requirements,
        'latest_message': user_message,
    })

    raw = ai.send_json_prompt(system_prompt, user_prompt)
    if not isinstance(raw, dict):
        err = ai.last_error or 'API request failed.'
        state = 'rate_limited' if _is_rate_limit_error(err) else 'error'
        msg = (
            f'{ai.provider.title()} API rate limit reached. Switched smoothly to Local mode so your chat continues uninterrupted.'
            if state == 'rate_limited'
            else f'{ai.provider.title()} API unavailable ({err[:120]}). Switched to Local mode.'
        )
        return None, {
            'state': state,
            'provider': ai.provider,
            'message': msg,
            'fallback_used': True,
        }

    parsed: dict = {}
    if isinstance(raw.get('budget'), (int, float)) and not isinstance(raw.get('budget'), bool) and raw['budget'] > 0:
        parsed['budget'] = {'value': str(int(raw['budget'])), 'status': 'confirmed'}
    if raw.get('use_case') in USE_CASE_ALLOCATIONS:
        parsed['use_case'] = {'value': raw['use_case'], 'status': 'confirmed'}
    if raw.get('resolution') in ('1080P', '1440P', '4K'):
        parsed['resolution'] = {'value': raw['resolution'], 'status': 'confirmed'}
    if raw.get('form_factor') in ('ATX', 'Micro-ATX', 'Mini-ITX'):
        parsed['form_factor'] = {'value': raw['form_factor'], 'status': 'confirmed'}
    if isinstance(raw.get('preferred_brands'), list):
        brands = [str(b).strip() for b in raw['preferred_brands'] if str(b).strip()]
        if brands:
            parsed['preferred_brands'] = {'value': brands, 'status': 'confirmed'}
    if isinstance(raw.get('avoid_brands'), list):
        brands = [str(b).strip() for b in raw['avoid_brands'] if str(b).strip()]
        if brands:
            parsed['avoid_brands'] = {'value': brands, 'status': 'confirmed'}
    if isinstance(raw.get('slot_brands'), dict):
        sb = {
            str(k).strip().lower(): str(v).strip()
            for k, v in raw['slot_brands'].items()
            if str(k).strip().lower() in CORE_BUILD_SLOTS and str(v).strip()
        }
        if sb:
            parsed['slot_brands'] = {'value': sb, 'status': 'confirmed'}
    if isinstance(raw.get('excluded_slots'), list):
        ex = sorted({str(s).strip().lower() for s in raw['excluded_slots'] if str(s).strip().lower() in CORE_BUILD_SLOTS})
        if ex:
            parsed['excluded_slots'] = {'value': ex, 'status': 'confirmed'}
    if isinstance(raw.get('min_ram_gb'), (int, float)) and not isinstance(raw.get('min_ram_gb'), bool) and raw['min_ram_gb'] > 0:
        parsed['min_ram_gb'] = {'value': int(raw['min_ram_gb']), 'status': 'confirmed'}
    if isinstance(raw.get('min_storage_gb'), (int, float)) and not isinstance(raw.get('min_storage_gb'), bool) and raw['min_storage_gb'] > 0:
        parsed['min_storage_gb'] = {'value': int(raw['min_storage_gb']), 'status': 'confirmed'}

    return parsed, {
        'state': 'ok',
        'provider': ai.provider,
        'message': f'Parsed using {ai.provider.title()} API (validated by local tools & compatibility engine).',
        'fallback_used': False,
    }


class LocalPCBuilderAgent:
    """
    Single bounded orchestrator coordinating requirement extraction,
    clarifications, allow-listed tool execution, and deterministic validation.
    """

    def __init__(
        self,
        dispatcher: Optional[ToolDispatcher] = None,
        ai_client: Optional[AIProviderClient] = None,
    ):
        self.dispatcher = dispatcher or ToolDispatcher()
        self.ai_client = ai_client

    def create_session(self, user=None, session_key: str = '') -> AgentSession:
        return AgentSession.objects.create(
            user=user if getattr(user, 'is_authenticated', False) else None,
            session_key=session_key or '',
            status=AgentSession.STATUS_COLLECTING,
            requirements=_default_requirements(),
        )

    def handle_message(self, session: AgentSession, user_message: str, mode: str = 'auto') -> dict:
        mode = (mode or 'auto').strip().lower()
        if mode not in VALID_AGENT_MODES:
            mode = 'auto'

        if session.turn_count >= MAX_TURNS or session.tool_call_count >= MAX_TOTAL_TOOL_CALLS:
            session.status = AgentSession.STATUS_LIMIT_REACHED
            session.save(update_fields=['status', 'updated_at'])
            return {
                'session_id': str(session.session_id),
                'status': session.status,
                'message': 'Session limit reached. Start a new session to continue planning.',
                'requirements': session.requirements,
                'clarifications': [],
                'proposed_build': session.proposed_build,
                'compatibility_report': session.compatibility_report,
                'engine_used': 'local',
                'api_status': {'state': 'skipped', 'provider': 'none', 'message': '', 'fallback_used': False},
            }

        session.turn_count += 1
        reqs = session.requirements or _default_requirements()
        snapshot_keys = (
            'budget', 'use_case', 'existing_parts', 'preferred_brands',
            'avoid_brands', 'form_factor', 'resolution', 'slot_brands',
            'excluded_slots', 'min_ram_gb', 'min_storage_gb',
        )
        prev_snapshot = {k: (reqs.get(k) or {}).get('value') for k in snapshot_keys}

        # Handle yes/no confirmation when awaiting over-budget approval
        msg_lower = (user_message or '').strip().lower()
        pending_budget_confirm = next(
            (q for q in (session.pending_clarifications or []) if q.get('field') == 'budget_confirmation'),
            None,
        )
        if session.status == AgentSession.STATUS_AWAITING_CONFIRMATION and pending_budget_confirm:
            log = list(session.conversation_log or [])
            log.append({'role': 'user', 'turn': session.turn_count, 'text': user_message})
            if re.search(r'\b(yes|ok|okay|sure|accept|confirm|fine|go ahead|sounds good)\b', msg_lower):
                confirmed_total = pending_budget_confirm.get('proposed_total')
                if confirmed_total:
                    reqs['budget'] = {'value': str(int(Decimal(str(confirmed_total)))), 'status': 'confirmed'}
                answered = list(session.answered_clarifications or [])
                answered.append({
                    'field': 'budget_confirmation',
                    'question': pending_budget_confirm.get('question'),
                    'answer_value': 'accepted',
                    'turn': session.turn_count,
                })
                session.requirements = reqs
                session.pending_clarifications = []
                session.answered_clarifications = answered
                session.status = AgentSession.STATUS_COMPLETED
                verdict = (session.compatibility_report or {}).get('overall_status', 'unknown')
                reply_text = (
                    f'Confirmed! Updated your budget to INR {reqs["budget"]["value"]} '
                    f'and kept your {len(session.proposed_build)}-part build (compatibility: {verdict}).'
                )
                log.append({'role': 'assistant', 'turn': session.turn_count, 'text': reply_text, 'engine': 'local'})
                session.conversation_log = log
                session.save()
                return {
                    'session_id': str(session.session_id),
                    'status': session.status,
                    'message': reply_text,
                    'requirements': reqs,
                    'clarifications': [],
                    'proposed_build': session.proposed_build,
                    'compatibility_report': session.compatibility_report,
                    'engine_used': 'local',
                    'api_status': {'state': 'skipped', 'provider': 'none', 'message': '', 'fallback_used': False},
                }
            if re.search(r'\b(no|cancel|strict|cheaper|keep budget|dont|don\'t)\b', msg_lower):
                session.pending_clarifications = []
                session.status = AgentSession.STATUS_COMPLETED
                reply_text = (
                    f'Got it—keeping your strict INR {reqs["budget"]["value"]} budget. '
                    'Tell me which part you would like to step down or remove (e.g., "remove cooler" or "make storage 500gb").'
                )
                log.append({'role': 'assistant', 'turn': session.turn_count, 'text': reply_text, 'engine': 'local'})
                session.conversation_log = log
                session.save()
                return {
                    'session_id': str(session.session_id),
                    'status': session.status,
                    'message': reply_text,
                    'requirements': reqs,
                    'clarifications': [],
                    'proposed_build': session.proposed_build,
                    'compatibility_report': session.compatibility_report,
                    'engine_used': 'local',
                    'api_status': {'state': 'skipped', 'provider': 'none', 'message': '', 'fallback_used': False},
                }

        # Step 1: Extract typed requirements (hybrid API / local with seamless fallback)
        local_extracted = extract_requirements_from_text(user_message)
        extracted = dict(local_extracted)
        engine_used = 'local'
        api_status = {'state': 'skipped', 'provider': 'none', 'message': '', 'fallback_used': False}

        if mode in ('auto', 'api'):
            api_extracted, api_status = _extract_with_llm_api(user_message, reqs, client=self.ai_client)
            if api_extracted is not None:
                # Merge API fields over local extraction so both deterministic & LLM signals contribute
                extracted.update(api_extracted)
                engine_used = api_status['provider']
            else:
                engine_used = 'local'

        for field_name, payload in extracted.items():
            if field_name == 'slot_brands':
                merged = dict((reqs.get('slot_brands') or {}).get('value') or {})
                merged.update(payload['value'])
                reqs['slot_brands'] = {'value': merged, 'status': 'confirmed'}
            elif field_name == 'excluded_slots':
                merged_ex = sorted(set((reqs.get('excluded_slots') or {}).get('value') or []) | set(payload['value']))
                reqs['excluded_slots'] = {'value': merged_ex, 'status': 'confirmed'}
            else:
                reqs[field_name] = payload

        # Record answered clarifications if user resolved a pending question
        still_pending = []
        answered = list(session.answered_clarifications or [])
        for q in (session.pending_clarifications or []):
            target_field = q.get('field')
            if target_field in extracted:
                answered.append({
                    'field': target_field,
                    'question': q.get('question'),
                    'answer_value': extracted[target_field]['value'],
                    'turn': session.turn_count,
                })
            else:
                still_pending.append(q)

        # Log user turn
        log = list(session.conversation_log or [])
        log.append({'role': 'user', 'turn': session.turn_count, 'text': user_message})

        # Step 2: Check for materially missing requirements
        missing_questions = []
        if not (reqs.get('budget') or {}).get('value'):
            missing_questions.append({
                'field': 'budget',
                'question': 'What is your target budget (in INR, e.g., 60000 or 1 lakh)?',
            })
        if not (reqs.get('use_case') or {}).get('value'):
            missing_questions.append({
                'field': 'use_case',
                'question': 'What will you mainly use this PC for (gaming, video editing, programming, office, or mixed)?',
            })

        session.requirements = reqs
        session.answered_clarifications = answered

        if missing_questions:
            session.pending_clarifications = missing_questions
            session.status = AgentSession.STATUS_CLARIFYING
            reply_text = (
                'Before I search the catalogue, I need a couple of key details: '
                + ' '.join(q['question'] for q in missing_questions)
            )
            log.append({'role': 'assistant', 'turn': session.turn_count, 'text': reply_text, 'engine': engine_used})
            session.conversation_log = log
            session.save()
            return {
                'session_id': str(session.session_id),
                'status': session.status,
                'message': reply_text,
                'requirements': reqs,
                'clarifications': missing_questions,
                'proposed_build': session.proposed_build,
                'compatibility_report': session.compatibility_report,
                'engine_used': engine_used,
                'api_status': api_status,
            }

        session.pending_clarifications = []

        # Re-run retrieval if first complete build or ANY requirement field changed
        new_budget = (reqs.get('budget') or {}).get('value')
        new_use_case = (reqs.get('use_case') or {}).get('value')
        new_snapshot = {k: (reqs.get(k) or {}).get('value') for k in snapshot_keys}
        must_retrieve = (not session.proposed_build) or (new_snapshot != prev_snapshot)

        if must_retrieve:
            proposed_build, compat_report, unknowns, no_match_slots = self._retrieve_and_validate(session, reqs)
            session.proposed_build = proposed_build
            session.compatibility_report = compat_report
        else:
            proposed_build = session.proposed_build
            compat_report = session.compatibility_report
            unknowns = []
            no_match_slots = []

        session.status = AgentSession.STATUS_COMPLETED
        verdict = compat_report.get('overall_status', 'unknown') if compat_report else 'unknown'
        clarifications_out: list[dict] = []
        if not proposed_build:
            reply_text = (
                f'I could not find in-stock catalogue parts that fit your budget of INR {new_budget} '
                'without relaxing hard constraints. Would you like to raise the budget or adjust preferences?'
            )
        else:
            total = sum(Decimal(str(p['price'])) for p in proposed_build.values())
            budget_dec = Decimal(str(new_budget))
            part_count = len(proposed_build)
            article = 'an' if part_count in (8, 11, 18) else 'a'
            if total > budget_dec:
                diff = int(total - budget_dec)
                pct = float((total - budget_dec) / budget_dec) if budget_dec > 0 else 1.0
                if pct <= float(OVER_BUDGET_SOFT_THRESHOLD):
                    session.status = AgentSession.STATUS_AWAITING_CONFIRMATION
                    q_text = (
                        f'This build is INR {diff} ({round(pct * 100, 1)}%) over your INR {new_budget} budget. '
                        f'Would you like to confirm INR {int(total)} or keep it strictly under INR {new_budget}?'
                    )
                    clarifications_out = [{
                        'field': 'budget_confirmation',
                        'question': q_text,
                        'proposed_total': int(total),
                    }]
                    session.pending_clarifications = clarifications_out
                    reply_text = (
                        f'Proposed {article} {part_count}-part {new_use_case} build totaling INR {int(total)} '
                        f'(INR {diff} over your INR {new_budget} budget). Compatibility: {verdict}. {q_text}'
                    )
                else:
                    budget_phrase = f'INR {diff} over your INR {new_budget} budget'
                    reply_text = (
                        f'Proposed {article} {part_count}-part {new_use_case} build totaling INR {int(total)} '
                        f'({budget_phrase}). Deterministic compatibility verdict: {verdict}.'
                    )
            else:
                budget_phrase = f'within your INR {new_budget} budget'
                reply_text = (
                    f'Proposed {article} {part_count}-part {new_use_case} build totaling INR {int(total)} '
                    f'({budget_phrase}). Deterministic compatibility verdict: {verdict}.'
                )
            if no_match_slots:
                reply_text += f' No eligible in-stock options found for: {", ".join(no_match_slots)}.'
            if unknowns:
                reply_text += f' Missing/unknown specs flagged for {len(unknowns)} part(s).'

        log.append({'role': 'assistant', 'turn': session.turn_count, 'text': reply_text, 'engine': engine_used})
        session.conversation_log = log
        session.save()

        return {
            'session_id': str(session.session_id),
            'status': session.status,
            'message': reply_text,
            'requirements': reqs,
            'clarifications': clarifications_out,
            'proposed_build': proposed_build,
            'compatibility_report': compat_report,
            'no_match_slots': no_match_slots,
            'unknown_specs': unknowns,
            'engine_used': engine_used,
            'api_status': api_status,
        }

    def _retrieve_and_validate(self, session: AgentSession, reqs: dict) -> tuple[dict, dict, list[dict], list[str]]:
        budget = Decimal(str(reqs['budget']['value']))
        use_case = reqs['use_case']['value']
        alloc = USE_CASE_ALLOCATIONS.get(use_case, USE_CASE_ALLOCATIONS['mixed'])
        preferred_brands = (reqs.get('preferred_brands') or {}).get('value') or []
        avoid_brands = (reqs.get('avoid_brands') or {}).get('value') or []
        slot_brands = (reqs.get('slot_brands') or {}).get('value') or {}
        excluded_slots = set((reqs.get('excluded_slots') or {}).get('value') or [])
        min_ram_gb = (reqs.get('min_ram_gb') or {}).get('value')
        min_storage_gb = (reqs.get('min_storage_gb') or {}).get('value')
        existing_parts = (reqs.get('existing_parts') or {}).get('value') or {}

        selected_ids: dict[str, int] = dict(existing_parts)
        proposed_build: dict[str, dict] = {}
        unknowns: list[dict] = []
        no_match_slots: list[str] = []

        # Step 4: Retrieve via allow-listed search_catalogue + get_product_details
        selected_socket = None
        selected_memory_type = None
        needs_gpu = bool(alloc.get('needs_gpu', True))

        active_slots = [
            slot for slot in CORE_BUILD_SLOTS
            if slot not in excluded_slots
            and not (slot == 'gpu' and not needs_gpu and slot not in existing_parts)
        ]

        # Pre-resolve any user-locked existing parts so remaining_budget is exact
        remaining_budget = budget
        for slot in active_slots:
            if slot in existing_parts:
                det = self.dispatcher.execute(
                    'get_product_details',
                    {'product_id': int(existing_parts[slot])},
                    session=session,
                    turn_number=session.turn_count,
                )
                if det.get('ok'):
                    snap = det['data']
                    proposed_build[slot] = snap
                    remaining_budget = max(Decimal('0'), remaining_budget - Decimal(str(snap['price'])))
                    if slot == 'cpu':
                        selected_socket = snap['specs'].get('socket')
                    if slot == 'motherboard':
                        selected_memory_type = snap['specs'].get('memory_type')

        pending_slots = [s for s in active_slots if s not in proposed_build]
        remaining_weight = sum(float(alloc.get(s, 0.08)) for s in pending_slots) or 1.0

        for slot in pending_slots:
            slot_weight = float(alloc.get(slot, 0.08))
            share = slot_weight / max(remaining_weight, 0.0001)
            target_price = (remaining_budget * Decimal(str(share))).quantize(Decimal('1'))
            # Tight soft headroom (1.08x target) keeps total consistently close to any budget
            slot_max_price = (target_price * Decimal('1.08')).quantize(Decimal('1'))
            remaining_weight = max(0.0, remaining_weight - slot_weight)

            hard_filters: dict = {}
            if avoid_brands:
                hard_filters['avoid_brands'] = avoid_brands
            if slot in slot_brands:
                hard_filters['required_brands'] = [slot_brands[slot]]
            if slot == 'cpu' and not needs_gpu and 'gpu' not in existing_parts:
                hard_filters['require_igpu'] = True
            if slot == 'motherboard' and selected_socket:
                hard_filters['socket'] = selected_socket
            if slot == 'ram' and selected_memory_type:
                hard_filters['memory_type'] = selected_memory_type
            if slot == 'ram' and min_ram_gb:
                hard_filters['min_ram_gb'] = int(min_ram_gb)
            if slot == 'storage' and min_storage_gb:
                hard_filters['min_storage_gb'] = int(min_storage_gb)

            res = self.dispatcher.execute(
                'search_catalogue',
                {
                    'query': f'{use_case} {slot}',
                    'category_slot': slot,
                    'hard_filters': hard_filters,
                    'max_price': str(slot_max_price),
                    'in_stock_only': True,
                    'use_case': use_case,
                    'preferred_brands': preferred_brands,
                    'limit': 8,
                },
                session=session,
                turn_number=session.turn_count,
            )
            candidates = ((res.get('data') or {}).get('results') or []) if res.get('ok') else []

            # Graceful fallback for no-GPU builds only if zero iGPU CPUs exist within budget
            if not candidates and hard_filters.get('require_igpu'):
                relaxed = dict(hard_filters)
                relaxed.pop('require_igpu', None)
                res = self.dispatcher.execute(
                    'search_catalogue',
                    {
                        'query': f'{use_case} {slot}',
                        'category_slot': slot,
                        'hard_filters': relaxed,
                        'max_price': str(slot_max_price),
                        'in_stock_only': True,
                        'use_case': use_case,
                        'preferred_brands': preferred_brands,
                        'limit': 8,
                    },
                    session=session,
                    turn_number=session.turn_count,
                )
                candidates = ((res.get('data') or {}).get('results') or []) if res.get('ok') else []

            if not candidates:
                no_match_slots.append(slot)
                continue

            # Select best candidate balancing target-price utilization + hybrid relevance score
            # so any budget (35k, 60k, 1.2L, 2L) scales consistently.
            target_f = max(float(target_price), 1.0)
            def _pick_key(cand: dict) -> float:
                price_f = float(cand.get('price') or 0)
                proximity = max(0.0, 1.0 - abs(price_f - target_f) / target_f)
                relevance = float((cand.get('scores') or {}).get('final_score') or 0)
                pref_bonus = 0.20 if 'preferred_brand_match' in (cand.get('reason_codes') or []) else 0.0
                return (0.55 * proximity) + (0.45 * relevance) + pref_bonus

            best = max(candidates, key=_pick_key)
            det = self.dispatcher.execute(
                'get_product_details',
                {'product_id': best['product_id']},
                session=session,
                turn_number=session.turn_count,
            )
            if not det.get('ok'):
                no_match_slots.append(slot)
                continue

            snap = det['data']
            snap['ranking_scores'] = best['scores']
            snap['reason_codes'] = best['reason_codes']
            proposed_build[slot] = snap
            selected_ids[slot] = snap['product_id']
            remaining_budget = max(Decimal('0'), remaining_budget - Decimal(str(snap['price'])))

            if snap['spec_metadata']['missing_critical_fields']:
                unknowns.append({
                    'slot': slot,
                    'product_id': snap['product_id'],
                    'missing_fields': snap['spec_metadata']['missing_critical_fields'],
                })

            if slot == 'cpu' and not selected_socket:
                selected_socket = snap['specs'].get('socket')
            if slot == 'motherboard' and not selected_memory_type:
                selected_memory_type = snap['specs'].get('memory_type')

        # Step 5: Deterministic validation via check_compatibility + get_inventory
        compat_report: dict = {}
        if selected_ids:
            compat_res = self.dispatcher.execute(
                'check_compatibility',
                {'slot_product_ids': selected_ids},
                session=session,
                turn_number=session.turn_count,
            )
            if compat_res.get('ok'):
                compat_report = compat_res['data']

            self.dispatcher.execute(
                'get_inventory',
                {'product_ids': list(selected_ids.values())},
                session=session,
                turn_number=session.turn_count,
            )

        return proposed_build, compat_report, unknowns, no_match_slots
