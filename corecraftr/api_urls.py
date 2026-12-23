from django.urls import path
from ai_engine import api_views as agent_api
from management import api_views as mgmt_api
from pc_builder import api_views as builder_api
from store import api_views as store_api

urlpatterns = [
    # Auth & Account
    path('auth/csrf/', store_api.CsrfTokenAPIView.as_view(), name='api_csrf'),
    path('auth/me/', store_api.AuthMeAPIView.as_view(), name='api_auth_me'),
    path('auth/login/', store_api.AuthLoginAPIView.as_view(), name='api_auth_login'),
    path('auth/register/', store_api.AuthRegisterAPIView.as_view(), name='api_auth_register'),
    path('auth/logout/', store_api.AuthLogoutAPIView.as_view(), name='api_auth_logout'),
    path('account/profile/', store_api.ProfileAPIView.as_view(), name='api_profile'),
    path('account/orders/', store_api.OrderHistoryAPIView.as_view(), name='api_orders'),
    path('orders/<str:order_number>/', store_api.OrderDetailAPIView.as_view(), name='api_order_detail'),

    # Storefront & Catalogue
    path('store/home/', store_api.StoreHomeAPIView.as_view(), name='api_store_home'),
    path('store/products/', store_api.ProductListAPIView.as_view(), name='api_store_products'),
    path('store/products/<int:pk>/', store_api.ProductDetailAPIView.as_view(), name='api_store_product_detail'),
    path('store/categories/', store_api.CategoryListAPIView.as_view(), name='api_store_categories'),

    # Cart, Checkout, Wishlist, Compare
    path('cart/', store_api.CartDetailAPIView.as_view(), name='api_cart'),
    path('cart/update/', store_api.CartUpdateAPIView.as_view(), name='api_cart_update'),
    path('cart/swap/', store_api.CartSwapAPIView.as_view(), name='api_cart_swap'),
    path('checkout/', store_api.CheckoutAPIView.as_view(), name='api_checkout'),
    path('wishlist/', store_api.WishlistAPIView.as_view(), name='api_wishlist'),
    path('wishlist/toggle/<int:pk>/', store_api.WishlistToggleAPIView.as_view(), name='api_wishlist_toggle'),
    path('compare/', store_api.CompareDetailAPIView.as_view(), name='api_compare'),
    path('compare/toggle/<int:pk>/', store_api.CompareToggleAPIView.as_view(), name='api_compare_toggle'),
    path('compare/clear/', store_api.CompareClearAPIView.as_view(), name='api_compare_clear'),

    # PC Builder
    path('builder/workspace/', builder_api.WorkspaceAPIView.as_view(), name='api_builder_workspace'),
    path('builder/switch-mode/', builder_api.SwitchModeAPIView.as_view(), name='api_builder_switch_mode'),
    path('builder/set-component/', builder_api.SetComponentAPIView.as_view(), name='api_builder_set_component'),
    path('builder/remove-component/', builder_api.RemoveComponentAPIView.as_view(), name='api_builder_remove_component'),
    path('builder/clear/', builder_api.ClearBuildAPIView.as_view(), name='api_builder_clear'),
    path('builder/recommend/', builder_api.RecommendAndApplyAPIView.as_view(), name='api_builder_recommend_apply'),
    path('builder/slot-products/<str:slot>/', builder_api.SlotProductsAPIView.as_view(), name='api_builder_slot_products'),
    path('builder/alternatives/<str:slot>/', builder_api.SlotAlternativesAPIView.as_view(), name='api_builder_slot_alternatives'),
    path('builder/save/', builder_api.SaveBuildAPIView.as_view(), name='api_builder_save'),
    path('builder/saved/', builder_api.SavedBuildsListAPIView.as_view(), name='api_builder_saved'),
    path('builder/load/<uuid:build_uuid>/', builder_api.LoadSavedBuildAPIView.as_view(), name='api_builder_load'),
    path('builder/delete/<uuid:build_uuid>/', builder_api.DeleteSavedBuildAPIView.as_view(), name='api_builder_delete'),
    path('builder/add-to-cart/', builder_api.AddBuildToCartAPIView.as_view(), name='api_builder_add_to_cart'),

    # Local Requirement-Gathering Agent
    path('agent/session/', agent_api.AgentSessionCreateAPIView.as_view(), name='api_agent_create'),
    path('agent/session/<uuid:session_id>/', agent_api.AgentSessionDetailAPIView.as_view(), name='api_agent_detail'),
    path('agent/session/<uuid:session_id>/message/', agent_api.AgentSessionMessageAPIView.as_view(), name='api_agent_message'),

    # Management Portal
    path('management/dashboard/', mgmt_api.ManagementDashboardAPIView.as_view(), name='api_mgmt_dashboard'),
    path('management/products/', mgmt_api.ManagementProductsAPIView.as_view(), name='api_mgmt_products'),
    path('management/products/<int:product_id>/status/', mgmt_api.ManagementProductStatusAPIView.as_view(), name='api_mgmt_product_status'),
    path('management/categories/', mgmt_api.ManagementCategoriesAPIView.as_view(), name='api_mgmt_categories'),
    path('management/categories/<int:category_id>/toggle/', mgmt_api.ManagementCategoryToggleAPIView.as_view(), name='api_mgmt_category_toggle'),
    path('management/inventory/', mgmt_api.ManagementInventoryAPIView.as_view(), name='api_mgmt_inventory'),
    path('management/inventory/<int:product_id>/adjust/', mgmt_api.ManagementInventoryAdjustAPIView.as_view(), name='api_mgmt_inventory_adjust'),
    path('management/inventory/history/', mgmt_api.ManagementStockHistoryAPIView.as_view(), name='api_mgmt_stock_history'),
    path('management/users/', mgmt_api.ManagementUsersAPIView.as_view(), name='api_mgmt_users'),
    path('management/audit/', mgmt_api.ManagementAuditLogAPIView.as_view(), name='api_mgmt_audit'),
]
