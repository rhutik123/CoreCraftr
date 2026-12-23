"""
Typed, Allow-Listed Read-Only Tool Layer for the CoreCraftr Agent (Blueprint Phase 4).

Security & correctness guarantees:
- STRICT allow-list of exactly 5 read-only tools:
  1. search_catalogue
  2. get_product_details
  3. check_compatibility
  4. get_inventory
  5. compare_products
- No tool may write inventory, alter prices, create orders, or modify roles.
- Every argument is validated server-side; invalid types, unknown keys, or
  non-allow-listed tool names return structured errors without side effects.
- Catalogue descriptions are treated as untrusted data, never instructions.
"""

from decimal import Decimal, InvalidOperation
import time
from typing import Any, Callable

from ai_engine.models import AgentSession, AgentToolTrace
from ai_engine.services.retrieval import HybridRetriever
from pc_builder.services.compatibility import CompatibilityEngine
from store.models import Product
from store.services.catalog_service import CANONICAL_SPEC_FIELDS, build_canonical_product_snapshot

MAX_SEARCH_LIMIT = 20
MAX_COMPARE_PRODUCTS = 6
MAX_INVENTORY_IDS = 30

ALLOWED_SLOTS = frozenset({
    'cpu', 'motherboard', 'ram', 'gpu', 'storage', 'storage_secondary',
    'psu', 'case', 'cooler', 'case_fan', 'monitor', 'keyboard', 'mouse', 'accessory',
})

TOOL_SCHEMAS: dict[str, dict[str, Any]] = {
    'search_catalogue': {
        'description': 'Search active catalogue products using hard filters + hybrid lexical/semantic ranking.',
        'required': [],
        'allowed_args': {
            'query', 'category_slot', 'category_slug', 'hard_filters',
            'min_price', 'max_price', 'in_stock_only', 'use_case', 'preferred_brands', 'limit',
        },
        'read_only': True,
    },
    'get_product_details': {
        'description': 'Fetch canonical normalized specs, price, stock, source and freshness for one product_id.',
        'required': ['product_id'],
        'allowed_args': {'product_id'},
        'read_only': True,
    },
    'check_compatibility': {
        'description': 'Run deterministic CompatibilityEngine checks on a slot -> product_id mapping.',
        'required': ['slot_product_ids'],
        'allowed_args': {'slot_product_ids'},
        'read_only': True,
    },
    'get_inventory': {
        'description': 'Read-only stock quantity, availability status, and freshness timestamp.',
        'required': [],
        'allowed_args': {'product_ids', 'category_slot'},
        'read_only': True,
    },
    'compare_products': {
        'description': 'Return normalized side-by-side specs and missing-data indicators for product IDs.',
        'required': ['product_ids'],
        'allowed_args': {'product_ids', 'fields'},
        'read_only': True,
    },
}


def _err(code: str, message: str, **extra) -> dict:
    payload = {'ok': False, 'error_code': code, 'error': message}
    payload.update(extra)
    return payload


def _parse_int(val: Any, name: str) -> tuple[int | None, dict | None]:
    if isinstance(val, bool) or not isinstance(val, int) or val <= 0:
        return None, _err('INVALID_ARGUMENT', f'Argument "{name}" must be a positive integer.')
    return val, None


def _parse_price(val: Any, name: str) -> tuple[Decimal | None, dict | None]:
    if val is None or val == '':
        return None, None
    try:
        dec = Decimal(str(val))
    except (InvalidOperation, ValueError, TypeError):
        return None, _err('INVALID_ARGUMENT', f'Argument "{name}" must be a valid non-negative number.')
    if dec < 0:
        return None, _err('INVALID_ARGUMENT', f'Argument "{name}" cannot be negative.')
    return dec, None


def _tool_search_catalogue(args: dict) -> dict:
    query = args.get('query', '')
    if not isinstance(query, str):
        return _err('INVALID_ARGUMENT', 'Argument "query" must be a string.')

    category_slot = args.get('category_slot')
    if category_slot is not None:
        if not isinstance(category_slot, str) or category_slot.strip().lower() not in ALLOWED_SLOTS:
            return _err('INVALID_ARGUMENT', f'Invalid category_slot: {category_slot!r}.')
        category_slot = category_slot.strip().lower()

    category_slug = args.get('category_slug')
    if category_slug is not None and not isinstance(category_slug, str):
        return _err('INVALID_ARGUMENT', 'Argument "category_slug" must be a string.')

    hard_filters = args.get('hard_filters') or {}
    if not isinstance(hard_filters, dict):
        return _err('INVALID_ARGUMENT', 'Argument "hard_filters" must be a JSON object.')

    min_p, err = _parse_price(args.get('min_price'), 'min_price')
    if err:
        return err
    max_p, err = _parse_price(args.get('max_price'), 'max_price')
    if err:
        return err
    if min_p is not None and max_p is not None and min_p > max_p:
        return _err('INVALID_ARGUMENT', '"min_price" cannot exceed "max_price".')

    in_stock_only = args.get('in_stock_only', True)
    if not isinstance(in_stock_only, bool):
        return _err('INVALID_ARGUMENT', 'Argument "in_stock_only" must be a boolean.')

    limit = args.get('limit', 8)
    if isinstance(limit, bool) or not isinstance(limit, int) or limit < 1:
        return _err('INVALID_ARGUMENT', 'Argument "limit" must be an integer >= 1.')
    limit = min(limit, MAX_SEARCH_LIMIT)

    use_case = args.get('use_case')
    if use_case is not None and not isinstance(use_case, str):
        return _err('INVALID_ARGUMENT', 'Argument "use_case" must be a string.')

    preferred_brands = args.get('preferred_brands') or []
    if not isinstance(preferred_brands, list) or not all(isinstance(b, str) for b in preferred_brands):
        return _err('INVALID_ARGUMENT', 'Argument "preferred_brands" must be a list of strings.')

    trace = HybridRetriever().search(
        query=query,
        category_slot=category_slot,
        category_slug=category_slug,
        hard_filters=hard_filters,
        min_price=min_p,
        max_price=max_p,
        in_stock_only=in_stock_only,
        use_case=use_case,
        preferred_brands=preferred_brands,
        limit=limit,
    )
    return {'ok': True, 'data': trace.to_dict()}


def _tool_get_product_details(args: dict) -> dict:
    pid, err = _parse_int(args.get('product_id'), 'product_id')
    if err:
        return err
    product = (
        Product.objects.filter(pk=pid, is_active=True, status=Product.STATUS_PUBLISHED)
        .select_related('category', 'brand', 'inventory', 'spec_profile')
        .first()
    )
    if product is None:
        return _err('PRODUCT_NOT_FOUND', f'Active product with id={pid} was not found.')
    return {'ok': True, 'data': build_canonical_product_snapshot(product)}


def _tool_check_compatibility(args: dict) -> dict:
    mapping = args.get('slot_product_ids')
    if not isinstance(mapping, dict) or not mapping:
        return _err('INVALID_ARGUMENT', 'Argument "slot_product_ids" must be a non-empty object mapping slot -> product_id.')

    slot_products: dict[str, Product] = {}
    missing_ids: list[int] = []
    for slot, raw_id in mapping.items():
        if not isinstance(slot, str) or slot not in ALLOWED_SLOTS:
            return _err('INVALID_ARGUMENT', f'Invalid slot name: {slot!r}.')
        pid, err = _parse_int(raw_id, f'slot_product_ids.{slot}')
        if err:
            return err
        product = (
            Product.objects.filter(pk=pid, is_active=True)
            .select_related('category', 'brand', 'inventory', 'spec_profile')
            .first()
        )
        if product is None:
            missing_ids.append(pid)
        else:
            slot_products[slot] = product

    if missing_ids:
        return _err('PRODUCT_NOT_FOUND', f'Could not find active product(s): {missing_ids}.', missing_ids=missing_ids)

    report = CompatibilityEngine().evaluate_products(slot_products)
    return {'ok': True, 'data': report.to_dict()}


def _tool_get_inventory(args: dict) -> dict:
    product_ids = args.get('product_ids')
    category_slot = args.get('category_slot')
    qs = Product.objects.filter(is_active=True, status=Product.STATUS_PUBLISHED).select_related('inventory', 'category')

    if product_ids is not None:
        if not isinstance(product_ids, list) or len(product_ids) > MAX_INVENTORY_IDS:
            return _err('INVALID_ARGUMENT', f'"product_ids" must be a list of at most {MAX_INVENTORY_IDS} positive integers.')
        parsed_ids = []
        for raw in product_ids:
            pid, err = _parse_int(raw, 'product_ids[]')
            if err:
                return err
            parsed_ids.append(pid)
        qs = qs.filter(pk__in=parsed_ids)
    elif category_slot is not None:
        if not isinstance(category_slot, str) or category_slot.strip().lower() not in ALLOWED_SLOTS:
            return _err('INVALID_ARGUMENT', f'Invalid category_slot: {category_slot!r}.')
        qs = qs.filter(category__component_slot=category_slot.strip().lower())
    else:
        return _err('INVALID_ARGUMENT', 'Provide either "product_ids" or "category_slot".')

    items = []
    for product in qs.order_by('id')[:MAX_INVENTORY_IDS]:
        try:
            inv = product.inventory
            updated_at = inv.updated_at.isoformat() if inv.updated_at else None
            avail = inv.available_quantity
        except Exception:
            updated_at = None
            avail = 0
        items.append({
            'product_id': product.pk,
            'name': product.name,
            'available_quantity': avail,
            'status': product.availability_status,
            'updated_at': updated_at,
        })
    return {'ok': True, 'data': {'items': items, 'count': len(items)}}


def _tool_compare_products(args: dict) -> dict:
    product_ids = args.get('product_ids')
    if not isinstance(product_ids, list) or len(product_ids) < 2 or len(product_ids) > MAX_COMPARE_PRODUCTS:
        return _err('INVALID_ARGUMENT', f'"product_ids" must be a list of 2 to {MAX_COMPARE_PRODUCTS} product IDs.')

    parsed_ids = []
    for raw in product_ids:
        pid, err = _parse_int(raw, 'product_ids[]')
        if err:
            return err
        parsed_ids.append(pid)

    fields = args.get('fields')
    if fields is None:
        fields = ['socket', 'chipset', 'form_factor', 'memory_type', 'tdp_watts', 'gpu_length_mm', 'wattage', 'capacity_gb']
    elif not isinstance(fields, list) or not all(isinstance(f, str) for f in fields):
        return _err('INVALID_ARGUMENT', 'Argument "fields" must be a list of field names.')
    else:
        invalid_fields = [f for f in fields if f not in CANONICAL_SPEC_FIELDS]
        if invalid_fields:
            return _err('INVALID_ARGUMENT', f'Unsupported comparison fields: {invalid_fields}.')

    products = list(
        Product.objects.filter(pk__in=parsed_ids, is_active=True, status=Product.STATUS_PUBLISHED)
        .select_related('category', 'brand', 'inventory', 'spec_profile')
    )
    by_id = {p.pk: build_canonical_product_snapshot(p) for p in products}
    missing = [pid for pid in parsed_ids if pid not in by_id]
    if missing:
        return _err('PRODUCT_NOT_FOUND', f'Active product(s) not found for comparison: {missing}.', missing_ids=missing)

    rows = []
    for field_name in fields:
        values = {str(pid): by_id[pid]['specs'].get(field_name) for pid in parsed_ids}
        missing_for_field = [pid for pid in parsed_ids if values[str(pid)] is None]
        rows.append({
            'field': field_name,
            'values': values,
            'missing_product_ids': missing_for_field,
        })
    return {
        'ok': True,
        'data': {
            'products': [
                {'product_id': pid, 'name': by_id[pid]['name'], 'price': by_id[pid]['price'], 'currency': 'INR'}
                for pid in parsed_ids
            ],
            'comparison': rows,
        },
    }


_TOOL_HANDLERS: dict[str, Callable[[dict], dict]] = {
    'search_catalogue': _tool_search_catalogue,
    'get_product_details': _tool_get_product_details,
    'check_compatibility': _tool_check_compatibility,
    'get_inventory': _tool_get_inventory,
    'compare_products': _tool_compare_products,
}


class ToolDispatcher:
    """
    Validates tool allow-list membership, checks schemas, executes read-only tools,
    and optionally persists AgentToolTrace rows for auditability.
    """

    def execute(
        self,
        tool_name: str,
        arguments: dict | None = None,
        *,
        session: AgentSession | None = None,
        turn_number: int = 1,
    ) -> dict:
        start = time.monotonic()
        args = arguments if isinstance(arguments, dict) else {}

        if tool_name not in TOOL_SCHEMAS:
            res = _err('TOOL_NOT_ALLOWED', f'Tool "{tool_name}" is not in the allow-list.')
            self._record(session, turn_number, tool_name, args, res, AgentToolTrace.STATUS_BLOCKED, 'TOOL_NOT_ALLOWED', start)
            return res

        if arguments is not None and not isinstance(arguments, dict):
            res = _err('INVALID_ARGUMENT', 'Tool arguments must be a JSON object.')
            self._record(session, turn_number, tool_name, {}, res, AgentToolTrace.STATUS_ERROR, 'INVALID_ARGUMENT', start)
            return res

        schema = TOOL_SCHEMAS[tool_name]
        unknown_keys = sorted(set(args.keys()) - schema['allowed_args'])
        if unknown_keys:
            res = _err('UNKNOWN_ARGUMENT', f'Unexpected argument(s) for "{tool_name}": {unknown_keys}.')
            self._record(session, turn_number, tool_name, args, res, AgentToolTrace.STATUS_ERROR, 'UNKNOWN_ARGUMENT', start)
            return res

        missing_req = [k for k in schema['required'] if k not in args]
        if missing_req:
            res = _err('MISSING_ARGUMENT', f'Missing required argument(s) for "{tool_name}": {missing_req}.')
            self._record(session, turn_number, tool_name, args, res, AgentToolTrace.STATUS_ERROR, 'MISSING_ARGUMENT', start)
            return res

        handler = _TOOL_HANDLERS[tool_name]
        result = handler(args)
        status = AgentToolTrace.STATUS_OK if result.get('ok') else AgentToolTrace.STATUS_ERROR
        error_code = result.get('error_code', '') if not result.get('ok') else ''
        self._record(session, turn_number, tool_name, args, result, status, error_code, start)
        return result

    @staticmethod
    def _record(
        session: AgentSession | None,
        turn_number: int,
        tool_name: str,
        args: dict,
        result: dict,
        status: str,
        error_code: str,
        start_time: float,
    ) -> None:
        if session is None or session.pk is None:
            return
        elapsed_ms = max(0, int((time.monotonic() - start_time) * 1000))
        # Store compact summary to keep trace rows lightweight & auditable
        summary = {'ok': bool(result.get('ok'))}
        if not result.get('ok'):
            summary['error_code'] = error_code
            summary['error'] = result.get('error', '')
        else:
            data = result.get('data') or {}
            if 'results' in data:
                summary['result_count'] = len(data['results'])
                summary['eligible_count'] = data.get('eligible_count', 0)
                summary['no_match'] = data.get('no_match', False)
            elif 'overall_status' in data:
                summary['overall_status'] = data['overall_status']
                summary['check_count'] = len(data.get('checks') or [])
            elif 'items' in data:
                summary['inventory_count'] = data.get('count', 0)
            elif 'comparison' in data:
                summary['compared_count'] = len(data.get('products') or [])
            elif 'product_id' in data:
                summary['product_id'] = data['product_id']

        AgentToolTrace.objects.create(
            session=session,
            turn_number=turn_number,
            tool_name=tool_name,
            arguments=args,
            result_summary=summary,
            status=status,
            error_code=error_code,
            duration_ms=elapsed_ms,
        )
        session.tool_call_count += 1
        session.save(update_fields=['tool_call_count', 'updated_at'])
