# JIKONI DIRECT

A Django + React food delivery platform with a customer storefront, live kitchen order board, and rider/customer tracking page.

## Features

- Responsive restaurant menu and shopping cart
- Delivery checkout with customer and location details
- Demo M-Pesa payment flow (automatically marks demo orders paid)
- Daraja-ready M-Pesa environment configuration
- Live kitchen board with cooking and ready actions
- Delivery tracking for on-the-way, delivered and picked-up states
- Django admin for menu and order management
- SQLite development database with MySQL configuration via environment variables

## Run locally

### Backend

```powers
cd backend
python -m pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Seed menu data is included in the Django shell command below:

```powers
python manage.py shell -c "from orders.models import MenuItem; print(MenuItem.objects.count())"
```

### Frontend

```powers
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Daraja M-Pesa

Copy `backend/.env.example` to `backend/.env` and provide:

- `DARAJA_CONSUMER_KEY`
- `DARAJA_CONSUMER_SECRET`
- `DARAJA_SHORTCODE`
- `DARAJA_PASSKEY`
- `DARAJA_CALLBACK_URL`
- `DARAJA_ENV`

Without Daraja credentials, the app uses a demo payment receipt so it can be tested immediately.

## MySQL

Set `MYSQL_NAME`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_HOST`, and `MYSQL_PORT` in `backend/.env`. The Django settings will automatically switch from SQLite to MySQL.

## Staff accounts

Customer signup creates normal customer accounts only. To give an employee kitchen access, create a Django staff account:

```powers
cd backend
python manage.py createsuperuser
```

Sign in with that account through `/login`. Superusers and staff users can open `/kitchen` and update order statuses.
