from decimal import Decimal
from django.contrib.auth import get_user_model
from django.db.models import F, Q, Sum
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import APIView

from management.models import AuditLog, StockMovement
from management.permissions import is_inventory_manager, is_owner
from management.services import (
    audit_service,
    category_service,
    inventory_service,
    product_service,
    user_service,
)
from store.api_views import serialize_category, serialize_product
from store.models import Brand, Category, Inventory, Order, Product


def _require_portal_access(request):
    if not request.user.is_authenticated:
        return Response({'detail': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)
    if not (is_owner(request.user) or is_inventory_manager(request.user)):
        return Response({'detail': 'Portal access denied.'}, status=status.HTTP_403_FORBIDDEN)
    return None


def _require_owner(request):
    if not request.user.is_authenticated:
        return Response({'detail': 'Authentication required.'}, status=status.HTTP_401_UNAUTHORIZED)
    if not is_owner(request.user):
        return Response({'detail': 'Owner privileges required.'}, status=status.HTTP_403_FORBIDDEN)
    return None


class ManagementDashboardAPIView(APIView):
    def get(self, request):
        err = _require_portal_access(request)
        if err:
            return err

        total_products = Product.objects.count()
        published_products = Product.objects.filter(status='published', is_active=True).count()
        draft_products = Product.objects.filter(status='draft').count()
        total_categories = Category.objects.count()
        low_stock_items = Inventory.objects.filter(
            product__is_active=True, quantity__gt=0, quantity__lte=F('low_stock_threshold')
        ).select_related('product', 'product__category')[:10]
        out_of_stock_count = Inventory.objects.filter(product__is_active=True, quantity__lte=0).count()
        total_orders = Order.objects.filter(complete=True).count()
        revenue_agg = Order.objects.filter(complete=True).aggregate(total=Sum('total_amount'))
        total_revenue = float(revenue_agg['total'] or 0)

        recent_movements = StockMovement.objects.select_related('product', 'performed_by').order_by('-created_at')[:8]
        recent_orders = Order.objects.filter(complete=True).order_by('-date_ordered')[:6]

        return Response({
            'kpis': {
                'total_products': total_products,
                'published_products': published_products,
                'draft_products': draft_products,
                'total_categories': total_categories,
                'low_stock_count': low_stock_items.count(),
                'out_of_stock_count': out_of_stock_count,
                'total_orders': total_orders,
                'total_revenue': total_revenue,
            },
            'low_stock_alerts': [
                {
                    'product_id': inv.product.id,
                    'name': inv.product.name,
                    'sku': inv.product.sku,
                    'category': inv.product.category.name if inv.product.category else '',
                    'quantity': inv.quantity,
                    'threshold': inv.low_stock_threshold,
                }
                for inv in low_stock_items
            ],
            'recent_movements': [
                {
                    'id': m.id,
                    'product_name': m.product.name,
                    'movement_type': m.movement_type,
                    'quantity_delta': m.quantity_delta,
                    'quantity_after': m.quantity_after,
                    'reason': m.reason,
                    'performed_by': m.performed_by.username if m.performed_by else 'system',
                    'created_at': m.created_at.isoformat(),
                }
                for m in recent_movements
            ],
            'recent_orders': [
                {
                    'order_number': o.order_number,
                    'status': o.status,
                    'total_amount': float(o.total_amount),
                    'payment_method': o.payment_method,
                    'date_ordered': o.date_ordered.isoformat() if o.date_ordered else None,
                }
                for o in recent_orders
            ],
        })


class ManagementProductsAPIView(APIView):
    def get(self, request):
        err = _require_portal_access(request)
        if err:
            return err

        qs = Product.objects.select_related('category', 'brand', 'inventory').order_by('-updated_at', '-id')
        q = (request.GET.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(name__icontains=q) | Q(sku__icontains=q) | Q(brand__name__icontains=q))
        status_filter = (request.GET.get('status') or '').strip()
        if status_filter:
            qs = qs.filter(status=status_filter)
        cat_id = request.GET.get('category')
        if cat_id:
            qs = qs.filter(category_id=cat_id)

        categories = Category.objects.order_by('display_order', 'name')
        brands = Brand.objects.order_by('name')

        return Response({
            'products': [serialize_product(p) for p in qs[:100]],
            'categories': [serialize_category(c) for c in categories],
            'brands': [{'id': b.id, 'name': b.name, 'slug': b.slug} for b in brands],
        })

    def post(self, request):
        err = _require_portal_access(request)
        if err:
            return err
        data = request.data or {}
        name = (data.get('name') or '').strip()
        if not name:
            return Response({'detail': 'Product name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        category = get_object_or_404(Category, id=data.get('category_id'))
        brand = Brand.objects.filter(id=data.get('brand_id')).first() if data.get('brand_id') else None
        try:
            price = Decimal(str(data.get('price', 0)))
        except Exception:
            return Response({'detail': 'Invalid price.'}, status=status.HTTP_400_BAD_REQUEST)

        prod = Product.objects.create(
            name=name,
            category=category,
            brand=brand,
            price=price,
            short_description=(data.get('short_description') or '').strip(),
            description=(data.get('description') or '').strip(),
            status=data.get('status', 'draft'),
            created_by=request.user,
            updated_by=request.user,
        )
        qty = int(data.get('stock_quantity') or 0)
        Inventory.objects.update_or_create(product=prod, defaults={'quantity': max(0, qty)})
        audit_service.log_action(
            actor=request.user,
            action='product.created',
            target_type='Product',
            target_id=str(prod.id),
            summary=f'Created product {prod.name} via portal API',
        )
        return Response({'product': serialize_product(prod)}, status=status.HTTP_201_CREATED)


class ManagementProductStatusAPIView(APIView):
    def post(self, request, product_id):
        err = _require_portal_access(request)
        if err:
            return err
        prod = get_object_or_404(Product, id=product_id)
        new_status = (request.data or {}).get('status')
        if new_status not in ('published', 'draft', 'archived'):
            return Response({'detail': 'Invalid status.'}, status=status.HTTP_400_BAD_REQUEST)
        prod.status = new_status
        prod.updated_by = request.user
        prod.save()
        return Response({'product': serialize_product(prod)})


class ManagementCategoriesAPIView(APIView):
    def get(self, request):
        err = _require_portal_access(request)
        if err:
            return err
        cats = Category.objects.order_by('display_order', 'name')
        return Response({'categories': [serialize_category(c) for c in cats]})

    def post(self, request):
        err = _require_portal_access(request)
        if err:
            return err
        data = request.data or {}
        cat = Category(
            name=(data.get('name') or '').strip(),
            slug=(data.get('slug') or '').strip(),
            component_slot=data.get('component_slot', 'other'),
            description=(data.get('description') or '').strip(),
            is_pc_component=bool(data.get('is_pc_component', False)),
            show_in_nav=bool(data.get('show_in_nav', True)),
            is_active=bool(data.get('is_active', True)),
        )
        try:
            cat.full_clean()
            cat.save()
        except Exception as exc:
            return Response({'detail': str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'category': serialize_category(cat)}, status=status.HTTP_201_CREATED)


class ManagementCategoryToggleAPIView(APIView):
    def post(self, request, category_id):
        err = _require_portal_access(request)
        if err:
            return err
        cat = get_object_or_404(Category, id=category_id)
        cat.is_active = not cat.is_active
        cat.save(update_fields=['is_active'])
        return Response({'category': serialize_category(cat)})


class ManagementInventoryAPIView(APIView):
    def get(self, request):
        err = _require_portal_access(request)
        if err:
            return err
        qs = Inventory.objects.select_related('product', 'product__category', 'product__brand').order_by('quantity', 'product__name')
        q = (request.GET.get('q') or '').strip()
        if q:
            qs = qs.filter(Q(product__name__icontains=q) | Q(product__sku__icontains=q))
        return Response({
            'inventory': [
                {
                    'product_id': inv.product.id,
                    'name': inv.product.name,
                    'sku': inv.product.sku,
                    'category': inv.product.category.name if inv.product.category else '',
                    'brand': inv.product.brand.name if inv.product.brand else '',
                    'price': float(inv.product.price),
                    'quantity': inv.quantity,
                    'reserved_quantity': inv.reserved_quantity,
                    'available_quantity': inv.available_quantity,
                    'low_stock_threshold': inv.low_stock_threshold,
                    'availability_status': inv.product.availability_status,
                }
                for inv in qs[:120]
            ]
        })


class ManagementInventoryAdjustAPIView(APIView):
    def post(self, request, product_id):
        err = _require_portal_access(request)
        if err:
            return err
        prod = get_object_or_404(Product, id=product_id)
        data = request.data or {}
        try:
            delta = int(data.get('delta', 0))
        except Exception:
            return Response({'detail': 'Invalid delta.'}, status=status.HTTP_400_BAD_REQUEST)
        reason = (data.get('reason') or 'Manual portal adjustment').strip()
        movement = inventory_service.adjust_stock(
            product=prod,
            delta=delta,
            reason=reason,
            actor=request.user,
            movement_type=data.get('movement_type', 'adjustment'),
        )
        return Response({
            'product_id': prod.id,
            'quantity_after': movement.quantity_after,
            'message': f'Updated stock for {prod.name} to {movement.quantity_after}.',
        })


class ManagementStockHistoryAPIView(APIView):
    def get(self, request):
        err = _require_portal_access(request)
        if err:
            return err
        movements = StockMovement.objects.select_related('product', 'performed_by').order_by('-created_at')[:80]
        return Response({
            'movements': [
                {
                    'id': m.id,
                    'product_id': m.product_id,
                    'product_name': m.product.name,
                    'movement_type': m.movement_type,
                    'quantity_delta': m.quantity_delta,
                    'quantity_after': m.quantity_after,
                    'reason': m.reason,
                    'performed_by': m.performed_by.username if m.performed_by else 'system',
                    'created_at': m.created_at.isoformat(),
                }
                for m in movements
            ]
        })


class ManagementUsersAPIView(APIView):
    def get(self, request):
        err = _require_owner(request)
        if err:
            return err
        User = get_user_model()
        users = User.objects.order_by('-is_superuser', '-is_staff', 'username')
        return Response({
            'users': [
                {
                    'id': u.id,
                    'username': u.username,
                    'email': u.email,
                    'is_active': u.is_active,
                    'is_superuser': u.is_superuser,
                    'is_staff': u.is_staff,
                    'role': 'Owner' if u.is_superuser else ('Inventory Manager' if is_inventory_manager(u) else 'Customer'),
                    'last_login': u.last_login.isoformat() if u.last_login else None,
                }
                for u in users
            ]
        })


class ManagementAuditLogAPIView(APIView):
    def get(self, request):
        err = _require_owner(request)
        if err:
            return err
        logs = AuditLog.objects.select_related('actor').order_by('-created_at')[:100]
        return Response({
            'logs': [
                {
                    'id': l.id,
                    'actor': l.actor.username if l.actor else 'system',
                    'action': l.action,
                    'target_type': l.target_type,
                    'target_id': l.target_id,
                    'summary': l.summary,
                    'created_at': l.created_at.isoformat(),
                }
                for l in logs
            ]
        })
