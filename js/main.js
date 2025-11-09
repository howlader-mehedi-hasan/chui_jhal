// Lightweight client logic: load products, search/filter, cart & orders via localStorage

const DATA_URL = 'products.json';

async function fetchProducts(){
  const r = await fetch(DATA_URL);
  return r.json();
}

/* Cart helpers */
function getCart(){ return JSON.parse(localStorage.getItem('cart')||'[]'); }
function saveCart(c){ localStorage.setItem('cart', JSON.stringify(c)); updateCartCount(); }
function updateCartCount(){ const n = getCart().reduce((s,i)=>s+i.qty,0); document.getElementById('cartCount')&& (document.getElementById('cartCount').textContent = n); }

/* Render product list on index */
async function renderProductList(){
  const products = await fetchProducts();
  const listEl = document.getElementById('productList');
  if(!listEl) return;
  listEl.innerHTML = '';
  products.forEach(p=>{
    const div = document.createElement('div');
    div.className = 'product';
    div.innerHTML = `
      <img src="${p.image}" alt="${p.name}" />
      <h4>${p.name}</h4>
      <p class="short">${p.short}</p>
      <div class="price">${p.price} BDT</div>
      <div class="actions">
        <button class="btn" data-id="${p.id}" onclick="addToCart('${p.id}')">Add to Cart</button>
        <a class="btn" href="product.html?id=${p.id}">View</a>
      </div>
    `;
    listEl.appendChild(div);
  });
}

/* Render product detail */
async function renderProductDetail(){
  const q = new URLSearchParams(location.search);
  const id = q.get('id');
  if(!id) return;
  const products = await fetchProducts();
  const p = products.find(x=>x.id===id);
  const main = document.getElementById('productMain');
  if(!p || !main) return;
  main.innerHTML = `
    <div class="product-detail">
      <img src="${p.image}" style="max-width:320px"/>
      <h2>${p.name}</h2>
      <p>${p.short}</p>
      <p><strong>Price:</strong> ${p.price} BDT</p>
      <p><strong>Ingredients:</strong> ${p.ingredients}</p>
      <p><strong>Uses:</strong> ${p.uses}</p>
      <p><strong>Benefits:</strong> ${p.benefits.join(', ')}</p>
      <div class="actions">
        <button class="btn" onclick="addToCart('${p.id}')">Add to Cart</button>
        <a class="btn" href="checkout.html">Buy Now</a>
      </div>
    </div>
  `;
}

/* Add to cart */
window.addToCart = function(id){
  fetchProducts().then(products=>{
    const p = products.find(x=>x.id===id);
    if(!p) return alert('Product not found');
    const cart = getCart();
    const item = cart.find(i=>i.id===id);
    if(item) item.qty += 1; else cart.push({id:p.id,name:p.name,price:p.price,qty:1});
    saveCart(cart);
    alert('Added to cart');
  });
};

/* Render cart page */
async function renderCartPage(){
  const el = document.getElementById('cartItems');
  if(!el) return;
  const cart = getCart();
  if(cart.length===0){ el.innerHTML = '<p>কার্ট খালি</p>'; updateSummary(); return; }
  el.innerHTML = '';
  cart.forEach(item=>{
    const row = document.createElement('div');
    row.className = 'cart-row';
    row.innerHTML = `
      <div><strong>${item.name}</strong></div>
      <div>Price: ${item.price} BDT</div>
      <div>Qty: <input type="number" min="1" value="${item.qty}" data-id="${item.id}" class="qtyInput"/></div>
      <div><button data-id="${item.id}" class="removeBtn">Remove</button></div>
      <hr/>
    `;
    el.appendChild(row);
  });

  // events
  document.querySelectorAll('.qtyInput').forEach(inp=>{
    inp.addEventListener('change', e=>{
      const id = e.target.dataset.id;
      const qty = parseInt(e.target.value) || 1;
      const cart = getCart();
      const item = cart.find(i=>i.id===id);
      if(item){ item.qty = qty; saveCart(cart); renderCartPage(); }
    });
  });
  document.querySelectorAll('.removeBtn').forEach(b=>{
    b.addEventListener('click', e=>{
      const id = e.target.dataset.id;
      const cart = getCart().filter(i=>i.id!==id);
      saveCart(cart); renderCartPage();
    });
  });
  updateSummary();
}

/* Summary & coupon logic */
function updateSummary(coupon){
  const cart = getCart();
  const subtotal = cart.reduce((s,i)=>s+i.price*i.qty,0);
  let discount = 0;
  if(coupon==='CHUI10') discount = subtotal * 0.10;
  const delivery = subtotal >= 500 ? 0 : 50;
  const total = Math.max(0, subtotal - discount + delivery);
  document.getElementById('deliveryFee')&&(document.getElementById('deliveryFee').textContent = delivery);
  document.getElementById('cartTotal')&&(document.getElementById('cartTotal').textContent = total.toFixed(0));
}

/* Apply coupon button */
document.addEventListener('click', e=>{
  if(e.target && e.target.id==='applyCoupon'){
    const code = document.getElementById('couponCode').value.trim();
    if(code==='CHUI10'){ alert('Coupon applied'); updateSummary(code); }
    else { alert('Invalid coupon'); updateSummary(); }
  }
});

/* Checkout handling */
document.addEventListener('submit', e=>{
  if(e.target && e.target.id==='checkoutForm'){
    e.preventDefault();
    const form = e.target;
    const data = Object.fromEntries(new FormData(form).entries());
    const cart = getCart();
    if(cart.length===0){ alert('Cart is empty'); return; }
    const subtotal = cart.reduce((s,i)=>s+i.price*i.qty,0);
    const delivery = subtotal>=500?0:50;
    const order = {
      id: 'ORD'+Date.now(),
      items: cart,
      total: subtotal + delivery,
      name: data.name,
      phone: data.phone,
      address: data.address,
      payment: data.payment,
      status: 'Processing',
      createdAt: new Date().toISOString()
    };
    const orders = JSON.parse(localStorage.getItem('orders')||'[]');
    orders.push(order);
    localStorage.setItem('orders', JSON.stringify(orders));
    localStorage.removeItem('cart');
    updateCartCount();
    location.href = `order-confirmation.html?orderId=${order.id}`;
  }
});

/* Order confirmation */
function renderOrderConfirmation(){
  const q = new URLSearchParams(location.search);
  const id = q.get('orderId');
  if(!id) return;
  const orders = JSON.parse(localStorage.getItem('orders')||'[]');
  const ord = orders.find(o=>o.id===id);
  const el = document.getElementById('orderConfirm');
  if(!el) return;
  if(!ord){ el.innerHTML = '<p>Order not found</p>'; return; }
  el.innerHTML = `
    <h2>Thank you! Order Confirmed</h2>
    <p>Order ID: <strong>${ord.id}</strong></p>
    <p>Total: ${ord.total} BDT</p>
    <p>Status: ${ord.status}</p>
    <p>Track: <a href="#">Track your delivery</a> (mock)</p>
    <a href="dashboard.html" class="btn">My Orders</a>
  `;
}

/* Dashboard orders */
function renderOrdersList(){
  const el = document.getElementById('ordersList');
  if(!el) return;
  const orders = JSON.parse(localStorage.getItem('orders')||'[]');
  if(orders.length===0){ el.innerHTML = '<p>No orders yet.</p>'; return; }
  el.innerHTML = orders.map(o=>`
    <div class="order-card">
      <h4>${o.id} — ${o.status}</h4>
      <p>Total: ${o.total} BDT | ${new Date(o.createdAt).toLocaleString()}</p>
      <details><summary>Items</summary>
        ${o.items.map(i=>`<div>${i.name} x ${i.qty}</div>`).join('')}
      </details>
    </div>
  `).join('');
}

/* Search & filter on index */
document.addEventListener('DOMContentLoaded', ()=>{
  updateCartCount();
  renderProductList();
  renderProductDetail();
  renderCartPage();
  renderOrderConfirmation();
  renderOrdersList();

  // search
  const searchBox = document.getElementById('searchBox');
  if(searchBox){
    searchBox.addEventListener('input', debounce(async e=>{
      const q = e.target.value.toLowerCase();
      const products = await fetchProducts();
      const filtered = products.filter(p=> (p.name+p.type+p.short).toLowerCase().includes(q));
      const listEl = document.getElementById('productList');
      listEl.innerHTML = '';
      filtered.forEach(p=>{
        const div = document.createElement('div');
        div.className = 'product';
        div.innerHTML = `
          <img src="${p.image}" alt="${p.name}" />
          <h4>${p.name}</h4>
          <div class="price">${p.price} BDT</div>
          <div class="actions">
            <button class="btn" onclick="addToCart('${p.id}')">Add to Cart</button>
            <a class="btn" href="product.html?id=${p.id}">View</a>
          </div>
        `;
        listEl.appendChild(div);
      });
    },300));
  }

  // type filter & sort
  document.getElementById('typeFilter')?.addEventListener('change', async e=>{
    const val = e.target.value;
    const products = await fetchProducts();
    const filtered = val ? products.filter(p=>p.type===val) : products;
    document.getElementById('productList').innerHTML = '';
    filtered.forEach(p=> {
      const div=document.createElement('div'); div.className='product';
      div.innerHTML = `<img src="${p.image}"/><h4>${p.name}</h4><div class="price">${p.price} BDT</div>
        <div class="actions"><button class="btn" onclick="addToCart('${p.id}')">Add to Cart</button><a class="btn" href="product.html?id=${p.id}">View</a></div>`;
      document.getElementById('productList').appendChild(div);
    });
  });

  document.getElementById('sortBy')?.addEventListener('change', async e=>{
    const val = e.target.value;
    const products = await fetchProducts();
    let arr = products.slice();
    if(val==='price-asc') arr.sort((a,b)=>a.price-b.price);
    if(val==='price-desc') arr.sort((a,b)=>b.price-a.price);
    if(val==='rating') arr.sort((a,b)=>b.rating-a.rating);
    document.getElementById('productList').innerHTML = '';
    arr.forEach(p=> {
      const div=document.createElement('div'); div.className='product';
      div.innerHTML = `<img src="${p.image}"/><h4>${p.name}</h4><div class="price">${p.price} BDT</div>
        <div class="actions"><button class="btn" onclick="addToCart('${p.id}')">Add to Cart</button><a class="btn" href="product.html?id=${p.id}">View</a></div>`;
      document.getElementById('productList').appendChild(div);
    });
  });

  // newsletter
  document.getElementById('subscribeBtn')?.addEventListener('click', ()=>{
    const em = document.getElementById('newsletterEmail').value.trim();
    if(!em) return alert('Enter email');
    alert('Subscribed: '+em);
    document.getElementById('newsletterEmail').value='';
  });
});

/* util: debounce */
function debounce(fn,ms=200){ let t; return (...a)=>{ clearTimeout(t); t=setTimeout(()=>fn(...a),ms); }; }
