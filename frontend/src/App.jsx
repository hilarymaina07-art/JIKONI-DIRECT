import { useEffect, useMemo, useState } from 'react'
import { BrowserRouter, Link, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { Bike, ChefHat, Clock3, MapPin, Minus, Plus, Search, ShoppingBag, Trash2, X } from 'lucide-react'
import './App.css'

const API = 'http://127.0.0.1:8000/api'

const fallbackMenu = [
  { id: 1, name: 'Nyama Choma Bowl', description: 'Chargrilled beef, kachumbari, ugali and house sauce', category: 'Popular', price: '850', popular: true, image: 'https://images.unsplash.com/photo-1544025162-d76694265947?auto=format&fit=crop&w=900&q=85' },
  { id: 2, name: 'Chicken Pilau', description: 'Fragrant coastal rice, tender chicken and pilau spices', category: 'Rice', price: '650', popular: true, image: 'https://images.unsplash.com/photo-1516714435131-44d6b64dc6a2?auto=format&fit=crop&w=900&q=85' },
  { id: 3, name: 'Classic Beef Burger', description: 'Grilled beef patty, cheddar, onion and Jikoni sauce', category: 'Burgers', price: '720', popular: false, image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=85' },
  { id: 4, name: 'Swahili Fish Feast', description: 'Pan-seared fish, coconut rice and zingy lime slaw', category: 'Seafood', price: '980', popular: true, image: 'https://images.unsplash.com/photo-1519708227418-c8fd9a32b7a2?auto=format&fit=crop&w=900&q=85' },
  { id: 5, name: 'Mushroom Pasta', description: 'Creamy mushroom pasta finished with parmesan', category: 'Pasta', price: '760', popular: false, image: 'https://images.unsplash.com/photo-1473093295043-cdd812d0e601?auto=format&fit=crop&w=900&q=85' },
  { id: 6, name: 'Tropical Fruit Bowl', description: 'Fresh mango, pineapple, banana and coconut flakes', category: 'Dessert', price: '390', popular: false, image: 'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=85' },
]

function money(value) {
  return `KES ${Number(value).toLocaleString()}`
}

function Header({ cartCount, onCart }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('jikoni-user') || 'null'))
  useEffect(() => {
    const refresh = () => setUser(JSON.parse(localStorage.getItem('jikoni-user') || 'null'))
    window.addEventListener('storage', refresh)
    window.addEventListener('jikoni-auth', refresh)
    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('jikoni-auth', refresh)
    }
  }, [])
  const logout = async () => {
    const token = localStorage.getItem('jikoni-token')
    if (token) await fetch(`${API}/auth/logout/`, { method: 'POST', headers: { Authorization: `Token ${token}` } }).catch(() => {})
    localStorage.removeItem('jikoni-token')
    localStorage.removeItem('jikoni-user')
    window.dispatchEvent(new Event('jikoni-auth'))
  }
  return (
    <header className="topbar">
      <Link className="brand" to="/">
        <span className="brand-mark"><ChefHat size={21} /></span>
        <span>JIKONI <b>DIRECT</b></span>
      </Link>
      <nav>
        <Link to="/">Menu</Link>
        {user?.is_staff && <Link to="/kitchen">Kitchen</Link>}
      </nav>
      {user ? <button className="account-button" onClick={logout} title="Log out">{user.name.split(' ')[0]} · Logout</button>
        : <Link className="account-button" to="/login">Login</Link>}
      <button className="cart-button" onClick={onCart} aria-label="Open cart">
        <ShoppingBag size={20} /><span>Cart</span>
        {cartCount > 0 && <b>{cartCount}</b>}
      </button>
    </header>
  )
}

function Storefront() {
  const [menu, setMenu] = useState(fallbackMenu)
  const [category, setCategory] = useState('All')
  const [search, setSearch] = useState('')
  const [cart, setCart] = useState(() => JSON.parse(localStorage.getItem('jikoni-cart') || '[]'))
  const [cartOpen, setCartOpen] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    fetch(`${API}/menu/`).then(r => r.ok ? r.json() : Promise.reject()).then(setMenu).catch(() => {})
  }, [])
  useEffect(() => localStorage.setItem('jikoni-cart', JSON.stringify(cart)), [cart])

  const categories = ['All', ...new Set(menu.map(i => i.category))]
  const visible = menu.filter(i =>
    (category === 'All' || i.category === category) &&
    i.name.toLowerCase().includes(search.toLowerCase())
  )
  const cartCount = cart.reduce((sum, i) => sum + i.quantity, 0)
  const subtotal = cart.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0)

  const add = item => {
    setCart(current => {
      const found = current.find(i => i.id === item.id)
      return found
        ? current.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i)
        : [...current, { ...item, quantity: 1 }]
    })
  }
  const changeQty = (id, delta) => setCart(current => current
    .map(i => i.id === id ? { ...i, quantity: i.quantity + delta } : i)
    .filter(i => i.quantity > 0))

  const checkout = async (details) => {
    const payload = { ...details, items: cart.map(i => ({ id: i.id, quantity: i.quantity })) }
    const response = await fetch(`${API}/orders/create/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    if (!response.ok) {
      const error = await response.json().catch(() => ({}))
      throw new Error(error.detail || 'Could not place your order')
    }
    const order = await response.json()
    const paymentResponse = await fetch(`${API}/orders/${order.reference}/pay/`, { method: 'POST' })
    if (!paymentResponse.ok) {
      const error = await paymentResponse.json().catch(() => ({}))
      throw new Error(error.detail || 'Order was created, but payment could not be started.')
    }
    if ('BroadcastChannel' in window) {
      const channel = new BroadcastChannel('jikoni-orders')
      channel.postMessage({ type: 'order-created', reference: order.reference })
      channel.close()
    }
    setCart([])
    setCartOpen(false)
    navigate(`/track/${order.reference}`)
  }

  return (
    <>
      <Header cartCount={cartCount} onCart={() => setCartOpen(true)} />
      <main>
        <section className="hero">
          <div className="hero-copy">
            <span className="eyebrow">FROM OUR KITCHEN TO YOUR DOOR</span>
            <h1>Good food.<br /><em>Directly.</em></h1>
            <p>Fresh Kenyan favourites, made to order and delivered hot.</p>
            <a href="#menu" className="hero-action">Explore menu <span>→</span></a>
          </div>
          <div className="hero-image">
            <img src="https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1100&q=90" alt="Fresh Jikoni meal" />
            <div className="delivery-badge"><Bike size={22} /><div><b>25–35 min</b><span>Average delivery</span></div></div>
          </div>
        </section>
        <section className="menu-section" id="menu">
          <div className="menu-heading">
            <div><span className="eyebrow">WHAT'S COOKING</span><h2>Our menu</h2></div>
            <label className="search"><Search size={18} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search dishes" /></label>
          </div>
          <div className="categories">
            {categories.map(cat => <button key={cat} className={category === cat ? 'active' : ''} onClick={() => setCategory(cat)}>{cat}</button>)}
          </div>
          <div className="menu-grid">
            {visible.map(item => (
              <article className="food-card" key={item.id}>
                <div className="food-image">
                  <img src={item.image} alt={item.name} />
                  {item.popular && <span>Popular</span>}
                </div>
                <div className="food-content">
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  <div className="food-footer"><strong>{money(item.price)}</strong><button onClick={() => add(item)}><Plus size={18} /></button></div>
                </div>
              </article>
            ))}
          </div>
        </section>
      </main>
      {cartOpen && <CartDrawer cart={cart} subtotal={subtotal} changeQty={changeQty} close={() => setCartOpen(false)} checkout={checkout} />}
    </>
  )
}

function CartDrawer({ cart, subtotal, changeQty, close, checkout }) {
  const [details, setDetails] = useState({ customer_name: '', phone: '', location: '', notes: '', payment_method: 'mpesa' })
  const [checking, setChecking] = useState(false)
  const [error, setError] = useState('')
  const submit = async e => {
    e.preventDefault()
    setError('')
    if (!details.customer_name || !details.phone || !details.location) {
      setError('Please complete your name, phone and delivery location.')
      return
    }
    setChecking(true)
    try { await checkout(details) } catch (err) { setError(err.message); setChecking(false) }
  }
  return (
    <div className="overlay" onMouseDown={close}>
      <aside className="cart-drawer" onMouseDown={e => e.stopPropagation()}>
        <div className="drawer-head"><div><span>Your order</span><h2>{cart.length ? `${cart.length} item${cart.length > 1 ? 's' : ''}` : 'Cart empty'}</h2></div><button onClick={close}><X /></button></div>
        <div className="cart-items">
          {cart.map(item => (
            <div className="cart-item" key={item.id}>
              <img src={item.image} alt="" />
              <div className="cart-item-info"><b>{item.name}</b><span>{money(item.price)}</span></div>
              <div className="quantity"><button onClick={() => changeQty(item.id, -1)}>{item.quantity === 1 ? <Trash2 size={14} /> : <Minus size={14} />}</button><b>{item.quantity}</b><button onClick={() => changeQty(item.id, 1)}><Plus size={14} /></button></div>
            </div>
          ))}
        </div>
        {cart.length > 0 && (
          <form onSubmit={submit} className="checkout">
            <label>Delivery details</label>
            <input required value={details.customer_name} onChange={e => setDetails({ ...details, customer_name: e.target.value })} placeholder="Full name" />
            <input required value={details.phone} onChange={e => setDetails({ ...details, phone: e.target.value })} placeholder="M-Pesa phone number" />
            <input required value={details.location} onChange={e => setDetails({ ...details, location: e.target.value })} placeholder="Delivery location / estate" />
            <textarea value={details.notes} onChange={e => setDetails({ ...details, notes: e.target.value })} placeholder="Delivery notes (optional)" />
            {error && <p className="error">{error}</p>}
            <div className="totals"><span>Subtotal</span><b>{money(subtotal)}</b></div>
            <div className="totals"><span>Delivery</span><b>{money(150)}</b></div>
            <div className="totals grand"><span>Total</span><b>{money(subtotal + 150)}</b></div>
            <button className="pay-button" disabled={checking}>{checking ? 'Placing order…' : 'Place order & pay'}</button>
          </form>
        )}
      </aside>
    </div>
  )
}

function Kitchen() {
  const [checking, setChecking] = useState(true)
  const [staff, setStaff] = useState(false)
  const [orders, setOrders] = useState([])
  const token = localStorage.getItem('jikoni-token')
  const authHeaders = { Authorization: `Token ${token}`, 'Content-Type': 'application/json' }
  const load = () => fetch(`${API}/orders/`, { headers: authHeaders })
    .then(r => r.ok ? r.json() : Promise.reject())
    .then(setOrders)
    .catch(() => setOrders([]))
  useEffect(() => {
    if (!token) { setChecking(false); setStaff(false); return }
    fetch(`${API}/auth/me/`, { headers: { Authorization: `Token ${token}` } })
      .then(r => r.ok ? r.json() : Promise.reject())
      .then(user => {
        setStaff(Boolean(user.is_staff))
        if (user.is_staff) {
          localStorage.setItem('jikoni-user', JSON.stringify(user))
          window.dispatchEvent(new Event('jikoni-auth'))
          load()
        }
      })
      .catch(() => setStaff(false))
      .finally(() => setChecking(false))
  }, [])
  useEffect(() => {
    if (!staff) return
    let channel = null
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel('jikoni-orders')
      channel.onmessage = event => {
        if (event.data?.type === 'order-created') load()
      }
    }
    const timer = setInterval(load, 2000)
    return () => {
      clearInterval(timer)
      channel?.close()
    }
  }, [staff])
  const setStatus = async (reference, status) => {
    await fetch(`${API}/orders/${reference}/status/`, { method: 'PATCH', headers: authHeaders, body: JSON.stringify({ status }) })
    load()
  }
  if (checking) return <div className="loading">Checking staff access…</div>
  if (!staff) return <Navigate to="/login" replace />
  return (
    <>
      <Header cartCount={0} onCart={() => {}} />
      <main className="board">
        <div className="board-head"><div><span className="eyebrow">KITCHEN LIVE</span><h1>Order board</h1></div><div className="live"><i /> Live updates</div></div>
        <div className="board-grid">
          {orders.map(order => (
            <article className={`order-ticket ${order.status}`} key={order.id}>
              <div className="ticket-head"><div><span>{order.reference}</span><h3>{order.customer_name}</h3></div><b className="status">{order.status.replace('_', ' ')}</b></div>
              <div className="ticket-location"><MapPin size={16} /> {order.location}</div>
              <div className="ticket-items">{order.items.map((item, i) => <div key={i}><b>{item.quantity}×</b><span>{item.name}</span></div>)}</div>
              {order.notes && <p className="ticket-note">“{order.notes}”</p>}
              <div className="ticket-actions">
                {order.status === 'received' && <button onClick={() => setStatus(order.reference, 'cooking')}>Start cooking</button>}
                {order.status === 'cooking' && <button onClick={() => setStatus(order.reference, 'ready')}>Mark ready</button>}
                {order.status === 'ready' && <button onClick={() => setStatus(order.reference, 'on_way')}>Send with rider</button>}
                {order.status === 'on_way' && <button onClick={() => setStatus(order.reference, 'delivered')}>Mark delivered</button>}
                {order.status === 'delivered' && <button onClick={() => setStatus(order.reference, 'picked_up')}>Mark picked up</button>}
                {order.status === 'picked_up' && <b className="complete">Completed</b>}
              </div>
            </article>
          ))}
          {!orders.length && <div className="empty-board"><ChefHat size={40} /><h3>No orders yet</h3><p>New orders will appear here automatically.</p></div>}
        </div>
      </main>
    </>
  )
}

function Tracking() {
  const { reference } = useParams()
  const [order, setOrder] = useState(null)
  const [notFound, setNotFound] = useState(false)
  useEffect(() => {
    if (!reference) return
    const load = () => fetch(`${API}/orders/${reference}/`)
      .then(r => r.ok ? r.json() : Promise.reject(new Error('not-found')))
      .then(value => { setOrder(value); setNotFound(false) })
      .catch(() => setNotFound(true))
    load(); const timer = setInterval(load, 4000); return () => clearInterval(timer)
  }, [reference])
  const stages = [
    ['received', 'Order received'],
    ['cooking', 'Cooking'],
    ['ready', 'Ready for pickup'],
    ['on_way', 'On the way'],
    ['delivered', 'Delivered'],
    ['picked_up', 'Picked up'],
  ]
  if (notFound) return (
    <>
      <Header cartCount={0} onCart={() => {}} />
      <main className="tracking-page">
        <section className="tracking-card tracking-empty">
          <h1>Order not found</h1>
          <p>Check the order reference and try again.</p>
          <Link className="hero-action" to="/">Return to menu</Link>
        </section>
      </main>
    </>
  )
  if (!order) return <div className="loading">Loading order…</div>
  const foundIndex = stages.findIndex(s => s[0] === order.status)
  const active = foundIndex >= 0 ? foundIndex : 0
  return (
    <>
      <Header cartCount={0} onCart={() => {}} />
      <main className="tracking-page">
        <section className="tracking-card">
          <div className="tracking-head"><div><span>Order {order.reference}</span><h1>{order.status === 'delivered' || order.status === 'picked_up' ? 'Enjoy your meal!' : 'We’re preparing your meal'}</h1></div><div className="receipt"><Clock3 size={18} /><span>25–35 min</span></div></div>
          <div className="progress">
            {stages.map(([key, label], index) => (
              <div className={index <= active ? 'step active' : 'step'} key={key}><i>{index <= active ? '✓' : index + 1}</i><span>{label}</span></div>
            ))}
          </div>
          <div className="tracking-details">
            <div><span>Delivery location</span><b><MapPin size={17} /> {order.location}</b></div>
            <div><span>Payment</span><b>{order.payment_status === 'paid' ? 'M-Pesa paid' : 'Pending'}</b></div>
            <div><span>Receipt</span><b>{order.mpesa_receipt || 'Processing'}</b></div>
          </div>
        </section>
      </main>
    </>
  )
}

function AuthPage() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const submit = async event => {
    event.preventDefault()
    setError('')
    setBusy(true)
    try {
      const response = await fetch(`${API}/auth/${mode}/`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.detail || 'Could not complete that request.')
      localStorage.setItem('jikoni-token', data.token)
      localStorage.setItem('jikoni-user', JSON.stringify(data.user))
      window.dispatchEvent(new Event('jikoni-auth'))
      navigate(data.user.is_staff ? '/kitchen' : '/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-page">
      <Link className="brand auth-brand" to="/">
        <span className="brand-mark"><ChefHat size={21} /></span>
        <span>JIKONI <b>DIRECT</b></span>
      </Link>
      <section className="auth-card">
        <span className="eyebrow">{mode === 'login' ? 'WELCOME BACK' : 'JOIN JIKONI'}</span>
        <h1>{mode === 'login' ? 'Sign in' : 'Create account'}</h1>
        <p>{mode === 'login' ? 'Staff and customers can sign in here.' : 'Create a customer account to keep ordering.'}</p>
        <form onSubmit={submit}>
          {mode === 'signup' && (
            <label>Full name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Your name" required /></label>
          )}
          <label>Email address<input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" required /></label>
          <label>Password<input type="password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} placeholder={mode === 'signup' ? 'At least 8 characters' : 'Your password'} required /></label>
          {error && <p className="auth-error">{error}</p>}
          <button className="auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
        </form>
        <button className="auth-switch" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError('') }}>
          {mode === 'login' ? 'New customer? Create an account' : 'Already have an account? Sign in'}
        </button>
      </section>
    </main>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Storefront />} />
        <Route path="/kitchen" element={<Kitchen />} />
        <Route path="/track/:reference" element={<Tracking />} />
        <Route path="/login" element={<AuthPage />} />
      </Routes>
    </BrowserRouter>
  )
}
