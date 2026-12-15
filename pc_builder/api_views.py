from decimal import Decimal
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView
from store.models import Product
from ai_engine.services.recommender import BuildRecommendationOrchestrator, BuildRequirements
from pc_builder.models import BuildComponent
from pc_builder.services.alternatives import SmartAlternativesService
from pc_builder.services.builder_service import PCBuilderService
from pc_builder.services.compatibility import CompatibilityEngine


class BuildStateAPIView(APIView):
    """GET current active workspace build summary, prices, and deterministic compatibility report."""

    def get(self, request):
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        report = builder.compat_engine.evaluate_build(build)
        components = []
        for comp in build.components.select_related('product', 'product__brand', 'product__category'):
            components.append({
                'slot': comp.slot,
                'product_id': comp.product.id,
                'name': comp.product.name,
                'brand': comp.product.brand.name if comp.product.brand else '',
                'price': str(comp.product.price),
                'quantity': comp.quantity,
                'line_total': str(comp.line_total),
            })

        return Response({
            'build_uuid': str(build.uuid),
            'name': build.name,
            'mode': build.mode,
            'total_price': str(build.total_price),
            'component_count': build.component_count,
            'components': components,
            'compatibility': report.to_dict(),
        })


class CompatibilityCheckAPIView(APIView):
    """POST {slots: {slot: product_id}} to evaluate deterministic compatibility."""

    def post(self, request):
        slots = request.data.get('slots') or {}
        if not isinstance(slots, dict):
            return Response({'detail': 'slots must be an object.'}, status=status.HTTP_400_BAD_REQUEST)

        slot_items = {}
        for slot, pid in slots.items():
            if slot not in BuildComponent.ALL_SLOTS or not pid:
                continue
            prod = Product.objects.filter(id=pid, is_active=True).select_related('spec_profile').first()
            if prod:
                slot_items[slot] = (prod, 1)

        report = CompatibilityEngine().evaluate_products(slot_items)
        return Response(report.to_dict())


class BeginnerRecommendAPIView(APIView):
    """POST questionnaire parameters to get a compatibility-verified AI/fallback recommendation."""

    def post(self, request):
        data = request.data or {}
        try:
            budget = Decimal(str(data.get('budget', 65000)))
        except Exception:
            return Response({'detail': 'Invalid budget value.'}, status=status.HTTP_400_BAD_REQUEST)

        req = BuildRequirements(
            budget=budget,
            primary_use=data.get('primary_use', 'gaming'),
            preferred_brands=list(data.get('preferred_brands') or []),
            include_monitor=bool(data.get('include_monitor', False)),
            include_peripherals=bool(data.get('include_peripherals', False)),
            priority_preference=data.get('priority_preference', 'balanced'),
            upgradeability_preference=data.get('upgradeability_preference', 'moderate'),
        )
        outcome = BuildRecommendationOrchestrator().generate_recommendation(req)
        return Response({
            'success': outcome.success,
            'is_fallback': outcome.is_fallback,
            'source_label': outcome.source_label,
            'notice_message': outcome.notice_message,
            'summary': outcome.summary,
            'total_price': str(outcome.total_price),
            'compatibility': outcome.compatibility_report.to_dict(),
            'recommendations': [
                {
                    'slot': rec.slot,
                    'product_id': rec.product.id,
                    'product_name': rec.product.name,
                    'price': str(rec.product.price),
                    'why_selected': rec.why_selected,
                    'what_it_does': rec.what_it_does,
                    'suits_user': rec.suits_user,
                    'tradeoffs': rec.tradeoffs,
                }
                for rec in outcome.recommendations
            ],
        })


class SlotAlternativesAPIView(APIView):
    """GET smart alternatives for a selected slot in the active workspace build."""

    def get(self, request, slot):
        if slot not in BuildComponent.ALL_SLOTS:
            return Response({'detail': 'Invalid slot.'}, status=status.HTTP_400_BAD_REQUEST)
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        slot_map = build.get_slot_map()
        comp = slot_map.get(slot)
        if not comp:
            return Response({'alternatives': {}})
        slot_items = {s: (c.product, c.quantity) for s, c in slot_map.items()}
        alts = SmartAlternativesService(builder.compat_engine).get_slot_alternatives(slot_items, slot, comp.product)
        serialized = {
            k: {
                'label': v['label'],
                'product_id': v['product'].id,
                'product_name': v['product'].name,
                'price': str(v['product'].price),
                'price_diff': str(v['price_diff']),
                'compat_status': v['compat_status'],
                'tradeoff': v['tradeoff'],
            }
            for k, v in alts.items()
        }
        return Response({'slot': slot, 'alternatives': serialized})


def _serialize_workspace(request, build=None, builder=None):
    from store.api_views import serialize_product
    if builder is None:
        builder = PCBuilderService()
    if build is None:
        build = builder.get_or_create_active_build(request)

    ctx = builder.get_build_context(build)
    guidance = None
    if build.mode == 'beginner' and build.component_count > 0:
        outcome = BuildRecommendationOrchestrator().explain_existing_build(build)
        if outcome:
            guidance = {
                'summary': outcome.summary,
                'source_label': outcome.source_label,
                'notice_message': outcome.notice_message,
                'recommendations': [
                    {
                        'slot': r.slot,
                        'product_name': r.product.name,
                        'why_selected': r.why_selected,
                        'what_it_does': r.what_it_does,
                        'suits_user': r.suits_user,
                        'tradeoffs': r.tradeoffs,
                    }
                    for r in outcome.recommendations
                ],
            }

    slots_out = []
    for s in ctx['slots']:
        comp = s['component']
        alts = {}
        for k, v in (s.get('alternatives') or {}).items():
            alts[k] = {
                'label': v['label'],
                'product': serialize_product(v['product']),
                'price_diff': float(v['price_diff']),
                'compat_status': v['compat_status'],
                'tradeoff': v['tradeoff'],
            }
        slots_out.append({
            'slot': s['slot'],
            'label': s['label'],
            'required': s['required'],
            'icon': s['icon'],
            'has_conflict': s['has_conflict'],
            'component': {
                'id': comp.id,
                'quantity': comp.quantity,
                'line_total': float(comp.line_total),
                'added_via_mode': comp.added_via_mode,
                'selection_reason': comp.selection_reason,
                'tradeoffs': comp.tradeoffs,
                'product': serialize_product(comp.product),
            } if comp else None,
            'replacements': [
                serialize_product(r['product'] if isinstance(r, dict) else r)
                for r in (s.get('replacements') or [])
            ],
            'alternatives': alts,
        })

    return {
        'build': {
            'uuid': str(build.uuid),
            'name': build.name,
            'mode': build.mode,
            'budget': float(build.budget) if build.budget else 65000,
            'primary_use': build.primary_use or 'gaming',
            'priority_preference': build.priority_preference or 'balanced',
            'upgradeability_preference': build.upgradeability_preference or 'moderate',
            'preferred_brands': build.preferred_brands or [],
            'include_monitor': build.include_monitor,
            'include_peripherals': build.include_peripherals,
            'total_price': float(build.total_price),
            'component_count': build.component_count,
            'ai_summary': build.ai_summary,
            'ai_source': build.ai_source,
        },
        'slots': slots_out,
        'compatibility': ctx['compatibility'].to_dict(),
        'guidance': guidance,
    }


class WorkspaceAPIView(APIView):
    def get(self, request):
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        requested_mode = request.GET.get('mode')
        if requested_mode in ('beginner', 'expert') and build.mode != requested_mode:
            builder.switch_mode(build, requested_mode, user=request.user)
        return Response(_serialize_workspace(request, build=build, builder=builder))


class SwitchModeAPIView(APIView):
    def post(self, request):
        target_mode = (request.data or {}).get('mode', 'expert')
        if target_mode not in ('beginner', 'expert'):
            return Response({'detail': 'Invalid mode.'}, status=status.HTTP_400_BAD_REQUEST)
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        builder.switch_mode(build, target_mode, user=request.user)
        return Response(_serialize_workspace(request, build=build, builder=builder))


class SetComponentAPIView(APIView):
    def post(self, request):
        data = request.data or {}
        slot = data.get('slot')
        product_id = data.get('product_id')
        quantity = int(data.get('quantity') or 1)
        if slot not in BuildComponent.ALL_SLOTS:
            return Response({'detail': 'Invalid slot.'}, status=status.HTTP_400_BAD_REQUEST)
        product = Product.objects.filter(id=product_id, is_active=True).select_related('category', 'brand', 'inventory', 'spec_profile').first()
        if not product:
            return Response({'detail': 'Product not found.'}, status=status.HTTP_404_NOT_FOUND)
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        try:
            builder.set_component(build, slot, product, quantity=quantity)
        except ValueError as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(_serialize_workspace(request, build=build, builder=builder))


class RemoveComponentAPIView(APIView):
    def post(self, request):
        slot = (request.data or {}).get('slot')
        if slot not in BuildComponent.ALL_SLOTS:
            return Response({'detail': 'Invalid slot.'}, status=status.HTTP_400_BAD_REQUEST)
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        builder.remove_component(build, slot)
        return Response(_serialize_workspace(request, build=build, builder=builder))


class ClearBuildAPIView(APIView):
    def post(self, request):
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        builder.clear_build_components(build)
        return Response(_serialize_workspace(request, build=build, builder=builder))


class RecommendAndApplyAPIView(APIView):
    def post(self, request):
        data = request.data or {}
        try:
            budget = Decimal(str(data.get('budget', 65000)))
        except Exception:
            return Response({'detail': 'Invalid budget.'}, status=status.HTTP_400_BAD_REQUEST)

        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        build.mode = 'beginner'
        build.budget = budget
        build.primary_use = data.get('primary_use', 'gaming')
        build.priority_preference = data.get('priority_preference', 'balanced')
        build.upgradeability_preference = data.get('upgradeability_preference', 'moderate')
        build.preferred_brands = list(data.get('preferred_brands') or [])
        build.include_monitor = bool(data.get('include_monitor', False))
        build.include_peripherals = bool(data.get('include_peripherals', False))

        existing_components = {}
        if data.get('preserve_existing'):
            for comp in build.components.select_related('product', 'product__spec_profile'):
                existing_components[comp.slot] = comp.product

        req = BuildRequirements(
            budget=budget,
            primary_use=build.primary_use,
            preferred_brands=build.preferred_brands,
            include_monitor=build.include_monitor,
            include_peripherals=build.include_peripherals,
            priority_preference=build.priority_preference,
            upgradeability_preference=build.upgradeability_preference,
        )
        outcome = BuildRecommendationOrchestrator().generate_recommendation(req, existing_components=existing_components)
        if not outcome.success:
            return Response({'detail': outcome.notice_message or 'Unable to generate build.'}, status=status.HTTP_400_BAD_REQUEST)

        if not data.get('preserve_existing'):
            build.components.all().delete()
        for rec in outcome.recommendations:
            builder.set_component(
                build,
                rec.slot,
                rec.product,
                mode='beginner',
                selection_reason=rec.why_selected,
                tradeoffs=rec.tradeoffs,
            )
        build.ai_summary = outcome.summary
        build.ai_source = outcome.source_label
        build.save()

        payload = _serialize_workspace(request, build=build, builder=builder)
        payload['recommendation_notice'] = outcome.notice_message
        payload['source_label'] = outcome.source_label
        return Response(payload)


class SlotProductsAPIView(APIView):
    def get(self, request, slot):
        from store.api_views import serialize_product
        if slot not in BuildComponent.ALL_SLOTS:
            return Response({'detail': 'Invalid slot.'}, status=status.HTTP_400_BAD_REQUEST)
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        res = builder.get_slot_candidates(build, slot, request.GET)
        candidates = []
        for item in res['candidates']:
            primary_issue = item.get('primary_issue')
            candidates.append({
                'product': serialize_product(item['product']),
                'compat_status': item['compat_status'],
                'compat_summary': primary_issue.title if primary_issue else 'Compatible with current build',
                'is_compatible': item['compat_status'] in ('compatible', 'warning'),
                'is_selected': item.get('is_selected', False),
            })
        return Response({
            'slot': slot,
            'candidates': candidates,
            'brands': [{'id': b.id, 'name': b.name, 'slug': b.slug} for b in res.get('brands', [])],
        })


class SaveBuildAPIView(APIView):
    def post(self, request):
        if not request.user.is_authenticated:
            return Response({'detail': 'Please sign in to save builds.'}, status=status.HTTP_401_UNAUTHORIZED)
        name = ((request.data or {}).get('name') or '').strip() or 'My Custom Build'
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        if build.component_count == 0:
            return Response({'detail': 'Select at least one component before saving.'}, status=status.HTTP_400_BAD_REQUEST)
        snapshot = builder.save_build_snapshot(build, user=request.user, name=name)
        return Response({'uuid': str(snapshot.uuid), 'name': snapshot.name, 'message': f'Saved build "{snapshot.name}".'})


class SavedBuildsListAPIView(APIView):
    def get(self, request):
        from pc_builder.models import PCBuild
        if not request.user.is_authenticated:
            return Response({'detail': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)
        builds = PCBuild.objects.filter(user=request.user, is_saved=True).prefetch_related('components__product').order_by('-updated_at')
        return Response({
            'builds': [
                {
                    'uuid': str(b.uuid),
                    'name': b.name,
                    'mode': b.mode,
                    'primary_use': b.primary_use,
                    'total_price': float(b.total_price),
                    'component_count': b.component_count,
                    'updated_at': b.updated_at.isoformat() if b.updated_at else None,
                    'components': [
                        {
                            'slot': c.slot,
                            'product_id': c.product_id,
                            'name': c.product.name,
                            'price': float(c.product.price),
                            'image_url': c.product.imageURL,
                        }
                        for c in b.components.all()
                    ],
                }
                for b in builds
            ]
        })


class LoadSavedBuildAPIView(APIView):
    def post(self, request, build_uuid):
        from django.shortcuts import get_object_or_404
        from pc_builder.models import PCBuild
        if not request.user.is_authenticated:
            return Response({'detail': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)
        saved = get_object_or_404(PCBuild, uuid=build_uuid, user=request.user, is_saved=True)
        builder = PCBuilderService()
        workspace = builder.get_or_create_active_build(request)
        builder.load_saved_build(workspace, saved)
        return Response(_serialize_workspace(request, build=workspace, builder=builder))


class DeleteSavedBuildAPIView(APIView):
    def delete(self, request, build_uuid):
        from django.shortcuts import get_object_or_404
        from pc_builder.models import PCBuild
        if not request.user.is_authenticated:
            return Response({'detail': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)
        saved = get_object_or_404(PCBuild, uuid=build_uuid, user=request.user, is_saved=True)
        saved.delete()
        return Response({'ok': True})


class AddBuildToCartAPIView(APIView):
    def post(self, request):
        from store.services import cart_service
        builder = PCBuilderService()
        build = builder.get_or_create_active_build(request)
        cart = cart_service.get_or_create_cart(request)
        res = builder.add_build_to_cart(build, cart)
        if not res.success:
            return Response({'detail': res.message, 'errors': res.errors or []}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'success': True, 'message': res.message, 'cart_count': cart.total_items})
