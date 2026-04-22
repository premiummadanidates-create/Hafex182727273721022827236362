/* ============================================================
   HAFEX CUSTOMER WEBSITE — vanilla JS + Firebase
   COD only. Stock-aware. No emojis. Minimal premium UI.
   ============================================================ */

document.getElementById('yr').textContent = new Date().getFullYear();

firebase.initializeApp(window.FIREBASE_CONFIG);
const auth = firebase.auth();
const db = firebase.firestore();
const googleProvider = new firebase.auth.GoogleAuthProvider();

let CURRENT_USER = null;
let PRODUCTS = [];
let CATEGORIES = [];
let ACTIVE_CATEGORY = 'all';
let SEARCH_QUERY = '';
let CART = JSON.parse(localStorage.getItem('hafex_cart') || '[]');
let WISH = JSON.parse(localStorage.getItem('hafex_wish') || '[]');

const $ = id => document.getElementById(id);
const fmt = n => '\u20B9' + Number(n||0).toLocaleString('en-IN');
const stockOf = p => (p.stock===undefined||p.stock===null) ? 999 : Number(p.stock);
const isOOS = p => stockOf(p) <= 0;
const esc = s => String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');

const saveCart = () => { localStorage.setItem('hafex_cart', JSON.stringify(CART)); refreshCounts(); };
const saveWish = () => { localStorage.setItem('hafex_wish', JSON.stringify(WISH)); refreshCounts(); };
function toast(msg){ const t=$('toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2000); }
function refreshCounts(){ $('cartCount').textContent = CART.reduce((s,i)=>s+i.qty,0); }

/* ---------- Auth ---------- */
auth.onAuthStateChanged(user=>{ CURRENT_USER = user; });

function login(){ auth.signInWithPopup(googleProvider).then(()=>toast('Welcome to HAFEX')).catch(err=>toast(err.message)); }
function logout(){ auth.signOut().then(()=>{ toast('Signed out'); closeModal(); }); }

/* ---------- Categories ---------- */
async function loadCategories(){
  CATEGORIES = [];
  try{ const snap = await db.collection('categories').orderBy('name').get(); snap.forEach(d=>CATEGORIES.push({id:d.id,...d.data()})); }
  catch(e){console.warn(e)}
  renderCategories();
}
function renderCategories(){
  let html = '<button class="cat-chip '+(ACTIVE_CATEGORY==='all'?'active':'')+'" onclick="setCategory(\'all\')">All Categories</button>';
  CATEGORIES.forEach(c=>{ html += '<button class="cat-chip '+(ACTIVE_CATEGORY===c.id?'active':'')+'" onclick="setCategory(\''+c.id+'\')">'+esc(c.name)+'</button>'; });
  $('categoryBar').innerHTML = html;

  let menu = '';
  CATEGORIES.forEach(c=>{ menu += '<a class="menu-link" onclick="closeDrawers();setCategory(\''+c.id+'\');scrollToCatalog()">'+esc(c.name)+'</a>'; });
  $('menuCategories').innerHTML = menu;
}
function setCategory(id){ ACTIVE_CATEGORY = id; renderCategories(); renderCatalog(); }

/* ---------- Products ---------- */
async function loadProducts(){
  $('catalog').innerHTML = '<div class="loading"><div class="spinner"></div>Loading products...</div>';
  PRODUCTS = [];
  try{ const snap = await db.collection('products').get(); snap.forEach(d=>PRODUCTS.push({id:d.id,...d.data()})); }
  catch(e){console.warn(e)}
  renderCatalog();
}
function renderCatalog(){
  const list = PRODUCTS.filter(p=>{
    if(ACTIVE_CATEGORY!=='all' && p.categoryId!==ACTIVE_CATEGORY) return false;
    if(SEARCH_QUERY && !((p.name||'').toLowerCase().includes(SEARCH_QUERY))) return false;
    return true;
  });
  const cat = ACTIVE_CATEGORY==='all' ? 'All Products' : ((CATEGORIES.find(c=>c.id===ACTIVE_CATEGORY)||{}).name || 'Products');
  $('catalogTitle').textContent = cat;
  $('catalogCount').textContent = list.length ? list.length+' items' : '';
  if(!list.length){
    $('catalog').innerHTML = '<div class="empty"><h3>No products available</h3><p>Please check back soon — fresh stock is on the way.</p></div>';
    return;
  }
  $('catalog').innerHTML = '<div class="grid">'+list.map(productCard).join('')+'</div>';
}
function productCard(p){
  const cat = (CATEGORIES.find(c=>c.id===p.categoryId)||{}).name||'';
  const stock = stockOf(p);
  const oos = isOOS(p);
  const low = !oos && stock <= 5;
  const hasMrp = p.mrp && p.mrp > p.price;
  const off = hasMrp ? Math.round((p.mrp - p.price) / p.mrp * 100) : 0;
  return '<div class="product-card '+(oos?'oos':'')+'">'+
    (oos?'<div class="stamp">Out of Stock</div>':'')+
    '<div class="thumb" onclick="openProduct(\''+p.id+'\')">'+
      (p.image ? '<img src="'+esc(p.image)+'" onerror="this.style.display=\'none\'"/>' : '<div style="color:#9ca3af">No image</div>')+
    '</div>'+
    '<div class="body" onclick="openProduct(\''+p.id+'\')">'+
      '<div class="cat">'+esc(cat)+'</div>'+
      '<div class="title">'+esc(p.name||'Untitled')+'</div>'+
      '<div class="price-row">'+
        '<div class="price">'+fmt(p.price)+
          (hasMrp?'<span class="mrp">'+fmt(p.mrp)+'</span><span class="off">'+off+'% OFF</span>':'')+
        '</div>'+
      '</div>'+
      (oos?'<div class="stock-mini" style="color:var(--danger);margin-top:2px">Sold Out</div>':low?'<div class="stock-mini low" style="margin-top:2px">Only '+stock+' left</div>':'')+
      (p.delivery>0?'<div class="delivery-mini">+ '+fmt(p.delivery)+' delivery</div>':'<div class="delivery-mini free">Free Delivery</div>')+
    '</div>'+
    '<div class="actions">'+
      '<button class="btn btn-primary" onclick="addToCart(\''+p.id+'\')" '+(oos?'disabled':'')+'>'+(oos?'Unavailable':'Add to Cart')+'</button>'+
      '<button class="btn btn-outline" onclick="toggleWish(\''+p.id+'\')" title="Wishlist">Save</button>'+
    '</div>'+
  '</div>';
}
function openProduct(id){
  const p = PRODUCTS.find(x=>x.id===id); if(!p) return;
  const cat = (CATEGORIES.find(c=>c.id===p.categoryId)||{}).name||'';
  const stock = stockOf(p);
  const oos = isOOS(p);
  const low = !oos && stock <= 5;
  const hasMrp = p.mrp && p.mrp > p.price;
  const off = hasMrp ? Math.round((p.mrp - p.price) / p.mrp * 100) : 0;
  const gallery = [p.image].concat(p.images||[]).filter(Boolean);
  const main = gallery[0] || '';
  $('modalTitle').textContent = p.name || 'Product';
  const thumbsHtml = gallery.length > 1
    ? '<div class="gallery-thumbs">' + gallery.map((u,i)=>'<div class="thumb-it '+(i===0?'active':'')+'" onclick="swapMain(this,\''+esc(u)+'\')"><img src="'+esc(u)+'"/></div>').join('') + '</div>'
    : '';
  $('modalBody').innerHTML =
    '<div class="pd">'+
      '<div>'+
        '<div class="img">'+(oos?'<div class="stamp" style="top:24px">Out of Stock</div>':'')+(main?'<img id="pdMainImg" src="'+esc(main)+'"/>':'')+'</div>'+
        thumbsHtml+
      '</div>'+
      '<div>'+
        '<div class="muted" style="text-transform:uppercase;letter-spacing:.6px;font-size:11px;font-weight:700">'+esc(cat)+'</div>'+
        '<h2>'+esc(p.name||'')+'</h2>'+
        '<div class="price">'+fmt(p.price)+
          (hasMrp?'<span class="mrp">'+fmt(p.mrp)+'</span><span class="off">'+off+'% OFF</span>':'')+
        '</div>'+
        '<div class="stock-info '+(oos?'out':low?'low':'in')+'" style="margin-top:14px">'+(oos?'Out of Stock':low?'Only '+stock+' left in stock':'In Stock')+'</div>'+
        '<div class="delivery-info">'+
          '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>'+
          (p.delivery>0?'<span><b>Delivery:</b> '+fmt(p.delivery)+' &nbsp;\u2022&nbsp; Estimated 3\u20137 working days</span>':'<span><b>Free Delivery</b> &nbsp;\u2022&nbsp; Estimated 3\u20137 working days</span>')+
        '</div>'+
        '<div class="desc">'+esc(p.description||'Premium quality product from HAFEX. Building trust, delivering value.')+'</div>'+
        '<div style="display:flex;gap:8px;flex-wrap:wrap">'+
          '<button class="btn btn-primary" onclick="addToCart(\''+p.id+'\');closeModal()" '+(oos?'disabled':'')+'>Add to Cart</button>'+
          '<button class="btn btn-gold" onclick="addToCart(\''+p.id+'\');closeModal();goCheckout()" '+(oos?'disabled':'')+'>Buy Now</button>'+
          '<button class="btn btn-outline" onclick="toggleWish(\''+p.id+'\')">Wishlist</button>'+
        '</div>'+
      '</div>'+
    '</div>';
  openModal();
}
function swapMain(el, url){
  const img = $('pdMainImg'); if(img) img.src = url;
  document.querySelectorAll('.gallery-thumbs .thumb-it').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
}

/* ---------- Cart ---------- */
function addToCart(id){
  const p = PRODUCTS.find(x=>x.id===id); if(!p) return;
  if(isOOS(p)){ toast('Out of stock'); return; }
  const stock = stockOf(p);
  const ex = CART.find(c=>c.id===id);
  const currentQty = ex?ex.qty:0;
  if(currentQty + 1 > stock){ toast('Only '+stock+' available'); return; }
  if(ex){ ex.qty += 1; } else CART.push({id,name:p.name,price:p.price,image:p.image||'',qty:1,delivery:Number(p.delivery||0)});
  saveCart(); toast('Added to cart');
}
let APPLIED_COUPON = null;
function changeQty(id,delta){
  const it = CART.find(c=>c.id===id); if(!it) return;
  const p = PRODUCTS.find(x=>x.id===id);
  const stock = p ? stockOf(p) : 999;
  if(delta>0 && it.qty+1 > stock){ toast('Only '+stock+' available'); return; }
  it.qty += delta;
  if(it.qty<=0) CART = CART.filter(c=>c.id!==id);
  saveCart(); renderCart();
}
function removeCart(id){ CART = CART.filter(c=>c.id!==id); saveCart(); renderCart(); }
function renderCart(){
  if(!CART.length){ $('cartBody').innerHTML = '<div class="empty"><h3>Your cart is empty</h3><p>Browse our collection and add your favorites.</p></div>'; $('cartTotal').textContent = fmt(0); return; }
  $('cartBody').innerHTML = CART.map(c=>
    '<div class="cart-row">'+
      (c.image?'<img src="'+esc(c.image)+'"/>':'<div style="width:70px;height:70px;border-radius:10px;background:#f3f4f8"></div>')+
      '<div class="info">'+
        '<div class="t">'+esc(c.name)+'</div>'+
        '<div class="p">'+fmt(c.price)+'</div>'+
        '<div class="row-between" style="margin-top:6px">'+
          '<div class="qty"><button onclick="changeQty(\''+c.id+'\',-1)">&minus;</button><span>'+c.qty+'</span><button onclick="changeQty(\''+c.id+'\',1)">+</button></div>'+
          '<button class="btn btn-danger" style="padding:6px 12px;font-size:12px" onclick="removeCart(\''+c.id+'\')">Remove</button>'+
        '</div>'+
      '</div>'+
    '</div>').join('');
  const total = CART.reduce((s,c)=>s+c.price*c.qty,0);
  $('cartTotal').textContent = fmt(total);
}
function openCart(){ renderCart(); $('cartDrawer').classList.add('open'); $('drawerMask').classList.add('open'); }
function openWishlist(){ renderWish(); $('wishDrawer').classList.add('open'); $('drawerMask').classList.add('open'); }
function openMenu(){ $('menuDrawer').classList.add('open'); $('drawerMask').classList.add('open'); }
function closeDrawers(){ document.querySelectorAll('.drawer').forEach(d=>d.classList.remove('open')); $('drawerMask').classList.remove('open'); }

/* ---------- Search ---------- */
function openSearch(){ $('searchRow').classList.add('open'); setTimeout(()=>$('searchInput').focus(),200); }
function closeSearch(){ $('searchRow').classList.remove('open'); }
function applySearch(){ SEARCH_QUERY = ($('searchInput').value||'').trim().toLowerCase(); renderCatalog(); scrollToCatalog(); closeSearch(); }
document.addEventListener('keyup',e=>{ if(e.key==='Enter' && document.activeElement && document.activeElement.id==='searchInput') applySearch(); });
function goHome(){ ACTIVE_CATEGORY='all'; SEARCH_QUERY=''; $('searchInput').value=''; renderCategories(); renderCatalog(); }
function scrollToCatalog(){ $('catalogSection').scrollIntoView({behavior:'smooth',block:'start'}); }

/* ---------- Wishlist ---------- */
function toggleWish(id){
  if(WISH.includes(id)){ WISH = WISH.filter(x=>x!==id); toast('Removed from wishlist'); }
  else { WISH.push(id); toast('Added to wishlist'); }
  saveWish();
}
function renderWish(){
  if(!WISH.length){ $('wishBody').innerHTML = '<div class="empty"><h3>Wishlist is empty</h3><p>Save your favorites for later.</p></div>'; return; }
  const items = WISH.map(id=>PRODUCTS.find(p=>p.id===id)).filter(Boolean);
  $('wishBody').innerHTML = items.map(p=>{
    const oos = isOOS(p);
    return '<div class="cart-row">'+
      (p.image?'<img src="'+esc(p.image)+'"/>':'<div style="width:70px;height:70px;border-radius:10px;background:#f3f4f8"></div>')+
      '<div class="info">'+
        '<div class="t">'+esc(p.name)+(oos?' <span class="tag tag-red" style="margin-left:6px">Sold Out</span>':'')+'</div>'+
        '<div class="p">'+fmt(p.price)+'</div>'+
        '<div class="row-between" style="margin-top:6px">'+
          '<button class="btn btn-primary" style="padding:6px 12px;font-size:12px" onclick="addToCart(\''+p.id+'\')" '+(oos?'disabled':'')+'>Move to Cart</button>'+
          '<button class="btn btn-danger" style="padding:6px 12px;font-size:12px" onclick="toggleWish(\''+p.id+'\');renderWish()">Remove</button>'+
        '</div>'+
      '</div>'+
    '</div>';
  }).join('');
}

/* ---------- Modal ---------- */
function openModal(){ $('modalMask').classList.add('open'); }
function closeModal(){ $('modalMask').classList.remove('open'); }

/* ---------- Account ---------- */
function openAccount(){
  if(!CURRENT_USER){
    $('modalTitle').textContent = 'Sign in';
    $('modalBody').innerHTML =
      '<div style="text-align:center;padding:20px 10px">'+
        '<p style="color:var(--muted);margin:0 0 18px">Sign in to track orders, save favorites and check out faster.</p>'+
        '<button class="google-btn" onclick="login()"><img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"/> Sign in with Google</button>'+
      '</div>';
    openModal();
    return;
  }
  const u = CURRENT_USER;
  const initial = (u.displayName||u.email||'U').charAt(0).toUpperCase();
  $('modalTitle').textContent = 'My Account';
  $('modalBody').innerHTML =
    '<div style="display:flex;align-items:center;gap:14px;padding:6px 0 18px;border-bottom:1px solid var(--border)">'+
      '<div style="width:54px;height:54px;border-radius:50%;background:var(--navy);color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:22px">'+esc(initial)+'</div>'+
      '<div><div style="font-weight:800;color:var(--navy);font-size:16px">'+esc(u.displayName||'')+'</div><div class="muted">'+esc(u.email||'')+'</div></div>'+
    '</div>'+
    '<div style="display:flex;flex-direction:column;gap:8px;padding-top:16px">'+
      '<button class="btn btn-outline btn-block" onclick="closeModal();openOrders()" style="justify-content:flex-start;padding:14px">My Orders</button>'+
      '<button class="btn btn-outline btn-block" onclick="closeModal();openWishlist()" style="justify-content:flex-start;padding:14px">My Wishlist</button>'+
      '<button class="btn btn-danger btn-block" onclick="logout()" style="justify-content:flex-start;padding:14px">Sign Out</button>'+
    '</div>';
  openModal();
}

/* ---------- Checkout (COD only) ---------- */
function goCheckout(){
  if(!CURRENT_USER){ toast('Please sign in to continue'); openAccount(); return; }
  if(!CART.length){ toast('Your cart is empty'); return; }
  for(const c of CART){
    const p = PRODUCTS.find(x=>x.id===c.id);
    if(!p || isOOS(p)){ toast(c.name+' is out of stock'); return; }
    if(c.qty > stockOf(p)){ toast('Only '+stockOf(p)+' of '+c.name+' available'); return; }
  }
  closeDrawers();
  APPLIED_COUPON = null;
  $('modalTitle').textContent = 'Checkout';
  $('modalBody').innerHTML =
    '<form id="checkoutForm" onsubmit="placeOrder(event)">'+
      '<div class="section-h">Customer Details</div>'+
      '<div class="form-grid">'+
        '<div class="field"><label>Full Name</label><input name="name" required value="'+esc(CURRENT_USER.displayName||'')+'"/></div>'+
        '<div class="field"><label>Email</label><input name="email" type="email" required readonly value="'+esc(CURRENT_USER.email||'')+'"/></div>'+
        '<div class="field full"><label>Phone Number</label><input name="phone" required pattern="[0-9]{10}" placeholder="10-digit mobile number"/></div>'+
      '</div>'+
      '<div class="section-h">Delivery Address</div>'+
      '<div class="form-grid">'+
        '<div class="field"><label>House / Flat No</label><input name="house" required/></div>'+
        '<div class="field"><label>Building Name</label><input name="building" required/></div>'+
        '<div class="field full"><label>Street / Area</label><input name="street" required/></div>'+
        '<div class="field"><label>City</label><input name="city" required/></div>'+
        '<div class="field"><label>State</label><input name="state" required/></div>'+
        '<div class="field"><label>Pincode</label><input name="pincode" required pattern="[0-9]{6}"/></div>'+
        '<div class="field"><label>Landmark (optional)</label><input name="landmark"/></div>'+
      '</div>'+
      '<div class="section-h">Have a coupon?</div>'+
      '<div class="coupon-row">'+
        '<input id="couponInput" placeholder="Enter coupon code"/>'+
        '<button type="button" class="btn btn-outline" onclick="applyCoupon()">Apply</button>'+
      '</div>'+
      '<div id="couponMsg"></div>'+
      '<div class="section-h">Order Summary</div>'+
      '<div class="summary" id="orderSummary"></div>'+
      '<div class="section-h">Payment Method</div>'+
      '<div class="cod-card">'+
        '<div class="ic"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/></svg></div>'+
        '<div style="flex:1"><div class="t">Cash on Delivery</div><div class="s">Pay in cash when your order is delivered to your doorstep</div></div>'+
        '<div class="tag tag-green">Selected</div>'+
      '</div>'+
      '<button type="submit" id="placeOrderBtn" class="btn btn-primary btn-block" style="margin-top:18px;padding:15px;font-size:15px"></button>'+
    '</form>';
  openModal();
  refreshSummary();
}

function computeTotals(){
  const subtotal = CART.reduce((s,c)=>s+c.price*c.qty,0);
  const delivery = CART.reduce((s,c)=>s+Number(c.delivery||0),0);
  let discount = 0;
  if(APPLIED_COUPON) discount = Math.round(subtotal * APPLIED_COUPON.discount / 100);
  const total = Math.max(0, subtotal + delivery - discount);
  return {subtotal, delivery, discount, total};
}
function refreshSummary(){
  const {subtotal, delivery, discount, total} = computeTotals();
  let html = CART.map(c=>'<div class="row"><span>'+esc(c.name)+' \u00D7 '+c.qty+'</span><span>'+fmt(c.price*c.qty)+'</span></div>').join('');
  html += '<div class="row"><span style="color:var(--muted)">Subtotal</span><span>'+fmt(subtotal)+'</span></div>';
  html += '<div class="row"><span style="color:var(--muted)">Delivery</span><span>'+(delivery>0?fmt(delivery):'<span style="color:var(--success);font-weight:700">FREE</span>')+'</span></div>';
  if(discount>0) html += '<div class="row"><span style="color:var(--success)">Coupon ('+esc(APPLIED_COUPON.code)+' \u2212'+APPLIED_COUPON.discount+'%)</span><span style="color:var(--success)">\u2212'+fmt(discount)+'</span></div>';
  html += '<div class="row total"><span>Total</span><span>'+fmt(total)+'</span></div>';
  $('orderSummary').innerHTML = html;
  const btn = $('placeOrderBtn'); if(btn) btn.innerHTML = 'Place Order &mdash; '+fmt(total);
}
async function applyCoupon(){
  const code = ($('couponInput').value||'').trim().toUpperCase();
  const msg = $('couponMsg');
  if(!code){ msg.innerHTML=''; return; }
  msg.innerHTML = '<div style="font-size:12px;color:var(--muted);margin-top:6px">Checking...</div>';
  try{
    const snap = await db.collection('coupons').where('code','==',code).limit(1).get();
    if(snap.empty){ APPLIED_COUPON=null; msg.innerHTML='<div style="font-size:13px;color:var(--danger);margin-top:6px;font-weight:600">Invalid coupon code</div>'; refreshSummary(); return; }
    const doc = snap.docs[0]; const c = {id:doc.id, ...doc.data()};
    if(c.expiry && new Date(c.expiry) < new Date()){ APPLIED_COUPON=null; msg.innerHTML='<div style="font-size:13px;color:var(--danger);margin-top:6px;font-weight:600">This coupon has expired</div>'; refreshSummary(); return; }
    if(c.limit && (c.used||0) >= c.limit){ APPLIED_COUPON=null; msg.innerHTML='<div style="font-size:13px;color:var(--danger);margin-top:6px;font-weight:600">This coupon has reached its usage limit</div>'; refreshSummary(); return; }
    APPLIED_COUPON = c;
    msg.innerHTML = '<div class="coupon-applied"><span>Coupon <b>'+esc(c.code)+'</b> applied \u2014 '+c.discount+'% off</span><span class="x" onclick="removeCoupon()">Remove</span></div>';
    refreshSummary();
  }catch(e){ msg.innerHTML='<div style="font-size:13px;color:var(--danger);margin-top:6px">'+esc(e.message)+'</div>'; }
}
function removeCoupon(){ APPLIED_COUPON = null; $('couponInput').value=''; $('couponMsg').innerHTML=''; refreshSummary(); }

async function placeOrder(e){
  e.preventDefault();
  const f = e.target;
  const orderId = 'HFX-' + Date.now().toString().slice(-8) + '-' + Math.floor(Math.random()*900+100);
  const {subtotal, delivery, discount, total} = computeTotals();

  const order = {
    orderId,
    userId: CURRENT_USER.uid,
    customer: { name: f.name.value, email: f.email.value, phone: f.phone.value },
    address: { house:f.house.value, building:f.building.value, street:f.street.value,
      city:f.city.value, state:f.state.value, pincode:f.pincode.value, landmark:f.landmark.value },
    products: CART.map(c=>({id:c.id,name:c.name,price:c.price,qty:c.qty,subtotal:c.price*c.qty,image:c.image||'',delivery:Number(c.delivery||0)})),
    subtotal,
    delivery,
    discount,
    coupon: APPLIED_COUPON ? {code:APPLIED_COUPON.code, discount:APPLIED_COUPON.discount} : null,
    total,
    paymentType: 'COD',
    paymentStatus: 'Pending',
    orderStatus: 'Processing',
    createdAt: firebase.firestore.FieldValue.serverTimestamp(),
    createdAtIso: new Date().toISOString()
  };

  const btn = f.querySelector('button[type=submit]'); if(btn){ btn.disabled = true; btn.textContent = 'Placing order...'; }

  try{ await db.collection('orders').doc(order.orderId).set(order); }
  catch(err){ console.warn(err); toast('Save warning: '+err.message); }
  await decrementStock(order);
  if(APPLIED_COUPON){
    try{
      const ref = db.collection('coupons').doc(APPLIED_COUPON.id);
      await db.runTransaction(async tx=>{ const s = await tx.get(ref); if(!s.exists) return; tx.update(ref,{used:(s.data().used||0)+1}); });
    }catch(e){console.warn(e)}
  }
  APPLIED_COUPON = null;
  CART = []; saveCart();
  showSuccess(order);
  loadProducts();
}

async function decrementStock(order){
  try{
    await Promise.all(order.products.map(async (p)=>{
      const ref = db.collection('products').doc(p.id);
      try{
        await db.runTransaction(async tx=>{
          const snap = await tx.get(ref);
          if(!snap.exists) return;
          const cur = snap.data();
          if(cur.stock === undefined || cur.stock === null) return;
          const next = Math.max(0, Number(cur.stock) - p.qty);
          tx.update(ref, { stock: next });
        });
      }catch(e){console.warn(e)}
    }));
  }catch(e){console.warn(e)}
}

/* ---------- Success animation ---------- */
function showSuccess(order){
  window._lastOrder = order;
  $('modalTitle').textContent = 'Order Confirmed';
  $('modalBody').innerHTML =
    '<div class="success-screen">'+
      '<div class="success-burst">'+
        '<div class="success-circle">'+
          '<svg class="tick-svg" viewBox="0 0 52 52" fill="none">'+
            '<path d="M14 27 L23 36 L40 18" stroke="#fff" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>'+
          '</svg>'+
        '</div>'+
        '<div id="confettiHost"></div>'+
      '</div>'+
      '<h2>Order Placed Successfully</h2>'+
      '<p>Thank you for shopping with HAFEX. We will contact you shortly to confirm delivery.</p>'+
      '<div class="order-pill">'+esc(order.orderId)+'</div>'+
      '<div class="success-actions">'+
        '<button class="btn btn-outline" onclick="showInvoiceLast()">View Invoice</button>'+
        '<button class="btn btn-primary" onclick="closeModal();openOrders()" style="padding:10px 22px">My Orders</button>'+
        '<button class="btn btn-gold" onclick="closeModal();goHome()" style="padding:10px 22px">Continue Shopping</button>'+
      '</div>'+
    '</div>';
  openModal();
  spawnConfetti();
}
function spawnConfetti(){
  const host = $('confettiHost'); if(!host) return;
  const colors = ['#c9a13a','#e3bf5b','#22c55e','#1a2a6e','#f3d77a','#16a34a'];
  for(let i=0;i<26;i++){
    const c = document.createElement('span'); c.className='confetti';
    const ang = Math.random()*Math.PI*2;
    const dist = 90+Math.random()*120;
    c.style.setProperty('--tx', Math.cos(ang)*dist+'px');
    c.style.setProperty('--ty', Math.sin(ang)*dist+'px');
    c.style.setProperty('--rot', (Math.random()*720-360)+'deg');
    c.style.background = colors[i%colors.length];
    c.style.animationDelay = (Math.random()*.25)+'s';
    host.appendChild(c);
  }
}
function showInvoiceLast(){ if(window._lastOrder) showInvoice(window._lastOrder); }

/* ---------- Invoice ---------- */
function invoiceHTML(o){
  const dt = o.createdAtIso ? new Date(o.createdAtIso) : new Date();
  const items = (o.products||[]).map((p,i)=>'<tr style="border-bottom:1px solid #e5e7eb"><td style="padding:10px">'+(i+1)+'</td><td style="padding:10px">'+esc(p.name)+'</td><td style="padding:10px;text-align:center">'+p.qty+'</td><td style="padding:10px;text-align:right">'+fmt(p.price)+'</td><td style="padding:10px;text-align:right">'+fmt(p.subtotal)+'</td></tr>').join('');
  const delivery = Number(o.delivery||0);
  const discount = Number(o.discount||0);
  return ''+
    '<div id="invoiceArea" style="font-family:Inter,Arial,sans-serif;color:#1a1f2c;padding:18px">'+
      '<div style="display:flex;justify-content:space-between;border-bottom:2px solid #15224a;padding-bottom:14px">'+
        '<div><img src="assets/logo.png" style="height:50px"/><h2 style="margin:6px 0 0;color:#15224a">HAFEX</h2><div style="font-size:12px;color:#6b7280">293 Patka Mansion, 3rd Floor, Room 71<br/>Phone: 9004821226 | Email: hafextraiders@gmail.com</div></div>'+
        '<div style="text-align:right"><h3 style="margin:0;color:#15224a">TAX INVOICE</h3><div style="font-size:13px"><b>Order #:</b> '+esc(o.orderId)+'</div><div style="font-size:13px"><b>Date:</b> '+dt.toLocaleString('en-IN')+'</div></div>'+
      '</div>'+
      '<div style="display:flex;gap:24px;margin-top:14px">'+
        '<div style="flex:1"><div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">Bill To</div><div style="font-weight:700">'+esc(o.customer.name)+'</div><div style="font-size:13px">'+esc(o.customer.phone)+' \u2022 '+esc(o.customer.email)+'</div></div>'+
        '<div style="flex:1"><div style="font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">Ship To</div><div style="font-size:13px">'+esc(o.address.house)+', '+esc(o.address.building)+'<br/>'+esc(o.address.street)+'<br/>'+esc(o.address.city)+', '+esc(o.address.state)+' - '+esc(o.address.pincode)+(o.address.landmark?'<br/>Landmark: '+esc(o.address.landmark):'')+'</div></div>'+
      '</div>'+
      '<table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:13px"><thead><tr style="background:#15224a;color:#fff"><th style="padding:10px;text-align:left">#</th><th style="padding:10px;text-align:left">Product</th><th style="padding:10px;text-align:center">Qty</th><th style="padding:10px;text-align:right">Price</th><th style="padding:10px;text-align:right">Subtotal</th></tr></thead><tbody>'+items+'</tbody></table>'+
      '<div style="display:flex;justify-content:flex-end;margin-top:14px"><table style="font-size:14px">'+
        '<tr><td style="padding:4px 12px;color:#6b7280">Subtotal</td><td style="padding:4px 0;text-align:right">'+fmt(o.subtotal)+'</td></tr>'+
        '<tr><td style="padding:4px 12px;color:#6b7280">Delivery</td><td style="padding:4px 0;text-align:right">'+(delivery>0?fmt(delivery):'FREE')+'</td></tr>'+
        (discount>0?'<tr><td style="padding:4px 12px;color:#16a34a">Coupon'+(o.coupon?' ('+esc(o.coupon.code)+')':'')+'</td><td style="padding:4px 0;text-align:right;color:#16a34a">\u2212'+fmt(discount)+'</td></tr>':'')+
        '<tr style="border-top:2px solid #15224a"><td style="padding:8px 12px;font-weight:700;color:#15224a">TOTAL</td><td style="padding:8px 0;text-align:right;font-weight:700;color:#15224a">'+fmt(o.total)+'</td></tr>'+
      '</table></div>'+
      '<div style="margin-top:14px;padding:12px;background:#f6f7fb;border-radius:8px;font-size:13px"><b>Payment:</b> '+esc(o.paymentType)+' &nbsp; \u2022 &nbsp; <b>Status:</b> '+esc(o.paymentStatus)+'</div>'+
      '<div style="margin-top:24px;text-align:center;color:#6b7280;font-size:12px;border-top:1px solid #e5e7eb;padding-top:10px">Thank you for shopping with HAFEX \u2014 Building Trust, Delivering Value.</div>'+
    '</div>';
}
function showInvoice(o){
  $('modalTitle').textContent = 'Invoice — '+o.orderId;
  $('modalBody').innerHTML = invoiceHTML(o)+
    '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">'+
      '<button class="btn btn-outline" onclick="printInvoice()">Print</button>'+
      '<button class="btn btn-primary" onclick="downloadInvoice(\''+o.orderId+'\')">Download PDF</button>'+
    '</div>';
  openModal();
}
function printInvoice(){
  const w = window.open('', '_blank');
  w.document.write('<html><head><title>HAFEX Invoice</title></head><body>'+document.getElementById('invoiceArea').outerHTML+'</body></html>');
  w.document.close(); w.focus(); w.print();
}
function downloadInvoice(orderId){
  const el = document.getElementById('invoiceArea');
  html2pdf().set({margin:8,filename:'HAFEX-'+orderId+'.pdf',html2canvas:{scale:2},jsPDF:{unit:'mm',format:'a4'}}).from(el).save();
}

/* ---------- My Orders ---------- */
async function openOrders(){
  if(!CURRENT_USER){ toast('Please sign in to view orders'); openAccount(); return; }
  $('modalTitle').textContent = 'My Orders';
  $('modalBody').innerHTML = '<div class="loading"><div class="spinner"></div>Loading...</div>';
  openModal();
  try{
    const snap = await db.collection('orders').where('userId','==',CURRENT_USER.uid).get();
    const orders = []; snap.forEach(d=>orders.push(d.data()));
    orders.sort((a,b)=> (b.createdAtIso||'').localeCompare(a.createdAtIso||''));
    if(!orders.length){ $('modalBody').innerHTML = '<div class="empty"><h3>No orders yet</h3><p>Your orders will appear here.</p></div>'; return; }
    $('modalBody').innerHTML = orders.map(orderCard).join('');
    window._myOrders = orders;
  }catch(err){
    $('modalBody').innerHTML = '<div class="empty"><h3>Could not load orders</h3><p>'+esc(err.message)+'</p></div>';
  }
}
function statusTag(s){
  const m={'Processing':'tag-amber','Shipped':'tag-blue','Out for Delivery':'tag-blue','Delivered':'tag-green','Cancelled':'tag-red'};
  return '<span class="tag '+(m[s]||'tag-grey')+'">'+esc(s)+'</span>';
}
function payTag(s){ return '<span class="tag '+(s==='Paid'?'tag-green':'tag-amber')+'">'+esc(s)+'</span>'; }
function orderCard(o){
  return '<div class="order-card">'+
    '<div class="h">'+
      '<div><div class="id">#'+esc(o.orderId)+'</div><div class="meta">'+(o.createdAtIso ? new Date(o.createdAtIso).toLocaleString('en-IN') : '')+'</div></div>'+
      '<div style="display:flex;gap:6px">'+statusTag(o.orderStatus||'Processing')+payTag(o.paymentStatus||'Pending')+'</div>'+
    '</div>'+
    '<div class="order-items">'+(o.products||[]).map(p=>esc(p.name)+' \u00D7 '+p.qty).join(', ')+'</div>'+
    '<div class="row-between">'+
      '<strong style="font-size:16px">'+fmt(o.total)+' <span class="muted" style="font-weight:400;font-size:13px">\u2022 '+esc(o.paymentType||'COD')+'</span></strong>'+
      '<button class="btn btn-outline" onclick="showInvoiceById(\''+o.orderId+'\')">View Invoice</button>'+
    '</div>'+
  '</div>';
}
function showInvoiceById(id){ const o = (window._myOrders||[]).find(x=>x.orderId===id); if(o) showInvoice(o); }

/* ---------- Boot ---------- */
(async function init(){ refreshCounts(); await loadCategories(); await loadProducts(); })();

/* expose */
Object.assign(window,{login,logout,openCart,openWishlist,openOrders,openMenu,openSearch,closeSearch,openAccount,closeDrawers,closeModal,
  addToCart,changeQty,removeCart,toggleWish,openProduct,swapMain,setCategory,applySearch,goHome,goCheckout,scrollToCatalog,
  placeOrder,applyCoupon,removeCoupon,refreshSummary,printInvoice,downloadInvoice,showInvoice,showInvoiceById,showInvoiceLast});
