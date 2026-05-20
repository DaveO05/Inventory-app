// ═══════════════════════════════════════
// CATEGORY CONFIG
// ═══════════════════════════════════════
const CC = {
  church:    { label:'Church',    dot:'#4A6741', bg:'#DCE8D6', col:'#2D5028', pb:'#e4f0dc', pbc:'rgba(74,103,65,.3)', ptc:'#2D5028', hint:'e.g. Worship, Youth, Admin, Media, Outreach, Nursery…' },
  personal:  { label:'Personal',  dot:'#2E5F8A', bg:'#D6E7F4', col:'#1B3F60', pb:'#d8ebf6', pbc:'rgba(46,95,138,.3)',  ptc:'#1B3F60', hint:'e.g. Clothing, Books, Kitchen, Health, Car, Electronics…' },
  event:     { label:'Event',     dot:'#7B5EA7', bg:'#EDE8F5', col:'#52347A', pb:'#ece6f6', pbc:'rgba(123,94,167,.3)', ptc:'#52347A', hint:'e.g. Sunday Service, Retreat, Conference, Wedding…' },
  other:     { label:'Other',     dot:'#6B6860', bg:'#EEEBE5', col:'#3A3830', pb:'#eeebe4', pbc:'rgba(107,104,96,.3)',  ptc:'#3A3830', hint:'e.g. Misc, Donated, Archive, Lost & Found, Seasonal…' }
};

const DEFAULT_SC = {
  church:    ['Media','Choir','Usher','Welfare','Equipment','Supplies','Admin','Sunday School','Decorations','Cleaning','Pastoral','Security'],
  personal:  ['Groceries','Clothing','Self-Care','Equipment','Supplies','Health','Books','Electronics','Kitchen','Hobbies'],
  event:     ['Sunday Service','Bible Study','Youth Night','Retreat','Conference','Wedding','Fundraiser','Community Outreach','Workshop','Concert'],
  other:     ['Misc','Donated Items','Archive','Lost & Found','Seasonal','Borrowed','Under Review','For Sale']
};

// ═══════════════════════════════════════
// GUEST SAMPLE DATA & HELPERS
// ═══════════════════════════════════════
// Guest sample variables removed to run in normal data-binding mode.

let guestTimer = null;
function startGuestTimer() {
  clearTimeout(guestTimer);
  guestTimer = setTimeout(() => {
    if (!currentUser) {
      showAuthModal("Enjoying the preview? Sign in to save your inventory, rosters, and checklists!");
    }
  }, 15000); // 15 seconds
}

function showAuthModal(customTitle) {
  const overlay = document.getElementById('auth-overlay');
  const desc = document.getElementById('auth-title-desc');
  if (customTitle) {
    desc.textContent = customTitle;
  } else {
    desc.textContent = "Sign in to access your team inventory and checklists.";
  }
  overlay.classList.add('open');
}

function closeAuthModal() {
  const overlay = document.getElementById('auth-overlay');
  overlay.classList.remove('open');
}

// ═══════════════════════════════════════
// FIREBASE & AUTH
// ═══════════════════════════════════════
const firebaseConfig = {
  apiKey: "AIzaSyBXWvNjgesBl3GOj1SVxhKWYp7zTltl9W0",
  authDomain: "inventory-49e8a.firebaseapp.com",
  projectId: "inventory-49e8a",
  storageBucket: "inventory-49e8a.firebasestorage.app",
  messagingSenderId: "509236647786",
  appId: "1:509236647786:web:2aa86c8e6034ce197b7713"
};

firebase.initializeApp(firebaseConfig);
const db = firebase.firestore();
const auth = firebase.auth();

let currentUser = null;
let userRole = 'member';
let usersMap = {}; // uid -> user data

auth.onAuthStateChanged(async user => {
  const overlay = document.getElementById('auth-overlay');
  const banner = document.getElementById('guest-banner');
  if (user) {
    currentUser = user;
    overlay.classList.remove('open');
    if (banner) banner.style.display = 'none';
    clearTimeout(guestTimer);
    
    // Fetch user role
    const userDoc = await db.collection('users').doc(user.uid).get();
    if (!userDoc.exists) {
      // Check if this is the very first user in the system
      const usersSnap = await db.collection('users').limit(1).get();
      const isFirstUser = usersSnap.empty;
      const assignedRole = isFirstUser ? 'admin' : 'member';
      
      userRole = assignedRole;
      await db.collection('users').doc(user.uid).set({
        email: user.email, 
        role: assignedRole, 
        name: user.email.split('@')[0], 
        group: '', 
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
      if (isFirstUser) migrateLocalToCloud(); // Push old local data to cloud
    } else {
      userRole = userDoc.data().role || 'member';
    }
    
    // Sync all users
    db.collection('users').onSnapshot(snap => {
      usersMap = {}; snap.forEach(d => usersMap[d.id] = { uid: d.id, ...d.data() });
      if(curPage==='team') renderTeam();
    });
    
    startRealtimeSync();
  } else {
    currentUser = null;
    userRole = 'member';
    if (banner) banner.style.display = 'flex';
    
    // Sync all users from Firestore even for guests
    db.collection('users').onSnapshot(snap => {
      usersMap = {}; snap.forEach(d => usersMap[d.id] = { uid: d.id, ...d.data() });
      if(curPage==='team') renderTeam();
    });
    
    startRealtimeSync();
    startGuestTimer();
  }
});

async function handleLogin() {
  const e = document.getElementById('auth-email').value, p = document.getElementById('auth-pass').value;
  const err = document.getElementById('auth-err');
  try { await auth.signInWithEmailAndPassword(e, p); err.style.display='none'; } catch(ex) { err.textContent = ex.message; err.style.display='block'; }
}
async function handleSignup() {
  const e = document.getElementById('auth-email').value.trim();
  const p = document.getElementById('auth-pass').value;
  const confirmP = document.getElementById('auth-pass-confirm').value;
  const err = document.getElementById('auth-err');
  
  if (!e || !p || !confirmP) {
    err.textContent = "Please fill in all fields.";
    err.style.display = 'block';
    return;
  }
  if (p.length < 6) {
    err.textContent = "Password must be at least 6 characters.";
    err.style.display = 'block';
    return;
  }
  if (p !== confirmP) {
    err.textContent = "Passwords do not match.";
    err.style.display = 'block';
    return;
  }
  
  try {
    await auth.createUserWithEmailAndPassword(e, p);
    err.style.display = 'none';
  } catch(ex) {
    err.style.display = 'block';
    if (ex.code === 'auth/email-already-in-use') {
      err.innerHTML = `<strong>Email Already Registered:</strong> <code>${e}</code> is already in use.<br><br><strong>To Fix:</strong> Please <span style="text-decoration: underline; cursor: pointer; font-weight: 600;" onclick="toggleAuthView('signin')">sign in</span> with this account or use a different email address.`;
    } else {
      err.textContent = ex.message;
    }
  }
}
async function handleGoogleLogin() {
  const provider = new firebase.auth.GoogleAuthProvider();
  const err = document.getElementById('auth-err');
  try {
    await auth.signInWithPopup(provider);
    err.style.display = 'none';
  } catch(ex) {
    err.style.display = 'block';
    if (ex.code === 'auth/unauthorized-domain') {
      if (window.location.protocol === 'file:') {
        err.innerHTML = `<strong>Domain Blocked:</strong> Google Sign-In is blocked when opening the file directly from your computer (<code>file://...</code>). <br><br><strong>To Fix:</strong> Please run the app using a local server (like we did with Node), or use the Email/Password sign in option.`;
      } else {
        const curDomain = window.location.host;
        err.innerHTML = `<strong>Authorized Domain Error:</strong> Firebase blocks this sign-in because <code>${curDomain}</code> is not added as an Authorized Domain in your Firebase Console.<br><br><strong>To Fix:</strong><br>1. Go to your <strong>Firebase Console</strong>.<br>2. Select <strong>Authentication</strong> -> <strong>Settings</strong> -> <strong>Authorized Domains</strong>.<br>3. Click <strong>Add Domain</strong> and enter <code>${curDomain}</code>.<br>4. Refresh this page and try again!`;
      }
    } else if (ex.code === 'auth/operation-not-allowed') {
      err.innerHTML = `<strong>Google Provider Disabled:</strong> Google Sign-In is currently disabled for this Firebase project.<br><br><strong>To Fix:</strong><br>1. Go to your <strong>Firebase Console</strong>.<br>2. Select <strong>Authentication</strong> -> <strong>Sign-in method</strong>.<br>3. Click <strong>Add new provider</strong> (or select Google under Sign-in providers).<br>4. Toggle the <strong>Enable</strong> switch, enter a Project support email, and click <strong>Save</strong>.<br>5. Refresh this page and try again!`;
    } else {
      err.textContent = `Google Sign-in Error: ${ex.message}`;
    }
  }
}

function toggleAuthView(view) {
  const isSignUp = view === 'signup';
  document.getElementById('view-signin').style.display = isSignUp ? 'none' : 'block';
  document.getElementById('view-signup').style.display = isSignUp ? 'block' : 'none';
  document.getElementById('auth-confirm-pass-group').style.display = isSignUp ? 'block' : 'none';
  document.getElementById('auth-title-desc').textContent = isSignUp ? "Create a new account to join your team." : "Sign in to access your inventory.";
  document.getElementById('auth-err').style.display = 'none';
  
  // Reset password inputs when toggling views
  document.getElementById('auth-pass').value = '';
  const confirmInput = document.getElementById('auth-pass-confirm');
  if (confirmInput) confirmInput.value = '';
}

function handleLogout() { auth.signOut(); }

async function migrateLocalToCloud() {
  const localItems = JSON.parse(localStorage.getItem('inventarium_items') || '[]');
  const localLists = JSON.parse(localStorage.getItem('inventarium_lists') || '[]');
  const localEvs = JSON.parse(localStorage.getItem('inventarium_events') || '[]');
  if (!localItems.length && !localLists.length && !localEvs.length) return;

  const b = db.batch();
  localItems.forEach(it => { if(it.id) b.set(db.collection('items').doc(it.id), it); });
  localLists.forEach(l => { if(l.id) b.set(db.collection('lists').doc(l.id), l); });
  localEvs.forEach(e => { if(e.id) b.set(db.collection('events').doc(e.id), e); });
  await b.commit();

  localStorage.removeItem('inventarium_items');
  localStorage.removeItem('inventarium_lists');
  localStorage.removeItem('inventarium_events');
}

// ═══════════════════════════════════════
// DATA & SYNC
// ═══════════════════════════════════════
let items = [];
let lists = [];
let evPacks = [];
let activity = [];
let schedules = [];

let syncUnsubs = [];
function startRealtimeSync() {
  syncUnsubs.forEach(u => u()); // clear old
  
  syncUnsubs.push(db.collection('items').onSnapshot(snap => {
    items = []; snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    updateBadges(); updateLocationList(); if(curPage==='inventory') renderInv(); if(curPage==='dashboard') renderDash();
  }));
  
  syncUnsubs.push(db.collection('lists').onSnapshot(snap => {
    lists = []; snap.forEach(d => lists.push({ id: d.id, ...d.data() }));
    updateBadges(); if(curPage==='checklists') renderCL(); if(curClId) renderClTasks();
  }));
  
  syncUnsubs.push(db.collection('events').orderBy('createdAt','desc').onSnapshot(snap => {
    evPacks = []; snap.forEach(d => evPacks.push({ id: d.id, ...d.data() }));
    updateBadges(); if(curPage==='events') renderEv(); if(curEvId) renderEvDet();
  }));
  
  syncUnsubs.push(db.collection('activity').orderBy('ts','desc').limit(40).onSnapshot(snap => {
    activity = []; snap.forEach(d => activity.push({ id: d.id, ...d.data() }));
    if(curPage==='dashboard') renderDash();
  }));

  syncUnsubs.push(db.collection('schedules').orderBy('date','asc').onSnapshot(snap => {
    schedules = []; snap.forEach(d => schedules.push({ id: d.id, ...d.data() }));
    updateBadges(); if(curPage==='schedules') renderSched();
  }));
}

function persist() { /* Deprecated. Handled directly by Firestore via addDoc/updateDoc */ }
function logAct(msg, cat) { 
  db.collection('activity').add({ msg, cat, ts: Date.now() }); 
}

function getSC(cat) {
  const s = localStorage.getItem('inventarium_sc_'+cat);
  return s ? JSON.parse(s) : [...DEFAULT_SC[cat]||[]];
}
function saveSC(cat, arr) { localStorage.setItem('inventarium_sc_'+cat, JSON.stringify(arr)); }

// ═══════════════════════════════════════
// NAV
// ═══════════════════════════════════════
let curPage = 'dashboard', activeCat = 'all', activeSC = '';

function go(page, cat) {
  curPage = page;
  if (cat) activeCat = cat; else if (page === 'inventory') activeCat = 'all';
  activeSC = '';
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.getElementById('page-'+page).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n=>n.classList.remove('active'));
  const T = {dashboard:'Dashboard',inventory:'Inventory',checklists:'Checklists',events:'Event Packs',team:'Team Directory',schedules:'Rosters'};
  document.getElementById('page-title').textContent = T[page];
  document.getElementById('add-btn').style.display    = page==='inventory'  ? '':'none';
  document.getElementById('add-cl-btn').style.display = page==='checklists' ? '':'none';
  document.getElementById('add-ev-btn').style.display = page==='events'     ? '':'none';
  document.getElementById('add-sched-btn').style.display = page==='schedules' ? '':'none';
  document.getElementById('add-team-btn').style.display = page==='team' ? '':'none';
  if(page==='dashboard')  renderDash();
  if(page==='inventory')  renderInv();
  if(page==='checklists') renderCL();
  if(page==='events')     { evTabF='all'; renderEv(); }
  if(page==='team')       renderTeam();
  if(page==='schedules')  renderSched();
}

function updateBadges() {
  const cats = ['all','church','personal','event','other'];
  cats.forEach(c => {
    const el = document.getElementById('nb-'+c);
    if (el) el.textContent = c==='all' ? items.length : items.filter(x=>x.cat===c).length;
  });
  const elcl = document.getElementById('nb-cl'); if(elcl) elcl.textContent = lists.length;
  const elev = document.getElementById('nb-ev'); if(elev) elev.textContent = evPacks.length;
  const eltm = document.getElementById('nb-team'); if(eltm) eltm.textContent = Object.keys(usersMap).length;
  const elsc = document.getElementById('nb-sched'); if(elsc) elsc.textContent = schedules.length;
}

// ═══════════════════════════════════════
// DASHBOARD
// ═══════════════════════════════════════
function renderDash() {
  const totalQty = items.reduce((s,x)=>s+x.qty,0);
  const totalVal = items.reduce((s,x)=>s+(x.value||0)*x.qty,0).toLocaleString('en-US',{style:'currency',currency:'USD'});
  const low  = items.filter(x=>x.qty<=(x.lowAlert||3)&&x.qty>0).length;
  const out  = items.filter(x=>x.qty===0).length;
  const ttasks = lists.reduce((s,l)=>s+l.tasks.length,0);
  const dtasks = lists.reduce((s,l)=>s+l.tasks.filter(t=>t.done).length,0);
  const act  = evPacks.filter(e=>e.status==='active').length;

  document.getElementById('dash-stats').innerHTML = `
    <div class="stat-card" style="--accent:var(--gold)"><div class="stat-label">Total Items</div><div class="stat-val">${items.length}</div><div class="stat-sub">${totalVal} total value</div></div>
    <div class="stat-card" style="--accent:var(--rust)"><div class="stat-label">Low / Out of Stock</div><div class="stat-val" style="color:${low+out>0?'var(--rust)':'var(--sage)'}">${low+out}</div><div class="stat-sub">${out} out of stock</div></div>
    <div class="stat-card" style="--accent:var(--sage)"><div class="stat-label">Checklists</div><div class="stat-val">${lists.length}</div><div class="stat-sub">${dtasks}/${ttasks} tasks done</div></div>
    <div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Active Packs</div><div class="stat-val">${act}</div><div class="stat-sub">event packs deployed</div></div>`;

  document.getElementById('dash-act').innerHTML = activity.length
    ? activity.slice(0,8).map(a=>{
        const c=CC[a.cat]||CC.other, m=Math.round((Date.now()-a.ts)/60000);
        return `<div class="act-item"><div class="act-dot" style="background:${c.dot}"></div><span style="flex:1">${a.msg}</span><span style="font-size:11px;color:var(--ink-faint)">${m<1?'just now':m<60?m+'m ago':Math.round(m/60)+'h ago'}</span></div>`;
      }).join('')
    : '<div style="color:var(--ink-faint);font-size:13px;padding:1rem 0">No activity yet — start adding items!</div>';

  const cats = [...new Set(items.map(x=>x.cat))];
  const maxQ = Math.max(...cats.map(c=>items.filter(x=>x.cat===c).reduce((s,x)=>s+x.qty,0)),1);
  document.getElementById('dash-cats').innerHTML = cats.length
    ? cats.map(c=>{
        const cfg=CC[c]||CC.other, qty=items.filter(x=>x.cat===c).reduce((s,x)=>s+x.qty,0), cnt=items.filter(x=>x.cat===c).length;
        return `<div class="cat-bar"><div class="cat-bar-lbl"><span style="font-size:13px;font-weight:500">${cfg.label}</span><span style="color:var(--ink-muted)">${cnt} items · ${qty} units</span></div><div class="cat-bar-track"><div class="cat-bar-fill" style="width:${Math.round(qty/maxQ*100)}%;background:${cfg.dot}"></div></div></div>`;
      }).join('')
    : '<div style="color:var(--ink-faint);font-size:13px">No items yet.</div>';
}

// ═══════════════════════════════════════
// INVENTORY
// ═══════════════════════════════════════
function renderInv() {
  const q = (document.getElementById('g-search').value||'').toLowerCase();
  const sort = document.getElementById('sort-sel').value;
  const cats = ['all',...new Set(items.map(x=>x.cat))];

  // Category chips
  document.getElementById('cat-chips').innerHTML = cats.map(c=>`<span class="chip${activeCat===c?' active':''}" onclick="setCat('${c}')">${c==='all'?'All':(CC[c]?.label||c)}</span>`).join('');

  // Sub-cat row
  const scRow = document.getElementById('subcat-row');
  const scChips = document.getElementById('subcat-chips');
  if (activeCat !== 'all') {
    const inUse = [...new Set(items.filter(x=>x.cat===activeCat&&x.subCat).map(x=>x.subCat))];
    if (inUse.length) {
      scRow.style.display = '';
      const c = CC[activeCat]||CC.other;
      scChips.innerHTML = inUse.map(sc => {
        const active = activeSC===sc;
        return `<span class="chip${active?' active':''}" style="${active?`background:${c.bg};border-color:${c.dot};color:${c.col}`:''}" onclick="setSC('${sc}')">${sc}</span>`;
      }).join('') + (activeSC ? `<span class="chip" style="color:var(--rust);border-color:var(--rust-light)" onclick="setSC('')">✕ Clear</span>` : '');
    } else scRow.style.display = 'none';
  } else { scRow.style.display='none'; activeSC=''; }

  let fil = items.filter(it =>
    (activeCat==='all'||it.cat===activeCat) &&
    (!activeSC||it.subCat===activeSC) &&
    (it.name.toLowerCase().includes(q)||(it.notes||'').toLowerCase().includes(q)||(it.location||'').toLowerCase().includes(q))
  );
  if(sort==='name')      fil.sort((a,b)=>a.name.localeCompare(b.name));
  else if(sort==='qty-asc')  fil.sort((a,b)=>a.qty-b.qty);
  else if(sort==='qty-desc') fil.sort((a,b)=>b.qty-a.qty);
  else if(sort==='subcat')   fil.sort((a,b)=>(a.subCat||'').localeCompare(b.subCat||''));

  const fI = activeCat==='all'?items:items.filter(x=>x.cat===activeCat);
  const totalVal = fI.reduce((s,x)=>s+(x.value||0)*x.qty,0).toLocaleString('en-US',{style:'currency',currency:'USD'});
  document.getElementById('inv-stats').innerHTML = `
    <div class="stat-card" style="--accent:var(--gold)"><div class="stat-label">Items</div><div class="stat-val">${fI.length}</div><div class="stat-sub">${totalVal} total value</div></div>
    <div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Total Qty</div><div class="stat-val">${fI.reduce((s,x)=>s+x.qty,0)}</div></div>
    <div class="stat-card" style="--accent:var(--rust)"><div class="stat-label">Low Stock</div><div class="stat-val" style="color:${fI.filter(x=>x.qty<=(x.lowAlert||3)&&x.qty>0).length?'var(--rust)':'var(--ink)'}">${fI.filter(x=>x.qty<=(x.lowAlert||3)&&x.qty>0).length}</div></div>`;

  const el = document.getElementById('inv-items');
  if (!fil.length) { el.innerHTML=`<div class="empty-state" style="grid-column:1/-1"><div class="ei">⬡</div><h3>No items found</h3><p>Try a different filter, or add your first item above.</p></div>`; return; }

  el.innerHTML = fil.map(it => {
    const c = CC[it.cat]||CC.other;
    const isLow = it.qty<=(it.lowAlert||3)&&it.qty>0, isOut=it.qty===0;
    const valText = it.value ? `<div style="font-size:12px;color:var(--gold-dark);font-weight:600;margin-top:4px">$${(it.value*it.qty).toFixed(2)} total</div>` : '';
    const imgHtml = it.image ? `<div style="height:140px;background:url(${it.image}) center/cover;border-bottom:1px solid var(--border);margin:-1.25rem -1.25rem 1rem;width:calc(100% + 2.5rem);"></div>` : '';
    return `<div class="item-card">
      ${isOut?'<div class="low-warning">Out of stock</div>':isLow?'<div class="low-warning" style="background:var(--gold-dark)">Low stock</div>':''}
      ${imgHtml}
      <div class="item-card-top">
        <div class="item-cat-dot" style="background:${c.dot}"></div>
        <div class="item-name">
          ${it.name}
          ${it.subCat?`<span class="item-subcat-badge" style="background:${c.bg};color:${c.col}">${it.subCat}</span>`:''}
          ${valText}
        </div>
        <div class="item-badge" style="background:${c.bg};color:${c.col}">${c.label}</div>
      </div>
      ${it.location||it.notes?`<div class="item-notes">${[it.location,it.notes].filter(Boolean).join(' · ')}</div>`:''}
      <div class="item-card-bottom">
        <div class="qty-control">
          <button class="qty-btn" onclick="chgQty('${it.id}',-1)">−</button>
          <div class="qty-val ${isOut?'low':isLow?'low':'ok'}">${it.qty}</div>
          <button class="qty-btn" onclick="chgQty('${it.id}',1)">+</button>
        </div>
        <div class="card-actions">
          <button class="btn sm" onclick="openEdit('${it.id}')">Edit</button>
          <button class="btn sm danger" onclick="delItem('${it.id}')">✕</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function setCat(c) { activeCat=c; activeSC=''; renderInv(); }
function setSC(sc) { activeSC=sc; renderInv(); }
async function chgQty(id,d){
  if (!currentUser) { showAuthModal("Please sign in or create an account to edit item quantities."); return; }
  const it=items.find(x=>x.id===id);
  await db.collection('items').doc(id).update({qty: Math.max(0,it.qty+d)});
  logAct(`${d>0?'Added':'Removed'} 1 × ${it.name}`,it.cat);
}
async function delItem(id){
  if (!currentUser) { showAuthModal("Please sign in or create an account to delete items."); return; }
  const it=items.find(x=>x.id===id);
  if(!confirm(`Delete "${it.name}"?`))return;
  await db.collection('items').doc(id).delete();
  logAct(`Removed ${it.name}`,it.cat);
}

// ═══════════════════════════════════════
// SUB-CAT PANEL (modal)
// ═══════════════════════════════════════
let selSC = '';

function buildSCPanel(cat, pre) {
  selSC = pre || '';
  const c = CC[cat]||CC.other;
  const scs = getSC(cat);

  const opts = `<option value="">— None —</option>` + 
               scs.map(sc => `<option value="${sc}" ${sc===selSC?'selected':''}>${sc}</option>`).join('') +
               `<option value="_add_new_">+ Add New...</option>`;

  return `<div class="field">
    <label>Sub-Category</label>
    <select id="f-subcat" onchange="handleSCChange('${cat}')" style="width:100%;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-sm);font-family:'DM Sans',sans-serif;font-size:14px;background:var(--cream);color:var(--ink)">
      ${opts}
    </select>
  </div>`;
}

function handleSCChange(cat) {
  const el = document.getElementById('f-subcat');
  if (el.value === '_add_new_') {
    const n = prompt(`Enter new sub-category for ${CC[cat]?.label||cat}:`);
    if (n && n.trim()) {
      const scs = getSC(cat);
      if (!scs.includes(n.trim())) {
        scs.push(n.trim());
        saveSC(cat, scs);
      }
      selSC = n.trim();
    } else {
      selSC = ''; // cancelled
    }
    document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(cat, selSC);
  } else {
    selSC = el.value;
  }
}

function onCatChange() {
  selSC = '';
  const cat = document.getElementById('f-cat').value;
  document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(cat, '');
  const locWrap = document.getElementById('wrap-location');
  if (locWrap) locWrap.style.display = (cat === 'church') ? '' : 'none';
}

// ═══════════════════════════════════════
// ITEM MODAL
// ═══════════════════════════════════════
let editId = null;
let imgB64 = '';

function handleImageSelect(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = function(evt) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      const MAX_SIZE = 400;
      let w = img.width, h = img.height;
      if (w > h) { if (w > MAX_SIZE) { h *= MAX_SIZE / w; w = MAX_SIZE; } } 
      else { if (h > MAX_SIZE) { w *= MAX_SIZE / h; h = MAX_SIZE; } }
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      imgB64 = canvas.toDataURL('image/jpeg', 0.8);
      document.getElementById('img-preview').style.backgroundImage = `url(${imgB64})`;
      document.getElementById('img-preview').style.display = 'block';
      document.getElementById('img-prompt').style.display = 'none';
      document.getElementById('img-clear-btn').style.display = 'block';
      document.getElementById('img-zone').style.borderColor = 'var(--gold)';
    }
    img.src = evt.target.result;
  }
  reader.readAsDataURL(file);
}

function clearImage() {
  imgB64 = '';
  document.getElementById('f-img').value = '';
  document.getElementById('img-preview').style.display = 'none';
  document.getElementById('img-prompt').style.display = 'flex';
  document.getElementById('img-clear-btn').style.display = 'none';
  document.getElementById('img-zone').style.borderColor = '';
}

function updateLocationList() {
  const locs = [...new Set(items.map(x=>x.location).filter(Boolean))];
  const el = document.getElementById('location-list');
  if(el) el.innerHTML = locs.map(l => `<option value="${l}">`).join('');
}

function openAddModal() {
  if (!currentUser) { showAuthModal("Please sign in or create an account to add new items."); return; }
  editId=null; selSC=''; clearImage();
  document.getElementById('item-modal-title').textContent='Add New Item';
  ['f-name','f-location','f-notes','f-value'].forEach(id=>{if(document.getElementById(id))document.getElementById(id).value=''});
  document.getElementById('f-cat').value='church';
  document.getElementById('f-qty').value=1;
  document.getElementById('f-low').value=3;
  document.getElementById('f-cond').value='good';
  document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel('church','');
  const locWrap = document.getElementById('wrap-location');
  if (locWrap) locWrap.style.display = '';
  document.getElementById('item-modal').classList.add('open');
  setTimeout(()=>document.getElementById('f-name').focus(),100);
}

function openEdit(id) {
  if (!currentUser) { showAuthModal("Please sign in or create an account to edit items."); return; }
  editId=id; clearImage();
  const it=items.find(x=>x.id===id); selSC=it.subCat||'';
  if (it.image) {
    imgB64 = it.image;
    document.getElementById('img-preview').style.backgroundImage = `url(${imgB64})`;
    document.getElementById('img-preview').style.display = 'block';
    document.getElementById('img-prompt').style.display = 'none';
    document.getElementById('img-clear-btn').style.display = 'block';
    document.getElementById('img-zone').style.borderColor = 'var(--gold)';
  }
  document.getElementById('item-modal-title').textContent='Edit Item';
  document.getElementById('f-name').value=it.name;
  document.getElementById('f-cat').value=it.cat;
  document.getElementById('f-qty').value=it.qty;
  document.getElementById('f-location').value=it.location||'';
  document.getElementById('f-notes').value=it.notes||'';
  document.getElementById('f-low').value=it.lowAlert||3;
  document.getElementById('f-cond').value=it.condition||'good';
  if(document.getElementById('f-value')) document.getElementById('f-value').value=it.value||'';
  document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(it.cat, it.subCat||'');
  const locWrap = document.getElementById('wrap-location');
  if (locWrap) locWrap.style.display = (it.cat === 'church') ? '' : 'none';
  document.getElementById('item-modal').classList.add('open');
}

function closeItemModal(){ document.getElementById('item-modal').classList.remove('open'); }

async function saveItem(keepOpen = false){
  if (!currentUser) { showAuthModal("Please sign in or create an account to save items."); return; }
  const name=document.getElementById('f-name').value.trim(); if(!name){document.getElementById('f-name').focus();return;}
  const cat=document.getElementById('f-cat').value;
  const loc = cat === 'church' ? document.getElementById('f-location').value.trim() : '';
  const val = document.getElementById('f-value') ? (+document.getElementById('f-value').value || 0) : 0;
  
  const data={
    name,cat,subCat:selSC||'',
    qty:+document.getElementById('f-qty').value,
    location:loc,notes:document.getElementById('f-notes').value.trim(),
    lowAlert:+document.getElementById('f-low').value,
    condition:document.getElementById('f-cond').value,
    value: val,
    image: imgB64
  };
  
  if(editId){
    await db.collection('items').doc(editId).update(data);
    logAct(`Updated ${name}`,cat);
  } else {
    await db.collection('items').add(data);
    logAct(`Added ${name}`,cat);
  }
  
  if (keepOpen && !editId) {
    ['f-name','f-location','f-notes','f-value'].forEach(id=>{if(document.getElementById(id))document.getElementById(id).value=''});
    document.getElementById('f-qty').value=1;
    clearImage();
    document.getElementById('f-name').focus();
  } else {
    closeItemModal();
  }
}

async function saveQuickAdd() {
  if (!currentUser) { showAuthModal("Please sign in or create an account to quick-add new items."); return; }
  const name = document.getElementById('qa-name').value.trim();
  if(!name){ document.getElementById('qa-name').focus(); return; }
  const cat = document.getElementById('qa-cat').value;
  const qty = +document.getElementById('qa-qty').value || 1;
  await db.collection('items').add({ name, cat, subCat:'', qty, location:'', notes:'', lowAlert:3, condition:'good', value:0, image:'' });
  logAct(`Quick Added ${name}`, cat);
  document.getElementById('qa-name').value = '';
  document.getElementById('qa-qty').value = 1;
  document.getElementById('qa-name').focus();
}

// ═══════════════════════════════════════
// CHECKLISTS
// ═══════════════════════════════════════
let curClId=null;

function renderCL(){
  const el=document.getElementById('cl-cards');
  if(!lists.length){el.innerHTML=`<div class="empty-state" style="grid-column:1/-1"><div class="ei">☰</div><h3>No checklists yet</h3><p>Create one for church, events, or personal tasks.</p></div>`;return;}
  el.innerHTML=lists.map(cl=>{
    const done=cl.tasks.filter(t=>t.done).length,tot=cl.tasks.length,pct=tot?Math.round(done/tot*100):0,c=CC[cl.cat]||CC.other;
    return `<div class="cl-card" onclick="openCl('${cl.id}')">
      <div class="cl-stripe" style="background:${c.dot}"></div>
      <div class="cl-inner">
        <div class="cl-head">
          <div><div class="cl-name">${cl.name}</div><div class="cl-meta">${cl.desc||(c.label+' · '+tot+' task'+(tot!==1?'s':''))}</div></div>
          <div class="item-badge" style="background:${c.bg};color:${c.col}">${c.label}</div>
        </div>
        ${tot?`<div class="cl-prog-wrap"><div class="cl-prog-bar"><div class="cl-prog-fill" style="width:${pct}%;background:${c.dot}"></div></div><div class="cl-prog-lbl">${done} of ${tot} done · ${pct}%</div></div>`:'<div class="cl-prog-lbl" style="margin-top:8px">No tasks yet — click to add some</div>'}
      </div>
    </div>`;
  }).join('');
}

function openAddClModal(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to create checklists."); return; }
  ['cl-f-name','cl-f-desc'].forEach(id=>document.getElementById(id).value='');document.getElementById('cl-f-cat').value='church';document.getElementById('new-cl-modal').classList.add('open');setTimeout(()=>document.getElementById('cl-f-name').focus(),100);
}
async function createChecklist(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to create checklists."); return; }
  const n=document.getElementById('cl-f-name').value.trim();if(!n)return;const cat=document.getElementById('cl-f-cat').value;await db.collection('lists').add({name:n,cat,desc:document.getElementById('cl-f-desc').value.trim(),tasks:[]});logAct(`Created checklist: ${n}`,cat);document.getElementById('new-cl-modal').classList.remove('open');
}
function openCl(id){curClId=id;document.getElementById('cl-det-name').textContent=lists.find(x=>x.id===id).name;document.getElementById('new-task-in').value='';document.getElementById('cl-task-assignee').innerHTML='<option value="">-- Assign --</option>'+Object.values(usersMap).map(u=>`<option value="${u.uid}">${u.name}</option>`).join('');document.getElementById('cl-det-modal').classList.add('open');renderClTasks();setTimeout(()=>document.getElementById('new-task-in').focus(),100);}
function closeClDet(){document.getElementById('cl-det-modal').classList.remove('open');curClId=null;renderCL();}
function renderClTasks(){const cl=lists.find(x=>x.id===curClId);if(!cl)return;const d=cl.tasks.filter(t=>t.done).length,t=cl.tasks.length,p=t?Math.round(d/t*100):0;document.getElementById('cl-det-cnt').textContent=`${d}/${t}`;document.getElementById('cl-det-fill').style.width=p+'%';document.getElementById('cl-det-pct').textContent=p+'%';document.getElementById('cl-task-list').innerHTML=cl.tasks.length?cl.tasks.map((t,i)=>`<div class="cl-item"><div class="cl-check${t.done?' checked':''}" onclick="togTask(${i})">✓</div><div class="cl-item-text${t.done?' done':''}">${t.text}</div>${t.assigneeName?`<div style="font-size:11px;background:var(--sky-light);color:var(--sky);padding:2px 6px;border-radius:4px;margin-right:8px">${t.assigneeName}</div>`:''}<button class="btn sm danger" style="padding:3px 8px" onclick="rmTask(${i})">✕</button></div>`).join(''):`<div style="padding:1rem 0;color:var(--ink-faint);font-size:13px;text-align:center">Add your first task above ↑</div>`;}
async function addTask(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to modify checklist tasks."); return; }
  const v=document.getElementById('new-task-in').value.trim();if(!v||!curClId)return;const uid=document.getElementById('cl-task-assignee').value;const uname=uid?usersMap[uid]?.name:'';const cl=lists.find(x=>x.id===curClId);cl.tasks.push({text:v,done:false,assigneeUid:uid,assigneeName:uname});document.getElementById('new-task-in').value='';await db.collection('lists').doc(curClId).update({tasks: cl.tasks});
}
async function togTask(i){
  if (!currentUser) { showAuthModal("Please sign in or create an account to modify checklist tasks."); return; }
  const cl=lists.find(x=>x.id===curClId);cl.tasks[i].done=!cl.tasks[i].done;await db.collection('lists').doc(curClId).update({tasks: cl.tasks});
}
async function rmTask(i){
  if (!currentUser) { showAuthModal("Please sign in or create an account to modify checklist tasks."); return; }
  const cl=lists.find(x=>x.id===curClId);cl.tasks.splice(i,1);await db.collection('lists').doc(curClId).update({tasks: cl.tasks});
}
async function clearDone(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to modify checklist tasks."); return; }
  const cl=lists.find(x=>x.id===curClId);const nt=cl.tasks.filter(t=>!t.done);await db.collection('lists').doc(curClId).update({tasks: nt});
}
async function deleteChecklist(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to delete checklists."); return; }
  const cl=lists.find(x=>x.id===curClId);if(!confirm(`Delete "${cl.name}"?`))return;await db.collection('lists').doc(curClId).delete();closeClDet();
}

// ═══════════════════════════════════════
// EVENT PACKS
// ═══════════════════════════════════════
let curEvId=null,editEvId=null,evTabF='all';
const EVS={draft:{label:'Draft',pill:'status-draft',bar:'#B0ADA6'},active:{label:'Deployed',pill:'status-active',bar:'#4A6741'},returned:{label:'Returned',pill:'status-returned',bar:'#2E5F8A'}};

function switchEvTab(t){evTabF=t;document.querySelectorAll('.ev-tab').forEach((el,i)=>el.classList.toggle('active',['all','active','draft','returned'][i]===t));renderEv();}
function renderEv(){
  const packs=evTabF==='all'?evPacks:evPacks.filter(e=>e.status===evTabF);
  const ap=evPacks.filter(e=>e.status==='active').length,io=evPacks.filter(e=>e.status==='active').reduce((s,e)=>s+e.packItems.reduce((ss,p)=>ss+p.needed,0),0);
  document.getElementById('ev-stats').innerHTML=`<div class="stat-card" style="--accent:var(--gold)"><div class="stat-label">Total Packs</div><div class="stat-val">${evPacks.length}</div></div><div class="stat-card" style="--accent:var(--sage)"><div class="stat-label">Active</div><div class="stat-val" style="color:${ap>0?'var(--sage)':'var(--ink)'}">${ap}</div></div><div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Units Out</div><div class="stat-val">${io}</div></div>`;
  const el=document.getElementById('ev-cards');
  if(!packs.length){el.innerHTML=`<div class="empty-state" style="grid-column:1/-1"><div class="ei">◈</div><h3>No event packs</h3><p>Create a pack to bundle items + a checklist for any event.</p></div>`;return;}
  el.innerHTML=packs.map(ev=>{
    const st=EVS[ev.status]||EVS.draft,ds=ev.date?new Date(ev.date+'T12:00:00').toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'}):'';
    const rows=ev.packItems.slice(0,3).map(pi=>{const inv=items.find(x=>x.id===pi.itemId);if(!inv)return'';const c=CC[inv.cat]||CC.other,ok=ev.status==='active'||inv.qty>=pi.needed;return`<div class="ev-item-row"><div class="ev-dot" style="background:${c.dot}"></div><span class="ev-item-name">${inv.name}${inv.subCat?` <span style="font-size:10px;opacity:.65">(${inv.subCat})</span>`:''}</span><span class="ev-item-qty">×${pi.needed}</span><span class="ev-avail ${ok?'avail-ok':'avail-low'}">${ok?'✓ OK':'⚠ Low'}</span></div>`;}).join('');
    return`<div class="event-card" onclick="openEvDet('${ev.id}')"><div class="ev-hdr"><div class="ev-status-bar" style="background:${st.bar}"></div><div class="ev-title">${ev.name}</div><div class="ev-desc">${ev.desc||ev.location||''}</div><div class="ev-meta"><span class="status-pill ${st.pill}">${st.label}</span>${ds?`<span class="ev-date">📅 ${ds}</span>`:''}<span class="ev-date">📦 ${ev.packItems.length} items</span>${ev.checklistId?'<span class="ev-date">☰ checklist</span>':''}</div></div><div class="ev-body">${rows}${ev.packItems.length>3?`<div style="font-size:12px;color:var(--ink-faint);padding:6px 0">+ ${ev.packItems.length-3} more…</div>`:''}</div><div class="ev-footer">${ev.status==='draft'?`<button class="deploy-btn go" onclick="event.stopPropagation();qDeploy('${ev.id}')">🚀 Deploy</button>`:''}${ev.status==='active'?`<button class="deploy-btn ret" onclick="event.stopPropagation();qReturn('${ev.id}')">↩ Return</button>`:''}${ev.status==='returned'?'<span style="font-size:12px;color:var(--ink-faint)">Completed</span>':''}<button class="btn sm" onclick="event.stopPropagation();openEvCreate('${ev.id}')">Edit</button></div></div>`;
  }).join('');
}

async function deployP(id){
  if (!currentUser) { showAuthModal("Please sign in or create an account to deploy event packs."); return; }
  const ev=evPacks.find(x=>x.id===id);if(ev.status==='active')return;const batch=db.batch();ev.packItems.forEach(pi=>{const inv=items.find(x=>x.id===pi.itemId);if(inv)batch.update(db.collection('items').doc(inv.id),{qty:Math.max(0,inv.qty-pi.needed)});});batch.update(db.collection('events').doc(id),{status:'active',deployedAt:Date.now()});await batch.commit();logAct(`Deployed pack: ${ev.name}`,ev.cat);
}
async function returnP(id){
  if (!currentUser) { showAuthModal("Please sign in or create an account to return event packs."); return; }
  const ev=evPacks.find(x=>x.id===id);if(ev.status!=='active')return;const batch=db.batch();ev.packItems.forEach(pi=>{const inv=items.find(x=>x.id===pi.itemId);if(inv)batch.update(db.collection('items').doc(inv.id),{qty:inv.qty+pi.needed});});batch.update(db.collection('events').doc(id),{status:'returned',returnedAt:Date.now()});await batch.commit();logAct(`Returned pack: ${ev.name}`,ev.cat);
}
function qDeploy(id){
  if (!currentUser) { showAuthModal("Please sign in or create an account to deploy event packs."); return; }
  if(!confirm('Deploy this pack? Item quantities will be deducted from inventory.'))return;deployP(id);
}
function qReturn(id){
  if (!currentUser) { showAuthModal("Please sign in or create an account to return event packs."); return; }
  if(!confirm('Mark as returned? Items will be added back to inventory.'))return;returnP(id);
}
function handleEvAct(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to manage event packs."); return; }
  const ev=evPacks.find(x=>x.id===curEvId);if(ev.status==='draft'){if(!confirm('Deploy this pack?'))return;deployP(curEvId);}else if(ev.status==='active'){if(!confirm('Mark as returned?'))return;returnP(curEvId);}
}
function openEvDet(id){curEvId=id;document.getElementById('ev-det-modal').classList.add('open');renderEvDet();}
function renderEvDet(){
  const ev=evPacks.find(x=>x.id===curEvId);if(!ev)return;const st=EVS[ev.status]||EVS.draft,ds=ev.date?new Date(ev.date+'T12:00:00').toLocaleDateString('en-CA',{month:'short',day:'numeric',year:'numeric'}):'';
  document.getElementById('ev-det-name').textContent=ev.name;
  document.getElementById('ev-det-meta').textContent=[ds,ev.location,ev.desc].filter(Boolean).join(' · ');
  document.getElementById('ev-det-status').innerHTML=`<span class="status-pill ${st.pill}">${st.label}</span>`;
  const btn=document.getElementById('ev-act-btn');
  if(ev.status==='draft'){btn.textContent='🚀 Deploy Pack';btn.className='deploy-btn go';btn.style.display='';}
  else if(ev.status==='active'){btn.textContent='↩ Mark Returned';btn.className='deploy-btn ret';btn.style.display='';}
  else btn.style.display='none';
  document.getElementById('ev-det-items').innerHTML=ev.packItems.length?ev.packItems.map(pi=>{const inv=items.find(x=>x.id===pi.itemId);if(!inv)return'';const c=CC[inv.cat]||CC.other,ok=inv.qty>=pi.needed||ev.status==='active';return`<div class="ev-item-row"><div class="ev-dot" style="background:${c.dot}"></div><span class="ev-item-name">${inv.name}${inv.subCat?` <span style="font-size:11px;opacity:.7">(${inv.subCat})</span>`:''}</span><span style="font-size:12px;color:var(--ink-muted)">need ${pi.needed} · have ${inv.qty}</span><span class="ev-avail ${ok?'avail-ok':'avail-low'}">${ok?'✓':'⚠ Short'}</span></div>`;}).join(''):'<div style="font-size:13px;color:var(--ink-faint);padding:8px 0">No items in this pack.</div>';
  const cw=document.getElementById('ev-det-cl-wrap');
  if(ev.checklistId){const cl=lists.find(x=>x.id===ev.checklistId);cw.style.display='';if(cl){const d=cl.tasks.filter(t=>t.done).length;document.getElementById('ev-det-cl').innerHTML=`<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--cream);border-radius:var(--r-sm);border:1px solid var(--border);cursor:pointer" onclick="closeEvDet();openCl('${cl.id}')"><span style="flex:1;font-size:14px;font-weight:500">${cl.name}</span><span style="font-size:13px;color:var(--ink-muted)">${d}/${cl.tasks.length} done</span><span style="font-size:13px;color:var(--gold-dark)">Open →</span></div>`;}}else cw.style.display='none';
}
function closeEvDet(){document.getElementById('ev-det-modal').classList.remove('open');curEvId=null;renderEv();}
async function deleteEv(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to delete event packs."); return; }
  const ev=evPacks.find(x=>x.id===curEvId);if(!confirm(`Delete "${ev.name}"?`))return;if(ev.status==='active'&&!confirm('Pack is deployed — items will NOT be returned. Continue?'))return;await db.collection('events').doc(curEvId).delete();closeEvDet();
}
function openEvCreate(editId){
  if (!currentUser) { showAuthModal("Please sign in or create an account to create or edit event packs."); return; }
  editEvId=editId||null;const ev=editId?evPacks.find(x=>x.id===editId):null;
  document.getElementById('ev-modal-title').textContent=ev?'Edit Event Pack':'New Event Pack';
  document.getElementById('ev-f-name').value=ev?.name||'';document.getElementById('ev-f-cat').value=ev?.cat||'church';document.getElementById('ev-f-date').value=ev?.date||'';document.getElementById('ev-f-loc').value=ev?.location||'';document.getElementById('ev-f-desc').value=ev?.desc||'';
  document.getElementById('ev-picker').innerHTML=items.length?items.map(it=>{const c=CC[it.cat]||CC.other,ex=ev?.packItems.find(p=>p.itemId===it.id),sub=it.subCat?` <span style="font-size:11px;opacity:.65">(${it.subCat})</span>`:'';return`<div class="pack-row"><input type="checkbox" id="pk-${it.id}" ${ex?'checked':''}><div class="ev-dot" style="background:${c.dot}"></div><label for="pk-${it.id}" style="flex:1;cursor:pointer;font-size:13px">${it.name}${sub}</label><span style="font-size:11px;color:var(--ink-faint);margin-right:4px">stock:${it.qty}</span><input type="number" class="pack-qty-in" id="pq-${it.id}" value="${ex?.needed||1}" min="1"></div>`;}).join(''):'<div style="padding:1rem;font-size:13px;color:var(--ink-faint)">Add items to inventory first.</div>';
  document.getElementById('ev-f-cl').innerHTML='<option value="">— None —</option>'+lists.map(cl=>`<option value="${cl.id}" ${ev?.checklistId===cl.id?'selected':''}>${cl.name}</option>`).join('');
  document.getElementById('ev-create-modal').classList.add('open');setTimeout(()=>document.getElementById('ev-f-name').focus(),100);
}
function closeEvCreate(){document.getElementById('ev-create-modal').classList.remove('open');editEvId=null;}
async function saveEv(){
  if (!currentUser) { showAuthModal("Please sign in or create an account to save event packs."); return; }
  const name=document.getElementById('ev-f-name').value.trim();if(!name){document.getElementById('ev-f-name').focus();return;}
  const packItems=items.filter(it=>document.getElementById('pk-'+it.id)?.checked).map(it=>({itemId:it.id,needed:Math.max(1,+document.getElementById('pq-'+it.id).value||1)}));
  const data={name,cat:document.getElementById('ev-f-cat').value,date:document.getElementById('ev-f-date').value,location:document.getElementById('ev-f-loc').value.trim(),desc:document.getElementById('ev-f-desc').value.trim(),checklistId:document.getElementById('ev-f-cl').value||null,packItems};
  if(editEvId){await db.collection('events').doc(editEvId).update(data);logAct(`Updated pack: ${name}`,data.cat);}
  else{await db.collection('events').add({status:'draft',createdAt:Date.now(),...data});logAct(`Created pack: ${name}`,data.cat);}
  closeEvCreate();
}

// ═══════════════════════════════════════
// TEAM DIRECTORY
// ═══════════════════════════════════════
let curTeamUid = null;

function renderTeam() {
  const users = Object.values(usersMap);
  document.getElementById('team-stats').innerHTML = `
    <div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Total Members</div><div class="stat-val">${users.length}</div></div>
    <div class="stat-card" style="--accent:var(--gold)"><div class="stat-label">Admins</div><div class="stat-val">${users.filter(u=>u.role==='admin').length}</div></div>
  `;
  const el = document.getElementById('team-cards');
  if(!users.length){ el.innerHTML='<div class="empty-state" style="grid-column:1/-1">No team members.</div>'; return; }
  
  el.innerHTML = users.map(u => `
    <div class="item-card">
      <div class="item-card-top">
        <div class="item-cat-dot" style="background:var(--sky)"></div>
        <div class="item-name">${u.name} <span style="font-size:12px;color:var(--ink-muted);font-weight:400">(${u.email})</span></div>
        <div class="item-badge" style="background:var(--sky-light);color:var(--sky)">${u.role}</div>
      </div>
      ${u.group ? `<div class="item-notes">Group: <b>${u.group}</b></div>` : ''}
      <div class="item-card-bottom" style="margin-top:1rem">
        <div class="card-actions">
          ${userRole==='admin' ? `<button class="btn sm" onclick="openTeamModal('${u.uid}')">Edit Role</button>` : ''}
        </div>
      </div>
    </div>
  `).join('');
}

function openTeamModal(uid) {
  if (!currentUser) { showAuthModal("Please sign in or create an account to edit team member roles."); return; }
  curTeamUid = uid;
  const u = usersMap[uid];
  document.getElementById('tm-f-name').value = u.name || '';
  document.getElementById('tm-f-group').value = u.group || '';
  document.getElementById('tm-f-role').value = u.role || 'member';
  document.getElementById('team-modal').classList.add('open');
}
function closeTeamModal() { document.getElementById('team-modal').classList.remove('open'); curTeamUid = null; }
async function saveTeamMember() {
  if (!currentUser) { showAuthModal("Please sign in or create an account to edit team member roles."); return; }
  if (!curTeamUid) return;
  await db.collection('users').doc(curTeamUid).update({
    name: document.getElementById('tm-f-name').value.trim(),
    group: document.getElementById('tm-f-group').value.trim(),
    role: document.getElementById('tm-f-role').value
  });
  closeTeamModal();
}

function openInviteModal() {
  if (!currentUser) {
    showAuthModal("Please sign in or create an account to invite team members.");
    return;
  }
  
  const origin = window.location.origin;
  const inviteLink = origin.includes('localhost') || origin.includes('127.0.0.1')
    ? 'https://inventory-49e8a.web.app' 
    : origin;

  const linkInput = document.getElementById('invite-link-input');
  const msgInput = document.getElementById('invite-msg-input');
  
  if (linkInput) linkInput.value = inviteLink;
  if (msgInput) {
    msgInput.value = `Hey team! Join our Inventarium workspace to keep our inventory, checklists, and rosters in sync.\n\nRegister your account here:\n${inviteLink}\n\nOnce you sign up, let me know so I can activate your system permissions!`;
  }
  
  document.getElementById('invite-modal').classList.add('open');
}

function closeInviteModal() {
  document.getElementById('invite-modal').classList.remove('open');
}

function copyInviteLink() {
  const linkInput = document.getElementById('invite-link-input');
  if (!linkInput) return;
  linkInput.select();
  linkInput.setSelectionRange(0, 99999);
  navigator.clipboard.writeText(linkInput.value).then(() => {
    const btn = document.getElementById('copy-invite-btn');
    if (!btn) return;
    const originalText = btn.textContent;
    btn.textContent = 'Copied! ✓';
    const originalBg = btn.style.background;
    const originalBc = btn.style.borderColor;
    btn.style.background = 'var(--success)';
    btn.style.borderColor = 'var(--success)';
    setTimeout(() => {
      btn.textContent = originalText;
      btn.style.background = originalBg;
      btn.style.borderColor = originalBc;
    }, 2000);
  });
}

function copyInviteMsg() {
  const msgInput = document.getElementById('invite-msg-input');
  if (!msgInput) return;
  msgInput.select();
  navigator.clipboard.writeText(msgInput.value).then(() => {
    const btn = document.getElementById('copy-msg-btn');
    if (!btn) return;
    const originalText = btn.textContent;
    btn.textContent = 'Copied Message! ✓';
    const originalBg = btn.style.background;
    const originalColor = btn.style.color;
    const originalBc = btn.style.borderColor;
    btn.style.background = 'var(--success)';
    btn.style.color = '#fff';
    btn.style.borderColor = 'var(--success)';
    setTimeout(() => {
      btn.textContent = originalText;
      btn.style.background = originalBg;
      btn.style.color = originalColor;
      btn.style.borderColor = originalBc;
    }, 2000);
  });
}

// ═══════════════════════════════════════
// SCHEDULES
// ═══════════════════════════════════════
let curSchedId = null;
let curSchedRoles = [];

function renderSched() {
  const el = document.getElementById('sched-cards');
  if(!schedules.length){ el.innerHTML='<div class="empty-state" style="grid-column:1/-1"><div class="ei">📅</div><h3>No rosters yet</h3><p>Create a schedule to assign roles to your team.</p></div>'; return; }
  
  el.innerHTML = schedules.map(s => `
    <div class="event-card" onclick="openSchedModal('${s.id}')">
      <div class="ev-hdr">
        <div class="ev-status-bar" style="background:var(--sky)"></div>
        <div class="ev-title">${s.name}</div>
        <div class="ev-meta"><span class="ev-date">📅 ${s.date} ${s.time||''}</span></div>
      </div>
      <div class="ev-body" style="margin-top:10px">
        ${s.roles.map(r => `<div class="ev-item-row"><span style="font-weight:500;min-width:120px;font-size:13px">${r.role}</span><span style="color:var(--ink-muted);font-size:13px">${r.assigneeName || 'Unassigned'}</span></div>`).join('')}
      </div>
      <div class="ev-footer">
        ${userRole==='admin'||userRole==='leader' ? `<button class="btn sm" onclick="event.stopPropagation();openSchedModal('${s.id}')">Edit Roster</button>` : ''}
      </div>
    </div>
  `).join('');
}

function renderSchedRoles() {
  document.getElementById('sch-roles-list').innerHTML = curSchedRoles.map((r,i) => `
    <div class="ev-item-row" style="margin-top:6px">
      <span style="font-weight:500;flex:1">${r.role}</span>
      <span style="color:var(--ink-muted);flex:1">${r.assigneeName || 'Unassigned'}</span>
      <button class="btn sm danger" style="padding:2px 6px" onclick="rmSchedRole(${i})">✕</button>
    </div>
  `).join('');
}

function openSchedModal(id = null) {
  if (!currentUser) { showAuthModal("Please sign in or create an account to create or edit rosters."); return; }
  curSchedId = id;
  const s = id ? schedules.find(x=>x.id===id) : null;
  document.getElementById('sched-modal-title').textContent = s ? 'Edit Roster' : 'New Roster';
  document.getElementById('sch-f-name').value = s?.name || '';
  document.getElementById('sch-f-date').value = s?.date || '';
  document.getElementById('sch-f-time').value = s?.time || '';
  curSchedRoles = s ? [...s.roles] : [];
  
  document.getElementById('sch-new-person').innerHTML = '<option value="">-- Unassigned --</option>' + 
    Object.values(usersMap).map(u => `<option value="${u.uid}">${u.name}</option>`).join('');
    
  renderSchedRoles();
  document.getElementById('sched-modal').classList.add('open');
}

function closeSchedModal() { document.getElementById('sched-modal').classList.remove('open'); curSchedId = null; }

function addSchedRole() {
  if (!currentUser) { showAuthModal("Please sign in or create an account to modify rosters."); return; }
  const r = document.getElementById('sch-new-role').value.trim();
  if(!r) return;
  const uId = document.getElementById('sch-new-person').value;
  const uName = uId ? usersMap[uId]?.name : '';
  curSchedRoles.push({ role: r, assigneeUid: uId, assigneeName: uName });
  document.getElementById('sch-new-role').value = '';
  renderSchedRoles();
}
function rmSchedRole(i) {
  if (!currentUser) { showAuthModal("Please sign in or create an account to modify rosters."); return; }
  curSchedRoles.splice(i,1); renderSchedRoles();
}

async function saveSched() {
  if (!currentUser) { showAuthModal("Please sign in or create an account to save rosters."); return; }
  const name = document.getElementById('sch-f-name').value.trim();
  if(!name) return;
  const data = {
    name, date: document.getElementById('sch-f-date').value, time: document.getElementById('sch-f-time').value,
    roles: curSchedRoles
  };
  if(curSchedId) await db.collection('schedules').doc(curSchedId).update(data);
  else await db.collection('schedules').add({ createdAt: Date.now(), ...data });
  closeSchedModal();
}

// ═══════════════════════════════════════
// MISC
// ═══════════════════════════════════════
function handleSearch(){ if(curPage==='inventory') renderInv(); }
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal-overlay.open, .drawer-overlay.open, .sidebar.open').forEach(m=>{
  m.classList.remove('open');
  const bd = document.getElementById('sidebar-backdrop');
  if (bd) bd.style.display = 'none';
});});

// MOBILE NAVIGATION MENU
function toggleMobileSidebar() {
  const sb = document.querySelector('.sidebar');
  const bd = document.getElementById('sidebar-backdrop');
  if (sb) {
    const isOpen = sb.classList.toggle('open');
    if (bd) bd.style.display = isOpen ? 'block' : 'none';
  }
}

// Automatically close mobile menu drawer on nav select
document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    if (window.innerWidth <= 768) {
      const sb = document.querySelector('.sidebar');
      const bd = document.getElementById('sidebar-backdrop');
      if (sb) sb.classList.remove('open');
      if (bd) bd.style.display = 'none';
    }
  });
});

// INIT
updateLocationList();
updateBadges();
renderDash();
