import os
import uuid
from decimal import Decimal
from django.db import transaction
from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework.authtoken.models import Token
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from .models import MenuItem, Order, OrderItem
from .serializers import MenuItemSerializer, OrderSerializer


@api_view(['GET'])
def menu(request):
    return Response(MenuItemSerializer(MenuItem.objects.filter(available=True), many=True).data)


@api_view(['GET'])
@permission_classes([IsAdminUser])
def orders(request):
    latest_first = Order.objects.prefetch_related('items').order_by('-created_at', '-id')
    return Response(OrderSerializer(latest_first, many=True).data)


@api_view(['GET'])
def order_detail(request, reference):
    try:
        order = Order.objects.prefetch_related('items').get(reference=reference)
    except Order.DoesNotExist:
        return Response({'detail': 'Order not found'}, status=404)
    return Response(OrderSerializer(order).data)


@api_view(['POST'])
@transaction.atomic
def create_order(request):
    data = request.data
    cart = data.get('items', [])
    if not cart:
        return Response({'detail': 'Your cart is empty'}, status=400)

    total = Decimal('0')
    validated = []
    for row in cart:
        try:
            item = MenuItem.objects.select_for_update().get(id=row['id'], available=True)
            quantity = max(1, int(row.get('quantity', 1)))
            total += item.price * quantity
            validated.append((item, quantity))
        except (MenuItem.DoesNotExist, KeyError, ValueError, TypeError):
            continue
    if not validated:
        return Response({'detail': 'No valid menu items found'}, status=400)

    order = Order.objects.create(
        customer_name=data.get('customer_name', 'Guest'),
        phone=data.get('phone', ''),
        location=data.get('location', ''),
        notes=data.get('notes', ''),
        payment_method=data.get('payment_method', 'mpesa'),
        total=total,
    )
    for item, quantity in validated:
        OrderItem.objects.create(order=order, menu_item=item, name=item.name,
                                 quantity=quantity, unit_price=item.price)
    return Response(OrderSerializer(order).data, status=201)


@api_view(['PATCH'])
@permission_classes([IsAdminUser])
def update_status(request, reference):
    try:
        order = Order.objects.get(reference=reference)
    except Order.DoesNotExist:
        return Response({'detail': 'Order not found'}, status=404)
    status_value = request.data.get('status')
    allowed = {choice[0] for choice in Order.STATUS_CHOICES}
    if status_value not in allowed:
        return Response({'detail': 'Invalid status'}, status=400)
    order.status = status_value
    order.save(update_fields=['status', 'updated_at'])
    return Response(OrderSerializer(order).data)


@api_view(['POST'])
def initiate_payment(request, reference):
    try:
        order = Order.objects.get(reference=reference)
    except Order.DoesNotExist:
        return Response({'detail': 'Order not found'}, status=404)

    if not os.getenv('DARAJA_CONSUMER_KEY'):
        order.payment_status = 'paid'
        order.mpesa_receipt = f"DEMO{uuid.uuid4().hex[:8].upper()}"
        order.save(update_fields=['payment_status', 'mpesa_receipt'])
        return Response({'demo': True, 'payment_status': 'paid',
                         'message': 'Demo payment completed'})

    return Response({'detail': 'Daraja credentials detected. Complete live STK Push setup.'}, status=501)


@api_view(['POST'])
def mpesa_callback(request):
    return Response({'ResultCode': 0, 'ResultDesc': 'Accepted'})
