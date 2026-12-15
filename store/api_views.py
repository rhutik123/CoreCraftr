from decimal import Decimal
from django.contrib.auth import authenticate, login, logout
from django.core.paginator import Paginator
from django.db.models import Q
from django.middleware.csrf import get_token
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from management.permissions import is_inventory_manager, is_owner
from pc_builder.models import PCBuild
from pc_builder.services.builder_service import PCBuilderService
from store.forms import CheckoutForm, CreateUserForm, ProfileUpdateForm
from store.models import Category, Customer, Order, Product, WishlistItem
from store.services import cart_service, catalog_service, comparison_service, order_service
from store.services.cart_compatibility import CartCompatibilityService


def _ensure_customer(user) -> Customer:
    customer, _ = Customer.objects.get_or_create(
        user=user,
        defaults={
            'name': user.get_full_name() or user.username,
            'email': user.email or '',
        },
    )
    return customer


def serialize_category(cat: Category) -> dict:
    return {
        'id': cat.id,
        'name': cat.name,
        'slug': cat.slug,
        'component_slot': cat.component_slot,
        'description': cat.description,
        'icon_class': cat.icon_class,
        'display_order': cat.display_order,
        'is_pc_component': cat.is_pc_component,
        'show_in_nav': cat.show_in_nav,
        'is_active': cat.is_active,
        'product_count': getattr(cat, 'product_count', None),
    }


def serialize_product(product: Product, *, include_details: bool = False, wishlist_ids: set | None = None, compare_ids: set | None = None) -> dict:
    raw_highlights = catalog_service.get_key_hardware_highlights(product) or []
    highlights = []
    for h in raw_highlights:
        if isinstance(h, dict):
            if h.get('is_unknown'):
                continue
            val = h.get('value')
            lbl = h.get('label')
            if val not in (None, ''):
                highlights.append(f'{lbl}: {val}' if lbl else str(val))
        elif h:
            highlights.append(str(h))
    data = {
        'id': product.id,
        'name': product.name,
        'slug': product.slug,
        'sku': product.sku,
        'price': float(product.price),
        'original_price': float(product.original_price) if product.original_price else None,
        'discount_percent': product.discount_percent,
        'short_description': product.short_description,
        'image_url': product.imageURL,
        'availability_status': product.availability_status,
        'stock_quantity': product.stock_quantity,
        'in_stock': product.in_stock,
        'rating_avg': float(product.rating_avg or 0),
        'rating_count': product.rating_count,
        'is_featured': product.is_featured,
        'is_trending': product.is_trending,
        'is_special_offer': product.is_special_offer,
        'status': product.status,
        'is_active': product.is_active,
        'warranty_months': product.warranty_months,
        'requires_shipping': not getattr(product, 'digital', False),
        'category': {
            'id': product.category.id,
            'name': product.category.name,
            'slug': product.category.slug,
            'component_slot': product.category.component_slot,
        } if product.category else None,
        'brand': {
            'id': product.brand.id,
            'name': product.brand.name,
            'slug': product.brand.slug,
        } if product.brand else None,
        'key_highlights': highlights,
        'in_wishlist': product.id in wishlist_ids if wishlist_ids is not None else False,
        'in_compare': product.id in compare_ids if compare_ids is not None else False,
    }
    if include_details:
        gallery = []
        for g in product.gallery_images.all():
            url = product._gallery_image_url_if_exists(g)
            if url:
                gallery.append({
                    'id': g.id,
                    'url': url,
                    'alt_text': g.alt_text or product.name,
                    'is_primary': g.is_primary,
                })
        if not gallery:
            gallery.append({'id': 0, 'url': product.imageURL, 'alt_text': product.name, 'is_primary': True})

        grouped_specs = catalog_service.get_grouped_specifications(product)
        specs_serialized = {
            group: [{'name': s.spec_key, 'value': f'{s.spec_value} {s.unit}'.strip()} for s in specs]
            for group, specs in grouped_specs.items()
        }

        sp = product.spec_profile_safe
        spec_profile_data = None
        if sp:
            spec_profile_data = {
                'socket': getattr(sp, 'socket', None),
                'chipset': getattr(sp, 'chipset', None),
                'form_factor': getattr(sp, 'form_factor', None),
                'memory_type': getattr(sp, 'memory_type', None),
                'supported_memory_types': getattr(sp, 'supported_memory_types', None),
                'memory_slots': getattr(sp, 'memory_slots', None),
                'max_memory_gb': getattr(sp, 'max_memory_gb', None),
                'cores': getattr(sp, 'cores', None),
                'threads': getattr(sp, 'threads', None),
                'base_clock_ghz': float(sp.base_clock_ghz) if getattr(sp, 'base_clock_ghz', None) else None,
                'boost_clock_ghz': float(sp.boost_clock_ghz) if getattr(sp, 'boost_clock_ghz', None) else None,
                'tdp_watts': getattr(sp, 'tdp_watts', None),
                'integrated_graphics': getattr(sp, 'integrated_graphics', None),
                'igpu_name': getattr(sp, 'igpu_name', None),
                'vram_gb': getattr(sp, 'vram_gb', None),
                'gpu_length_mm': getattr(sp, 'gpu_length_mm', None),
                'recommended_psu_watts': getattr(sp, 'recommended_psu_watts', None),
                'wattage': getattr(sp, 'wattage', None),
                'efficiency_rating': getattr(sp, 'efficiency_rating', None),
                'modularity': getattr(sp, 'modularity', None),
                'storage_interface': getattr(sp, 'storage_interface', None),
                'capacity_gb': getattr(sp, 'capacity_gb', None),
                'read_speed_mbps': getattr(sp, 'read_speed_mbps', None),
                'write_speed_mbps': getattr(sp, 'write_speed_mbps', None),
                'max_gpu_length_mm': getattr(sp, 'max_gpu_length_mm', None),
                'max_cooler_height_mm': getattr(sp, 'max_cooler_height_mm', None),
                'supported_form_factors': getattr(sp, 'supported_form_factors', None),
            }

        data.update({
            'description': product.description,
            'gallery': gallery,
            'grouped_specs': specs_serialized,
            'spec_profile': spec_profile_data,
        })
    return data


def _serialize_user_payload(request) -> dict:
    user = request.user
    cart = cart_service.get_or_create_cart(request)
    compare_ids = request.session.get('compare_product_ids', [])
    if not user.is_authenticated:
        return {
            'is_authenticated': False,
            'role': 'guest',
            'is_owner': False,
            'is_manager': False,
            'can_access_portal': False,
            'cart_count': cart.total_items,
            'wishlist_count': 0,
            'compare_count': len(compare_ids),
        }

    customer = _ensure_customer(user)
    owner = is_owner(user)
    manager = is_inventory_manager(user)
    role = 'owner' if owner else ('manager' if manager else 'customer')
    return {
        'is_authenticated': True,
        'id': user.id,
        'username': user.username,
        'email': user.email,
        'first_name': user.first_name,
        'last_name': user.last_name,
        'role': role,
        'is_owner': owner,
        'is_manager': manager,
        'can_access_portal': owner or manager,
        'customer': {
            'name': customer.name or '',
            'email': customer.email or '',
            'phone': customer.phone or '',
            'default_address': customer.default_address or '',
            'default_city': customer.default_city or '',
            'default_state': customer.default_state or '',
            'default_zipcode': customer.default_zipcode or '',
            'preferred_builder_mode': customer.preferred_builder_mode,
        },
        'cart_count': cart.total_items,
        'wishlist_count': user.wishlist_items.count(),
        'compare_count': len(compare_ids),
    }


def _serialize_cart_payload(request, cart=None) -> dict:
    if cart is None:
        cart = cart_service.get_or_create_cart(request)
    items_qs = cart.items.select_related(
        'product', 'product__brand', 'product__category', 'product__inventory', 'product__spec_profile'
    ).order_by('id')

    items = []
    for item in items_qs:
        items.append({
            'id': item.id,
            'quantity': item.quantity,
            'line_total': float(item.line_total),
            'source_build_id': item.source_build_id,
            'product': serialize_product(item.product),
        })

    subtotal = cart.subtotal
    requires_shipping = any(not item.product.digital for item in items_qs)
    shipping_fee = order_service.calculate_shipping_fee(subtotal, requires_shipping)
    total = subtotal + shipping_fee

    compat_ctx = CartCompatibilityService().evaluate_cart(cart)
    swap_suggestions = []
    issues_out = []
    for issue in getattr(compat_ctx, 'detailed_issues', []):
        if issue.status == 'compatible':
            continue
        issues_out.append({
            'code': issue.rule_code,
            'severity': issue.status,
            'title': issue.title,
            'beginner_message': issue.beginner_explanation or issue.message,
            'expert_message': issue.expert_explanation or issue.message,
        })
        for fd in issue.fix_directions:
            if fd.action_type == 'swap' and fd.remove_product and fd.replacements:
                rep = fd.replacements[0]
                swap_suggestions.append({
                    'remove_product_id': fd.remove_product.id,
                    'remove_product_name': fd.remove_product.name,
                    'add_product_id': rep.product.id,
                    'add_product_name': rep.product.name,
                    'add_product_price': float(rep.product.price),
                    'reason': rep.reason or fd.title,
                })

    compat_out = {
        'status': compat_ctx.status if compat_ctx.is_applicable else 'empty',
        'summary': compat_ctx.headline or compat_ctx.advisor_summary,
        'estimated_wattage': compat_ctx.estimated_wattage,
        'recommended_psu_wattage': compat_ctx.recommended_psu_wattage,
        'issues': issues_out,
        'swap_suggestions': swap_suggestions,
    }
    return {
        'items': items,
        'total_items': cart.total_items,
        'subtotal': float(subtotal),
        'shipping_fee': float(shipping_fee),
        'free_shipping_threshold': float(order_service.FREE_SHIPPING_THRESHOLD),
        'total': float(total),
        'requires_shipping': requires_shipping,
        'compatibility': compat_out,
    }


class CsrfTokenAPIView(APIView):
    def get(self, request):
        return Response({'csrfToken': get_token(request)})


class AuthMeAPIView(APIView):
    def get(self, request):
        return Response(_serialize_user_payload(request))


class AuthLoginAPIView(APIView):
    def post(self, request):
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''
        user = authenticate(request, username=username, password=password)
        if user is None:
            return Response(
                {'detail': 'Invalid username or password.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        old_session_key = request.session.session_key
        login(request, user)
        cart_service.merge_session_cart_into_user_cart(request, user, session_key=old_session_key)
        PCBuilderService().merge_guest_build_on_login(request, user, session_key=old_session_key)
        return Response(_serialize_user_payload(request))


class AuthRegisterAPIView(APIView):
    def post(self, request):
        form = CreateUserForm(request.data)
        if not form.is_valid():
            errors = {field: [str(e) for e in errs] for field, errs in form.errors.items()}
            return Response({'detail': 'Registration failed.', 'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        old_session_key = request.session.session_key
        user = form.save()
        _ensure_customer(user)
        login(request, user)
        cart_service.merge_session_cart_into_user_cart(request, user, session_key=old_session_key)
        PCBuilderService().merge_guest_build_on_login(request, user, session_key=old_session_key)
        return Response(_serialize_user_payload(request), status=status.HTTP_201_CREATED)


class AuthLogoutAPIView(APIView):
    def post(self, request):
        logout(request)
        return Response({'ok': True})


class ProfileAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(_serialize_user_payload(request))

    def patch(self, request):
        customer = _ensure_customer(request.user)
        data = request.data or {}
        if 'first_name' in data:
            request.user.first_name = (data.get('first_name') or '').strip()
        if 'last_name' in data:
            request.user.last_name = (data.get('last_name') or '').strip()
        if 'email' in data:
            request.user.email = (data.get('email') or '').strip()
            customer.email = request.user.email
        request.user.save()

        for field in ('name', 'phone', 'default_address', 'default_city', 'default_state', 'default_zipcode', 'preferred_builder_mode'):
            if field in data:
                setattr(customer, field, (data.get(field) or '').strip())
        customer.save()
        return Response(_serialize_user_payload(request))


class OrderHistoryAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        customer = _ensure_customer(request.user)
        orders = (
            Order.objects.filter(Q(user=request.user) | Q(customer=customer), complete=True)
            .prefetch_related('items__product')
            .order_by('-date_ordered')
        )
        results = []
        for o in orders:
            results.append({
                'order_number': o.order_number,
                'status': o.status,
                'payment_method': o.payment_method,
                'total_amount': float(o.total_amount),
                'subtotal_amount': float(o.subtotal_amount),
                'shipping_amount': float(o.shipping_amount),
                'compatibility_status': o.compatibility_status,
                'date_ordered': o.date_ordered.isoformat() if o.date_ordered else None,
                'items': [
                    {
                        'id': item.id,
                        'product_id': item.product_id,
                        'product_name': item.product_name_snapshot or (item.product.name if item.product else 'Hardware Item'),
                        'quantity': item.quantity,
                        'unit_price': float(item.unit_price),
                        'line_total': float(item.line_total),
                        'image_url': item.product.imageURL if item.product else '/static/images/placeholder.png',
                    }
                    for item in o.items.all()
                ],
            })
        return Response({'orders': results})


class OrderDetailAPIView(APIView):
    def get(self, request, order_number):
        order = get_object_or_404(Order.objects.prefetch_related('items__product', 'shipping_addresses'), order_number=order_number, complete=True)
        if order.user and request.user != order.user and not is_owner(request.user):
            return Response({'detail': 'Not authorized to view this order.'}, status=status.HTTP_403_FORBIDDEN)
        shipping = order.shipping_addresses.first()
        return Response({
            'order_number': order.order_number,
            'status': order.status,
            'payment_method': order.payment_method,
            'subtotal_amount': float(order.subtotal_amount),
            'shipping_amount': float(order.shipping_amount),
            'total_amount': float(order.total_amount),
            'compatibility_status': order.compatibility_status,
            'date_ordered': order.date_ordered.isoformat() if order.date_ordered else None,
            'shipping': {
                'full_name': shipping.full_name,
                'email': shipping.email,
                'phone': shipping.phone,
                'address': shipping.address,
                'city': shipping.city,
                'state': shipping.state,
                'zipcode': shipping.zipcode,
                'country': shipping.country,
            } if shipping else None,
            'items': [
                {
                    'id': item.id,
                    'product_id': item.product_id,
                    'product_name': item.product_name_snapshot or (item.product.name if item.product else 'Hardware Item'),
                    'quantity': item.quantity,
                    'unit_price': float(item.unit_price),
                    'line_total': float(item.line_total),
                    'image_url': item.product.imageURL if item.product else '/static/images/placeholder.png',
                }
                for item in order.items.all()
            ],
        })


class StoreHomeAPIView(APIView):
    def get(self, request):
        sections = catalog_service.get_homepage_sections()
        wishlist_ids = set()
        if request.user.is_authenticated:
            wishlist_ids = set(request.user.wishlist_items.values_list('product_id', flat=True))
        compare_ids = set(request.session.get('compare_product_ids', []))

        budget_tiers = [
            {
                'title': 'Office & Study Starter',
                'budget': '35,000',
                'budget_raw': 35000,
                'use': 'office',
                'summary': 'Quiet iGPU processor, 16GB RAM, fast NVMe SSD — built for crisp everyday work.',
                'badge': 'Best Value',
            },
            {
                'title': '1080p Gaming Sweet Spot',
                'budget': '65,000',
                'budget_raw': 65000,
                'use': 'gaming',
                'summary': '6-core CPU + dedicated RTX/Radeon GPU + 16GB dual-channel RAM + Bronze PSU.',
                'badge': 'Most Popular',
            },
            {
                'title': '1440p Creator & Pro Rig',
                'budget': '1,25,000',
                'budget_raw': 125000,
                'use': 'video_editing',
                'summary': 'AM5 DDR5 or 14th Gen platform + 12GB GPU + 32GB RAM + ATX 3.0 Gold PSU.',
                'badge': 'High Longevity',
            },
        ]

        popular_builds_qs = PCBuild.objects.filter(is_saved=True).select_related('user').prefetch_related(
            'components__product', 'components__product__category'
        )[:4]
        popular_builds = []
        for b in popular_builds_qs:
            popular_builds.append({
                'uuid': str(b.uuid),
                'name': b.name,
                'primary_use': b.primary_use,
                'total_price': float(b.total_price),
                'component_count': b.component_count,
                'components': [
                    {
                        'slot': c.slot,
                        'product_id': c.product_id,
                        'name': c.product.name,
                        'image_url': c.product.imageURL,
                        'price': float(c.product.price),
                    }
                    for c in b.components.all()[:5]
                ],
            })

        return Response({
            'categories': [serialize_category(c) for c in sections['categories']],
            'featured_products': [
                serialize_product(p, wishlist_ids=wishlist_ids, compare_ids=compare_ids)
                for p in sections['featured_products']
            ],
            'trending_products': [
                serialize_product(p, wishlist_ids=wishlist_ids, compare_ids=compare_ids)
                for p in sections['trending_products']
            ],
            'special_offers': [
                serialize_product(p, wishlist_ids=wishlist_ids, compare_ids=compare_ids)
                for p in sections['special_offers']
            ],
            'budget_tiers': budget_tiers,
            'popular_builds': popular_builds,
        })


class ProductListAPIView(APIView):
    def get(self, request):
        products_qs = catalog_service.filter_catalogue_products(request.GET)
        facets = catalog_service.get_available_filter_facets()
        per_page = min(int(request.GET.get('per_page', 16) or 16), 48)
        paginator = Paginator(products_qs, per_page)
        page_obj = paginator.get_page(request.GET.get('page', 1))

        wishlist_ids = set()
        if request.user.is_authenticated:
            wishlist_ids = set(request.user.wishlist_items.values_list('product_id', flat=True))
        compare_ids = set(request.session.get('compare_product_ids', []))

        return Response({
            'products': [
                serialize_product(p, wishlist_ids=wishlist_ids, compare_ids=compare_ids)
                for p in page_obj.object_list
            ],
            'pagination': {
                'page': page_obj.number,
                'num_pages': paginator.num_pages,
                'total_results': paginator.count,
                'has_next': page_obj.has_next(),
                'has_previous': page_obj.has_previous(),
            },
            'facets': {
                'categories': [serialize_category(c) for c in facets['categories']],
                'brands': [
                    {'id': b.id, 'name': b.name, 'slug': b.slug, 'product_count': b.product_count}
                    for b in facets['brands']
                ],
            },
        })


class ProductDetailAPIView(APIView):
    def get(self, request, pk):
        product = get_object_or_404(
            Product.objects.select_related('category', 'brand', 'inventory', 'spec_profile'),
            pk=pk,
            is_active=True,
        )
        wishlist_ids = set()
        if request.user.is_authenticated:
            wishlist_ids = set(request.user.wishlist_items.values_list('product_id', flat=True))
        compare_ids = set(request.session.get('compare_product_ids', []))

        related = (
            Product.objects.filter(is_active=True, category=product.category)
            .exclude(pk=product.pk)
            .select_related('brand', 'inventory', 'category', 'spec_profile')[:4]
        )
        return Response({
            'product': serialize_product(product, include_details=True, wishlist_ids=wishlist_ids, compare_ids=compare_ids),
            'related_products': [
                serialize_product(p, wishlist_ids=wishlist_ids, compare_ids=compare_ids)
                for p in related
            ],
        })


class CategoryListAPIView(APIView):
    def get(self, request):
        facets = catalog_service.get_available_filter_facets()
        return Response({'categories': [serialize_category(c) for c in facets['categories']]})


class CartDetailAPIView(APIView):
    def get(self, request):
        return Response(_serialize_cart_payload(request))


class CartUpdateAPIView(APIView):
    def post(self, request):
        product_id = request.data.get('product_id')
        action = request.data.get('action', 'add')
        quantity = request.data.get('quantity')
        product = get_object_or_404(Product, id=product_id)
        cart = cart_service.get_or_create_cart(request)
        result = cart_service.update_cart_item(cart, product, action=action, quantity=quantity)
        payload = _serialize_cart_payload(request, cart=cart)
        payload['success'] = result.success
        payload['message'] = result.message
        return Response(payload, status=status.HTTP_200_OK if result.success else status.HTTP_400_BAD_REQUEST)


class CartSwapAPIView(APIView):
    def post(self, request):
        remove_id = request.data.get('remove_product_id')
        add_id = request.data.get('add_product_id')
        cart = cart_service.get_or_create_cart(request)
        if remove_id:
            rem_prod = Product.objects.filter(id=remove_id).first()
            if rem_prod:
                cart_service.update_cart_item(cart, rem_prod, action='delete')
        if add_id:
            add_prod = get_object_or_404(Product, id=add_id, is_active=True)
            res = cart_service.update_cart_item(cart, add_prod, action='add')
            if not res.success:
                return Response({'detail': res.message}, status=status.HTTP_400_BAD_REQUEST)
        payload = _serialize_cart_payload(request, cart=cart)
        payload['message'] = 'Cart component swapped.'
        return Response(payload)


class CheckoutAPIView(APIView):
    def post(self, request):
        cart = cart_service.get_or_create_cart(request)
        data = request.data or {}
        form = CheckoutForm(data)
        if not form.is_valid():
            errors = {field: [str(e) for e in errs] for field, errs in form.errors.items()}
            return Response({'detail': 'Please check your shipping details.', 'errors': errors}, status=status.HTTP_400_BAD_REQUEST)

        cd = form.cleaned_data
        customer = _ensure_customer(request.user) if request.user.is_authenticated else None
        compat_ctx = CartCompatibilityService().evaluate_cart(cart)
        compat_snapshot = compat_ctx.to_order_snapshot()

        result = order_service.create_order_from_cart(
            cart=cart,
            customer=customer,
            customer_name=cd['full_name'],
            customer_email=cd['email'],
            customer_phone=cd['phone'],
            address=cd['address'],
            city=cd['city'],
            state=cd['state'],
            zipcode=cd['zipcode'],
            country=cd.get('country') or 'India',
            payment_method=cd['payment_method'],
            notes=cd.get('notes') or '',
            compatibility_status=compat_snapshot.get('status', ''),
            compatibility_summary=compat_snapshot,
            incompatibility_acknowledged=bool(data.get('incompatibility_acknowledged', False)),
        )
        if not result.success:
            return Response(
                {'detail': result.message, 'errors': result.errors or []},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response({
            'success': True,
            'message': result.message,
            'order_number': result.order.order_number,
        }, status=status.HTTP_201_CREATED)


class WishlistAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        items = WishlistItem.objects.filter(user=request.user).select_related(
            'product', 'product__brand', 'product__category', 'product__inventory', 'product__spec_profile'
        )
        compare_ids = set(request.session.get('compare_product_ids', []))
        wishlist_ids = {item.product_id for item in items}
        return Response({
            'items': [
                serialize_product(item.product, wishlist_ids=wishlist_ids, compare_ids=compare_ids)
                for item in items
            ]
        })


class WishlistToggleAPIView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, pk):
        product = get_object_or_404(Product, pk=pk, is_active=True)
        item, created = WishlistItem.objects.get_or_create(user=request.user, product=product)
        if not created:
            item.delete()
            in_wishlist = False
            msg = f'Removed {product.name} from wishlist.'
        else:
            in_wishlist = True
            msg = f'Added {product.name} to wishlist.'
        return Response({
            'in_wishlist': in_wishlist,
            'wishlist_count': request.user.wishlist_items.count(),
            'message': msg,
        })


class CompareDetailAPIView(APIView):
    def get(self, request):
        compare_ids = request.session.get('compare_product_ids', [])
        products = list(
            Product.objects.filter(id__in=compare_ids, is_active=True)
            .select_related('category', 'brand', 'inventory', 'spec_profile')
            .prefetch_related('specifications')
        )
        # Preserve session order
        by_id = {p.id: p for p in products}
        ordered = [by_id[pid] for pid in compare_ids if pid in by_id]

        raw_matrix = comparison_service.build_comparison_matrix(ordered) if ordered else {}
        matrix = {
            'categories_mismatch': bool(raw_matrix.get('categories_mismatch', False)),
            'rows': [
                {
                    'group': r.get('group', ''),
                    'label': r.get('label', ''),
                    'values': r.get('values', []),
                    'all_equal': r.get('all_equal', True),
                }
                for r in raw_matrix.get('rows', [])
            ],
        }
        wishlist_ids = set(request.user.wishlist_items.values_list('product_id', flat=True)) if request.user.is_authenticated else set()
        compare_set = {p.id for p in ordered}

        return Response({
            'products': [
                serialize_product(p, wishlist_ids=wishlist_ids, compare_ids=compare_set)
                for p in ordered
            ],
            'matrix': matrix,
        })


class CompareToggleAPIView(APIView):
    def post(self, request, pk):
        product = get_object_or_404(Product, pk=pk, is_active=True)
        compare_ids = list(request.session.get('compare_product_ids', []))
        if pk in compare_ids:
            compare_ids.remove(pk)
            in_compare = False
            msg = f'Removed {product.name} from comparison.'
        else:
            if len(compare_ids) >= 4:
                return Response(
                    {'detail': 'You can compare up to 4 products at a time.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            compare_ids.append(pk)
            in_compare = True
            msg = f'Added {product.name} to comparison.'
        request.session['compare_product_ids'] = compare_ids
        request.session.modified = True
        return Response({
            'in_compare': in_compare,
            'compare_count': len(compare_ids),
            'message': msg,
        })


class CompareClearAPIView(APIView):
    def post(self, request):
        request.session['compare_product_ids'] = []
        request.session.modified = True
        return Response({'compare_count': 0, 'message': 'Comparison cleared.'})
