"""
Local Hybrid Product Retrieval & Transparent Ranking Service (Blueprint Phase 3).

Design guarantees:
1. Eligibility is strictly separated from preference: hard filters run FIRST
   and record exact removal counts by reason. A candidate violating a hard
   constraint can NEVER rank in the output regardless of semantic similarity.
2. Search text is built from canonical product/spec attributes; volatile price
   and stock remain structured fields.
3. Lexical matching + local semantic similarity (TF-IDF + char n-grams +
   hardware synonym expansion) are fused by product_id with a transparent
   score breakdown and reason codes.
4. No external API keys or model downloads required. The vector scorer is
   isolated behind `INDEX_VERSION` so it can be swapped for pgvector or
   sentence-transformers later without changing callers.
"""

from collections import Counter
from dataclasses import dataclass, field
from decimal import Decimal
import math
import re
from typing import Iterable, Optional

from django.db.models import Q

from management.spec_schemas import normalize_socket
from store.models import Product

INDEX_VERSION = 'local-tfidf-ngram-v1'

STOP_WORDS = frozenset({
    'a', 'an', 'and', 'are', 'as', 'at', 'be', 'best', 'build', 'by', 'can',
    'find', 'for', 'from', 'get', 'good', 'i', 'in', 'is', 'it', 'me', 'my',
    'need', 'of', 'on', 'or', 'pc', 'please', 'recommend', 'show', 'some',
    'that', 'the', 'to', 'want', 'with',
})

# Lightweight domain synonym expansion for paraphrased hardware queries
DOMAIN_SYNONYMS: dict[str, tuple[str, ...]] = {
    'quiet': ('silent', 'low', 'noise', 'airflow', 'cooler'),
    'silent': ('quiet', 'low', 'noise', 'airflow'),
    'workstation': ('editing', 'rendering', 'productivity', 'creator', 'multicore', 'programming'),
    'editing': ('workstation', 'video', 'rendering', 'creator', 'content'),
    'gaming': ('game', 'fps', 'esports', 'gpu', '1080p', '1440p', '4k'),
    'compact': ('small', 'mini', 'itx', 'matx', 'micro', 'sff'),
    'budget': ('entry', 'value', 'affordable', 'cheap'),
    'fast': ('nvme', 'gen4', 'ssd', 'speed', 'high'),
    'storage': ('ssd', 'nvme', 'hdd', 'drive'),
    'memory': ('ram', 'ddr4', 'ddr5', 'kit'),
    'ram': ('memory', 'ddr4', 'ddr5', 'kit'),
    'gpu': ('graphics', 'video', 'card', 'rtx', 'rx'),
    'cpu': ('processor', 'ryzen', 'intel', 'core'),
    'psu': ('power', 'supply', 'watt', 'modular', '80+'),
    'mobo': ('motherboard', 'board', 'chipset'),
    'motherboard': ('mobo', 'board', 'chipset'),
    'case': ('cabinet', 'chassis', 'tower', 'airflow'),
    'cabinet': ('case', 'chassis', 'tower'),
    'cooler': ('cooling', 'aio', 'liquid', 'air', 'thermal'),
    'office': ('productivity', 'work', 'home', 'basic', 'mixed'),
}

# Lightweight normalization for common typos / abbreviations
TOKEN_ALIASES: dict[str, str] = {
    'ryzn': 'ryzen',
    'rizen': 'ryzen',
    'procesor': 'processor',
    'proccessor': 'processor',
    'mothrboard': 'motherboard',
    'mobos': 'motherboard',
    'grafix': 'graphics',
    'grahics': 'graphics',
    'cabnet': 'cabinet',
    'memry': 'memory',
    'storge': 'storage',
    'powr': 'power',
    'suplly': 'supply',
}


def _tokenize(text: str) -> list[str]:
    if not text:
        return []
    raw_tokens = re.findall(r'[a-z0-9]+', text.lower())
    out = []
    for tok in raw_tokens:
        tok = TOKEN_ALIASES.get(tok, tok)
        if tok in STOP_WORDS or len(tok) <= 1:
            continue
        out.append(tok)
    return out


def _expand_query_tokens(tokens: list[str]) -> list[str]:
    expanded = list(tokens)
    for tok in tokens:
        expanded.extend(DOMAIN_SYNONYMS.get(tok, ()))
    return expanded


def _char_ngrams(text: str, n: int = 3) -> list[str]:
    cleaned = re.sub(r'[^a-z0-9]+', ' ', (text or '').lower()).strip()
    grams = []
    for word in cleaned.split():
        if len(word) < n:
            grams.append(word)
        else:
            padded = f' {word} '
            for i in range(len(padded) - n + 1):
                grams.append(padded[i:i + n])
    return grams


def build_product_search_text(product: Product) -> str:
    """
    Build a stable searchable representation from product & spec attributes.
    Volatile price and stock are intentionally excluded here and handled as
    structured fields during hard filtering and value scoring.
    """
    parts = [
        product.name or '',
        product.sku or '',
        product.model_number or '',
        product.brand.name if product.brand else '',
        product.category.name if product.category else '',
        product.category.component_slot if product.category else '',
        product.short_description or '',
        product.description or '',
    ]
    spec = product.spec_profile_safe
    if spec is not None:
        for val in (
            spec.socket,
            spec.chipset,
            spec.form_factor,
            spec.memory_type,
            spec.cpu_family,
            spec.microarchitecture,
            spec.gpu_chipset,
            spec.storage_type,
            spec.storage_interface,
            spec.storage_form_factor,
            spec.psu_form_factor,
            spec.efficiency_rating,
            spec.modularity,
            spec.cooler_type,
            spec.performance_tier,
            spec.beginner_summary,
            spec.tradeoffs_note,
        ):
            if val:
                parts.append(str(val))
        for list_val in (
            spec.supported_memory_types,
            spec.supported_cpu_families,
            spec.supported_form_factors,
            spec.supported_sockets,
            spec.target_use_cases,
        ):
            if list_val:
                parts.extend(str(item) for item in list_val if item)
        if spec.ram_capacity_gb:
            parts.append(f'{spec.ram_capacity_gb}gb')
        if spec.capacity_gb:
            parts.append(f'{spec.capacity_gb}gb')
        if spec.vram_gb:
            parts.append(f'{spec.vram_gb}gb vram')
        if spec.wattage:
            parts.append(f'{spec.wattage}w')
    return ' '.join(p for p in parts if p)


@dataclass
class _IndexedDoc:
    product: Product
    search_text: str
    tokens: list[str]
    token_counts: Counter
    ngram_counts: Counter


class _LocalVectorScorer:
    """Lightweight CPU-only TF-IDF + char n-gram cosine similarity scorer."""

    def __init__(self, docs: list[_IndexedDoc]):
        self.num_docs = len(docs)
        self.tok_df: Counter = Counter()
        self.ng_df: Counter = Counter()
        for doc in docs:
            for tok in set(doc.tokens):
                self.tok_df[tok] += 1
            for ng in doc.ngram_counts.keys():
                self.ng_df[ng] += 1

    def _idf(self, df: int) -> float:
        return math.log((1 + self.num_docs) / (1 + df)) + 1.0

    def _cosine(self, q_counts: Counter, d_counts: Counter, df_map: Counter) -> float:
        if not q_counts or not d_counts:
            return 0.0
        dot = 0.0
        q_norm_sq = 0.0
        d_norm_sq = 0.0
        for term, qc in q_counts.items():
            w = qc * self._idf(df_map.get(term, 0))
            q_norm_sq += w * w
            dc = d_counts.get(term)
            if dc:
                dw = dc * self._idf(df_map.get(term, 0))
                dot += w * dw
        for term, dc in d_counts.items():
            dw = dc * self._idf(df_map.get(term, 0))
            d_norm_sq += dw * dw
        if q_norm_sq <= 0.0 or d_norm_sq <= 0.0:
            return 0.0
        return dot / (math.sqrt(q_norm_sq) * math.sqrt(d_norm_sq))

    def score(self, query_text: str, query_tokens: list[str], doc: _IndexedDoc) -> float:
        expanded_tokens = _expand_query_tokens(query_tokens)
        q_tok_counts = Counter(expanded_tokens)
        tok_sim = self._cosine(q_tok_counts, doc.token_counts, self.tok_df)

        q_ng_counts = Counter(_char_ngrams(query_text))
        ng_sim = self._cosine(q_ng_counts, doc.ngram_counts, self.ng_df)

        return round(min(1.0, (0.65 * tok_sim) + (0.35 * ng_sim)), 4)


@dataclass
class RetrievalTrace:
    query: str
    index_version: str
    total_candidates: int
    eligible_count: int
    removed_by_reason: dict[str, int] = field(default_factory=dict)
    no_match: bool = False
    message: str = ''
    results: list[dict] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            'query': self.query,
            'index_version': self.index_version,
            'total_candidates': self.total_candidates,
            'eligible_count': self.eligible_count,
            'removed_by_reason': self.removed_by_reason,
            'no_match': self.no_match,
            'message': self.message,
            'results': self.results,
        }


class HybridRetriever:
    """
    5-stage hybrid product retrieval pipeline:
    1. Hard filters (records removed counts per reason)
    2. Lexical retrieval (exact name/SKU/token matches)
    3. Semantic retrieval (local TF-IDF + char n-gram + synonym cosine similarity)
    4. Candidate fusion (deduplicated by product_id)
    5. Final ranking (transparent breakdown & reason codes)
    """

    def search(
        self,
        query: str = '',
        *,
        category_slot: Optional[str] = None,
        category_slug: Optional[str] = None,
        hard_filters: Optional[dict] = None,
        min_price: Optional[Decimal | float | int | str] = None,
        max_price: Optional[Decimal | float | int | str] = None,
        in_stock_only: bool = True,
        use_case: Optional[str] = None,
        preferred_brands: Optional[Iterable[str]] = None,
        limit: int = 10,
        queryset=None,
    ) -> RetrievalTrace:
        limit = max(1, min(int(limit or 10), 50))
        hard_filters = dict(hard_filters or {})
        preferred_brand_set = {b.strip().lower() for b in (preferred_brands or []) if b and b.strip()}
        query_clean = (query or '').strip()
        query_tokens = _tokenize(query_clean)

        if queryset is None:
            queryset = Product.objects.all().select_related('category', 'brand', 'inventory', 'spec_profile')

        all_products = list(queryset)
        total_candidates = len(all_products)
        removed: dict[str, int] = {}

        def _reject(reason: str):
            removed[reason] = removed.get(reason, 0) + 1

        min_p = Decimal(str(min_price)) if min_price not in (None, '') else None
        max_p = Decimal(str(max_price)) if max_price not in (None, '') else None
        req_socket = normalize_socket(hard_filters.get('socket')) if hard_filters.get('socket') else None
        req_mem = str(hard_filters.get('memory_type')).strip().upper() if hard_filters.get('memory_type') else None
        req_form = str(hard_filters.get('form_factor')).strip().lower() if hard_filters.get('form_factor') else None
        avoid_brands = {b.strip().lower() for b in (hard_filters.get('avoid_brands') or []) if b and b.strip()}
        required_brands = {b.strip().lower() for b in (hard_filters.get('required_brands') or []) if b and b.strip()}
        min_ram_gb = int(hard_filters['min_ram_gb']) if hard_filters.get('min_ram_gb') else None
        min_storage_gb = int(hard_filters['min_storage_gb']) if hard_filters.get('min_storage_gb') else None
        require_igpu = bool(hard_filters.get('require_igpu', False))

        # Stage 1: Hard filters (eligibility separated strictly from preference)
        eligible_products: list[Product] = []
        for product in all_products:
            if not product.is_active or product.status != Product.STATUS_PUBLISHED:
                _reject('inactive_or_unpublished')
                continue
            if product.category is not None and not product.category.is_active:
                _reject('inactive_category')
                continue
            slot = product.category.component_slot if product.category else 'other'
            if category_slot and slot != category_slot.strip().lower():
                _reject('wrong_category_slot')
                continue
            if category_slug and (not product.category or product.category.slug != category_slug.strip().lower()):
                _reject('wrong_category_slug')
                continue
            if in_stock_only and not product.in_stock:
                _reject('out_of_stock')
                continue
            if min_p is not None and product.price < min_p:
                _reject('below_min_price')
                continue
            if max_p is not None and product.price > max_p:
                _reject('over_max_price')
                continue
            if avoid_brands and product.brand and product.brand.name.strip().lower() in avoid_brands:
                _reject('avoided_brand')
                continue
            if required_brands and (not product.brand or product.brand.name.strip().lower() not in required_brands):
                _reject('brand_mismatch')
                continue

            spec = product.spec_profile_safe
            if req_socket:
                prod_socket = normalize_socket(spec.socket) if spec and spec.socket else ''
                if not prod_socket or prod_socket != req_socket:
                    _reject('socket_mismatch')
                    continue
            if req_mem:
                prod_mem = (spec.memory_type or '').strip().upper() if spec else ''
                prod_supported = {str(m).strip().upper() for m in (spec.supported_memory_types or [])} if spec else set()
                if prod_mem != req_mem and req_mem not in prod_supported:
                    _reject('memory_type_mismatch')
                    continue
            if req_form:
                prod_form = (spec.form_factor or '').strip().lower() if spec else ''
                prod_forms = {str(f).strip().lower() for f in (spec.supported_form_factors or [])} if spec else set()
                if prod_form != req_form and req_form not in prod_forms:
                    _reject('form_factor_mismatch')
                    continue
            if min_ram_gb is not None:
                ram_gb = spec.ram_capacity_gb if spec else None
                if ram_gb is None or ram_gb < min_ram_gb:
                    _reject('below_min_ram_gb')
                    continue
            if min_storage_gb is not None:
                cap_gb = spec.capacity_gb if spec else None
                if cap_gb is None or cap_gb < min_storage_gb:
                    _reject('below_min_storage_gb')
                    continue
            if require_igpu:
                has_igpu = spec.integrated_graphics if spec else None
                if has_igpu is not True:
                    _reject('no_integrated_graphics')
                    continue

            eligible_products.append(product)

        if not eligible_products:
            return RetrievalTrace(
                query=query_clean,
                index_version=INDEX_VERSION,
                total_candidates=total_candidates,
                eligible_count=0,
                removed_by_reason=removed,
                no_match=True,
                message='No active catalogue products satisfied all hard constraints. Ask the user before relaxing any constraint.',
                results=[],
            )

        # Build local index on eligible candidates (Stage 2 & 3)
        indexed_docs: list[_IndexedDoc] = []
        for product in eligible_products:
            text = build_product_search_text(product)
            tokens = _tokenize(text)
            indexed_docs.append(
                _IndexedDoc(
                    product=product,
                    search_text=text,
                    tokens=tokens,
                    token_counts=Counter(tokens),
                    ngram_counts=Counter(_char_ngrams(text)),
                )
            )
        scorer = _LocalVectorScorer(indexed_docs)

        max_eligible_price = max(p.price for p in eligible_products)
        min_eligible_price = min(p.price for p in eligible_products)
        price_span = max(max_eligible_price - min_eligible_price, Decimal('1'))

        # Stage 4: Candidate fusion keyed strictly by product_id
        fused: dict[int, dict] = {}
        query_lower = query_clean.lower()
        target_use_case = (use_case or '').strip().lower()

        for doc in indexed_docs:
            product = doc.product
            spec = product.spec_profile_safe

            # Stage 2: Lexical score + matched terms
            matched_terms: list[str] = []
            exact_bonus = 0.0
            if query_clean:
                name_lower = (product.name or '').lower()
                sku_lower = (product.sku or '').lower()
                if query_lower in name_lower or (sku_lower and query_lower == sku_lower):
                    exact_bonus = 0.45
                doc_token_set = set(doc.tokens)
                for qt in query_tokens:
                    if qt in doc_token_set or qt in name_lower or (sku_lower and qt in sku_lower):
                        matched_terms.append(qt)
                lex_overlap = (len(matched_terms) / len(query_tokens)) if query_tokens else 0.0
                lexical_score = round(min(1.0, (0.55 * lex_overlap) + exact_bonus), 4)
            else:
                lexical_score = 0.0

            # Stage 3: Semantic score
            semantic_score = scorer.score(query_clean, query_tokens, doc) if query_clean else 0.0

            # Fuse component scores (no candidate can bypass hard filters)
            if query_clean:
                intent_match = round((0.55 * lexical_score) + (0.45 * semantic_score), 4)
            else:
                intent_match = 0.5

            # Use-case fit
            use_case_fit = 0.0
            prod_uses = {str(u).strip().lower() for u in (spec.target_use_cases or [])} if spec else set()
            if target_use_case and target_use_case in prod_uses:
                use_case_fit = 1.0
            elif query_tokens and any(tok in prod_uses for tok in _expand_query_tokens(query_tokens)):
                use_case_fit = 0.7

            # Budget value score (higher score for stronger relative value within eligible set)
            if max_p is not None and max_p > 0:
                price_ratio = float(min(product.price / max_p, Decimal('1')))
                # Prefer well-utilized budget without exceeding max_p
                budget_value = round(1.0 - abs(0.85 - price_ratio), 4)
            else:
                budget_value = round(float(Decimal('1') - ((product.price - min_eligible_price) / price_span)) * 0.5 + 0.5, 4)

            # Brand/preference match
            preference_match = 0.0
            if preferred_brand_set and product.brand and product.brand.name.strip().lower() in preferred_brand_set:
                preference_match = 1.0

            # Final transparent score (Stage 5)
            final_score = round(
                (0.55 * intent_match)
                + (0.20 * use_case_fit)
                + (0.15 * budget_value)
                + (0.10 * preference_match),
                4,
            )

            reason_codes: list[str] = []
            if exact_bonus > 0:
                reason_codes.append('exact_name_or_sku_match')
            if matched_terms:
                reason_codes.append('lexical_token_match')
            if semantic_score >= 0.15:
                reason_codes.append('semantic_similarity_match')
            if use_case_fit > 0:
                reason_codes.append('use_case_fit')
            if preference_match > 0:
                reason_codes.append('preferred_brand_match')
            if spec is None:
                reason_codes.append('missing_spec_profile')

            fused[product.pk] = {
                'product_id': product.pk,
                'name': product.name,
                'sku': product.sku or None,
                'category': product.category.name if product.category else None,
                'component_slot': product.category.component_slot if product.category else 'other',
                'brand': product.brand.name if product.brand else None,
                'price': str(product.price),
                'currency': 'INR',
                'available_quantity': product.stock_quantity,
                'spec_verified': product.spec_verified,
                'matched_terms': sorted(set(matched_terms)),
                'scores': {
                    'lexical_score': lexical_score,
                    'semantic_score': semantic_score,
                    'intent_match': intent_match,
                    'use_case_fit': use_case_fit,
                    'budget_value': round(max(0.0, min(1.0, budget_value)), 4),
                    'preference_match': preference_match,
                    'final_score': final_score,
                },
                'reason_codes': reason_codes,
            }

        ranked = sorted(
            fused.values(),
            key=lambda row: (-row['scores']['final_score'], -row['scores']['intent_match'], row['name']),
        )[:limit]
        for idx, row in enumerate(ranked, start=1):
            row['rank'] = idx

        return RetrievalTrace(
            query=query_clean,
            index_version=INDEX_VERSION,
            total_candidates=total_candidates,
            eligible_count=len(eligible_products),
            removed_by_reason=removed,
            no_match=False,
            message=f'Returned {len(ranked)} eligible result(s) out of {len(eligible_products)} passing hard filters.',
            results=ranked,
        )


def compute_retrieval_metrics(retrieved_ids: list[int], relevant_ids: set[int], k: int = 5) -> dict[str, float]:
    """Compute Recall@K, Precision@K, and NDCG@K for binary relevance judgements."""
    top_k = retrieved_ids[:k]
    if not relevant_ids:
        return {
            f'recall@{k}': 1.0 if not top_k else 0.0,
            f'precision@{k}': 1.0 if not top_k else 0.0,
            f'ndcg@{k}': 1.0 if not top_k else 0.0,
        }

    hits = [1 if pid in relevant_ids else 0 for pid in top_k]
    hit_count = sum(hits)
    recall = hit_count / len(relevant_ids)
    precision = hit_count / max(1, len(top_k))

    dcg = sum(rel / math.log2(idx + 2) for idx, rel in enumerate(hits))
    ideal_hits = [1] * min(k, len(relevant_ids))
    idcg = sum(rel / math.log2(idx + 2) for idx, rel in enumerate(ideal_hits))
    ndcg = (dcg / idcg) if idcg > 0 else 0.0

    return {
        f'recall@{k}': round(recall, 4),
        f'precision@{k}': round(precision, 4),
        f'ndcg@{k}': round(ndcg, 4),
    }


def evaluate_retrieval_benchmark(cases: list[dict], *, k: int = 5, retriever: Optional[HybridRetriever] = None) -> dict:
    """
    Run a labelled retrieval benchmark against the active catalogue.
    Reports Recall@K, Precision@K, NDCG@K, and hard_filter_violations (must be 0).
    """
    retriever = retriever or HybridRetriever()
    recalls, precisions, ndcgs = [], [], []
    hard_filter_violations = 0
    case_reports = []

    for case in cases:
        trace = retriever.search(
            query=case.get('query', ''),
            category_slot=case.get('category_slot'),
            hard_filters=case.get('hard_filters'),
            min_price=case.get('min_price'),
            max_price=case.get('max_price'),
            in_stock_only=case.get('in_stock_only', True),
            use_case=case.get('use_case'),
            limit=k,
        )
        retrieved_ids = [r['product_id'] for r in trace.results]
        relevant_ids = set(case.get('relevant_product_ids') or [])
        forbidden_ids = set(case.get('forbidden_product_ids') or [])

        violations = sorted(forbidden_ids.intersection(retrieved_ids))
        hard_filter_violations += len(violations)

        metrics = compute_retrieval_metrics(retrieved_ids, relevant_ids, k=k)
        recalls.append(metrics[f'recall@{k}'])
        precisions.append(metrics[f'precision@{k}'])
        ndcgs.append(metrics[f'ndcg@{k}'])

        case_reports.append({
            'id': case.get('id'),
            'query': case.get('query'),
            'no_match_expected': bool(case.get('expect_no_match', False)),
            'no_match_actual': trace.no_match,
            'retrieved_ids': retrieved_ids,
            'metrics': metrics,
            'hard_filter_violations': violations,
        })

    n = max(1, len(cases))
    return {
        'index_version': INDEX_VERSION,
        'k': k,
        'case_count': len(cases),
        'mean_metrics': {
            f'recall@{k}': round(sum(recalls) / n, 4),
            f'precision@{k}': round(sum(precisions) / n, 4),
            f'ndcg@{k}': round(sum(ndcgs) / n, 4),
        },
        'hard_filter_violations': hard_filter_violations,
        'cases': case_reports,
    }
