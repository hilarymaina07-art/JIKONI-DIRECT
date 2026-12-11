from django.urls import path
from .views import menu, orders, create_order, order_detail, update_status, initiate_payment, mpesa_callback

urlpatterns = [
    path('menu/', menu),
    path('orders/', orders),
    path('orders/create/', create_order),
    path('orders/<str:reference>/', order_detail),
    path('orders/<str:reference>/status/', update_status),
    path('orders/<str:reference>/pay/', initiate_payment),
    path('payments/mpesa/callback/', mpesa_callback),
]
