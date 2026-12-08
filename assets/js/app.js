// ═══════════════════════════════════════
// WORKSPACE MODES (NO HARDCODED CATEGORIES)
// ═══════════════════════════════════════
const MODES = {
  personal: {
    id: 'personal',
    label: 'Personal',
    shortLabel: 'Personal',
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/><path d="M9.5 21v-6h5v6"/></svg>`,
    sub: 'Personal Inventory + Lists',
    accent: '#2563EB',
    accentSoft: 'rgba(37, 99, 235, 0.25)',
    hasBusinessTools: false
  },
  business: {
    id: 'business',
    label: 'Business',
    shortLabel: 'Business',
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 13h18"/></svg>`,
    sub: 'Stock, Chat, Team & Rosters',
    accent: '#0F62FE',
    accentSoft: 'rgba(15, 98, 254, 0.25)',
    hasBusinessTools: true
  },
  community: {
    id: 'community',
    label: 'Community & Events',
    shortLabel: 'Community',
    icon: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
    sub: 'Churches, Clubs & Events',
    accent: '#2F7D4E',
    accentSoft: 'rgba(47, 125, 78, 0.25)',
    hasBusinessTools: false
  }
};

const CATEGORY_PALETTE = [
  { dot: '#16A34A', bg: '#DCFCE7', col: '#166534' },
  { dot: '#2563EB', bg: '#DBEAFE', col: '#1E40AF' },
  { dot: '#7C3AED', bg: '#EDE9FE', col: '#5B21B6' },
  { dot: '#EA580C', bg: '#FFEDD5', col: '#9A3412' },
  { dot: '#DB2777', bg: '#FCE7F3', col: '#9D174D' },
  { dot: '#0891B2', bg: '#CFFAFE', col: '#155E75' },
  { dot: '#D97706', bg: '#FEF3C7', col: '#92400E' },
  { dot: '#475569', bg: '#E2E8F0', col: '#1E293B' }
];

const UNCATEGORIZED_META = {
  label: 'Uncategorized',
  dot: '#9CA3AF',
  bg: '#F3F4F6',
  col: '#4B5563'
};

const BUSINESS_ONLY_PAGES = ['events', 'chat', 'team', 'schedules'];

const CHAT_CHANNELS = {
  general: {
    title: '# general',
    desc: 'Team-wide updates, announcements, and daily coordination.'
  },
  inventory: {
    title: '# inventory',
    desc: 'Restock requests, low-stock alerts, and stock audits.'
  },
  operations: {
    title: '# operations',
    desc: 'Supply packs, dispatch logistics, and shift handoffs.'
  }
};

// ═══════════════════════════════════════
// FIREBASE INITIALIZATION & PRIVATE SCOPING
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
let userRole = 'admin';
let usersMap = {}; // strictly this user's private workspace members (users/{uid}/members)

let activeMode = 'personal';
let hasChosenMode = false;

// Strictly scoped Firestore references for the authenticated user ONLY
function userDocRef() {
  if (!currentUser) throw new Error('User must be signed in.');
  return db.collection('users').doc(currentUser.uid);
}

function userCol(name) {
  return userDocRef().collection(name);
}

function escHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ═══════════════════════════════════════
// MODERN TOASTS & DIALOGS (NO NATIVE ALERTS)
// ═══════════════════════════════════════
function uiToast(message, { type = 'success', title = '', duration = 4000, tag = '' } = {}) {
  const stack = document.getElementById('toast-stack');
  if (!stack) return null;
  if (tag) {
    stack.querySelectorAll(`.ui-toast[data-tag="${CSS.escape(tag)}"]`).forEach(old => old.remove());
  }
  const icons = { success: '✓', warn: '⚠', danger: '✕', info: 'ℹ' };
  const el = document.createElement('div');
  el.className = `ui-toast toast-${type}`;
  if (tag) el.dataset.tag = tag;
  el.innerHTML = `
    <span class="ui-toast-icon">${icons[type] || '✓'}</span>
    <div class="ui-toast-body">
      ${title ? `<div class="ui-toast-title">${escHtml(title)}</div>` : ''}
      <div class="ui-toast-msg">${escHtml(message)}</div>
    </div>
    <button type="button" class="ui-toast-close" aria-label="Dismiss">✕</button>`;
  const dismiss = () => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 180);
  };
  el.querySelector('.ui-toast-close').onclick = dismiss;
  stack.appendChild(el);
  if (duration > 0) setTimeout(dismiss, duration);
  return el;
}

function dismissToastByTag(tag) {
  const stack = document.getElementById('toast-stack');
  if (!stack || !tag) return;
  stack.querySelectorAll(`.ui-toast[data-tag="${CSS.escape(tag)}"]`).forEach(el => {
    el.classList.add('leaving');
    setTimeout(() => el.remove(), 180);
  });
}

let pendingDialogResolve = null;
let pendingDialogMode = 'confirm';

function openUiDialog({ mode = 'confirm', title = 'Confirm', message = '', defaultValue = '', placeholder = '', confirmText = 'Confirm', danger = false }) {
  return new Promise(resolve => {
    pendingDialogResolve = resolve;
    pendingDialogMode = mode;
    document.getElementById('ui-dialog-title').textContent = title;
    document.getElementById('ui-dialog-msg').textContent = message;
    const inp = document.getElementById('ui-dialog-input');
    inp.style.display = mode === 'prompt' ? 'block' : 'none';
    inp.value = defaultValue || '';
    inp.placeholder = placeholder || '';
    const okBtn = document.getElementById('ui-dialog-ok');
    okBtn.textContent = confirmText;
    okBtn.className = danger ? 'btn danger' : 'btn primary';
    document.getElementById('ui-dialog-overlay').classList.add('open');
    setTimeout(() => {
      if (mode === 'prompt') { inp.focus(); inp.select(); }
      else okBtn.focus();
    }, 30);
  });
}

function resolveUiDialog(accepted) {
  const overlay = document.getElementById('ui-dialog-overlay');
  if (overlay) overlay.classList.remove('open');
  if (!pendingDialogResolve) return;
  const resolve = pendingDialogResolve;
  const mode = pendingDialogMode;
  pendingDialogResolve = null;
  if (mode === 'prompt') {
    const val = document.getElementById('ui-dialog-input').value;
    resolve(accepted ? val : null);
  } else {
    resolve(Boolean(accepted));
  }
}

function uiConfirm(opts) {
  return openUiDialog({ mode: 'confirm', ...opts });
}

function uiPrompt(opts) {
  return openUiDialog({ mode: 'prompt', ...opts });
}

// ═══════════════════════════════════════
// SMART AUTO-DEPLETION & REMINDER CHANNELS
// ═══════════════════════════════════════
// App-level provider configuration (optional — leave empty to queue reminders in Firestore users/{uid}/reminders for Cloud Functions)
const REMINDER_PROVIDER_CONFIG = {
  emailjsPublicKey: '',
  emailjsServiceId: '',
  emailjsTemplateId: '',
  smsWebhookUrl: ''
};

let reminderPrefs = {
  browserEnabled: false,
  emailEnabled: true,
  email: '',
  smsEnabled: false,
  phone: ''
};
let reminderInterval = null;
let activeAlertToastEl = null;

function suggestLowAlert(qty) {
  const n = Math.max(0, Number(qty) || 0);
  if (n <= 1) return 0; // Single-unit items (like 1 bag of rice) shouldn't falsely trigger low stock
  if (n <= 5) return 1;
  return Math.max(1, Math.round(n * 0.25));
}

function getLevelLabel(pct) {
  if (pct <= 0) return 'Empty';
  if (pct <= 25) return 'Low';
  if (pct <= 60) return 'Half';
  return 'Full';
}

function getLevelColor(pct) {
  if (pct <= 0) return '#dc2626';
  if (pct <= 25) return '#d97706';
  if (pct <= 60) return '#0284c7';
  return '#16a34a';
}

function getItemDepletion(it) {
  if (!it || !it.autoTrack || !it.daysPerUnit || it.daysPerUnit <= 0) {
    return { enabled: false };
  }
  const startTs = it.trackStartTs || Date.now();
  const daysElapsed = Math.max(0, (Date.now() - startTs) / 86400000);
  const warnDays = Math.max(1, Number(it.warnDays) || 2);

  if (it.trackType === 'level') {
    const startPct = it.fillLevel ?? 100;
    const totalDays = it.daysPerUnit;
    const remainingAtStart = totalDays * (startPct / 100);
    const daysLeft = Math.max(0, remainingAtStart - daysElapsed);
    const estPct = Math.max(0, Math.min(100, Math.round((daysLeft / totalDays) * 100)));
    const status = (startPct <= 0 || estPct <= 0 || daysLeft <= 0.1)
      ? 'out'
      : ((daysLeft <= warnDays || estPct <= 25) ? 'soon' : 'ok');
    return {
      enabled: true,
      daysElapsed,
      daysLeft,
      estPct,
      warnDays,
      status,
      estRunOutTs: Date.now() + daysLeft * 86400000
    };
  }

  const totalDays = (it.qty || 0) * it.daysPerUnit;
  const daysLeft = Math.max(0, totalDays - daysElapsed);
  const estQty = Math.max(0, (it.qty || 0) - daysElapsed / it.daysPerUnit);
  const status = (it.qty === 0 || daysLeft <= 0.1) ? 'out' : (daysLeft <= warnDays ? 'soon' : 'ok');
  return {
    enabled: true,
    daysElapsed,
    daysLeft,
    estQty,
    warnDays,
    status,
    estRunOutTs: Date.now() + daysLeft * 86400000
  };
}

function formatDaysLeft(days) {
  if (days <= 0.1) return 'Est. empty';
  if (days < 1) return '< 1 day left';
  if (days < 2) return '~1 day left';
  return `~${Math.round(days)} days left`;
}

function getItemAlertStatus(it) {
  const dep = getItemDepletion(it);
  if (dep.enabled) {
    if (dep.status === 'out') return { isOut: true, isLow: false, dep, reason: 'Estimated out of stock' };
    if (dep.status === 'soon') {
      const pctSuffix = it.trackType === 'level' ? ` · ~${dep.estPct}% left` : '';
      return { isOut: false, isLow: true, dep, reason: `Running low (${formatDaysLeft(dep.daysLeft)}${pctSuffix})` };
    }
    return { isOut: false, isLow: false, dep, reason: '' };
  }

  if (it.trackType === 'level') {
    const pct = it.fillLevel ?? 100;
    if (pct <= 0) return { isOut: true, isLow: false, dep, reason: 'Empty (0%)' };
    if (pct <= 25) return { isOut: false, isLow: true, dep, reason: `Running low (${pct}% left)` };
    return { isOut: false, isLow: false, dep, reason: '' };
  }

  const lowThresh = it.lowAlert ?? 0;
  const unitTxt = it.unit ? ' ' + it.unit : '';
  if ((it.qty || 0) === 0) return { isOut: true, isLow: false, dep, reason: `Out of stock (0${unitTxt})` };
  if (lowThresh > 0 && it.qty <= lowThresh) return { isOut: false, isLow: true, dep, reason: `Low stock (${it.qty}${unitTxt} left)` };
  return { isOut: false, isLow: false, dep, reason: '' };
}

function getAlertItems() {
  const mItems = getModeItems();
  const alerts = [];
  mItems.forEach(it => {
    const st = getItemAlertStatus(it);
    if (st.isOut || st.isLow) {
      alerts.push({ item: it, dep: st.dep, urgent: st.isOut, reason: st.reason });
    }
  });
  alerts.sort((a, b) => Number(b.urgent) - Number(a.urgent));
  return alerts;
}

let curTrackStyle = 'count';
let curFillLevel = 100;
let lowAlertManuallyEdited = false;

function setTrackStyle(style) {
  curTrackStyle = style === 'level' ? 'level' : 'count';
  document.querySelectorAll('#track-style-tabs .track-style-btn').forEach(b => {
    b.classList.toggle('active', b.dataset.style === curTrackStyle);
  });
  const countWrap = document.getElementById('wrap-count-fields');
  const levelWrap = document.getElementById('wrap-level-fields');
  const lowWrap = document.getElementById('wrap-low-alert');
  if (countWrap) countWrap.style.display = curTrackStyle === 'count' ? '' : 'none';
  if (levelWrap) levelWrap.style.display = curTrackStyle === 'level' ? '' : 'none';
  if (lowWrap) lowWrap.style.display = curTrackStyle === 'count' ? '' : 'none';
  updateAutoTrackPreview();
}

function pickFillLevel(pct) {
  curFillLevel = Number(pct);
  document.querySelectorAll('#f-level-picker .level-pill').forEach(p => {
    p.classList.toggle('active', Number(p.dataset.lvl) === curFillLevel);
  });
  updateAutoTrackPreview();
}

function onQtyInput() {
  const qty = Math.max(0, Number(document.getElementById('f-qty')?.value) || 0);
  if (!lowAlertManuallyEdited) {
    const lowEl = document.getElementById('f-low');
    if (lowEl) lowEl.value = suggestLowAlert(qty);
  }
  updateAutoTrackPreview();
}

function toggleAutoTrackFields() {
  const checked = document.getElementById('f-autotrack')?.checked;
  const box = document.getElementById('f-autotrack-fields');
  if (box) box.style.display = checked ? 'block' : 'none';
  if (checked) updateAutoTrackPreview();
  if (typeof updateItemDrawerBadges === 'function') updateItemDrawerBadges();
}

function setPresetDays(days) {
  const inp = document.getElementById('f-days-per-unit');
  if (inp) inp.value = days;
  document.querySelectorAll('#f-autotrack-presets .preset-chip').forEach(ch => {
    ch.classList.toggle('active', Number(ch.dataset.days) === days);
  });
  updateAutoTrackPreview();
}

function updateAutoTrackPreview() {
  const prev = document.getElementById('f-autotrack-preview');
  const qEl = document.getElementById('f-autotrack-q');
  const lblEl = document.getElementById('f-dpu-label');
  const dpu = Math.max(0.5, Number(document.getElementById('f-days-per-unit')?.value) || 7);
  const warn = Math.max(1, Number(document.getElementById('f-warn-days')?.value) || 2);
  document.querySelectorAll('#f-autotrack-presets .preset-chip').forEach(ch => {
    ch.classList.toggle('active', Number(ch.dataset.days) === dpu);
  });

  if (curTrackStyle === 'level') {
    const unit = (document.getElementById('f-level-unit')?.value || '').trim() || 'full container';
    if (qEl) qEl.innerHTML = `About how long does <strong>1 ${escHtml(unit)}</strong> usually last from Full to Empty?`;
    if (lblEl) lblEl.textContent = `Days per full ${unit}`;
    if (prev) {
      const remDays = Math.round(dpu * (curFillLevel / 100) * 10) / 10;
      const remIn = Math.max(0, Math.round((remDays - warn) * 10) / 10);
      prev.textContent = curFillLevel > 0
        ? `Currently ${curFillLevel}% full (~${remDays} days remaining). The fill bar drains automatically and reminds you in ~${remIn} days.`
        : 'Currently Empty (0%). Mark Full when restocked to start the countdown.';
    }
    return;
  }

  const unitRaw = (document.getElementById('f-unit')?.value || '').trim();
  const unitLabel = unitRaw || 'unit';
  const qty = Math.max(0, Number(document.getElementById('f-qty')?.value) || 0);
  if (qEl) qEl.innerHTML = `About how long does <strong>1 ${escHtml(unitLabel)}</strong> usually last?`;
  if (lblEl) lblEl.textContent = `Days per 1 ${unitLabel}`;
  if (prev) {
    const totalDays = Math.round(qty * dpu * 10) / 10;
    const remIn = Math.max(0, Math.round((totalDays - warn) * 10) / 10);
    prev.textContent = qty > 0
      ? `At ${qty} ${unitLabel}${qty === 1 || unitRaw ? '' : 's'} × ${dpu} days each, stock lasts ~${totalDays} days. Reminder triggers in ~${remIn} days.`
      : 'Set quantity above 0 to start the countdown estimate.';
  }
}

async function setItemFillLevel(id, pct) {
  if (!currentUser) { showAuthModal(); return; }
  const it = items.find(x => x.id === id);
  if (!it) return;
  if (pct >= 100) {
    await markRestocked(id);
    return;
  }
  const dep = getItemDepletion(it);
  let nextRate = it.daysPerUnit || 30;
  let cycles = it.cyclesLearned || 0;
  if (pct === 0 && dep.enabled && dep.daysElapsed >= 0.5 && (it.fillLevel ?? 100) > 0) {
    const fullEquivalent = dep.daysElapsed / ((it.fillLevel ?? 100) / 100);
    const observed = Math.min(365, Math.max(0.5, fullEquivalent));
    nextRate = Number(((nextRate * 0.65) + (observed * 0.35)).toFixed(1));
    cycles += 1;
  }
  const patch = {
    fillLevel: pct,
    qty: pct > 0 ? 1 : 0,
    trackStartTs: Date.now(),
    daysPerUnit: nextRate,
    cyclesLearned: cycles
  };
  Object.assign(it, patch);
  evaluateReminders({ notifyChannels: false });
  if (curPage === 'inventory') renderInv();
  if (curPage === 'dashboard') renderDash();
  await userCol('items').doc(id).update(patch);
  logAct(`Updated ${it.name} to ${getLevelLabel(pct)} (${pct}%)`, it.cat, getDocMode(it));
}

async function markRestocked(id) {
  if (!currentUser) { showAuthModal(); return; }
  const it = items.find(x => x.id === id);
  if (!it) return;
  const dep = getItemDepletion(it);
  let nextRate = it.daysPerUnit || (it.trackType === 'level' ? 30 : 7);
  let cycles = it.cyclesLearned || 0;

  // Self-learning calibration: blend observed cycle time with previous estimate
  if (dep.enabled && dep.daysElapsed >= 0.5) {
    if (it.trackType === 'level') {
      const observed = Math.min(365, Math.max(0.5, dep.daysElapsed));
      nextRate = Number(((nextRate * 0.65) + (observed * 0.35)).toFixed(1));
      cycles += 1;
    } else if ((it.qty || 0) > 0) {
      const observed = Math.min(365, Math.max(0.5, dep.daysElapsed / Math.max(1, it.qty)));
      nextRate = Number(((nextRate * 0.65) + (observed * 0.35)).toFixed(1));
      cycles += 1;
    }
  }

  const lowThresh = it.lowAlert ?? 0;
  const nextQty = it.trackType === 'level'
    ? 1
    : (dep.enabled ? Math.max(1, it.restockQty || it.qty || 1) : Math.max(it.restockQty || 1, lowThresh + 1));

  const now = Date.now();
  const patch = {
    qty: nextQty,
    restockQty: nextQty,
    trackStartTs: now,
    daysPerUnit: nextRate,
    cyclesLearned: cycles
  };
  if (it.trackType === 'level') patch.fillLevel = 100;

  // Update local state immediately so the notification vanishes right away
  Object.assign(it, patch);
  const cooldowns = getCooldownMap();
  delete cooldowns[id];
  saveCooldownMap(cooldowns);
  dismissToastByTag('stock-reminder');
  evaluateReminders({ notifyChannels: false });
  if (curPage === 'inventory') renderInv();
  if (curPage === 'dashboard') renderDash();

  await userCol('items').doc(id).update(patch);
  logAct(`Restocked ${it.name}`, it.cat, getDocMode(it));
  uiToast(
    it.trackType === 'level'
      ? `"${it.name}" marked Full (100%).${dep.enabled ? ` Learned pace: ~${nextRate}d.` : ''}`
      : `"${it.name}" restocked to ${nextQty}${it.unit ? ' ' + it.unit : ''}.${dep.enabled ? ` Learned pace: ~${nextRate}d/unit.` : ''}`,
    { type: 'success', title: 'Restocked' }
  );
}

async function snoozeItem(id, extraDays = 3) {
  if (!currentUser) { showAuthModal(); return; }
  const it = items.find(x => x.id === id);
  if (!it) return;
  const dep = getItemDepletion(it);
  if (dep.enabled) {
    const curDaysPerUnit = it.daysPerUnit || 7;
    const qty = Math.max(1, it.qty || 1);
    const nextRate = Number((curDaysPerUnit + (extraDays / qty) * 0.4).toFixed(1));
    const newStartTs = Math.min(Date.now(), (it.trackStartTs || Date.now()) + extraDays * 86400000);
    const patch = { daysPerUnit: nextRate, trackStartTs: newStartTs };
    Object.assign(it, patch);
    dismissToastByTag('stock-reminder');
    evaluateReminders({ notifyChannels: false });
    if (curPage === 'inventory') renderInv();
    await userCol('items').doc(id).update(patch);
    uiToast(`Extended "${it.name}" by +${extraDays} days and adjusted pace to ~${nextRate}d/unit.`, { type: 'info', title: 'Reminder Snoozed' });
  }
}

function getCooldownMap() {
  if (!currentUser) return {};
  try {
    return JSON.parse(localStorage.getItem('inventarium_notified_' + currentUser.uid) || '{}');
  } catch { return {}; }
}

function saveCooldownMap(map) {
  if (!currentUser) return;
  localStorage.setItem('inventarium_notified_' + currentUser.uid, JSON.stringify(map));
}

function buildReminderText(it, reason) {
  return `Inventarium Reminder: "${it.name}" is ${reason.toLowerCase()}. Open Inventarium to mark it restocked.`;
}

async function sendEmailReminder(it, reason) {
  const toEmail = (reminderPrefs.email || currentUser?.email || '').trim();
  if (!toEmail) return false;
  const msg = buildReminderText(it, reason);
  const { emailjsPublicKey, emailjsServiceId, emailjsTemplateId } = REMINDER_PROVIDER_CONFIG;

  if (emailjsPublicKey && emailjsServiceId && emailjsTemplateId) {
    try {
      const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: emailjsServiceId,
          template_id: emailjsTemplateId,
          user_id: emailjsPublicKey,
          template_params: {
            to_email: toEmail,
            item_name: it.name,
            status_message: reason,
            message: msg,
            workspace: MODES[activeMode].label
          }
        })
      });
      if (res.ok && currentUser) {
        userCol('reminders').add({ itemId: it.id || '', itemName: it.name, channel: 'email', to: toEmail, message: msg, status: 'sent', createdAt: Date.now() }).catch(() => {});
        return true;
      }
    } catch {}
  }

  // Queue silently in user's private Firestore reminders collection for backend email delivery
  if (currentUser) {
    userCol('reminders').add({ itemId: it.id || '', itemName: it.name, channel: 'email', to: toEmail, message: msg, status: 'queued', createdAt: Date.now() }).catch(() => {});
  }
  return false;
}

async function sendSmsReminder(it, reason) {
  const phone = (reminderPrefs.phone || '').trim();
  if (!phone) return false;
  const msg = buildReminderText(it, reason);

  if (REMINDER_PROVIDER_CONFIG.smsWebhookUrl) {
    try {
      const res = await fetch(REMINDER_PROVIDER_CONFIG.smsWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ to: phone, item: it.name, reason, message: msg, workspace: MODES[activeMode].label })
      });
      if (res.ok && currentUser) {
        userCol('reminders').add({ itemId: it.id || '', itemName: it.name, channel: 'sms', to: phone, message: msg, status: 'sent', createdAt: Date.now() }).catch(() => {});
        return true;
      }
    } catch {}
  }

  // Queue silently in user's private Firestore reminders collection for backend SMS delivery
  if (currentUser) {
    userCol('reminders').add({ itemId: it.id || '', itemName: it.name, channel: 'sms', to: phone, message: msg, status: 'queued', createdAt: Date.now() }).catch(() => {});
  }
  return false;
}

function evaluateReminders({ notifyChannels = true } = {}) {
  const alerts = getAlertItems();
  const badge = document.getElementById('notif-badge');
  if (badge) {
    badge.textContent = alerts.length > 99 ? '99+' : String(alerts.length);
    badge.classList.toggle('show', alerts.length > 0);
  }
  const drawer = document.getElementById('notif-drawer');
  if (drawer && drawer.classList.contains('open')) renderNotifList();

  if (!alerts.length) {
    dismissToastByTag('stock-reminder');
    return;
  }
  if (!notifyChannels || !currentUser) return;

  const cooldowns = getCooldownMap();
  const TWELVE_HOURS = 12 * 3600 * 1000;
  const fresh = alerts.filter(a => !cooldowns[a.item.id] || (Date.now() - cooldowns[a.item.id]) > TWELVE_HOURS);
  if (!fresh.length) return;

  const now = Date.now();
  fresh.forEach(a => { cooldowns[a.item.id] = now; });
  saveCooldownMap(cooldowns);

  // 1. Modern in-app toast
  const summary = fresh.length === 1
    ? `${fresh[0].item.name}: ${fresh[0].reason}`
    : `${fresh.length} items need restocking (e.g. ${fresh[0].item.name}).`;
  activeAlertToastEl = uiToast(summary, { type: 'warn', title: 'Stock Reminder', duration: 6000, tag: 'stock-reminder' });

  // 2. Native Browser Notification
  if (reminderPrefs.browserEnabled && 'Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification('Inventarium — Stock Reminder', {
        body: summary,
        tag: 'inventarium-low-stock'
      });
    } catch {}
  }

  // 3. Automatic Email & SMS dispatch using the account's saved email & phone
  fresh.slice(0, 5).forEach(a => {
    if (reminderPrefs.emailEnabled && (reminderPrefs.email || currentUser.email)) {
      sendEmailReminder(a.item, a.reason);
    }
    if (reminderPrefs.smsEnabled && reminderPrefs.phone) {
      sendSmsReminder(a.item, a.reason);
    }
  });
}

function openNotifDrawer() {
  if (!currentUser) {
    showAuthModal("Sign in or create an account to view low-stock and depletion reminders.");
    return;
  }
  renderNotifList();
  document.getElementById('notif-drawer').classList.add('open');
}

function closeNotifDrawer() {
  document.getElementById('notif-drawer').classList.remove('open');
}

function renderNotifList() {
  const el = document.getElementById('notif-list');
  if (!el) return;
  const alerts = getAlertItems();
  if (!alerts.length) {
    el.innerHTML = `<div class="empty-state" style="padding:3rem 1rem"><div class="ei"><svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"></path><path d="M13.73 21a2 2 0 0 1-3.46 0"></path></svg></div><h3>All stocked up!</h3><p>No items in ${escHtml(MODES[activeMode].label)} are running low right now.</p></div>`;
    return;
  }

  el.innerHTML = alerts.map(({ item, dep, urgent, reason }) => `
    <div class="reminder-card${urgent ? ' urgent' : ''}">
      <div class="reminder-top">
        <div>
          <div class="reminder-name">${escHtml(item.name)}</div>
          <div class="reminder-sub">${escHtml(reason)}${dep.enabled && item.cyclesLearned ? ` · calibrated (${item.cyclesLearned}x)` : ''}</div>
        </div>
        <span class="reminder-pill ${urgent ? 'out' : 'soon'}">${urgent ? 'Urgent' : 'Low Soon'}</span>
      </div>
      <div class="reminder-actions">
        <button class="btn sm primary" onclick="markRestocked('${item.id}')">↻ Restocked</button>
        ${dep.enabled ? `<button class="btn sm" onclick="snoozeItem('${item.id}',3)">⏳ Plenty (+3d)</button>` : ''}
      </div>
    </div>
  `).join('');
}

async function enableBrowserNotifications() {
  if (!('Notification' in window)) {
    uiToast('Your browser does not support desktop notifications.', { type: 'warn', title: 'Not Supported' });
    return;
  }
  const perm = await Notification.requestPermission();
  if (perm === 'granted') {
    reminderPrefs.browserEnabled = true;
    await saveReminderPrefs(false);
    new Notification('Inventarium Notifications Enabled', { body: 'You will now receive automatic stock reminders here.' });
    uiToast('Browser notifications enabled!', { type: 'success' });
    renderSettings();
  } else {
    uiToast('Browser notification permission was denied. Enable it in your browser site settings.', { type: 'warn', title: 'Permission Blocked' });
  }
}

function testBrowserNotification() {
  if (!('Notification' in window) || Notification.permission !== 'granted') {
    enableBrowserNotifications();
    return;
  }
  new Notification('Inventarium — Test Reminder', { body: 'Browser stock notifications are working properly!' });
  uiToast('Test browser notification sent.', { type: 'success' });
}

async function saveReminderPrefs(showToast = true) {
  if (!currentUser) return;
  const br = document.getElementById('rem-browser');
  const em = document.getElementById('rem-email-en');
  const emAddr = document.getElementById('rem-email');
  const sm = document.getElementById('rem-sms-en');
  const ph = document.getElementById('rem-phone');

  if (br) reminderPrefs.browserEnabled = br.checked;
  if (em) reminderPrefs.emailEnabled = em.checked;
  if (emAddr) reminderPrefs.email = emAddr.value.trim();
  if (sm) reminderPrefs.smsEnabled = sm.checked;
  if (ph) reminderPrefs.phone = ph.value.trim();

  if (reminderPrefs.browserEnabled && 'Notification' in window && Notification.permission !== 'granted') {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') reminderPrefs.browserEnabled = false;
  }

  await userDocRef().set({
    phone: reminderPrefs.phone || '',
    reminderPrefs
  }, { merge: true });
  if (curPage === 'settings') renderSettings();
  if (showToast) uiToast('Notification preferences saved.', { type: 'success' });
}

// ═══════════════════════════════════════
// PRIVATE USER DATA STATE
// ═══════════════════════════════════════
let categories = [];
let items = [];
let lists = [];
let evPacks = [];
let activity = [];
let schedules = [];
let chatMessages = [];

let syncUnsubs = [];

function stopRealtimeSync() {
  syncUnsubs.forEach(u => { try { u(); } catch {} });
  syncUnsubs = [];
}

function resetPrivateState() {
  categories = [];
  items = [];
  lists = [];
  evPacks = [];
  activity = [];
  schedules = [];
  chatMessages = [];
  usersMap = {};
  activeCat = 'all';
  activeSC = '';
  curClId = null;
  curEvId = null;
  editId = null;
  curTeamUid = null;
  curSchedId = null;
}

function startRealtimeSync() {
  stopRealtimeSync();
  if (!currentUser) return;

  // 1. User's own dynamic categories (users/{uid}/categories)
  syncUnsubs.push(userCol('categories').orderBy('createdAt', 'asc').onSnapshot(snap => {
    categories = [];
    snap.forEach(d => categories.push({ id: d.id, ...d.data() }));
    if (curPage === 'inventory' && activeCat !== 'all' && activeCat !== '' && !getModeCategories(activeMode).some(c => c.id === activeCat)) {
      activeCat = 'all';
      saveRoute('inventory', 'all');
    }
    renderSidebarCategories();
    highlightActiveNav();
    populateCategorySelects();
    updateBadges();
    if (curPage === 'inventory') renderInv();
    if (curPage === 'dashboard') renderDash();
    if (curPage === 'checklists') renderCL();
    if (curPage === 'settings') renderSettings();
  }));

  // 2. User's own inventory items (users/{uid}/items)
  syncUnsubs.push(userCol('items').onSnapshot(snap => {
    items = [];
    snap.forEach(d => items.push({ id: d.id, ...d.data() }));
    renderSidebarCategories();
    updateBadges();
    updateLocationList();
    evaluateReminders({ notifyChannels: true });
    if (curPage === 'inventory') renderInv();
    if (curPage === 'dashboard') renderDash();
  }));

  // 3. User's own checklists (users/{uid}/lists)
  syncUnsubs.push(userCol('lists').onSnapshot(snap => {
    lists = [];
    snap.forEach(d => lists.push({ id: d.id, ...d.data() }));
    updateBadges();
    if (curPage === 'checklists') renderCL();
    if (curPage === 'dashboard') renderDash();
    if (curClId) renderClTasks();
  }));

  // 4. User's own supply packs (users/{uid}/events)
  syncUnsubs.push(userCol('events').orderBy('createdAt', 'desc').onSnapshot(snap => {
    evPacks = [];
    snap.forEach(d => evPacks.push({ id: d.id, ...d.data() }));
    updateBadges();
    if (curPage === 'events') renderEv();
    if (curPage === 'dashboard') renderDash();
    if (curEvId) renderEvDet();
  }));

  // 5. User's own activity feed (users/{uid}/activity)
  syncUnsubs.push(userCol('activity').orderBy('ts', 'desc').limit(80).onSnapshot(snap => {
    activity = [];
    snap.forEach(d => activity.push({ id: d.id, ...d.data() }));
    if (curPage === 'dashboard') renderDash();
  }));

  // 6. User's own schedules / rosters (users/{uid}/schedules)
  syncUnsubs.push(userCol('schedules').orderBy('date', 'asc').onSnapshot(snap => {
    schedules = [];
    snap.forEach(d => schedules.push({ id: d.id, ...d.data() }));
    updateBadges();
    if (curPage === 'schedules') renderSched();
  }));

  // 7. User's own Business chat messages (users/{uid}/messages)
  syncUnsubs.push(userCol('messages').orderBy('ts', 'desc').limit(150).onSnapshot(snap => {
    const raw = [];
    snap.forEach(d => raw.push({ id: d.id, ...d.data() }));
    chatMessages = raw.reverse();
    updateBadges();
    if (curPage === 'chat') renderChat();
  }));

  // 8. User's own private Business members directory (users/{uid}/members)
  syncUnsubs.push(userCol('members').onSnapshot(snap => {
    usersMap = {};
    snap.forEach(d => usersMap[d.id] = { uid: d.id, ...d.data() });
    updateBadges();
    if (curPage === 'team') renderTeam();
    if (curPage === 'chat') renderChat();
    if (curPage === 'settings') renderSettings();
  }));
}

function logAct(msg, cat, mode = activeMode) {
  if (!currentUser) return;
  userCol('activity').add({ msg, cat: cat || '', mode, ts: Date.now() });
}

// ═══════════════════════════════════════
// DYNAMIC USER-DEFINED CATEGORIES
// ═══════════════════════════════════════
function getModeCategories(mode = activeMode) {
  return categories.filter(c => c.mode === mode);
}

function getCatMeta(catId, mode = activeMode) {
  if (!catId) return UNCATEGORIZED_META;
  const found = categories.find(c => c.id === catId && c.mode === mode)
    || categories.find(c => c.id === catId);
  if (found) {
    return {
      label: found.name,
      dot: found.dot || CATEGORY_PALETTE[0].dot,
      bg: found.bg || CATEGORY_PALETTE[0].bg,
      col: found.col || CATEGORY_PALETTE[0].col
    };
  }
  return UNCATEGORIZED_META;
}

function getDocMode(doc) {
  if (!doc) return activeMode;
  if (doc.mode && MODES[doc.mode]) return doc.mode;
  return activeMode;
}

function getModeItems() {
  return items.filter(it => getDocMode(it) === activeMode);
}

function getModeLists() {
  return lists.filter(cl => getDocMode(cl) === activeMode);
}

function getModeActivity() {
  return activity.filter(a => getDocMode(a) === activeMode);
}

async function createCategoryRecord(rawName, paletteIdx = null, mode = activeMode) {
  if (!currentUser) {
    showAuthModal("Sign in to create categories.");
    return null;
  }
  const clean = String(rawName || '').trim();
  if (!clean) return null;

  const existing = getModeCategories(mode).find(c => c.name.toLowerCase() === clean.toLowerCase());
  if (existing) return existing.id;

  const idx = (paletteIdx !== null && CATEGORY_PALETTE[paletteIdx])
    ? paletteIdx
    : (getModeCategories(mode).length % CATEGORY_PALETTE.length);
  const pal = CATEGORY_PALETTE[idx];

  const docRef = await userCol('categories').add({
    name: clean,
    mode,
    dot: pal.dot,
    bg: pal.bg,
    col: pal.col,
    createdAt: Date.now()
  });

  // Optimistically ensure it's immediately available for callers before snapshot fires
  if (!categories.some(c => c.id === docRef.id)) {
    categories.push({ id: docRef.id, name: clean, mode, ...pal, createdAt: Date.now() });
    renderSidebarCategories();
    populateCategorySelects();
    updateBadges();
  }
  return docRef.id;
}

// Category creation modal (#cat-modal)
let selectedCatColorIdx = 0;
let pendingCatTargetSelect = null;

function renderCatColorSwatches() {
  const grid = document.getElementById('cat-color-grid');
  if (!grid) return;
  grid.innerHTML = CATEGORY_PALETTE.map((p, i) => `
    <button type="button" class="cat-color-swatch${i === selectedCatColorIdx ? ' selected' : ''}"
      style="background:${p.dot}" onclick="pickCatColor(${i})" title="Select color"></button>
  `).join('');
}

function pickCatColor(idx) {
  selectedCatColorIdx = idx;
  renderCatColorSwatches();
}

function openCategoryModal(targetSelectId = null) {
  if (!currentUser) {
    showAuthModal("Sign in to create categories.");
    return;
  }
  pendingCatTargetSelect = targetSelectId;
  selectedCatColorIdx = getModeCategories(activeMode).length % CATEGORY_PALETTE.length;
  const titleEl = document.getElementById('cat-modal-title');
  if (titleEl) titleEl.textContent = `Add ${MODES[activeMode].shortLabel} Category`;
  const input = document.getElementById('cat-f-name');
  if (input) input.value = '';
  renderCatColorSwatches();
  document.getElementById('cat-modal').classList.add('open');
  setTimeout(() => { if (input) input.focus(); }, 100);
}

function closeCategoryModal() {
  document.getElementById('cat-modal').classList.remove('open');
  if (pendingCatTargetSelect) {
    const sel = document.getElementById(pendingCatTargetSelect);
    if (sel && sel.value === '__new__') sel.value = '';
    pendingCatTargetSelect = null;
  }
}

async function saveCategoryModal() {
  if (!currentUser) return;
  const input = document.getElementById('cat-f-name');
  const name = input ? input.value.trim() : '';
  if (!name) { if (input) input.focus(); return; }

  const newId = await createCategoryRecord(name, selectedCatColorIdx, activeMode);
  const targetId = pendingCatTargetSelect;
  pendingCatTargetSelect = null;
  document.getElementById('cat-modal').classList.remove('open');

  if (targetId && newId) {
    populateCategorySelects();
    const sel = document.getElementById(targetId);
    if (sel) sel.value = newId;
  }
  if (curPage === 'settings') {
    renderSettings();
    showSettingsToast(`Category "${name}" created.`);
  }
}

function handleModalCatChange(selectId) {
  const sel = document.getElementById(selectId);
  if (sel && sel.value === '__new__') {
    openCategoryModal(selectId);
  }
}

function toggleInlineNewCat(show) {
  const row = document.getElementById('f-new-cat-row');
  const inp = document.getElementById('f-new-cat-name');
  if (!row) return;
  row.style.display = show ? 'flex' : 'none';
  if (show) {
    if (inp) { inp.value = ''; setTimeout(() => inp.focus(), 40); }
  } else {
    const sel = document.getElementById('f-cat');
    if (sel && sel.value === '__new__') sel.value = '';
  }
}

async function createInlineCategory() {
  const inp = document.getElementById('f-new-cat-name');
  const name = inp ? inp.value.trim() : '';
  if (!name) { if (inp) inp.focus(); return; }

  const newId = await createCategoryRecord(name, null, activeMode);
  populateCategorySelects();
  const sel = document.getElementById('f-cat');
  if (sel && newId) sel.value = newId;
  toggleInlineNewCat(false);
  onCatChange();
}

// Per-user namespaced sub-categories in localStorage
function getSC(catId) {
  if (!currentUser || !catId) return [];
  const key = `inventarium_sc_${currentUser.uid}_${activeMode}_${catId}`;
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : [];
  } catch {
    return [];
  }
}

function saveSC(catId, arr) {
  if (!currentUser || !catId) return;
  localStorage.setItem(`inventarium_sc_${currentUser.uid}_${activeMode}_${catId}`, JSON.stringify(arr));
}

// ═══════════════════════════════════════
// WORKSPACE MODE ONBOARDING & LOCKED SWITCHING
// ═══════════════════════════════════════
let pendingSignupMode = '';
let pendingSignupPhone = '';
let pendingSignupName = '';
let authFormMode = 'signin';
let authResolvedOnce = false;

function hideBootScreen() {
  const boot = document.getElementById('boot-screen');
  if (boot) boot.classList.add('hidden');
}

function pickSignupMode(mode) {
  if (!MODES[mode]) return;
  pendingSignupMode = mode;
  document.querySelectorAll('.signup-mode-opt').forEach(btn => {
    btn.classList.toggle('selected', btn.dataset.signupMode === mode);
  });
  const err = document.getElementById('auth-err');
  if (err) err.style.display = 'none';
}

function openModePicker(allowClose = false) {
  const overlay = document.getElementById('mode-overlay');
  const closeBtn = document.getElementById('mode-picker-close');
  if (closeBtn) closeBtn.style.display = allowClose && hasChosenMode ? 'flex' : 'none';
  ['personal', 'business', 'community'].forEach(m => {
    const card = document.getElementById('mode-card-' + m);
    if (card) card.classList.toggle('selected', hasChosenMode && activeMode === m);
  });
  if (overlay) overlay.classList.add('open');
}

function closeModePicker() {
  if (!hasChosenMode) return;
  const overlay = document.getElementById('mode-overlay');
  if (overlay) overlay.classList.remove('open');
}

function selectMode(mode, { stayOnSettings = false, restoreRoute = false } = {}) {
  if (!MODES[mode]) return;
  activeMode = mode;
  hasChosenMode = true;
  if (currentUser) {
    userDocRef().set({ workspaceMode: mode }, { merge: true }).catch(() => {});
  }
  const overlay = document.getElementById('mode-overlay');
  if (overlay) overlay.classList.remove('open');

  activeSC = '';

  if (restoreRoute) {
    const saved = getSavedRoute(currentUser?.uid);
    curPage = saved.page;
    activeCat = saved.page === 'inventory' ? (saved.cat !== undefined ? saved.cat : 'all') : 'all';
  } else {
    activeCat = 'all';
  }

  applyModeUI();

  if (stayOnSettings && curPage === 'settings') {
    renderSettings();
  } else if (BUSINESS_ONLY_PAGES.includes(curPage) && activeMode !== 'business') {
    go('dashboard');
  } else {
    go(curPage, curPage === 'inventory' ? activeCat : undefined);
  }
}

function applyModeUI() {
  const cfg = MODES[activeMode];
  document.documentElement.style.setProperty('--mode-accent', cfg.accent);
  document.documentElement.style.setProperty('--mode-accent-soft', cfg.accentSoft);

  const brandSub = document.getElementById('brand-sub');
  if (brandSub) brandSub.textContent = `${cfg.label} · ${cfg.sub}`;

  const invLabel = document.getElementById('nav-inv-label');
  if (invLabel) invLabel.textContent = `${cfg.shortLabel} Categories`;

  const bizSection = document.getElementById('nav-business-only');
  if (bizSection) bizSection.style.display = cfg.hasBusinessTools ? '' : 'none';

  const assigneeSel = document.getElementById('cl-task-assignee');
  if (assigneeSel) assigneeSel.style.display = cfg.hasBusinessTools ? '' : 'none';

  renderSidebarCategories();
  populateCategorySelects();
  updateBadges();
  updateLocationList();
  highlightActiveNav();
}

function renderSidebarCategories() {
  const container = document.getElementById('sidebar-cat-list');
  if (!container) return;
  const modeCats = getModeCategories(activeMode);
  const mItems = getModeItems();

  if (!modeCats.length) {
    container.innerHTML = `<div class="sidebar-cat-empty">No categories yet. Add one below or while adding an item.</div>`;
    return;
  }

  container.innerHTML = modeCats.map(cat => {
    const cnt = mItems.filter(x => x.cat === cat.id).length;
    const isAct = curPage === 'inventory' && activeCat === cat.id;
    return `<button class="nav-item${isAct ? ' active' : ''}" data-nav="cat-${escHtml(cat.id)}" onclick="go('inventory','${escHtml(cat.id)}')">
      <span class="nav-cat-dot" style="background:${cat.dot}"></span>
      <span style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(cat.name)}</span>
      <span class="nav-badge" id="nb-cat-${escHtml(cat.id)}">${cnt}</span>
    </button>`;
  }).join('');
}

function populateCategorySelects() {
  const modeCats = getModeCategories(activeMode);
  const catOptions = modeCats
    .map(c => `<option value="${escHtml(c.id)}">${escHtml(c.name)}</option>`)
    .join('');
  const optionsHtml = `<option value="">— No Category —</option>${catOptions}<option value="__new__">＋ Create new category…</option>`;

  ['f-cat', 'cl-f-cat', 'ev-f-cat'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const prev = el.value;
    el.innerHTML = optionsHtml;
    if (prev && modeCats.some(c => c.id === prev)) {
      el.value = prev;
    } else {
      el.value = '';
    }
  });
}

// ═══════════════════════════════════════
// AUTH MODAL & GUEST BROWSING GATES
// ═══════════════════════════════════════
function showAuthModal(customTitle, initialView = 'signin') {
  const overlay = document.getElementById('auth-overlay');
  const desc = document.getElementById('auth-title-desc');
  const closeBtn = document.getElementById('auth-close-btn');
  if (closeBtn) closeBtn.style.display = 'flex';
  toggleAuthView(initialView === 'signup' ? 'signup' : 'signin');
  if (desc && customTitle) {
    desc.textContent = customTitle;
  }
  overlay.classList.add('open');
}

function closeAuthModal() {
  document.getElementById('auth-overlay').classList.remove('open');
}

function renderAccountGate({ title, desc, compact = false }) {
  const lockSvg = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
  return `<div class="account-gate${compact ? ' compact' : ''}">
    <div class="account-gate-icon">${lockSvg}</div>
    <div class="account-gate-copy">
      <div class="account-gate-title">${escHtml(title)}</div>
      <div class="account-gate-desc">${escHtml(desc)}</div>
    </div>
    <div class="account-gate-actions">
      <button type="button" class="btn sm primary" onclick="showAuthModal('${escHtml(desc)}','signin')">Sign In</button>
      <button type="button" class="btn sm" onclick="showAuthModal('${escHtml(desc)}','signup')">Create Account</button>
    </div>
  </div>`;
}

function handleAuthAction() {
  if (currentUser) {
    handleLogout();
  } else {
    showAuthModal();
  }
}

auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});

// Safety fallback so a slow/blocked Firebase script can never trap the user on the boot loader
setTimeout(() => {
  if (!authResolvedOnce) hideBootScreen();
}, 6000);

auth.onAuthStateChanged(async user => {
  const overlay = document.getElementById('auth-overlay');
  const closeBtn = document.getElementById('auth-close-btn');
  const authBtn = document.getElementById('auth-action-btn');

  stopRealtimeSync();
  resetPrivateState();

  if (user) {
    currentUser = user;
    if (overlay) overlay.classList.remove('open');
    if (closeBtn) closeBtn.style.display = 'flex';
    if (authBtn) authBtn.textContent = 'Logout';

    // Clear sensitive password inputs once authenticated
    const passEl = document.getElementById('auth-pass');
    const confirmEl = document.getElementById('auth-pass-confirm');
    if (passEl) { passEl.value = ''; passEl.type = 'password'; }
    if (confirmEl) { confirmEl.value = ''; confirmEl.type = 'password'; }
    document.querySelectorAll('.pass-eye-btn').forEach(b => b.textContent = 'Show');
    showAuthFeedback('', true);

    try {
      const docSnap = await userDocRef().get();
      const defaultName = pendingSignupName.trim() || user.displayName || (user.email ? user.email.split('@')[0] : 'User');

      if (!docSnap.exists) {
        const chosenMode = MODES[pendingSignupMode] ? pendingSignupMode : '';
        const signupPhone = pendingSignupPhone.trim();
        userRole = 'admin';
        reminderPrefs = {
          browserEnabled: false,
          emailEnabled: Boolean(user.email),
          email: user.email || '',
          smsEnabled: Boolean(signupPhone),
          phone: signupPhone
        };
        await userDocRef().set({
          email: user.email || '',
          phone: signupPhone,
          role: 'admin',
          name: defaultName,
          group: '',
          workspaceMode: chosenMode,
          reminderPrefs,
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        if (pendingSignupName.trim() && !user.displayName) {
          user.updateProfile({ displayName: defaultName }).catch(() => {});
        }

        // Seed ONLY this user into their own private members subcollection
        await userCol('members').doc(user.uid).set({
          uid: user.uid,
          email: user.email || '',
          name: defaultName,
          role: 'admin',
          group: 'Owner',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        pendingSignupMode = '';
        pendingSignupPhone = '';
        pendingSignupName = '';
        if (chosenMode) {
          selectMode(chosenMode);
        } else {
          hasChosenMode = false;
          openModePicker(false);
        }
      } else {
        const uData = docSnap.data() || {};
        userRole = uData.role || 'admin';
        const savedPhone = uData.reminderPrefs?.phone ?? uData.phone ?? '';
        reminderPrefs = {
          browserEnabled: false,
          emailEnabled: Boolean(uData.email || user.email),
          email: uData.email || user.email || '',
          smsEnabled: Boolean(savedPhone),
          phone: savedPhone,
          ...(uData.reminderPrefs || {})
        };

        const ownMemberSnap = await userCol('members').doc(user.uid).get();
        if (!ownMemberSnap.exists) {
          await userCol('members').doc(user.uid).set({
            uid: user.uid,
            email: uData.email || user.email || '',
            name: uData.name || defaultName,
            role: userRole,
            group: uData.group || 'Owner',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        }

        if (uData.workspaceMode && MODES[uData.workspaceMode]) {
          pendingSignupMode = '';
          selectMode(uData.workspaceMode, { restoreRoute: true });
        } else if (pendingSignupMode && MODES[pendingSignupMode]) {
          const m = pendingSignupMode;
          pendingSignupMode = '';
          selectMode(m, { restoreRoute: true });
        } else {
          hasChosenMode = false;
          openModePicker(false);
        }
      }

      startRealtimeSync();
      clearInterval(reminderInterval);
      reminderInterval = setInterval(() => evaluateReminders({ notifyChannels: true }), 15 * 60 * 1000);
    } catch (err) {
      console.error('Auth profile sync error:', err);
      uiToast('Signed in, but could not load workspace profile. Check your connection.', 'error');
    } finally {
      authResolvedOnce = true;
      hideBootScreen();
    }
  } else {
    // Signed out: NEVER read or expose any Firestore data; allow calm guest browsing
    clearInterval(reminderInterval);
    currentUser = null;
    userRole = 'member';
    hasChosenMode = false;
    reminderPrefs = { browserEnabled: false, emailEnabled: true, email: '', smsEnabled: false, phone: '' };
    if (authBtn) authBtn.textContent = 'Sign In';
    if (closeBtn) closeBtn.style.display = 'flex';
    evaluateReminders({ notifyChannels: false });

    const saved = getSavedRoute(null);
    applyModeUI();
    go(saved.page, saved.cat, { persist: false });
    authResolvedOnce = true;
    hideBootScreen();
  }
});

function friendlyAuthError(ex) {
  const code = ex?.code || '';
  const map = {
    'auth/invalid-credential': 'Incorrect email or password. Please check your details and try again.',
    'auth/wrong-password': 'Incorrect password. Try again or click "Forgot password?".',
    'auth/user-not-found': 'No account found with that email address.',
    'auth/invalid-email': 'Please enter a valid email address.',
    'auth/weak-password': 'Password must be at least 6 characters.',
    'auth/too-many-requests': 'Too many attempts. Please wait a minute and try again.',
    'auth/network-request-failed': 'Network error. Check your internet connection and try again.',
    'auth/popup-closed-by-user': 'Google sign-in window was closed before finishing.',
    'auth/cancelled-popup-request': 'Sign-in cancelled. Please try again.'
  };
  return map[code] || ex?.message || 'Authentication failed. Please try again.';
}

function setAuthBusy(busy, label = '') {
  const sIn = document.getElementById('btn-signin-submit');
  const sUp = document.getElementById('btn-signup-submit');
  const gBtn = document.getElementById('btn-google-auth');
  if (sIn) { sIn.disabled = busy; sIn.textContent = busy && authFormMode === 'signin' ? (label || 'Signing in…') : 'Sign In'; }
  if (sUp) { sUp.disabled = busy; sUp.textContent = busy && authFormMode === 'signup' ? (label || 'Creating account…') : 'Create Account'; }
  if (gBtn) gBtn.disabled = busy;
}

function showAuthFeedback(msg, isError = true) {
  const err = document.getElementById('auth-err');
  const info = document.getElementById('auth-info');
  if (err) { err.style.display = isError && msg ? 'block' : 'none'; if (isError) err.innerHTML = msg; }
  if (info) { info.style.display = !isError && msg ? 'block' : 'none'; if (!isError) info.textContent = msg; }
}

function togglePassVisibility(inputId, btn) {
  const inp = document.getElementById(inputId);
  if (!inp) return;
  const showing = inp.type === 'text';
  inp.type = showing ? 'password' : 'text';
  if (btn) btn.textContent = showing ? 'Show' : 'Hide';
}

function handleAuthSubmit(e) {
  if (e) e.preventDefault();
  if (authFormMode === 'signup') handleSignup();
  else handleLogin();
}

async function handlePasswordReset() {
  const email = document.getElementById('auth-email').value.trim();
  if (!email) {
    showAuthFeedback('Enter your email address above first, then click "Forgot password?".', true);
    document.getElementById('auth-email').focus();
    return;
  }
  try {
    await auth.sendPasswordResetEmail(email);
    showAuthFeedback(`Password reset email sent to ${email}. Check your inbox (and spam folder).`, false);
  } catch (ex) {
    showAuthFeedback(escHtml(friendlyAuthError(ex)), true);
  }
}

async function handleLogin() {
  const e = document.getElementById('auth-email').value.trim();
  const p = document.getElementById('auth-pass').value;
  if (!e || !p) {
    showAuthFeedback('Please enter both your email address and password.', true);
    return;
  }
  showAuthFeedback('', true);
  setAuthBusy(true, 'Signing in…');
  try {
    await auth.signInWithEmailAndPassword(e, p);
  } catch (ex) {
    showAuthFeedback(escHtml(friendlyAuthError(ex)), true);
  } finally {
    setAuthBusy(false);
  }
}

async function handleSignup() {
  const fullName = (document.getElementById('auth-name')?.value || '').trim();
  const e = document.getElementById('auth-email').value.trim();
  const p = document.getElementById('auth-pass').value;
  const confirmP = document.getElementById('auth-pass-confirm').value;

  if (!e || !p || !confirmP) {
    showAuthFeedback('Please fill in your email, password, and confirm password.', true);
    return;
  }
  if (p.length < 6) {
    showAuthFeedback('Password must be at least 6 characters.', true);
    return;
  }
  if (p !== confirmP) {
    showAuthFeedback('Passwords do not match.', true);
    return;
  }
  if (!pendingSignupMode || !MODES[pendingSignupMode]) {
    showAuthFeedback('Please choose what you want to use Inventarium for (Personal, Business, or Community).', true);
    return;
  }

  showAuthFeedback('', true);
  setAuthBusy(true, 'Creating account…');
  try {
    pendingSignupName = fullName;
    pendingSignupPhone = (document.getElementById('auth-phone')?.value || '').trim();
    await auth.createUserWithEmailAndPassword(e, p);
  } catch (ex) {
    if (ex.code === 'auth/email-already-in-use') {
      showAuthFeedback(`<strong>Email already registered:</strong> <code>${escHtml(e)}</code> is already in use. <span style="text-decoration:underline;cursor:pointer;font-weight:600" onclick="toggleAuthView('signin')">Sign in instead</span>.`, true);
    } else {
      showAuthFeedback(escHtml(friendlyAuthError(ex)), true);
    }
  } finally {
    setAuthBusy(false);
  }
}

async function handleGoogleLogin() {
  const provider = new firebase.auth.GoogleAuthProvider();
  showAuthFeedback('', true);
  setAuthBusy(true);
  try {
    await auth.signInWithPopup(provider);
  } catch (ex) {
    if (ex.code === 'auth/unauthorized-domain') {
      if (window.location.protocol === 'file:') {
        showAuthFeedback(`<strong>Domain Blocked:</strong> Run Inventarium on a local server (<code>http://localhost:8000</code>) or use Email/Password sign in.`, true);
      } else {
        const curDomain = window.location.host;
        showAuthFeedback(`<strong>Authorized Domain Error:</strong> Add <code>${escHtml(curDomain)}</code> in Firebase Console → Authentication → Settings → Authorized Domains.`, true);
      }
    } else if (ex.code === 'auth/operation-not-allowed') {
      showAuthFeedback(`<strong>Google Provider Disabled:</strong> Enable Google in Firebase Console → Authentication → Sign-in method.`, true);
    } else {
      showAuthFeedback(escHtml(friendlyAuthError(ex)), true);
    }
  } finally {
    setAuthBusy(false);
  }
}

function toggleAuthView(view) {
  const isSignUp = view === 'signup';
  authFormMode = isSignUp ? 'signup' : 'signin';
  document.getElementById('auth-tab-signin')?.classList.toggle('active', !isSignUp);
  document.getElementById('auth-tab-signup')?.classList.toggle('active', isSignUp);
  document.getElementById('view-signin').style.display = isSignUp ? 'none' : 'block';
  document.getElementById('view-signup').style.display = isSignUp ? 'block' : 'none';
  const nameGroup = document.getElementById('auth-name-group');
  if (nameGroup) nameGroup.style.display = isSignUp ? 'block' : 'none';
  document.getElementById('auth-confirm-pass-group').style.display = isSignUp ? 'block' : 'none';
  const phoneGroup = document.getElementById('auth-phone-group');
  if (phoneGroup) phoneGroup.style.display = isSignUp ? 'block' : 'none';
  const modeGroup = document.getElementById('auth-mode-group');
  if (modeGroup) modeGroup.style.display = isSignUp ? 'block' : 'none';
  const forgotBtn = document.getElementById('auth-forgot-btn');
  if (forgotBtn) forgotBtn.style.display = isSignUp ? 'none' : 'inline-block';

  const passInp = document.getElementById('auth-pass');
  if (passInp) {
    passInp.autocomplete = isSignUp ? 'new-password' : 'current-password';
    passInp.placeholder = isSignUp ? 'Create a password (6+ characters)' : 'Enter your password';
    passInp.value = '';
    passInp.type = 'password';
  }
  const confirmInput = document.getElementById('auth-pass-confirm');
  if (confirmInput) { confirmInput.value = ''; confirmInput.type = 'password'; }
  document.querySelectorAll('.pass-eye-btn').forEach(b => b.textContent = 'Show');

  document.getElementById('auth-title-desc').textContent = isSignUp
    ? "Create your private account and choose your workspace."
    : "Sign in to access your private inventory and checklists.";
  showAuthFeedback('', true);

  if (!isSignUp) {
    pendingSignupMode = '';
    pendingSignupPhone = '';
    pendingSignupName = '';
    document.querySelectorAll('.signup-mode-opt').forEach(btn => btn.classList.remove('selected'));
  }
}

function handleLogout() { auth.signOut(); }

// ═══════════════════════════════════════
// NAVIGATION & ROUTE PERSISTENCE
// ═══════════════════════════════════════
const VALID_PAGES = ['dashboard', 'inventory', 'checklists', 'events', 'chat', 'team', 'schedules', 'settings'];
let curPage = 'dashboard', activeCat = 'all', activeSC = '';

function parseHashRoute() {
  const raw = (window.location.hash || '').replace(/^#\/?/, '').trim();
  if (!raw) return null;
  const parts = raw.split('/');
  const page = decodeURIComponent(parts[0] || '');
  if (!VALID_PAGES.includes(page)) return null;
  if (page === 'inventory') {
    const cat = parts.length > 1 ? decodeURIComponent(parts.slice(1).join('/')) : 'all';
    return { page, cat: cat === '__uncat__' ? '' : cat };
  }
  return { page, cat: undefined };
}

function getSavedRoute(uid) {
  const fromHash = parseHashRoute();
  if (fromHash) return fromHash;
  const keys = uid ? [`inventarium_route_${uid}`, 'inventarium_last_route'] : ['inventarium_last_route'];
  for (const k of keys) {
    try {
      const saved = JSON.parse(localStorage.getItem(k) || 'null');
      if (saved && VALID_PAGES.includes(saved.page)) {
        return { page: saved.page, cat: saved.cat };
      }
    } catch {}
  }
  return { page: 'dashboard', cat: 'all' };
}

function saveRoute(page, cat) {
  if (!VALID_PAGES.includes(page)) return;
  const normCat = page === 'inventory' ? (cat !== undefined ? cat : 'all') : undefined;
  const payload = JSON.stringify({ page, cat: normCat });
  try {
    localStorage.setItem('inventarium_last_route', payload);
    if (currentUser) localStorage.setItem(`inventarium_route_${currentUser.uid}`, payload);
  } catch {}
  let newHash = `#${page}`;
  if (page === 'inventory') {
    if (normCat === '') newHash = '#inventory/__uncat__';
    else if (normCat && normCat !== 'all') newHash = `#inventory/${encodeURIComponent(normCat)}`;
  }
  if (window.location.hash !== newHash) {
    try { history.replaceState(null, '', newHash); } catch { window.location.hash = newHash; }
  }
}

window.addEventListener('hashchange', () => {
  const r = parseHashRoute();
  if (r && (r.page !== curPage || (r.page === 'inventory' && r.cat !== activeCat))) {
    go(r.page, r.cat, { persist: true });
  }
});

function highlightActiveNav() {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  let targetKey = curPage;
  if (curPage === 'inventory') {
    targetKey = activeCat === 'all' ? 'inventory-all' : 'cat-' + activeCat;
  }
  const el = document.querySelector(`.nav-item[data-nav="${CSS.escape(targetKey)}"]`);
  if (el) el.classList.add('active');
}

function go(page, cat, { persist = true } = {}) {
  if (!VALID_PAGES.includes(page)) page = 'dashboard';
  if (BUSINESS_ONLY_PAGES.includes(page) && activeMode !== 'business') {
    page = 'dashboard';
  }
  curPage = page;
  if (cat !== undefined) activeCat = cat; else if (page === 'inventory') activeCat = 'all';
  activeSC = '';

  if (persist) saveRoute(page, page === 'inventory' ? activeCat : undefined);

  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const targetPage = document.getElementById('page-' + page);
  if (targetPage) targetPage.classList.add('active');

  highlightActiveNav();

  const modeCfg = MODES[activeMode];
  const titles = {
    dashboard: `${modeCfg.label} Dashboard`,
    inventory: `${modeCfg.shortLabel} Inventory`,
    checklists: `${modeCfg.shortLabel} Checklists`,
    events: 'Supply Packs',
    chat: 'Team Group Chat',
    team: 'Team Directory',
    schedules: 'Team Rosters',
    settings: 'Settings'
  };
  document.getElementById('page-title').textContent = titles[page] || 'Inventarium';

  const isBiz = activeMode === 'business';
  document.getElementById('add-cl-btn').style.display = page === 'checklists' ? '' : 'none';
  document.getElementById('add-ev-btn').style.display = (isBiz && page === 'events') ? '' : 'none';
  document.getElementById('add-sched-btn').style.display = (isBiz && page === 'schedules') ? '' : 'none';
  document.getElementById('add-team-btn').style.display = (isBiz && page === 'team') ? '' : 'none';

  if (window.innerWidth <= 768) {
    const sb = document.querySelector('.sidebar');
    const bd = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.remove('open');
    if (bd) bd.style.display = 'none';
  }

  if (page === 'dashboard') renderDash();
  if (page === 'inventory') renderInv();
  if (page === 'checklists') renderCL();
  if (page === 'events') { evTabF = 'all'; renderEv(); }
  if (page === 'chat') renderChat();
  if (page === 'team') renderTeam();
  if (page === 'schedules') renderSched();
  if (page === 'settings') renderSettings();
}

function updateBadges() {
  const mItems = getModeItems();
  const mLists = getModeLists();

  const elAll = document.getElementById('nb-all');
  if (elAll) elAll.textContent = mItems.length;

  getModeCategories(activeMode).forEach(cat => {
    const el = document.getElementById('nb-cat-' + cat.id);
    if (el) el.textContent = mItems.filter(x => x.cat === cat.id).length;
  });

  const elcl = document.getElementById('nb-cl'); if (elcl) elcl.textContent = mLists.length;
  const elev = document.getElementById('nb-ev'); if (elev) elev.textContent = evPacks.length;
  const elch = document.getElementById('nb-chat'); if (elch) elch.textContent = chatMessages.length;
  const eltm = document.getElementById('nb-team'); if (eltm) eltm.textContent = Object.keys(usersMap).length;
  const elsc = document.getElementById('nb-sched'); if (elsc) elsc.textContent = schedules.length;
  evaluateReminders({ notifyChannels: false });
}

// ═══════════════════════════════════════
// ONLINE FOOD NUTRITION HEALTH CHECKER (PERSONAL MODE ONLY)
// ═══════════════════════════════════════
const NON_FOOD_REGEX = /\b(chair|table|desk|lamp|laptop|phone|tablet|charger|cable|cord|adapter|mouse|keyboard|monitor|screen|speaker|microphone|mic|camera|tripod|stand|battery|batteries|bulb|soap|detergent|bleach|shampoo|conditioner|toothpaste|toothbrush|deodorant|lotion|tissue|toilet paper|paper towel|napkin|sponge|cleaner|trash bag|garbage|shirt|pants|jacket|shoe|shoes|socks|towel|blanket|pillow|sheet|book|notebook|pen|pencil|printer|ink|toner|paper|envelope|folder|box|boxes|tape|wrap|label|labels|tool|hammer|wrench|drill|tent|guitar|piano|drum|medicine|vitamin|bandage|first aid|pod|pods|dishwasher|laundry)\b/i;

const WHOLE_FOOD_FALLBACK = [
  { re: /\b(spinach|kale|broccoli|lettuce|arugula|salad|celery|cucumber|zucchini|carrot|carrots|bell pepper|tomato|tomatoes|onion|garlic|mushroom|avocado|blueberry|blueberries|strawberry|strawberries|berry|berries|apple|apples|banana|orange|oranges|lemon|lime|grape|grapes|mango|pineapple|watermelon|peach|pear)\b/i, score: 95, grade: 'A', summary: 'Whole produce · Nutrient dense' },
  { re: /\b(oats|oatmeal|quinoa|lentil|lentils|chickpea|chickpeas|black bean|beans|tofu|edamame|salmon|tuna|sardine|trout|cod|tilapia|chicken breast|turkey breast|egg|eggs|greek yogurt|almond|almonds|walnut|walnuts|chia|flax)\b/i, score: 90, grade: 'A', summary: 'Whole protein / high fiber' },
  { re: /\b(rice|jasmine rice|basmati|brown rice|pasta|whole wheat|bread|sourdough|tortilla|potato|potatoes|sweet potato|corn|milk|oat milk|almond milk|soy milk|olive oil|avocado oil|yogurt|cottage cheese|hummus|peanut butter|honey|tea|coffee)\b/i, score: 78, grade: 'B', summary: 'Balanced staple food' },
  { re: /\b(cheese|cheddar|mozzarella|butter|cream|crackers|cereal|granola|jam|jelly|ketchup|mayo|mayonnaise|dressing|sauce|ramen|noodles|pizza|bagel|muffin|juice|orange juice|apple juice|beef|pork|sausage|ham)\b/i, score: 56, grade: 'C', summary: 'Moderate · Watch sodium/sugar' },
  { re: /\b(chips|doritos|lays|fries|bacon|hot dog|instant noodle|biscuit|cookies|cookie|cake|brownie|donut|pastry|ice cream|chocolate|nutella|syrup|pancake mix|frosting)\b/i, score: 34, grade: 'D', summary: 'Higher sugar / saturated fat' },
  { re: /\b(soda|cola|coke|pepsi|sprite|fanta|energy drink|red bull|monster|candy|gummies|skittles|snickers|marshmallows|sweetened|sugar)\b/i, score: 18, grade: 'E', summary: 'High sugar · Ultra-processed' }
];

const NUTRISCORE_TO_NUM = { a: 95, b: 80, c: 60, d: 38, e: 18 };
const nutritionInFlight = new Set();

function tierFromScore(score) {
  if (score >= 70) return 'healthy';
  if (score >= 45) return 'moderate';
  return 'limit';
}

function gradeFromScore(score) {
  if (score >= 85) return 'A';
  if (score >= 70) return 'B';
  if (score >= 50) return 'C';
  if (score >= 30) return 'D';
  return 'E';
}

function cleanFoodQuery(rawName) {
  return String(rawName || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\b\d+(\.\d+)?\s*(kg|g|lb|lbs|oz|ml|l|liters?|packs?|bags?|bottles?|cans?|pcs?|ct|count)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreFromNutriments(nutr, nova) {
  if (!nutr || typeof nutr !== 'object') return null;
  const sugar = Number(nutr.sugars_100g);
  const satFat = Number(nutr['saturated-fat_100g']);
  const sodium = Number(nutr.sodium_100g);
  const fiber = Number(nutr.fiber_100g);
  const protein = Number(nutr.proteins_100g);
  if ([sugar, satFat, sodium, fiber, protein].every(v => Number.isNaN(v))) return null;

  let score = 72;
  if (!Number.isNaN(sugar)) score -= Math.min(35, sugar * 1.1);
  if (!Number.isNaN(satFat)) score -= Math.min(25, satFat * 2.2);
  if (!Number.isNaN(sodium)) score -= Math.min(18, sodium * 12);
  if (!Number.isNaN(fiber)) score += Math.min(18, fiber * 3);
  if (!Number.isNaN(protein)) score += Math.min(12, protein * 0.7);
  if (nova === 4) score -= 12;
  else if (nova === 1) score += 8;

  score = Math.max(10, Math.min(98, Math.round(score)));
  const notes = [];
  if (!Number.isNaN(fiber) && fiber >= 3) notes.push('good fiber');
  if (!Number.isNaN(protein) && protein >= 8) notes.push('good protein');
  if (!Number.isNaN(sugar) && sugar >= 15) notes.push('high sugar');
  if (!Number.isNaN(satFat) && satFat >= 6) notes.push('high sat. fat');
  return {
    score,
    grade: gradeFromScore(score),
    summary: notes.length ? notes.join(', ') : (nova === 4 ? 'Ultra-processed food' : 'Nutrition facts checked')
  };
}

function matchWholeFoodFallback(cleanName) {
  for (const row of WHOLE_FOOD_FALLBACK) {
    if (row.re.test(cleanName)) {
      return {
        isFood: true,
        score: row.score,
        grade: row.grade,
        tier: tierFromScore(row.score),
        summary: row.summary,
        source: 'Nutrition Baseline',
        checkedAt: Date.now()
      };
    }
  }
  return null;
}

async function fetchFoodHealthOnline(rawName) {
  const clean = cleanFoodQuery(rawName);
  if (!clean || clean.length < 2 || NON_FOOD_REGEX.test(clean)) {
    return { isFood: false, checkedAt: Date.now() };
  }

  const fallback = matchWholeFoodFallback(clean);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 7500);

  try {
    const url = `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(clean)}&search_simple=1&action=process&json=1&page_size=6&fields=product_name,nutriscore_grade,nova_group,nutriments`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error('OFF HTTP ' + res.status);
    const json = await res.json();
    const products = Array.isArray(json.products) ? json.products : [];

    // Filter for products that actually have nutrition data and loosely match query words
    const tokens = clean.toLowerCase().split(/\s+/).filter(w => w.length >= 3);
    const ranked = products
      .filter(p => p && (p.nutriscore_grade || p.nutriments))
      .map(p => {
        const pName = String(p.product_name || '').toLowerCase();
        const hits = tokens.filter(t => pName.includes(t)).length;
        const hasGrade = ['a', 'b', 'c', 'd', 'e'].includes(String(p.nutriscore_grade || '').toLowerCase());
        return { p, hits, hasGrade };
      })
      .filter(r => r.hits > 0 || tokens.length === 0)
      .sort((a, b) => (b.hits - a.hits) || (Number(b.hasGrade) - Number(a.hasGrade)));

    if (ranked.length) {
      const best = ranked[0].p;
      const g = String(best.nutriscore_grade || '').toLowerCase();
      const nova = Number(best.nova_group) || 0;
      if (NUTRISCORE_TO_NUM[g]) {
        const score = NUTRISCORE_TO_NUM[g];
        const grade = g.toUpperCase();
        const nutrDetail = scoreFromNutriments(best.nutriments, nova);
        const detailTxt = nutrDetail ? ` · ${nutrDetail.summary}` : '';
        return {
          isFood: true,
          score,
          grade,
          tier: tierFromScore(score),
          summary: `Nutri-Score ${grade}${detailTxt}`,
          matchedProduct: best.product_name || clean,
          source: 'Open Food Facts',
          checkedAt: Date.now()
        };
      }
      const computed = scoreFromNutriments(best.nutriments, nova);
      if (computed) {
        return {
          isFood: true,
          score: computed.score,
          grade: computed.grade,
          tier: tierFromScore(computed.score),
          summary: `Grade ${computed.grade} · ${computed.summary}`,
          matchedProduct: best.product_name || clean,
          source: 'Open Food Facts',
          checkedAt: Date.now()
        };
      }
    }
  } catch {
    clearTimeout(timeoutId);
  }

  return fallback || { isFood: false, checkedAt: Date.now() };
}

async function analyzeItemNutrition(itemId, itemName, { force = false } = {}) {
  if (!currentUser || !itemId || !itemName) return;
  const it = items.find(x => x.id === itemId);
  if (!force && it?.nutrition && it.nutrition.checkedAt) return;
  if (nutritionInFlight.has(itemId)) return;

  nutritionInFlight.add(itemId);
  if (curPage === 'dashboard' && activeMode === 'personal') renderPersonalHealthCard(getModeItems());
  try {
    const result = await fetchFoodHealthOnline(itemName);
    if (!currentUser) return;
    const localIt = items.find(x => x.id === itemId);
    if (localIt) localIt.nutrition = result;
    await userCol('items').doc(itemId).update({ nutrition: result });
  } catch {
    // Ignore transient network errors
  } finally {
    nutritionInFlight.delete(itemId);
    if (curPage === 'dashboard' && activeMode === 'personal') renderPersonalHealthCard(getModeItems());
    if (curPage === 'inventory' && activeMode === 'personal') renderInv();
  }
}

function scanUncheckedPersonalFoods(mItems) {
  if (!currentUser || activeMode !== 'personal') return;
  const unchecked = mItems.filter(it => !it.nutrition && !nutritionInFlight.has(it.id)).slice(0, 5);
  unchecked.forEach(it => analyzeItemNutrition(it.id, it.name));
}

async function refreshPersonalFoodHealth() {
  if (!currentUser || activeMode !== 'personal') return;
  const mItems = getModeItems();
  if (!mItems.length) {
    uiToast('Add food items to your Personal inventory first.', { type: 'info' });
    return;
  }
  uiToast(`Checking nutrition online for ${mItems.length} item${mItems.length === 1 ? '' : 's'}…`, { type: 'info', title: 'Food Health Scan' });
  await Promise.all(mItems.slice(0, 12).map(it => analyzeItemNutrition(it.id, it.name, { force: true })));
  uiToast('Personal food health score updated from online nutrition data.', { type: 'success', title: 'Health Score Updated' });
}

function renderPersonalHealthCard(mItems) {
  const topRow = document.getElementById('dash-top-row');
  const card = document.getElementById('dash-health-card');
  if (!topRow || !card) return;

  if (activeMode !== 'personal') {
    topRow.classList.remove('with-health');
    card.style.display = 'none';
    return;
  }

  topRow.classList.add('with-health');
  card.style.display = 'flex';

  const scoredFoods = mItems.filter(it => it.nutrition && it.nutrition.isFood && typeof it.nutrition.score === 'number');
  const scanning = nutritionInFlight.size > 0;
  const avgScore = scoredFoods.length
    ? Math.round(scoredFoods.reduce((s, it) => s + it.nutrition.score, 0) / scoredFoods.length)
    : null;

  const healthyCnt = scoredFoods.filter(it => it.nutrition.tier === 'healthy').length;
  const modCnt = scoredFoods.filter(it => it.nutrition.tier === 'moderate').length;
  const limCnt = scoredFoods.filter(it => it.nutrition.tier === 'limit').length;

  const ringColor = avgScore === null ? '#cbd5e1' : (avgScore >= 70 ? '#15803d' : avgScore >= 45 ? '#d97706' : '#dc2626');
  const circ = 2 * Math.PI * 38;
  const offset = avgScore === null ? circ : circ * (1 - avgScore / 100);
  const labelTxt = avgScore === null ? (scanning ? 'Scanning' : 'No Data') : (avgScore >= 70 ? 'Healthy' : avgScore >= 45 ? 'Balanced' : 'Needs Care');

  const chipsHtml = scoredFoods.length
    ? `<div class="health-food-chips">${scoredFoods.slice(0, 6).map(it => {
        const n = it.nutrition;
        const tip = `${n.summary || ''} (${n.source || 'Online'})`;
        return `<span class="nutri-chip" title="${escHtml(tip)}">
          <span class="nutri-grade grade-${escHtml(n.grade || 'C')}">${escHtml(n.grade || '?')}</span>
          <span>${escHtml(it.name)}</span>
        </span>`;
      }).join('')}${scoredFoods.length > 6 ? `<span class="nutri-chip">+${scoredFoods.length - 6} more</span>` : ''}</div>`
    : '';

  card.innerHTML = `
    <div class="health-main">
      <div class="health-ring-wrap">
        <svg width="96" height="96" viewBox="0 0 96 96">
          <circle cx="48" cy="48" r="38" fill="none" stroke="#f1f5f9" stroke-width="9"></circle>
          <circle cx="48" cy="48" r="38" fill="none" stroke="${ringColor}" stroke-width="9" stroke-linecap="round"
            stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"></circle>
        </svg>
        <div class="health-ring-center">
          <span class="health-ring-val">${avgScore === null ? '—' : avgScore + '%'}</span>
          <span class="health-ring-lbl">${labelTxt}</span>
        </div>
      </div>
      <div class="health-info">
        <div class="health-title-row">
          <div class="widget-title">Food Health Score</div>
          <button type="button" class="text-link-btn" onclick="refreshPersonalFoodHealth()" ${scanning ? 'disabled' : ''}>
            ${scanning ? 'Checking online…' : '↻ Check Online'}
          </button>
        </div>
        <div class="health-sub">
          ${scoredFoods.length
            ? `Based on online nutrition data (Open Food Facts) for <strong>${scoredFoods.length}</strong> food item${scoredFoods.length === 1 ? '' : 's'} in your Personal inventory.`
            : (scanning ? 'Checking your Personal food items online via Open Food Facts…' : 'Add food items (e.g. Jasmine Rice, Spinach, Oat Milk) to automatically score nutrition online.')}
        </div>
        <div class="health-tiers">
          <span class="health-tier-ok">● ${healthyCnt} Healthy (A–B)</span>
          <span class="health-tier-mod">● ${modCnt} Moderate (C)</span>
          <span class="health-tier-lim">● ${limCnt} Limit (D–E)</span>
        </div>
      </div>
    </div>
    ${chipsHtml}`;
}

// ═══════════════════════════════════════
// DASHBOARD (VISUAL & DEPLETION TIMELINE)
// ═══════════════════════════════════════
function renderDash() {
  const mItems = getModeItems();
  const mLists = getModeLists();
  const mAct = getModeActivity();
  const isBiz = activeMode === 'business';
  const isPersonal = activeMode === 'personal';

  // Trigger background online food nutrition lookup for unscanned Personal items
  if (isPersonal) scanUncheckedPersonalFoods(mItems);
  renderPersonalHealthCard(mItems);

  const totalQty = mItems.reduce((s, x) => s + (x.qty || 0), 0);
  const totalVal = mItems.reduce((s, x) => s + (x.value || 0) * (x.qty || 0), 0).toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const alertList = getAlertItems();
  const out = alertList.filter(a => a.urgent).length;
  const act = evPacks.filter(e => e.status === 'active').length;

  const fourthCard = isBiz
    ? `<div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Active Packs</div><div class="stat-val">${act}</div><div class="stat-sub">supply packs deployed</div></div>`
    : `<div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Total Units</div><div class="stat-val">${totalQty}</div><div class="stat-sub">across ${mItems.length} item${mItems.length === 1 ? '' : 's'}</div></div>`;

  // Personal shows Health Card + 3 KPI tiles; Business/Community show 4 KPI tiles (no health card)
  document.getElementById('dash-stats').innerHTML = isPersonal
    ? `
      <div class="stat-card" style="--accent:#0f62fe"><div class="stat-label">Total Value</div><div class="stat-val">${totalVal}</div><div class="stat-sub">${mItems.length} tracked item${mItems.length === 1 ? '' : 's'}</div></div>
      ${fourthCard}
      <div class="stat-card" style="--accent:${alertList.length ? '#dc2626' : '#15803d'}"><div class="stat-label">Due Soon</div><div class="stat-val" style="color:${alertList.length ? 'var(--rust)' : 'var(--sage)'}">${alertList.length}</div><div class="stat-sub">${out} empty right now</div></div>`
    : `
      <div class="stat-card" style="--accent:#0f62fe"><div class="stat-label">Total Items</div><div class="stat-val">${mItems.length}</div><div class="stat-sub">${mLists.length} active checklist${mLists.length === 1 ? '' : 's'}</div></div>
      <div class="stat-card" style="--accent:#0284c7"><div class="stat-label">Total Value</div><div class="stat-val">${totalVal}</div><div class="stat-sub">estimated stock value</div></div>
      ${fourthCard}
      <div class="stat-card" style="--accent:${alertList.length ? '#dc2626' : '#15803d'}"><div class="stat-label">Due Soon</div><div class="stat-val" style="color:${alertList.length ? 'var(--rust)' : 'var(--sage)'}">${alertList.length}</div><div class="stat-sub">${out} empty right now</div></div>`;

  // MIDDLE LEFT: Running Out This Week (alerts + auto-tracked <= 7 days)
  const dueMap = new Map();
  alertList.forEach(a => dueMap.set(a.item.id, a));
  mItems.forEach(it => {
    if (dueMap.has(it.id)) return;
    const dep = getItemDepletion(it);
    if (dep.enabled && dep.daysLeft <= 7) {
      dueMap.set(it.id, { item: it, dep, urgent: dep.daysLeft <= 1, reason: formatDaysLeft(dep.daysLeft) });
    }
  });
  const dueWeek = [...dueMap.values()].sort((a, b) => Number(b.urgent) - Number(a.urgent));

  const duePill = document.getElementById('dash-due-pill');
  if (duePill) {
    duePill.textContent = dueWeek.length ? `${dueWeek.length} due` : 'All clear';
    duePill.className = `widget-pill ${dueWeek.length ? 'urgent' : 'ok'}`;
  }

  const dueEl = document.getElementById('dash-due-week');
  if (dueEl) {
    dueEl.innerHTML = dueWeek.length
      ? dueWeek.slice(0, 6).map(({ item, dep, urgent, reason }) => {
          const isLevel = item.trackType === 'level';
          const pct = isLevel ? (dep.enabled ? dep.estPct : (item.fillLevel ?? 100)) : null;
          const barHtml = isLevel
            ? `<div class="timeline-bar"><div class="timeline-bar-fill" style="width:${Math.max(4, pct)}%;background:${getLevelColor(pct)}"></div></div>`
            : '';
          return `<div class="timeline-row${urgent ? ' urgent' : ''}">
            <div class="timeline-info">
              <div class="timeline-top">
                <span class="timeline-name">${escHtml(item.name)}</span>
                <span class="reminder-pill ${urgent ? 'out' : 'soon'}">${escHtml(reason)}</span>
              </div>
              <div class="timeline-sub">${escHtml(getCatMeta(item.cat, activeMode).label)}${item.unit ? ` · ${escHtml(item.unit)}` : ''}</div>
              ${barHtml}
            </div>
            <button type="button" class="btn sm primary" onclick="markRestocked('${item.id}')">↻ Restocked</button>
          </div>`;
        }).join('')
      : `<div style="color:var(--ink-faint);font-size:13px;padding:1.5rem 0;text-align:center">Nothing running out this week — all stocked up!</div>`;
  }

  // MIDDLE RIGHT: Upcoming Forecast (Next 1-4 Weeks)
  const upcoming = mItems
    .map(it => ({ it, dep: getItemDepletion(it) }))
    .filter(({ it, dep }) => dep.enabled && !dueMap.has(it.id) && dep.daysLeft > 0)
    .sort((a, b) => a.dep.daysLeft - b.dep.daysLeft);

  const upEl = document.getElementById('dash-upcoming');
  if (upEl) {
    upEl.innerHTML = upcoming.length
      ? upcoming.slice(0, 6).map(({ it, dep }) => {
          const totalWindow = it.trackType === 'level' ? (it.daysPerUnit || 30) : Math.max(1, (it.qty || 1) * (it.daysPerUnit || 7));
          const pct = it.trackType === 'level' ? dep.estPct : Math.max(5, Math.min(100, Math.round((dep.daysLeft / totalWindow) * 100)));
          return `<div class="upcoming-row">
            <div class="upcoming-top">
              <span class="upcoming-name">${escHtml(it.name)}</span>
              <span class="upcoming-meta">${formatDaysLeft(dep.daysLeft)} · ${pct}%</span>
            </div>
            <div class="timeline-bar"><div class="timeline-bar-fill" style="width:${pct}%;background:#0f62fe"></div></div>
          </div>`;
        }).join('')
      : `<div style="color:var(--ink-faint);font-size:13px;padding:1.5rem 0;text-align:center">Turn on <strong>Auto-estimate</strong> when adding consumables to forecast upcoming restocks here.</div>`;
  }

  // BOTTOM: Value & Stock by Category Cards
  const catKeys = [...new Set(mItems.map(x => x.cat || ''))];
  const catStats = catKeys.map(c => {
    const cItems = mItems.filter(x => (x.cat || '') === c);
    const val = cItems.reduce((s, x) => s + (x.value || 0) * Math.max(1, x.qty || 0), 0);
    const qty = cItems.reduce((s, x) => s + (x.qty || 0), 0);
    return { key: c, cfg: getCatMeta(c, activeMode), cnt: cItems.length, qty, val };
  });
  const maxMetric = Math.max(...catStats.map(c => c.val > 0 ? c.val : c.qty), 1);

  document.getElementById('dash-cats').innerHTML = catStats.length
    ? catStats.map(c => {
        const pct = Math.max(8, Math.round(((c.val > 0 ? c.val : c.qty) / maxMetric) * 100));
        const valStr = c.val > 0 ? c.val.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }) : `${c.qty} units`;
        return `<button type="button" class="dash-cat-card" onclick="go('inventory','${escHtml(c.key)}')">
          <div class="dash-cat-top">
            <span class="dash-cat-name"><span style="width:9px;height:9px;border-radius:50%;background:${c.cfg.dot};flex-shrink:0"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(c.cfg.label)}</span></span>
            <span class="dash-cat-val">${valStr}</span>
          </div>
          <div class="timeline-bar"><div class="timeline-bar-fill" style="width:${pct}%;background:${c.cfg.dot}"></div></div>
          <div class="dash-cat-meta">${c.cnt} item${c.cnt === 1 ? '' : 's'} · ${c.qty} total unit${c.qty === 1 ? '' : 's'}</div>
        </button>`;
      }).join('')
    : `<div style="color:var(--ink-faint);font-size:13px;grid-column:1/-1">No items in ${escHtml(MODES[activeMode].label)} yet.</div>`;

  // RECENT ACTIVITY (collapsed by default, expandable on click)
  const actCnt = document.getElementById('dash-act-cnt');
  const actPrev = document.getElementById('dash-act-preview');
  if (actCnt) actCnt.textContent = mAct.length ? `${Math.min(mAct.length, 10)} recent` : '0';
  if (actPrev) {
    if (mAct.length) {
      const latest = mAct[0];
      const mins = Math.round((Date.now() - latest.ts) / 60000);
      const ago = mins < 1 ? 'just now' : mins < 60 ? mins + 'm ago' : Math.round(mins / 60) + 'h ago';
      actPrev.textContent = `${latest.msg} · ${ago}`;
    } else {
      actPrev.textContent = 'No activity yet';
    }
  }
  document.getElementById('dash-act').innerHTML = mAct.length
    ? mAct.slice(0, 10).map(a => {
        const c = getCatMeta(a.cat, activeMode), m = Math.round((Date.now() - a.ts) / 60000);
        return `<div class="act-item"><div class="act-dot" style="background:${c.dot}"></div><span style="flex:1">${escHtml(a.msg)}</span><span style="font-size:11px;color:var(--ink-faint)">${m < 1 ? 'just now' : m < 60 ? m + 'm ago' : Math.round(m / 60) + 'h ago'}</span></div>`;
      }).join('')
    : `<div style="color:var(--ink-faint);font-size:13px;padding:.5rem 0">No ${MODES[activeMode].label.toLowerCase()} activity yet — add your first item or category!</div>`;
}

function toggleDashActivity() {
  const card = document.getElementById('dash-act-card');
  const btn = document.getElementById('dash-act-toggle');
  if (!card) return;
  const isOpen = card.classList.toggle('open');
  if (btn) btn.setAttribute('aria-expanded', String(isOpen));
}

// ═══════════════════════════════════════
// INVENTORY (FOCUSED CATALOG: LIST & GRID)
// ═══════════════════════════════════════
let invViewMode = localStorage.getItem('inventarium_inv_view') || 'list';
let quickAddOpen = false;

function setInvView(mode) {
  invViewMode = mode === 'grid' ? 'grid' : 'list';
  localStorage.setItem('inventarium_inv_view', invViewMode);
  renderInv();
}

function toggleQuickAdd(forceState) {
  const modeCats = getModeCategories(activeMode);
  const inSpecificCat = activeCat !== 'all' && activeCat !== '' && modeCats.some(c => c.id === activeCat);
  if (!inSpecificCat) {
    quickAddOpen = false;
  } else {
    quickAddOpen = typeof forceState === 'boolean' ? forceState : !quickAddOpen;
  }
  const row = document.getElementById('quick-add');
  const btn = document.getElementById('qa-toggle-btn');
  const inp = document.getElementById('qa-name');
  if (row) row.style.display = (inSpecificCat && quickAddOpen) ? 'flex' : 'none';
  if (btn) {
    btn.style.display = inSpecificCat ? '' : 'none';
    btn.textContent = quickAddOpen ? '✕ Close Quick Add' : '⚡ Quick Add';
  }
  if (inSpecificCat && quickAddOpen && inp) {
    inp.placeholder = `⚡ Quick add to ${getCatMeta(activeCat, activeMode).label} (press Enter)…`;
    setTimeout(() => inp.focus(), 40);
  }
}

function renderInv() {
  const mItems = getModeItems();
  const q = (document.getElementById('g-search').value || '').toLowerCase();
  const sort = document.getElementById('sort-sel').value;
  const modeCats = getModeCategories(activeMode);
  const hasUncat = mItems.some(x => !x.cat);
  const inSpecificCat = activeCat !== 'all' && activeCat !== '' && modeCats.some(c => c.id === activeCat);

  // Sync view toggle buttons
  const vtList = document.getElementById('vt-list');
  const vtGrid = document.getElementById('vt-grid');
  if (vtList) vtList.classList.toggle('active', invViewMode === 'list');
  if (vtGrid) vtGrid.classList.toggle('active', invViewMode === 'grid');

  // Category-only Quick Add button, collapsible bar & Category Actions menu
  if (!inSpecificCat) { quickAddOpen = false; closeCatMenu(); }
  const qaBtn = document.getElementById('qa-toggle-btn');
  const qaRow = document.getElementById('quick-add');
  const qaInp = document.getElementById('qa-name');
  const catMenuWrap = document.getElementById('cat-actions-wrap');
  if (qaBtn) {
    qaBtn.style.display = inSpecificCat ? '' : 'none';
    qaBtn.textContent = quickAddOpen ? '✕ Close Quick Add' : '⚡ Quick Add';
  }
  if (catMenuWrap) catMenuWrap.style.display = inSpecificCat ? 'inline-flex' : 'none';
  if (qaRow) qaRow.style.display = (inSpecificCat && quickAddOpen) ? 'flex' : 'none';
  if (inSpecificCat && qaInp) {
    qaInp.placeholder = `⚡ Quick add to ${getCatMeta(activeCat, activeMode).label} (press Enter)…`;
  }

  // Category chips (only user-created categories for active mode)
  const chipsHtml = [
    `<span class="chip${activeCat === 'all' ? ' active' : ''}" onclick="setCat('all')">All</span>`,
    ...modeCats.map(c => `<span class="chip${activeCat === c.id ? ' active' : ''}" onclick="setCat('${escHtml(c.id)}')">${escHtml(c.name)}</span>`),
    ...(hasUncat ? [`<span class="chip${activeCat === '' ? ' active' : ''}" onclick="setCat('')">Uncategorized</span>`] : []),
    `<span class="chip" style="border-style:dashed" onclick="openCategoryModal()">＋ Category</span>`
  ].join('');
  document.getElementById('cat-chips').innerHTML = chipsHtml;

  // Sub-cat row
  const scRow = document.getElementById('subcat-row');
  const scChips = document.getElementById('subcat-chips');
  if (activeCat !== 'all' && activeCat !== '') {
    const inUse = [...new Set(mItems.filter(x => x.cat === activeCat && x.subCat).map(x => x.subCat))];
    if (inUse.length) {
      scRow.style.display = '';
      const c = getCatMeta(activeCat, activeMode);
      scChips.innerHTML = inUse.map(sc => {
        const active = activeSC === sc;
        return `<span class="chip${active ? ' active' : ''}" style="${active ? `background:${c.bg};border-color:${c.dot};color:${c.col}` : ''}" onclick="setSC('${escHtml(sc)}')">${escHtml(sc)}</span>`;
      }).join('') + (activeSC ? `<span class="chip" style="color:var(--rust);border-color:var(--rust-light)" onclick="setSC('')">✕ Clear</span>` : '');
    } else scRow.style.display = 'none';
  } else {
    scRow.style.display = 'none';
    activeSC = '';
  }

  let fil = mItems.filter(it =>
    (activeCat === 'all' || (it.cat || '') === activeCat) &&
    (!activeSC || it.subCat === activeSC) &&
    (it.name.toLowerCase().includes(q) || (it.notes || '').toLowerCase().includes(q) || (it.location || '').toLowerCase().includes(q))
  );
  if (sort === 'name') fil.sort((a, b) => a.name.localeCompare(b.name));
  else if (sort === 'qty-asc') fil.sort((a, b) => a.qty - b.qty);
  else if (sort === 'qty-desc') fil.sort((a, b) => b.qty - a.qty);
  else if (sort === 'subcat') fil.sort((a, b) => (a.subCat || '').localeCompare(b.subCat || ''));

  const fI = activeCat === 'all' ? mItems : mItems.filter(x => (x.cat || '') === activeCat);
  const totalQty = fI.reduce((s, x) => s + (x.qty || 0), 0);
  const totalValNum = fI.reduce((s, x) => s + (x.value || 0) * Math.max(1, x.qty || 0), 0);
  const totalVal = totalValNum.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  const lowCnt = fI.filter(x => { const st = getItemAlertStatus(x); return st.isLow || st.isOut; }).length;

  // Compact single-line summary bar (replaces bulky Dashboard KPI cards)
  const sumEl = document.getElementById('inv-summary-line');
  if (sumEl) {
    const scopeName = activeCat === 'all' ? 'All Items' : getCatMeta(activeCat, activeMode).label;
    sumEl.innerHTML = `
      <strong>${escHtml(scopeName)}</strong>
      <span class="inv-summary-dot">·</span>
      <span>${fil.length} item${fil.length === 1 ? '' : 's'}</span>
      <span class="inv-summary-dot">·</span>
      <span>${totalQty} unit${totalQty === 1 ? '' : 's'}</span>
      ${totalValNum > 0 ? `<span class="inv-summary-dot">·</span><span>${totalVal}</span>` : ''}
      ${lowCnt ? `<span class="inv-summary-alert">${lowCnt} low / empty</span>` : ''}`;
  }

  const el = document.getElementById('inv-items');
  if (!fil.length) {
    el.className = '';
    el.innerHTML = `<div class="empty-state"><div class="ei">⬡</div><h3>No ${escHtml(MODES[activeMode].shortLabel.toLowerCase())} items yet</h3><p>Add your first item using Quick Add above or <strong>＋ Add Item</strong> in the sidebar.</p></div>`;
    return;
  }

  // LIST / TABLE VIEW
  if (invViewMode === 'list') {
    el.className = 'inv-table-wrap';
    el.innerHTML = `<table class="inv-table">
      <thead>
        <tr>
          <th>Item</th>
          <th>Category</th>
          <th>Stock / Level</th>
          <th>Status</th>
          <th>Value</th>
          <th style="text-align:right">Actions</th>
        </tr>
      </thead>
      <tbody>
        ${fil.map(it => {
          const c = getCatMeta(it.cat, activeMode);
          const st = getItemAlertStatus(it);
          const dep = st.dep;
          const isOut = st.isOut;
          const isLow = st.isLow;
          const isLevel = it.trackType === 'level';
          const curPct = isLevel ? (dep.enabled ? dep.estPct : (it.fillLevel ?? 100)) : null;
          const unitBadge = it.unit ? `<span class="qty-unit-lbl">${escHtml(it.unit)}</span>` : '';
          const thumb = it.image
            ? `<div class="inv-thumb" style="background-image:url(${it.image})"></div>`
            : `<span class="item-cat-dot" style="background:${c.dot};margin-top:0"></span>`;
          const metaLine = [it.location, it.notes].filter(Boolean).join(' · ');
          const nutriInline = (activeMode === 'personal' && it.nutrition && it.nutrition.isFood)
            ? `<span class="nutri-grade grade-${escHtml(it.nutrition.grade || 'C')}" style="margin-left:6px;vertical-align:middle" title="${escHtml(it.nutrition.summary || '')}">${escHtml(it.nutrition.grade || '?')}</span>`
            : '';

          const stockCell = isLevel
            ? `<div style="min-width:170px">
                <div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:600;color:var(--text-secondary);margin-bottom:4px">
                  <span>${getLevelLabel(curPct)} (${curPct}%)</span>
                  ${dep.enabled ? `<span>${formatDaysLeft(dep.daysLeft)}</span>` : ''}
                </div>
                <div class="level-bar-track" style="margin-bottom:6px"><div class="level-bar-fill" style="width:${curPct}%;background:${getLevelColor(curPct)}"></div></div>
                <div class="card-level-pills">
                  <button type="button" class="card-level-btn${curPct > 60 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',100)">Full</button>
                  <button type="button" class="card-level-btn${curPct > 25 && curPct <= 60 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',50)">Half</button>
                  <button type="button" class="card-level-btn${curPct > 0 && curPct <= 25 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',25)">Low</button>
                  <button type="button" class="card-level-btn${curPct === 0 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',0)">Empty</button>
                </div>
              </div>`
            : `<div>
                <div class="qty-control" style="display:inline-flex">
                  <button class="qty-btn" onclick="chgQty('${it.id}',-1)">−</button>
                  <div class="qty-val ${isOut ? 'low' : isLow ? 'low' : 'ok'}">${it.qty}${unitBadge}</div>
                  <button class="qty-btn" onclick="chgQty('${it.id}',1)">+</button>
                </div>
                ${dep.enabled ? `<div style="font-size:11px;color:var(--text-secondary);margin-top:4px">⏱ ${formatDaysLeft(dep.daysLeft)}</div>` : ''}
              </div>`;

          const statusHtml = isOut
            ? `<span class="inv-status-pill out">Out of Stock</span>`
            : isLow
              ? `<span class="inv-status-pill low">Low Stock</span>`
              : `<span class="inv-status-pill ok">In Stock</span>`;

          const valHtml = it.value ? `$${(it.value * Math.max(1, it.qty || 0)).toFixed(2)}` : `<span style="color:var(--text-tertiary)">—</span>`;

          return `<tr>
            <td>
              <div class="inv-row-item">
                ${thumb}
                <div>
                  <div class="inv-row-name">${escHtml(it.name)}${nutriInline}</div>
                  ${metaLine ? `<div class="inv-row-meta">${escHtml(metaLine)}</div>` : ''}
                </div>
              </div>
            </td>
            <td>
              <span class="item-badge" style="background:${c.bg};color:${c.col}">${escHtml(c.label)}</span>
              ${it.subCat ? `<div style="font-size:11px;color:var(--text-tertiary);margin-top:4px">${escHtml(it.subCat)}</div>` : ''}
            </td>
            <td class="inv-row-stock">${stockCell}</td>
            <td>${statusHtml}</td>
            <td style="font-weight:600;white-space:nowrap">${valHtml}</td>
            <td>
              <div class="inv-row-actions">
                ${(isOut || isLow || dep.enabled) ? `<button type="button" class="restock-mini-btn" onclick="markRestocked('${it.id}')" title="Mark Restocked">↻ Restocked</button>` : ''}
                <button class="btn sm" onclick="openEdit('${it.id}')">Edit</button>
                <button class="btn sm danger" onclick="delItem('${it.id}')">✕</button>
              </div>
            </td>
          </tr>`;
        }).join('')}
      </tbody>
    </table>`;
    return;
  }

  // CARD GRID VIEW
  el.className = 'items-grid';
  el.innerHTML = fil.map(it => {
    const c = getCatMeta(it.cat, activeMode);
    const st = getItemAlertStatus(it);
    const dep = st.dep;
    const isOut = st.isOut;
    const isLow = st.isLow;
    const isLevel = it.trackType === 'level';
    const curPct = isLevel ? (dep.enabled ? dep.estPct : (it.fillLevel ?? 100)) : null;
    const unitBadge = it.unit ? `<span class="qty-unit-lbl">${escHtml(it.unit)}</span>` : '';
    const nutriBadge = (activeMode === 'personal' && it.nutrition && it.nutrition.isFood)
      ? `<div class="item-nutri-pill" title="${escHtml((it.nutrition.summary || '') + ' (' + (it.nutrition.source || 'Online') + ')')}"><span class="nutri-grade grade-${escHtml(it.nutrition.grade || 'C')}">${escHtml(it.nutrition.grade || '?')}</span><span>${escHtml(it.nutrition.summary || 'Food item')}</span></div>`
      : '';
    const valText = it.value ? `<div style="font-size:12px;color:var(--gold-dark);font-weight:600;margin-top:4px">$${(it.value * Math.max(1, it.qty || 0)).toFixed(2)} total</div>` : '';
    const imgHtml = it.image ? `<div style="height:140px;background:url(${it.image}) center/cover;border-bottom:1px solid var(--border);margin:-1.25rem -1.25rem 1rem;width:calc(100% + 2.5rem);"></div>` : '';

    const levelBarHtml = isLevel
      ? `<div class="level-bar-wrap">
          <div class="level-bar-hdr">
            <span>${getLevelLabel(curPct)}${it.unit ? ` · 1 ${escHtml(it.unit)}` : ''}</span>
            <span>${curPct}%${dep.enabled ? ` · ${formatDaysLeft(dep.daysLeft)}` : ''}</span>
          </div>
          <div class="level-bar-track"><div class="level-bar-fill" style="width:${curPct}%;background:${getLevelColor(curPct)}"></div></div>
        </div>`
      : '';

    const depHtml = (!isLevel && dep.enabled)
      ? `<div class="depletion-row ${dep.status}">
          <span>${dep.status === 'out' ? '⚠ Est. empty' : dep.status === 'soon' ? `⚠ ${formatDaysLeft(dep.daysLeft)}` : `⏱ ${formatDaysLeft(dep.daysLeft)}`}</span>
          <button type="button" class="restock-mini-btn" onclick="markRestocked('${it.id}')" title="Mark restocked & refine estimate">↻ Restocked</button>
        </div>`
      : '';

    const controlHtml = isLevel
      ? `<div class="card-level-pills">
          <button type="button" class="card-level-btn${curPct > 60 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',100)">Full</button>
          <button type="button" class="card-level-btn${curPct > 25 && curPct <= 60 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',50)">Half</button>
          <button type="button" class="card-level-btn${curPct > 0 && curPct <= 25 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',25)">Low</button>
          <button type="button" class="card-level-btn${curPct === 0 ? ' active' : ''}" onclick="setItemFillLevel('${it.id}',0)">Empty</button>
        </div>`
      : `<div class="qty-control">
          <button class="qty-btn" onclick="chgQty('${it.id}',-1)">−</button>
          <div class="qty-val ${isOut ? 'low' : isLow ? 'low' : 'ok'}">${it.qty}${unitBadge}</div>
          <button class="qty-btn" onclick="chgQty('${it.id}',1)">+</button>
        </div>`;

    return `<div class="item-card">
      ${isOut ? '<div class="low-warning">Out of stock</div>' : isLow ? '<div class="low-warning" style="background:var(--gold-dark)">Low stock</div>' : ''}
      ${imgHtml}
      <div class="item-card-top">
        <div class="item-cat-dot" style="background:${c.dot}"></div>
        <div class="item-name">
          ${escHtml(it.name)}
          ${it.subCat ? `<span class="item-subcat-badge" style="background:${c.bg};color:${c.col}">${escHtml(it.subCat)}</span>` : ''}
          ${valText}
          ${nutriBadge}
        </div>
        <div class="item-badge" style="background:${c.bg};color:${c.col}">${escHtml(c.label)}</div>
      </div>
      ${it.location || it.notes ? `<div class="item-notes">${escHtml([it.location, it.notes].filter(Boolean).join(' · '))}</div>` : ''}
      ${levelBarHtml}
      ${depHtml}
      <div class="item-card-bottom">
        ${controlHtml}
        <div class="card-actions">
          <button class="btn sm" onclick="openEdit('${it.id}')">Edit</button>
          <button class="btn sm danger" onclick="delItem('${it.id}')">✕</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function setCat(c) {
  activeCat = c;
  activeSC = '';
  saveRoute('inventory', activeCat);
  highlightActiveNav();
  renderInv();
}

function setSC(sc) { activeSC = sc; renderInv(); }

async function chgQty(id, d) {
  if (!currentUser) { showAuthModal(); return; }
  const it = items.find(x => x.id === id);
  if (!it) return;
  const nextQty = Math.max(0, it.qty + d);
  const patch = { qty: nextQty };
  if (it.autoTrack) {
    patch.trackStartTs = Date.now();
    if (d > 0 && nextQty > (it.restockQty || 0)) patch.restockQty = nextQty;
  }
  await userCol('items').doc(id).update(patch);
  logAct(`${d > 0 ? 'Added' : 'Removed'} 1 × ${it.name}`, it.cat, getDocMode(it));
}

async function delItem(id) {
  if (!currentUser) { showAuthModal(); return; }
  const it = items.find(x => x.id === id);
  if (!it) return;
  const ok = await uiConfirm({ title: 'Delete Item', message: `Are you sure you want to delete "${it.name}"?`, confirmText: 'Delete', danger: true });
  if (!ok) return;
  await userCol('items').doc(id).delete();
  logAct(`Removed ${it.name}`, it.cat, getDocMode(it));
  uiToast(`Deleted "${it.name}".`, { type: 'info' });
}

// ═══════════════════════════════════════
// SUB-CAT PANEL (modal)
// ═══════════════════════════════════════
let selSC = '';

function buildSCPanel(catId, pre) {
  selSC = pre || '';
  if (!catId || catId === '__new__') return '';
  const scs = getSC(catId);

  const opts = `<option value="">— None —</option>` +
    scs.map(sc => `<option value="${escHtml(sc)}" ${sc === selSC ? 'selected' : ''}>${escHtml(sc)}</option>`).join('') +
    `<option value="_add_new_">+ Add New...</option>`;

  return `<div class="field">
    <label>Sub-Category</label>
    <select id="f-subcat" onchange="handleSCChange('${escHtml(catId)}')" style="width:100%;padding:9px 12px;border:1px solid var(--border-strong);border-radius:var(--r-sm);font-family:inherit;font-size:14px;background:var(--cream);color:var(--ink)">
      ${opts}
    </select>
  </div>`;
}

async function handleSCChange(catId) {
  const el = document.getElementById('f-subcat');
  if (el.value === '_add_new_') {
    const n = await uiPrompt({
      title: 'New Sub-Category',
      message: `Enter a sub-category name for ${getCatMeta(catId, activeMode).label}:`,
      placeholder: 'e.g. Organic, Top Shelf…',
      confirmText: 'Add'
    });
    if (n && n.trim()) {
      const scs = getSC(catId);
      if (!scs.includes(n.trim())) {
        scs.push(n.trim());
        saveSC(catId, scs);
      }
      selSC = n.trim();
    } else {
      selSC = '';
    }
    document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(catId, selSC);
  } else {
    selSC = el.value;
  }
}

function onCatChange() {
  selSC = '';
  const cat = document.getElementById('f-cat').value;
  if (cat === '__new__') {
    toggleInlineNewCat(true);
    document.getElementById('sc-panel-wrap').innerHTML = '';
    return;
  }
  toggleInlineNewCat(false);
  document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(cat, '');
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
  reader.onload = function (evt) {
    const img = new Image();
    img.onload = function () {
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
      updateItemDrawerBadges();
    };
    img.src = evt.target.result;
  };
  reader.readAsDataURL(file);
}

function clearImage() {
  imgB64 = '';
  document.getElementById('f-img').value = '';
  document.getElementById('img-preview').style.display = 'none';
  document.getElementById('img-prompt').style.display = 'flex';
  document.getElementById('img-clear-btn').style.display = 'none';
  document.getElementById('img-zone').style.borderColor = '';
  if (typeof updateItemDrawerBadges === 'function') updateItemDrawerBadges();
}

// ═══════════════════════════════════════
// BARCODE LOOKUP & CROSS-BROWSER CAMERA SCANNER
// ═══════════════════════════════════════
let barcodeStream = null;
let barcodeScanRaf = null;
let html5QrScanner = null;
let barcodeCamActive = false;
let pendingBarcodeNutrition = null;

function setBarcodeStatus(msg, cls = '') {
  const el = document.getElementById('barcode-status');
  if (!el) return;
  el.textContent = msg;
  el.className = 'barcode-status' + (cls ? ' ' + cls : '');
}

function toggleBarcodeBar(forceOpen, { autoCamera = false } = {}) {
  const bar = document.getElementById('barcode-bar');
  const btn = document.getElementById('barcode-toggle-btn');
  if (!bar) return;
  const nextOpen = forceOpen !== undefined ? forceOpen : bar.style.display === 'none';
  bar.style.display = nextOpen ? 'flex' : 'none';
  if (btn) btn.textContent = nextOpen ? 'Close scanner' : 'Scan barcode';
  if (!nextOpen) {
    stopBarcodeCamera();
    setBarcodeStatus('');
  } else if (autoCamera) {
    toggleBarcodeCamera();
  } else {
    setTimeout(() => document.getElementById('f-barcode')?.focus(), 40);
  }
}

async function stopBarcodeCamera() {
  barcodeCamActive = false;
  if (barcodeScanRaf) { cancelAnimationFrame(barcodeScanRaf); barcodeScanRaf = null; }
  if (html5QrScanner) {
    try {
      if (html5QrScanner.isScanning) await html5QrScanner.stop();
      html5QrScanner.clear();
    } catch {}
    html5QrScanner = null;
  }
  if (barcodeStream) {
    barcodeStream.getTracks().forEach(t => t.stop());
    barcodeStream = null;
  }
  const readerEl = document.getElementById('barcode-reader');
  if (readerEl) { readerEl.style.display = 'none'; readerEl.innerHTML = ''; }
  const vid = document.getElementById('barcode-video');
  if (vid) { vid.srcObject = null; vid.style.display = 'none'; }
  const camBtn = document.getElementById('barcode-cam-btn');
  if (camBtn) camBtn.textContent = 'Use Camera';
}

function onBarcodeDetected(rawCode) {
  const clean = String(rawCode || '').replace(/\D+/g, '');
  if (clean.length < 6) return;
  if (navigator.vibrate) { try { navigator.vibrate(60); } catch {} }
  const inp = document.getElementById('f-barcode');
  if (inp) inp.value = clean;
  stopBarcodeCamera();
  lookupBarcode();
}

async function toggleBarcodeCamera() {
  if (barcodeCamActive) {
    await stopBarcodeCamera();
    setBarcodeStatus('');
    return;
  }
  const camBtn = document.getElementById('barcode-cam-btn');

  // 1. Primary: Html5Qrcode (works on iOS Safari, Android Chrome, Desktop Chrome/Firefox/Edge)
  if (typeof Html5Qrcode !== 'undefined') {
    const readerEl = document.getElementById('barcode-reader');
    if (!readerEl) return;
    readerEl.style.display = 'block';
    readerEl.innerHTML = '';
    barcodeCamActive = true;
    if (camBtn) camBtn.textContent = 'Stop Camera';
    setBarcodeStatus('Starting rear camera…');

    try {
      const formats = typeof Html5QrcodeSupportedFormats !== 'undefined'
        ? [
            Html5QrcodeSupportedFormats.EAN_13,
            Html5QrcodeSupportedFormats.EAN_8,
            Html5QrcodeSupportedFormats.UPC_A,
            Html5QrcodeSupportedFormats.UPC_E,
            Html5QrcodeSupportedFormats.CODE_128,
            Html5QrcodeSupportedFormats.CODE_39,
            Html5QrcodeSupportedFormats.QR_CODE
          ]
        : undefined;

      html5QrScanner = new Html5Qrcode('barcode-reader', formats ? { formatsToSupport: formats, verbose: false } : false);
      const scanConfig = {
        fps: 10,
        qrbox: (vw, vh) => ({
          width: Math.min(260, Math.floor(vw * 0.82)),
          height: Math.min(130, Math.floor(vh * 0.52))
        }),
        aspectRatio: 1.5
      };

      const onDecoded = (decodedText) => {
        if (!barcodeCamActive) return;
        onBarcodeDetected(decodedText);
      };

      try {
        await html5QrScanner.start({ facingMode: 'environment' }, scanConfig, onDecoded, () => {});
      } catch {
        // Fallback to any available camera (e.g., laptop webcam)
        const cams = await Html5Qrcode.getCameras();
        if (!cams || !cams.length) throw new Error('No camera found');
        await html5QrScanner.start(cams[cams.length - 1].id, scanConfig, onDecoded, () => {});
      }
      setBarcodeStatus('Align the barcode inside the frame…');
      return;
    } catch (err) {
      await stopBarcodeCamera();
      const isSecure = window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
      if (!isSecure) {
        setBarcodeStatus('Live camera needs HTTPS or localhost — tap "Photo" to scan a picture, or type the code below.', 'err');
      } else {
        setBarcodeStatus('Camera access blocked or unavailable — tap "Photo" or enter the barcode digits manually.', 'err');
      }
      return;
    }
  }

  // 2. Offline fallback: native BarcodeDetector API
  if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
    setBarcodeStatus('Camera scanner unavailable offline — type the barcode digits below.', 'err');
    document.getElementById('f-barcode')?.focus();
    return;
  }
  try {
    barcodeCamActive = true;
    setBarcodeStatus('Starting camera…');
    barcodeStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    const vid = document.getElementById('barcode-video');
    vid.srcObject = barcodeStream;
    vid.style.display = 'block';
    await vid.play();
    if (camBtn) camBtn.textContent = 'Stop Camera';
    setBarcodeStatus('Point camera at product barcode…');
    const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] });
    const scanLoop = async () => {
      if (!barcodeStream) return;
      try {
        const codes = await detector.detect(vid);
        if (codes.length && codes[0].rawValue) {
          onBarcodeDetected(codes[0].rawValue);
          return;
        }
      } catch {}
      barcodeScanRaf = requestAnimationFrame(scanLoop);
    };
    barcodeScanRaf = requestAnimationFrame(scanLoop);
  } catch {
    await stopBarcodeCamera();
    setBarcodeStatus('Camera access denied or unavailable — enter barcode digits below.', 'err');
  }
}

async function scanBarcodeFromFile(e) {
  const file = e.target?.files?.[0];
  if (!file) return;
  e.target.value = '';
  if (typeof Html5Qrcode === 'undefined') {
    setBarcodeStatus('Scanner library still loading — try again in a second or type the digits.', 'err');
    return;
  }
  await stopBarcodeCamera();
  setBarcodeStatus('Reading barcode from photo…');
  try {
    const tmpId = 'barcode-file-tmp';
    let tmp = document.getElementById(tmpId);
    if (!tmp) {
      tmp = document.createElement('div');
      tmp.id = tmpId;
      tmp.style.display = 'none';
      document.body.appendChild(tmp);
    }
    const scanner = new Html5Qrcode(tmpId);
    const decoded = await scanner.scanFile(file, false);
    scanner.clear();
    onBarcodeDetected(decoded);
  } catch {
    setBarcodeStatus('Could not read a barcode from that photo. Try a sharper angle or type the digits.', 'err');
  }
}

async function lookupBarcode() {
  const inp = document.getElementById('f-barcode');
  const btn = document.getElementById('barcode-lookup-btn');
  const code = (inp?.value || '').replace(/\D+/g, '');
  if (code.length < 6) {
    setBarcodeStatus('Enter a valid barcode (at least 6 digits).', 'err');
    inp?.focus();
    return;
  }
  if (btn) { btn.disabled = true; btn.textContent = '…'; }
  setBarcodeStatus('Looking up product online…');
  try {
    const res = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,quantity,nutriscore_grade,nutriments`);
    if (!res.ok) throw new Error('Lookup failed');
    const json = await res.json();
    const p = json?.product;
    if (json?.status !== 1 || !p?.product_name) {
      setBarcodeStatus(`No product found for barcode ${code}. You can type the name below.`, 'err');
      return;
    }
    const brand = (p.brands || '').split(',')[0].trim();
    const fullName = brand && !p.product_name.toLowerCase().includes(brand.toLowerCase())
      ? `${brand} ${p.product_name}`
      : p.product_name;
    document.getElementById('f-name').value = fullName;

    if (p.quantity) {
      const uEl = document.getElementById(curTrackStyle === 'level' ? 'f-level-unit' : 'f-unit');
      if (uEl && !uEl.value) uEl.value = p.quantity;
    }

    const grade = (p.nutriscore_grade || '').toUpperCase();
    const scoreMap = { A: 92, B: 76, C: 58, D: 36, E: 18 };
    if (scoreMap[grade]) {
      pendingBarcodeNutrition = {
        status: 'food',
        grade,
        score: scoreMap[grade],
        summary: `Verified barcode · Nutri-Score ${grade}`,
        source: 'Open Food Facts (Barcode)',
        productName: fullName,
        checkedAt: Date.now()
      };
      setBarcodeStatus(`Found: ${fullName} · Nutri-Score ${grade}`, 'ok');
    } else {
      pendingBarcodeNutrition = null;
      setBarcodeStatus(`Found: ${fullName}`, 'ok');
    }
  } catch {
    setBarcodeStatus('Could not reach Open Food Facts. Check your internet connection.', 'err');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Lookup'; }
  }
}

function updateItemDrawerBadges() {
  const photoBadge = document.getElementById('sec-photo-badge');
  if (photoBadge) photoBadge.style.display = imgB64 ? '' : 'none';

  const remBadge = document.getElementById('sec-reminder-badge');
  if (remBadge) {
    const on = Boolean(document.getElementById('f-autotrack')?.checked);
    remBadge.style.display = on ? '' : 'none';
  }

  const moreBadge = document.getElementById('sec-more-badge');
  if (moreBadge) {
    const hasLoc = Boolean((document.getElementById('f-location')?.value || '').trim());
    const hasNotes = Boolean((document.getElementById('f-notes')?.value || '').trim());
    const hasCond = (document.getElementById('f-cond')?.value || 'good') !== 'good';
    const hasLow = (Number(document.getElementById('f-low')?.value) || 0) > 0;
    const hasMore = hasLoc || hasNotes || hasCond || hasLow || Boolean(selSC);
    moreBadge.style.display = hasMore ? '' : 'none';
  }
}

function setDrawerSections({ photo = false, reminder = false, more = false } = {}) {
  const sPhoto = document.getElementById('sec-photo');
  const sRem = document.getElementById('sec-reminder');
  const sMore = document.getElementById('sec-more');
  if (sPhoto) sPhoto.open = photo;
  if (sRem) sRem.open = reminder;
  if (sMore) sMore.open = more;
  updateItemDrawerBadges();
}

function updateLocationList() {
  const locs = [...new Set(getModeItems().map(x => x.location).filter(Boolean))];
  const el = document.getElementById('location-list');
  if (el) el.innerHTML = locs.map(l => `<option value="${escHtml(l)}">`).join('');
}

function openAddModal() {
  if (!currentUser) {
    showAuthModal("Sign in or create a free account to add and save items.");
    return;
  }
  editId = null; selSC = ''; pendingBarcodeNutrition = null; clearImage();
  toggleBarcodeBar(false);
  const bcInp = document.getElementById('f-barcode'); if (bcInp) bcInp.value = '';
  lowAlertManuallyEdited = false;
  populateCategorySelects();
  toggleInlineNewCat(false);
  const modeCats = getModeCategories(activeMode);
  const initialCat = (activeCat !== 'all' && modeCats.some(c => c.id === activeCat)) ? activeCat : '';

  document.getElementById('item-modal-title').textContent = `Add ${MODES[activeMode].shortLabel} Item`;
  ['f-name', 'f-location', 'f-notes', 'f-value', 'f-unit', 'f-level-unit'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).value = ''; });
  document.getElementById('f-cat').value = initialCat;
  document.getElementById('f-qty').value = 1;
  document.getElementById('f-low').value = suggestLowAlert(1); // 0 — no false low-stock alert for 1 item!
  document.getElementById('f-cond').value = 'good';
  setTrackStyle('count');
  pickFillLevel(100);
  document.getElementById('f-autotrack').checked = false;
  document.getElementById('f-days-per-unit').value = 7;
  document.getElementById('f-warn-days').value = 2;
  toggleAutoTrackFields();
  document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(initialCat, '');
  const locWrap = document.getElementById('wrap-location');
  if (locWrap) locWrap.style.display = '';
  setDrawerSections({ photo: false, reminder: false, more: false });
  document.getElementById('item-modal').classList.add('open');
  setTimeout(() => document.getElementById('f-name').focus(), 100);
}

function openEdit(id) {
  if (!currentUser) { showAuthModal(); return; }
  editId = id; pendingBarcodeNutrition = null; clearImage();
  toggleBarcodeBar(false);
  const bcInp = document.getElementById('f-barcode'); if (bcInp) bcInp.value = '';
  lowAlertManuallyEdited = true;
  populateCategorySelects();
  toggleInlineNewCat(false);
  const it = items.find(x => x.id === id);
  if (!it) return;
  selSC = it.subCat || '';
  if (it.image) {
    imgB64 = it.image;
    document.getElementById('img-preview').style.backgroundImage = `url(${imgB64})`;
    document.getElementById('img-preview').style.display = 'block';
    document.getElementById('img-prompt').style.display = 'none';
    document.getElementById('img-clear-btn').style.display = 'block';
    document.getElementById('img-zone').style.borderColor = 'var(--gold)';
  }
  const fCat = document.getElementById('f-cat');
  const validCat = getModeCategories(activeMode).some(c => c.id === it.cat) ? it.cat : '';
  document.getElementById('item-modal-title').textContent = 'Edit Item';
  document.getElementById('f-name').value = it.name;
  fCat.value = validCat;
  document.getElementById('f-qty').value = it.qty;
  document.getElementById('f-unit').value = it.unit || '';
  document.getElementById('f-level-unit').value = it.unit || '';
  document.getElementById('f-location').value = it.location || '';
  document.getElementById('f-notes').value = it.notes || '';
  document.getElementById('f-low').value = it.lowAlert ?? suggestLowAlert(it.qty);
  document.getElementById('f-cond').value = it.condition || 'good';
  if (document.getElementById('f-value')) document.getElementById('f-value').value = it.value || '';
  setTrackStyle(it.trackType === 'level' ? 'level' : 'count');
  pickFillLevel(it.fillLevel ?? 100);
  document.getElementById('f-autotrack').checked = Boolean(it.autoTrack);
  document.getElementById('f-days-per-unit').value = it.daysPerUnit || (it.trackType === 'level' ? 30 : 7);
  document.getElementById('f-warn-days').value = it.warnDays || 2;
  toggleAutoTrackFields();
  document.getElementById('sc-panel-wrap').innerHTML = buildSCPanel(validCat, it.subCat || '');
  const locWrap = document.getElementById('wrap-location');
  if (locWrap) locWrap.style.display = '';
  const hasMore = Boolean(it.location || it.notes || it.subCat || (it.condition && it.condition !== 'good') || (Number(it.lowAlert) > 0));
  setDrawerSections({ photo: Boolean(it.image), reminder: Boolean(it.autoTrack), more: hasMore });
  document.getElementById('item-modal').classList.add('open');
}

function closeItemModal() {
  stopBarcodeCamera();
  toggleBarcodeBar(false);
  toggleInlineNewCat(false);
  document.getElementById('item-modal').classList.remove('open');
}

async function saveItem(keepOpen = false) {
  if (!currentUser) { showAuthModal(); return; }
  const name = document.getElementById('f-name').value.trim();
  if (!name) { document.getElementById('f-name').focus(); return; }

  let cat = document.getElementById('f-cat').value;
  const inlineRow = document.getElementById('f-new-cat-row');
  const inlineName = document.getElementById('f-new-cat-name')?.value.trim();
  if ((cat === '__new__' || (inlineRow && inlineRow.style.display !== 'none')) && inlineName) {
    cat = (await createCategoryRecord(inlineName, null, activeMode)) || '';
    toggleInlineNewCat(false);
  } else if (cat === '__new__') {
    cat = '';
  }

  const isLevel = curTrackStyle === 'level';
  const loc = document.getElementById('f-location').value.trim();
  const val = document.getElementById('f-value') ? (+document.getElementById('f-value').value || 0) : 0;
  const qty = isLevel ? (curFillLevel > 0 ? 1 : 0) : Math.max(0, +document.getElementById('f-qty').value);
  const unit = (isLevel ? document.getElementById('f-level-unit')?.value : document.getElementById('f-unit')?.value || '').trim();
  const lowAlert = isLevel ? 0 : Math.max(0, +document.getElementById('f-low').value || 0);
  const autoTrack = Boolean(document.getElementById('f-autotrack')?.checked);
  const daysPerUnit = Math.max(0.5, Number(document.getElementById('f-days-per-unit')?.value) || (isLevel ? 30 : 7));
  const warnDays = Math.max(1, Number(document.getElementById('f-warn-days')?.value) || 2);
  const prevIt = editId ? items.find(x => x.id === editId) : null;
  const changedStock = !prevIt || !prevIt.autoTrack || prevIt.qty !== qty || (isLevel && prevIt.fillLevel !== curFillLevel);

  const data = {
    name,
    mode: activeMode,
    cat,
    subCat: selSC || '',
    trackType: curTrackStyle,
    fillLevel: isLevel ? curFillLevel : 100,
    qty,
    unit,
    location: loc,
    notes: document.getElementById('f-notes').value.trim(),
    lowAlert,
    condition: document.getElementById('f-cond').value,
    value: val,
    image: imgB64,
    autoTrack,
    daysPerUnit: autoTrack ? daysPerUnit : 0,
    warnDays: autoTrack ? warnDays : 2,
    restockQty: isLevel ? 1 : Math.max(1, qty || prevIt?.restockQty || 1),
    trackStartTs: changedStock ? Date.now() : (prevIt.trackStartTs || Date.now()),
    cyclesLearned: prevIt?.cyclesLearned || 0
  };
  if (pendingBarcodeNutrition && activeMode === 'personal') {
    data.nutrition = pendingBarcodeNutrition;
  }

  if (editId) {
    const renamed = prevIt && prevIt.name.trim().toLowerCase() !== name.toLowerCase();
    if (renamed && activeMode === 'personal' && !pendingBarcodeNutrition) data.nutrition = null;
    await userCol('items').doc(editId).update(data);
    logAct(`Updated ${name}`, cat, activeMode);
    uiToast(`Updated "${name}".`, { type: 'success' });
    if (activeMode === 'personal' && !pendingBarcodeNutrition && (renamed || !prevIt?.nutrition)) {
      analyzeItemNutrition(editId, name, { force: renamed });
    }
  } else {
    const docRef = await userCol('items').add(data);
    logAct(`Added ${name}`, cat, activeMode);
    uiToast(`Added "${name}" to your inventory.`, { type: 'success' });
    if (activeMode === 'personal' && !pendingBarcodeNutrition) {
      analyzeItemNutrition(docRef.id, name, { force: true });
    }
  }
  pendingBarcodeNutrition = null;

  if (keepOpen && !editId) {
    ['f-name', 'f-location', 'f-notes', 'f-value', 'f-unit', 'f-level-unit'].forEach(id => { if (document.getElementById(id)) document.getElementById(id).value = ''; });
    document.getElementById('f-qty').value = 1;
    lowAlertManuallyEdited = false;
    document.getElementById('f-low').value = suggestLowAlert(1);
    document.getElementById('f-cond').value = 'good';
    document.getElementById('f-autotrack').checked = false;
    toggleAutoTrackFields();
    pickFillLevel(100);
    clearImage();
    setDrawerSections({ photo: false, reminder: false, more: false });
    populateCategorySelects();
    document.getElementById('f-cat').value = cat;
    document.getElementById('f-name').focus();
  } else {
    closeItemModal();
  }
}

async function saveQuickAdd() {
  if (!currentUser) { showAuthModal(); return; }
  const modeCats = getModeCategories(activeMode);
  if (activeCat === 'all' || activeCat === '' || !modeCats.some(c => c.id === activeCat)) return;
  const name = document.getElementById('qa-name').value.trim();
  if (!name) { document.getElementById('qa-name').focus(); return; }
  const cat = activeCat;
  const qty = +document.getElementById('qa-qty').value || 1;
  const docRef = await userCol('items').add({
    name,
    mode: activeMode,
    cat,
    subCat: '',
    trackType: 'count',
    fillLevel: 100,
    qty,
    unit: '',
    location: '',
    notes: '',
    lowAlert: suggestLowAlert(qty),
    condition: 'good',
    value: 0,
    image: '',
    autoTrack: false,
    daysPerUnit: 0,
    warnDays: 2,
    restockQty: Math.max(1, qty),
    trackStartTs: Date.now(),
    cyclesLearned: 0
  });
  logAct(`Quick Added ${name}`, cat, activeMode);
  if (activeMode === 'personal') {
    analyzeItemNutrition(docRef.id, name, { force: true });
  }
  document.getElementById('qa-name').value = '';
  document.getElementById('qa-qty').value = 1;
  document.getElementById('qa-name').focus();
  uiToast(`Added "${name}" to ${getCatMeta(cat, activeMode).label}.`, { type: 'success' });
}

// ═══════════════════════════════════════
// CHECKLISTS
// ═══════════════════════════════════════
let curClId = null;

function renderCL() {
  const mLists = getModeLists();
  const el = document.getElementById('cl-cards');
  if (!mLists.length) {
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="ei">☰</div><h3>No ${escHtml(MODES[activeMode].shortLabel.toLowerCase())} checklists yet</h3><p>Create a checklist to organize tasks for your ${escHtml(MODES[activeMode].label.toLowerCase())} workspace.</p></div>`;
    return;
  }
  el.innerHTML = mLists.map(cl => {
    const tasks = cl.tasks || [];
    const done = tasks.filter(t => t.done).length, tot = tasks.length, pct = tot ? Math.round(done / tot * 100) : 0;
    const c = getCatMeta(cl.cat, activeMode);
    return `<div class="cl-card" onclick="openCl('${cl.id}')">
      <div class="cl-stripe" style="background:${c.dot}"></div>
      <div class="cl-inner">
        <div class="cl-head">
          <div><div class="cl-name">${escHtml(cl.name)}</div><div class="cl-meta">${escHtml(cl.desc || (c.label + ' · ' + tot + ' task' + (tot !== 1 ? 's' : '')))}</div></div>
          <div class="item-badge" style="background:${c.bg};color:${c.col}">${escHtml(c.label)}</div>
        </div>
        ${tot ? `<div class="cl-prog-wrap"><div class="cl-prog-bar"><div class="cl-prog-fill" style="width:${pct}%;background:${c.dot}"></div></div><div class="cl-prog-lbl">${done} of ${tot} done · ${pct}%</div></div>` : '<div class="cl-prog-lbl" style="margin-top:8px">No tasks yet — click to add some</div>'}
      </div>
    </div>`;
  }).join('');
}

function openAddClModal() {
  if (!currentUser) {
    showAuthModal("Sign in or create a free account to create and save checklists.");
    return;
  }
  populateCategorySelects();
  ['cl-f-name', 'cl-f-desc'].forEach(id => document.getElementById(id).value = '');
  document.getElementById('cl-f-cat').value = '';
  document.getElementById('new-cl-modal').classList.add('open');
  setTimeout(() => document.getElementById('cl-f-name').focus(), 100);
}

async function createChecklist() {
  if (!currentUser) { showAuthModal(); return; }
  const n = document.getElementById('cl-f-name').value.trim();
  if (!n) return;
  let cat = document.getElementById('cl-f-cat').value;
  if (cat === '__new__') cat = '';
  await userCol('lists').add({
    name: n,
    mode: activeMode,
    cat,
    desc: document.getElementById('cl-f-desc').value.trim(),
    tasks: []
  });
  logAct(`Created checklist: ${n}`, cat, activeMode);
  document.getElementById('new-cl-modal').classList.remove('open');
}

function openCl(id) {
  curClId = id;
  const cl = lists.find(x => x.id === id);
  if (!cl) return;
  document.getElementById('cl-det-name').textContent = cl.name;
  document.getElementById('new-task-in').value = '';
  const assigneeSel = document.getElementById('cl-task-assignee');
  if (assigneeSel) {
    assigneeSel.style.display = activeMode === 'business' ? '' : 'none';
    assigneeSel.innerHTML = '<option value="">-- Assign --</option>' +
      Object.values(usersMap).map(u => `<option value="${escHtml(u.uid)}">${escHtml(u.name)}</option>`).join('');
  }
  document.getElementById('cl-det-modal').classList.add('open');
  renderClTasks();
  setTimeout(() => document.getElementById('new-task-in').focus(), 100);
}

function closeClDet() { document.getElementById('cl-det-modal').classList.remove('open'); curClId = null; renderCL(); }

function renderClTasks() {
  const cl = lists.find(x => x.id === curClId);
  if (!cl) return;
  const tasks = cl.tasks || [];
  const d = tasks.filter(t => t.done).length, t = tasks.length, p = t ? Math.round(d / t * 100) : 0;
  document.getElementById('cl-det-cnt').textContent = `${d}/${t}`;
  document.getElementById('cl-det-fill').style.width = p + '%';
  document.getElementById('cl-det-pct').textContent = p + '%';
  document.getElementById('cl-task-list').innerHTML = tasks.length
    ? tasks.map((tk, i) => `<div class="cl-item"><div class="cl-check${tk.done ? ' checked' : ''}" onclick="togTask(${i})">✓</div><div class="cl-item-text${tk.done ? ' done' : ''}">${escHtml(tk.text)}</div>${activeMode === 'business' && tk.assigneeName ? `<div style="font-size:11px;background:var(--sky-light);color:var(--sky);padding:2px 6px;border-radius:4px;margin-right:8px">${escHtml(tk.assigneeName)}</div>` : ''}<button class="btn sm danger" style="padding:3px 8px" onclick="rmTask(${i})">✕</button></div>`).join('')
    : `<div style="padding:1rem 0;color:var(--ink-faint);font-size:13px;text-align:center">Add your first task above ↑</div>`;
}

async function addTask() {
  if (!currentUser) { showAuthModal(); return; }
  const v = document.getElementById('new-task-in').value.trim();
  if (!v || !curClId) return;
  const uid = activeMode === 'business' ? document.getElementById('cl-task-assignee').value : '';
  const uname = uid ? (usersMap[uid]?.name || '') : '';
  const cl = lists.find(x => x.id === curClId);
  const nextTasks = [...(cl.tasks || []), { text: v, done: false, assigneeUid: uid, assigneeName: uname }];
  document.getElementById('new-task-in').value = '';
  await userCol('lists').doc(curClId).update({ tasks: nextTasks });
}

async function togTask(i) {
  if (!currentUser) { showAuthModal(); return; }
  const cl = lists.find(x => x.id === curClId);
  cl.tasks[i].done = !cl.tasks[i].done;
  await userCol('lists').doc(curClId).update({ tasks: cl.tasks });
}

async function rmTask(i) {
  if (!currentUser) { showAuthModal(); return; }
  const cl = lists.find(x => x.id === curClId);
  cl.tasks.splice(i, 1);
  await userCol('lists').doc(curClId).update({ tasks: cl.tasks });
}

async function clearDone() {
  if (!currentUser) { showAuthModal(); return; }
  const cl = lists.find(x => x.id === curClId);
  const nt = cl.tasks.filter(t => !t.done);
  await userCol('lists').doc(curClId).update({ tasks: nt });
}

async function deleteChecklist() {
  if (!currentUser) { showAuthModal(); return; }
  const cl = lists.find(x => x.id === curClId);
  if (!cl) return;
  const ok = await uiConfirm({ title: 'Delete Checklist', message: `Delete "${cl.name}" and all of its tasks?`, confirmText: 'Delete', danger: true });
  if (!ok) return;
  await userCol('lists').doc(curClId).delete();
  closeClDet();
  uiToast(`Deleted checklist "${cl.name}".`, { type: 'info' });
}

// ═══════════════════════════════════════
// BUSINESS GROUP CHAT (PRIVATE TO WORKSPACE)
// ═══════════════════════════════════════
let activeChatChannel = 'general';

function switchChatChannel(ch) {
  if (!CHAT_CHANNELS[ch]) return;
  activeChatChannel = ch;
  document.querySelectorAll('.chat-ch-btn').forEach(b => b.classList.toggle('active', b.dataset.ch === ch));
  const meta = CHAT_CHANNELS[ch];
  const hdrTitle = document.getElementById('chat-hdr-title');
  const hdrDesc = document.getElementById('chat-hdr-desc');
  const input = document.getElementById('chat-input');
  if (hdrTitle) hdrTitle.textContent = meta.title;
  if (hdrDesc) hdrDesc.textContent = meta.desc;
  if (input) input.placeholder = `Message ${meta.title}…`;
  renderChat();
}

function getInitials(name) {
  const parts = String(name || '?').trim().split(/\s+/);
  return (parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '');
}

function formatChatTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return sameDay ? timeStr : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${timeStr}`;
}

function renderChat() {
  if (activeMode !== 'business') return;
  const feed = document.getElementById('chat-messages');
  if (!currentUser) {
    if (feed) {
      feed.innerHTML = renderAccountGate({
        title: 'Team Group Chat requires an account',
        desc: 'Sign in or create a free account to message your team across channels.'
      });
    }
    return;
  }

  Object.keys(CHAT_CHANNELS).forEach(ch => {
    const el = document.getElementById('ch-cnt-' + ch);
    if (el) el.textContent = chatMessages.filter(m => (m.channel || 'general') === ch).length;
  });

  const memEl = document.getElementById('chat-members');
  if (memEl) {
    const members = Object.values(usersMap);
    memEl.innerHTML = members.length
      ? members.slice(0, 12).map(u => `<div class="chat-member-row"><span class="chat-online-dot"></span><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(u.name || u.email)}</span></div>`).join('')
      : `<div style="font-size:12px;color:var(--text-tertiary);padding:4px 8px">Only you</div>`;
  }

  const msgs = chatMessages.filter(m => (m.channel || 'general') === activeChatChannel);
  if (!feed) return;

  if (!msgs.length) {
    feed.innerHTML = `<div class="empty-state" style="padding:3.5rem 1.5rem;margin:auto"><div class="ei">💬</div><h3>Welcome to ${escHtml(CHAT_CHANNELS[activeChatChannel].title)}</h3><p>Start a conversation in your private Business workspace below.</p></div>`;
    return;
  }

  feed.innerHTML = msgs.map(m => {
    const isOwn = currentUser && m.uid === currentUser.uid;
    const canDel = currentUser && (isOwn || userRole === 'admin');
    const sender = m.senderName || usersMap[m.uid]?.name || 'Team Member';
    const role = m.senderRole || usersMap[m.uid]?.role || '';
    const showRole = role === 'admin' || role === 'leader';

    return `<div class="chat-msg${isOwn ? ' own' : ''}">
      <div class="chat-avatar">${escHtml(getInitials(sender))}</div>
      <div class="chat-bubble-wrap">
        <div class="chat-meta">
          <span class="chat-sender">${escHtml(sender)}</span>
          ${showRole ? `<span class="chat-role-pill">${escHtml(role)}</span>` : ''}
          <span>${escHtml(formatChatTime(m.ts))}</span>
          ${canDel ? `<button class="chat-del-btn" onclick="deleteChatMessage('${m.id}')" title="Delete message">✕</button>` : ''}
        </div>
        <div class="chat-bubble">${escHtml(m.text)}</div>
      </div>
    </div>`;
  }).join('');

  feed.scrollTop = feed.scrollHeight;
}

async function sendChatMessage() {
  if (activeMode !== 'business') return;
  if (!currentUser) { showAuthModal(); return; }
  const input = document.getElementById('chat-input');
  const text = input.value.trim();
  if (!text) return;

  const senderName = usersMap[currentUser.uid]?.name || currentUser.displayName || currentUser.email.split('@')[0];
  input.value = '';

  await userCol('messages').add({
    channel: activeChatChannel,
    text,
    uid: currentUser.uid,
    senderName,
    senderRole: userRole,
    mode: 'business',
    ts: Date.now()
  });
}

async function deleteChatMessage(id) {
  if (!currentUser) return;
  const ok = await uiConfirm({ title: 'Delete Message', message: 'Remove this message from the channel?', confirmText: 'Delete', danger: true });
  if (!ok) return;
  await userCol('messages').doc(id).delete();
}

// ═══════════════════════════════════════
// SUPPLY PACKS (BUSINESS ONLY)
// ═══════════════════════════════════════
let curEvId = null, editEvId = null, evTabF = 'all';
const EVS = {
  draft: { label: 'Draft', pill: 'status-draft', bar: '#B0ADA6' },
  active: { label: 'Deployed', pill: 'status-active', bar: '#4A6741' },
  returned: { label: 'Returned', pill: 'status-returned', bar: '#2E5F8A' }
};

function switchEvTab(t) {
  evTabF = t;
  document.querySelectorAll('.ev-tab').forEach((el, i) => el.classList.toggle('active', ['all', 'active', 'draft', 'returned'][i] === t));
  renderEv();
}

function renderEv() {
  const packs = evTabF === 'all' ? evPacks : evPacks.filter(e => e.status === evTabF);
  const ap = evPacks.filter(e => e.status === 'active').length;
  const io = evPacks.filter(e => e.status === 'active').reduce((s, e) => s + (e.packItems || []).reduce((ss, p) => ss + p.needed, 0), 0);

  document.getElementById('ev-stats').innerHTML = `
    <div class="stat-card" style="--accent:var(--mode-accent)"><div class="stat-label">Total Packs</div><div class="stat-val">${evPacks.length}</div></div>
    <div class="stat-card" style="--accent:var(--sage)"><div class="stat-label">Active</div><div class="stat-val" style="color:${ap > 0 ? 'var(--sage)' : 'var(--ink)'}">${ap}</div></div>
    <div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Units Out</div><div class="stat-val">${io}</div></div>`;

  const el = document.getElementById('ev-cards');
  if (!currentUser) {
    el.innerHTML = `<div style="grid-column:1/-1">${renderAccountGate({
      title: 'Supply Packs require an account',
      desc: 'Sign in or create an account to bundle and deploy Business inventory packs.'
    })}</div>`;
    return;
  }
  if (!packs.length) {
    el.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="ei">📦</div><h3>No supply packs</h3><p>Create a pack to bundle Business inventory items and a checklist for deployments.</p></div>`;
    return;
  }

  el.innerHTML = packs.map(ev => {
    const st = EVS[ev.status] || EVS.draft;
    const ds = ev.date ? new Date(ev.date + 'T12:00:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
    const rows = (ev.packItems || []).slice(0, 3).map(pi => {
      const inv = items.find(x => x.id === pi.itemId);
      if (!inv) return '';
      const c = getCatMeta(inv.cat, 'business'), ok = ev.status === 'active' || inv.qty >= pi.needed;
      return `<div class="ev-item-row"><div class="ev-dot" style="background:${c.dot}"></div><span class="ev-item-name">${escHtml(inv.name)}${inv.subCat ? ` <span style="font-size:10px;opacity:.65">(${escHtml(inv.subCat)})</span>` : ''}</span><span class="ev-item-qty">×${pi.needed}</span><span class="ev-avail ${ok ? 'avail-ok' : 'avail-low'}">${ok ? '✓ OK' : '⚠ Low'}</span></div>`;
    }).join('');
    return `<div class="event-card" onclick="openEvDet('${ev.id}')"><div class="ev-hdr"><div class="ev-status-bar" style="background:${st.bar}"></div><div class="ev-title">${escHtml(ev.name)}</div><div class="ev-desc">${escHtml(ev.desc || ev.location || '')}</div><div class="ev-meta"><span class="status-pill ${st.pill}">${st.label}</span>${ds ? `<span class="ev-date">📅 ${ds}</span>` : ''}<span class="ev-date">📦 ${(ev.packItems || []).length} items</span>${ev.checklistId ? '<span class="ev-date">☰ checklist</span>' : ''}</div></div><div class="ev-body">${rows}${(ev.packItems || []).length > 3 ? `<div style="font-size:12px;color:var(--ink-faint);padding:6px 0">+ ${ev.packItems.length - 3} more…</div>` : ''}</div><div class="ev-footer">${ev.status === 'draft' ? `<button class="deploy-btn go" onclick="event.stopPropagation();qDeploy('${ev.id}')">🚀 Deploy</button>` : ''}${ev.status === 'active' ? `<button class="deploy-btn ret" onclick="event.stopPropagation();qReturn('${ev.id}')">↩ Return</button>` : ''}${ev.status === 'returned' ? '<span style="font-size:12px;color:var(--ink-faint)">Completed</span>' : ''}<button class="btn sm" onclick="event.stopPropagation();openEvCreate('${ev.id}')">Edit</button></div></div>`;
  }).join('');
}

async function deployP(id) {
  if (!currentUser) { showAuthModal(); return; }
  const ev = evPacks.find(x => x.id === id);
  if (!ev || ev.status === 'active') return;
  const batch = db.batch();
  (ev.packItems || []).forEach(pi => {
    const inv = items.find(x => x.id === pi.itemId);
    if (inv) batch.update(userCol('items').doc(inv.id), { qty: Math.max(0, inv.qty - pi.needed) });
  });
  batch.update(userCol('events').doc(id), { status: 'active', deployedAt: Date.now() });
  await batch.commit();
  logAct(`Deployed pack: ${ev.name}`, ev.cat, 'business');
}

async function returnP(id) {
  if (!currentUser) { showAuthModal(); return; }
  const ev = evPacks.find(x => x.id === id);
  if (!ev || ev.status !== 'active') return;
  const batch = db.batch();
  (ev.packItems || []).forEach(pi => {
    const inv = items.find(x => x.id === pi.itemId);
    if (inv) batch.update(userCol('items').doc(inv.id), { qty: inv.qty + pi.needed });
  });
  batch.update(userCol('events').doc(id), { status: 'returned', returnedAt: Date.now() });
  await batch.commit();
  logAct(`Returned pack: ${ev.name}`, ev.cat, 'business');
}

async function qDeploy(id) {
  if (!currentUser) { showAuthModal(); return; }
  const ok = await uiConfirm({ title: 'Deploy Supply Pack', message: 'Item quantities in this pack will be deducted from your inventory.', confirmText: 'Deploy Pack' });
  if (!ok) return;
  deployP(id);
}

async function qReturn(id) {
  if (!currentUser) { showAuthModal(); return; }
  const ok = await uiConfirm({ title: 'Return Supply Pack', message: 'Mark this pack as returned? Item quantities will be added back to inventory.', confirmText: 'Mark Returned' });
  if (!ok) return;
  returnP(id);
}

async function handleEvAct() {
  if (!currentUser) { showAuthModal(); return; }
  const ev = evPacks.find(x => x.id === curEvId);
  if (!ev) return;
  if (ev.status === 'draft') {
    const ok = await uiConfirm({ title: 'Deploy Supply Pack', message: `Deploy "${ev.name}" and deduct items from stock?`, confirmText: 'Deploy Pack' });
    if (ok) deployP(curEvId);
  } else if (ev.status === 'active') {
    const ok = await uiConfirm({ title: 'Return Supply Pack', message: `Mark "${ev.name}" as returned and restore stock?`, confirmText: 'Mark Returned' });
    if (ok) returnP(curEvId);
  }
}

function openEvDet(id) { curEvId = id; document.getElementById('ev-det-modal').classList.add('open'); renderEvDet(); }

function renderEvDet() {
  const ev = evPacks.find(x => x.id === curEvId);
  if (!ev) return;
  const st = EVS[ev.status] || EVS.draft;
  const ds = ev.date ? new Date(ev.date + 'T12:00:00').toLocaleDateString('en-CA', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  document.getElementById('ev-det-name').textContent = ev.name;
  document.getElementById('ev-det-meta').textContent = [ds, ev.location, ev.desc].filter(Boolean).join(' · ');
  document.getElementById('ev-det-status').innerHTML = `<span class="status-pill ${st.pill}">${st.label}</span>`;

  const btn = document.getElementById('ev-act-btn');
  if (ev.status === 'draft') { btn.textContent = '🚀 Deploy Pack'; btn.className = 'deploy-btn go'; btn.style.display = ''; }
  else if (ev.status === 'active') { btn.textContent = '↩ Mark Returned'; btn.className = 'deploy-btn ret'; btn.style.display = ''; }
  else btn.style.display = 'none';

  document.getElementById('ev-det-items').innerHTML = (ev.packItems || []).length
    ? ev.packItems.map(pi => {
        const inv = items.find(x => x.id === pi.itemId);
        if (!inv) return '';
        const c = getCatMeta(inv.cat, 'business'), ok = inv.qty >= pi.needed || ev.status === 'active';
        return `<div class="ev-item-row"><div class="ev-dot" style="background:${c.dot}"></div><span class="ev-item-name">${escHtml(inv.name)}${inv.subCat ? ` <span style="font-size:11px;opacity:.7">(${escHtml(inv.subCat)})</span>` : ''}</span><span style="font-size:12px;color:var(--ink-muted)">need ${pi.needed} · have ${inv.qty}</span><span class="ev-avail ${ok ? 'avail-ok' : 'avail-low'}">${ok ? '✓' : '⚠ Short'}</span></div>`;
      }).join('')
    : '<div style="font-size:13px;color:var(--ink-faint);padding:8px 0">No items in this pack.</div>';

  const cw = document.getElementById('ev-det-cl-wrap');
  if (ev.checklistId) {
    const cl = lists.find(x => x.id === ev.checklistId);
    cw.style.display = '';
    if (cl) {
      const d = (cl.tasks || []).filter(t => t.done).length;
      document.getElementById('ev-det-cl').innerHTML = `<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--cream);border-radius:var(--r-sm);border:1px solid var(--border);cursor:pointer" onclick="closeEvDet();openCl('${cl.id}')"><span style="flex:1;font-size:14px;font-weight:500">${escHtml(cl.name)}</span><span style="font-size:13px;color:var(--ink-muted)">${d}/${(cl.tasks || []).length} done</span><span style="font-size:13px;color:var(--gold-dark)">Open →</span></div>`;
    }
  } else cw.style.display = 'none';
}

function closeEvDet() { document.getElementById('ev-det-modal').classList.remove('open'); curEvId = null; renderEv(); }

async function deleteEv() {
  if (!currentUser) { showAuthModal(); return; }
  const ev = evPacks.find(x => x.id === curEvId);
  if (!ev) return;
  const ok = await uiConfirm({ title: 'Delete Supply Pack', message: `Delete "${ev.name}"?`, confirmText: 'Delete', danger: true });
  if (!ok) return;
  if (ev.status === 'active') {
    const ok2 = await uiConfirm({ title: 'Pack Currently Deployed', message: 'This pack is still active — items will NOT be automatically returned. Continue deleting?', confirmText: 'Delete Anyway', danger: true });
    if (!ok2) return;
  }
  await userCol('events').doc(curEvId).delete();
  closeEvDet();
  uiToast(`Deleted supply pack "${ev.name}".`, { type: 'info' });
}

function openEvCreate(editId) {
  if (!currentUser) { showAuthModal(); return; }
  editEvId = editId || null;
  populateCategorySelects();
  const ev = editId ? evPacks.find(x => x.id === editId) : null;
  const bizItems = items.filter(it => getDocMode(it) === 'business');
  const bizLists = lists.filter(cl => getDocMode(cl) === 'business');

  document.getElementById('ev-modal-title').textContent = ev ? 'Edit Supply Pack' : 'New Supply Pack';
  document.getElementById('ev-f-name').value = ev?.name || '';
  document.getElementById('ev-f-cat').value = (ev?.cat && getModeCategories('business').some(c => c.id === ev.cat)) ? ev.cat : '';
  document.getElementById('ev-f-date').value = ev?.date || '';
  document.getElementById('ev-f-loc').value = ev?.location || '';
  document.getElementById('ev-f-desc').value = ev?.desc || '';

  document.getElementById('ev-picker').innerHTML = bizItems.length
    ? bizItems.map(it => {
        const c = getCatMeta(it.cat, 'business');
        const ex = ev?.packItems?.find(p => p.itemId === it.id);
        const sub = it.subCat ? ` <span style="font-size:11px;opacity:.65">(${escHtml(it.subCat)})</span>` : '';
        return `<div class="pack-row"><input type="checkbox" id="pk-${it.id}" ${ex ? 'checked' : ''}><div class="ev-dot" style="background:${c.dot}"></div><label for="pk-${it.id}" style="flex:1;cursor:pointer;font-size:13px">${escHtml(it.name)}${sub}</label><span style="font-size:11px;color:var(--ink-faint);margin-right:4px">stock:${it.qty}</span><input type="number" class="pack-qty-in" id="pq-${it.id}" value="${ex?.needed || 1}" min="1"></div>`;
      }).join('')
    : '<div style="padding:1rem;font-size:13px;color:var(--ink-faint)">Add items to Business inventory first.</div>';

  document.getElementById('ev-f-cl').innerHTML = '<option value="">— None —</option>' +
    bizLists.map(cl => `<option value="${cl.id}" ${ev?.checklistId === cl.id ? 'selected' : ''}>${escHtml(cl.name)}</option>`).join('');

  document.getElementById('ev-create-modal').classList.add('open');
  setTimeout(() => document.getElementById('ev-f-name').focus(), 100);
}

function closeEvCreate() { document.getElementById('ev-create-modal').classList.remove('open'); editEvId = null; }

async function saveEv() {
  if (!currentUser) { showAuthModal(); return; }
  const name = document.getElementById('ev-f-name').value.trim();
  if (!name) { document.getElementById('ev-f-name').focus(); return; }
  const bizItems = items.filter(it => getDocMode(it) === 'business');
  const packItems = bizItems
    .filter(it => document.getElementById('pk-' + it.id)?.checked)
    .map(it => ({ itemId: it.id, needed: Math.max(1, +document.getElementById('pq-' + it.id).value || 1) }));
  let cat = document.getElementById('ev-f-cat').value;
  if (cat === '__new__') cat = '';

  const data = {
    name,
    mode: 'business',
    cat,
    date: document.getElementById('ev-f-date').value,
    location: document.getElementById('ev-f-loc').value.trim(),
    desc: document.getElementById('ev-f-desc').value.trim(),
    checklistId: document.getElementById('ev-f-cl').value || null,
    packItems
  };
  if (editEvId) {
    await userCol('events').doc(editEvId).update(data);
    logAct(`Updated pack: ${name}`, data.cat, 'business');
  } else {
    await userCol('events').add({ status: 'draft', createdAt: Date.now(), ...data });
    logAct(`Created pack: ${name}`, data.cat, 'business');
  }
  closeEvCreate();
}

// ═══════════════════════════════════════
// TEAM DIRECTORY (PRIVATE TO USER'S WORKSPACE)
// ═══════════════════════════════════════
let curTeamUid = null;

function renderTeam() {
  const users = Object.values(usersMap);
  document.getElementById('team-stats').innerHTML = `
    <div class="stat-card" style="--accent:var(--sky)"><div class="stat-label">Workspace Members</div><div class="stat-val">${users.length}</div></div>
    <div class="stat-card" style="--accent:var(--gold)"><div class="stat-label">Admins</div><div class="stat-val">${users.filter(u => u.role === 'admin').length}</div></div>
  `;
  const el = document.getElementById('team-cards');
  if (!currentUser) {
    el.innerHTML = `<div style="grid-column:1/-1">${renderAccountGate({
      title: 'Team Directory requires an account',
      desc: 'Sign in or create an account to manage team members and roles.'
    })}</div>`;
    return;
  }
  if (!users.length) { el.innerHTML = '<div class="empty-state" style="grid-column:1/-1">No team members yet.</div>'; return; }

  el.innerHTML = users.map(u => `
    <div class="item-card">
      <div class="item-card-top">
        <div class="item-cat-dot" style="background:var(--sky)"></div>
        <div class="item-name">${escHtml(u.name)} <span style="font-size:12px;color:var(--ink-muted);font-weight:400">(${escHtml(u.email)})</span></div>
        <div class="item-badge" style="background:var(--sky-light);color:var(--sky)">${escHtml(u.role)}</div>
      </div>
      ${u.group ? `<div class="item-notes">Group: <b>${escHtml(u.group)}</b></div>` : ''}
      <div class="item-card-bottom" style="margin-top:1rem">
        <div class="card-actions">
          ${userRole === 'admin' ? `<button class="btn sm" onclick="openTeamModal('${u.uid}')">Edit Role</button>` : ''}
        </div>
      </div>
    </div>
  `).join('');
}

function openTeamModal(uid) {
  if (!currentUser) { showAuthModal(); return; }
  curTeamUid = uid;
  const u = usersMap[uid];
  if (!u) return;
  document.getElementById('tm-f-name').value = u.name || '';
  document.getElementById('tm-f-group').value = u.group || '';
  document.getElementById('tm-f-role').value = u.role || 'member';
  document.getElementById('team-modal').classList.add('open');
}

function closeTeamModal() { document.getElementById('team-modal').classList.remove('open'); curTeamUid = null; }

async function saveTeamMember() {
  if (!currentUser || !curTeamUid) return;
  const name = document.getElementById('tm-f-name').value.trim();
  const group = document.getElementById('tm-f-group').value.trim();
  const role = document.getElementById('tm-f-role').value;
  await userCol('members').doc(curTeamUid).update({ name, group, role });
  if (curTeamUid === currentUser.uid) {
    await userDocRef().set({ name, group }, { merge: true });
  }
  closeTeamModal();
}

function openInviteModal() {
  if (!currentUser) { showAuthModal(); return; }

  const origin = window.location.origin;
  const inviteLink = origin.includes('localhost') || origin.includes('127.0.0.1')
    ? 'https://inventory-49e8a.web.app'
    : origin;

  const linkInput = document.getElementById('invite-link-input');
  const msgInput = document.getElementById('invite-msg-input');

  if (linkInput) linkInput.value = inviteLink;
  if (msgInput) {
    msgInput.value = `Hey team! Join Inventarium to track inventory, checklists, and schedules:\n${inviteLink}`;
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
// SCHEDULES / ROSTERS (BUSINESS ONLY)
// ═══════════════════════════════════════
let curSchedId = null;
let curSchedRoles = [];

function renderSched() {
  const el = document.getElementById('sched-cards');
  if (!currentUser) {
    el.innerHTML = `<div style="grid-column:1/-1">${renderAccountGate({
      title: 'Team Rosters require an account',
      desc: 'Sign in or create an account to create schedules and assign team roles.'
    })}</div>`;
    return;
  }
  if (!schedules.length) {
    el.innerHTML = '<div class="empty-state" style="grid-column:1/-1"><div class="ei">📅</div><h3>No rosters yet</h3><p>Create a schedule to assign roles to your team.</p></div>';
    return;
  }

  el.innerHTML = schedules.map(s => `
    <div class="event-card" onclick="openSchedModal('${s.id}')">
      <div class="ev-hdr">
        <div class="ev-status-bar" style="background:var(--sky)"></div>
        <div class="ev-title">${escHtml(s.name)}</div>
        <div class="ev-meta"><span class="ev-date">📅 ${escHtml(s.date)} ${escHtml(s.time || '')}</span></div>
      </div>
      <div class="ev-body" style="margin-top:10px">
        ${(s.roles || []).map(r => `<div class="ev-item-row"><span style="font-weight:500;min-width:120px;font-size:13px">${escHtml(r.role)}</span><span style="color:var(--ink-muted);font-size:13px">${escHtml(r.assigneeName || 'Unassigned')}</span></div>`).join('')}
      </div>
      <div class="ev-footer">
        ${userRole === 'admin' || userRole === 'leader' ? `<button class="btn sm" onclick="event.stopPropagation();openSchedModal('${s.id}')">Edit Roster</button>` : ''}
      </div>
    </div>
  `).join('');
}

function renderSchedRoles() {
  document.getElementById('sch-roles-list').innerHTML = curSchedRoles.map((r, i) => `
    <div class="ev-item-row" style="margin-top:6px">
      <span style="font-weight:500;flex:1">${escHtml(r.role)}</span>
      <span style="color:var(--ink-muted);flex:1">${escHtml(r.assigneeName || 'Unassigned')}</span>
      <button class="btn sm danger" style="padding:2px 6px" onclick="rmSchedRole(${i})">✕</button>
    </div>
  `).join('');
}

function openSchedModal(id = null) {
  if (!currentUser) { showAuthModal(); return; }
  curSchedId = id;
  const s = id ? schedules.find(x => x.id === id) : null;
  document.getElementById('sched-modal-title').textContent = s ? 'Edit Roster' : 'New Roster';
  document.getElementById('sch-f-name').value = s?.name || '';
  document.getElementById('sch-f-date').value = s?.date || '';
  document.getElementById('sch-f-time').value = s?.time || '';
  curSchedRoles = s ? [...(s.roles || [])] : [];

  document.getElementById('sch-new-person').innerHTML = '<option value="">-- Unassigned --</option>' +
    Object.values(usersMap).map(u => `<option value="${escHtml(u.uid)}">${escHtml(u.name)}</option>`).join('');

  renderSchedRoles();
  document.getElementById('sched-modal').classList.add('open');
}

function closeSchedModal() { document.getElementById('sched-modal').classList.remove('open'); curSchedId = null; }

function addSchedRole() {
  if (!currentUser) { showAuthModal(); return; }
  const r = document.getElementById('sch-new-role').value.trim();
  if (!r) return;
  const uId = document.getElementById('sch-new-person').value;
  const uName = uId ? (usersMap[uId]?.name || '') : '';
  curSchedRoles.push({ role: r, assigneeUid: uId, assigneeName: uName });
  document.getElementById('sch-new-role').value = '';
  renderSchedRoles();
}

function rmSchedRole(i) {
  if (!currentUser) { showAuthModal(); return; }
  curSchedRoles.splice(i, 1);
  renderSchedRoles();
}

async function saveSched() {
  if (!currentUser) { showAuthModal(); return; }
  const name = document.getElementById('sch-f-name').value.trim();
  if (!name) return;
  const data = {
    name,
    date: document.getElementById('sch-f-date').value,
    time: document.getElementById('sch-f-time').value,
    roles: curSchedRoles
  };
  if (curSchedId) await userCol('schedules').doc(curSchedId).update(data);
  else await userCol('schedules').add({ createdAt: Date.now(), ...data });
  closeSchedModal();
}

// ═══════════════════════════════════════
// SETTINGS
// ═══════════════════════════════════════
let settingsToastTimer = null;

function showSettingsToast(msg) {
  uiToast(msg, { type: 'success' });
}

function renderSettings() {
  const modeGrid = document.getElementById('settings-mode-grid');
  if (modeGrid) {
    const descs = {
      personal: 'Solo workspace for everyday items, food health insights, and personal checklists.',
      business: 'Team suite with Group Chat, Team Directory, Rosters, and Supply Packs.',
      community: 'Built for churches, clubs, nonprofits, and event organizers managing gear and lists.'
    };
    modeGrid.innerHTML = Object.values(MODES).map(m => {
      const isCur = m.id === activeMode;
      return `<div class="settings-mode-card${isCur ? ' active' : ''}"${isCur ? '' : ` onclick="switchModeFromSettings('${m.id}')"`}>
        <div class="settings-mode-top">
          <div class="settings-mode-icon">${m.icon}</div>
          ${isCur ? '<span class="settings-mode-pill">Active</span>' : ''}
        </div>
        <div class="settings-mode-name">${escHtml(m.label)}</div>
        <div class="settings-mode-desc">${descs[m.id]}</div>
        ${isCur
          ? `<div class="settings-mode-status">Current workspace</div>`
          : `<button type="button" class="btn sm settings-mode-btn" onclick="event.stopPropagation();switchModeFromSettings('${m.id}')">Switch to ${escHtml(m.shortLabel)}</button>`}
      </div>`;
    }).join('');
  }

  const profileBody = document.getElementById('settings-profile-body');
  if (profileBody) {
    if (!currentUser) {
      profileBody.innerHTML = renderAccountGate({
        title: 'Browsing as Guest',
        desc: 'Sign in or create a free account to save items, custom categories, and sync across devices.',
        compact: true
      });
    } else {
      const u = usersMap[currentUser.uid] || {};
      const displayName = u.name || currentUser.displayName || currentUser.email.split('@')[0];
      profileBody.innerHTML = `
        <div class="settings-profile-row">
          <div class="field">
            <label>Display Name</label>
            <input type="text" id="settings-name-input" value="${escHtml(displayName)}" placeholder="Your name">
          </div>
          <button class="btn primary" onclick="saveProfileName()">Save Name</button>
          <button class="btn" onclick="handleLogout()">Logout</button>
        </div>
        <div class="settings-meta-chips">
          <span class="settings-meta-chip">Email: <strong>${escHtml(currentUser.email)}</strong></span>
          <span class="settings-meta-chip">Role: <strong style="text-transform:capitalize">${escHtml(userRole)}</strong></span>
          <span class="settings-meta-chip">Workspace: <strong>${escHtml(MODES[activeMode].label)}</strong></span>
        </div>`;
    }
  }

  const remBody = document.getElementById('settings-reminders-body');
  if (remBody) {
    if (!currentUser) {
      remBody.innerHTML = renderAccountGate({
        title: 'Automatic reminders require an account',
        desc: 'Sign in to enable Email, SMS, and Browser low-stock notifications.',
        compact: true
      });
      return;
    }
    const notifPerm = ('Notification' in window) ? Notification.permission : 'unsupported';
    const browserStatus = reminderPrefs.browserEnabled && notifPerm === 'granted'
      ? 'Active in this browser'
      : (notifPerm === 'denied' ? 'Blocked in browser settings' : 'Instant desktop & browser alerts');
    const savedEmail = reminderPrefs.email || currentUser?.email || '';
    const savedPhone = reminderPrefs.phone || '';

    remBody.innerHTML = `
      <div class="notif-row">
        <div class="notif-row-main">
          <div class="notif-row-title">Browser Notifications</div>
          <div class="notif-row-desc">${escHtml(browserStatus)}</div>
        </div>
        <div class="notif-row-right">
          <label class="ui-switch" aria-label="Toggle browser notifications">
            <input type="checkbox" id="rem-browser" ${reminderPrefs.browserEnabled ? 'checked' : ''} onchange="saveReminderPrefs()">
            <span class="ui-switch-slider"></span>
          </label>
        </div>
      </div>

      <div class="notif-row">
        <div class="notif-row-main">
          <div class="notif-row-title">Email Reminders</div>
          <div class="notif-row-desc">${reminderPrefs.emailEnabled ? 'Sent automatically when stock runs low' : 'Off'}</div>
        </div>
        <div class="notif-row-right">
          ${reminderPrefs.emailEnabled ? `<input type="email" id="rem-email" class="notif-inline-input" value="${escHtml(savedEmail)}" placeholder="you@example.com" onchange="saveReminderPrefs()" onkeydown="if(event.key==='Enter'){this.blur();}">` : ''}
          <label class="ui-switch" aria-label="Toggle email reminders">
            <input type="checkbox" id="rem-email-en" ${reminderPrefs.emailEnabled ? 'checked' : ''} onchange="saveReminderPrefs()">
            <span class="ui-switch-slider"></span>
          </label>
        </div>
      </div>

      <div class="notif-row">
        <div class="notif-row-main">
          <div class="notif-row-title">SMS Text Reminders</div>
          <div class="notif-row-desc">${reminderPrefs.smsEnabled ? 'Sent automatically to your phone when low' : 'Off'}</div>
        </div>
        <div class="notif-row-right">
          ${reminderPrefs.smsEnabled ? `<input type="tel" id="rem-phone" class="notif-inline-input" value="${escHtml(savedPhone)}" placeholder="+1 555 123 4567" onchange="saveReminderPrefs()" onkeydown="if(event.key==='Enter'){this.blur();}">` : ''}
          <label class="ui-switch" aria-label="Toggle SMS reminders">
            <input type="checkbox" id="rem-sms-en" ${reminderPrefs.smsEnabled ? 'checked' : ''} onchange="saveReminderPrefs()">
            <span class="ui-switch-slider"></span>
          </label>
        </div>
      </div>`;
  }
}

async function switchModeFromSettings(mode) {
  if (!MODES[mode] || mode === activeMode) return;
  const fromLabel = MODES[activeMode].label;
  const toLabel = MODES[mode].label;
  if (!currentUser) {
    selectMode(mode, { stayOnSettings: true });
    uiToast(`Previewing ${toLabel} workspace. Sign in to save your own data.`, { type: 'info' });
    return;
  }
  const ok = await uiConfirm({
    title: `Switch to ${toLabel}?`,
    message: `Your ${fromLabel} items and categories stay safely saved if you ever switch back.`,
    confirmText: `Switch to ${toLabel}`
  });
  if (!ok) return;
  selectMode(mode, { stayOnSettings: true });
  uiToast(`Workspace updated to ${toLabel}. Your sidebar has been refreshed.`, { type: 'success', title: 'Workspace Switched' });
}

async function saveProfileName() {
  if (!currentUser) { showAuthModal(); return; }
  const input = document.getElementById('settings-name-input');
  const name = input ? input.value.trim() : '';
  if (!name) return;
  await userDocRef().set({ name }, { merge: true });
  await userCol('members').doc(currentUser.uid).set({ name }, { merge: true });
  uiToast('Profile display name saved.', { type: 'success' });
}

function toggleCatMenu(e) {
  if (e) e.stopPropagation();
  const pop = document.getElementById('cat-menu-pop');
  if (pop) pop.classList.toggle('open');
}

function closeCatMenu() {
  const pop = document.getElementById('cat-menu-pop');
  if (pop) pop.classList.remove('open');
}

document.addEventListener('click', e => {
  const wrap = document.getElementById('cat-actions-wrap');
  if (wrap && !wrap.contains(e.target)) closeCatMenu();
});

async function cycleCategoryColor(catId) {
  closeCatMenu();
  if (!currentUser) return;
  const cat = categories.find(c => c.id === catId);
  if (!cat) return;
  const idx = CATEGORY_PALETTE.findIndex(p => p.dot.toLowerCase() === (cat.dot || '').toLowerCase());
  const next = CATEGORY_PALETTE[(idx + 1) % CATEGORY_PALETTE.length];
  await userCol('categories').doc(catId).update({ dot: next.dot, bg: next.bg, col: next.col });
  uiToast(`Updated "${cat.name}" color.`, { type: 'success' });
}

async function renameCategory(catId) {
  closeCatMenu();
  if (!currentUser) return;
  const cat = categories.find(c => c.id === catId);
  if (!cat) return;
  const nextName = await uiPrompt({
    title: 'Rename Category',
    message: `Enter a new name for "${cat.name}":`,
    defaultValue: cat.name,
    placeholder: 'Category name',
    confirmText: 'Rename'
  });
  if (!nextName || !nextName.trim() || nextName.trim() === cat.name) return;
  await userCol('categories').doc(catId).update({ name: nextName.trim() });
  uiToast(`Category renamed to "${nextName.trim()}".`, { type: 'success' });
}

async function removeCategory(catId) {
  closeCatMenu();
  if (!currentUser) return;
  const cat = categories.find(c => c.id === catId);
  if (!cat) return;
  const ok = await uiConfirm({
    title: 'Delete Category',
    message: `Delete "${cat.name}"? Items in this category will become Uncategorized.`,
    confirmText: 'Delete',
    danger: true
  });
  if (!ok) return;
  await userCol('categories').doc(catId).delete();
  if (activeCat === catId) { activeCat = 'all'; saveRoute('inventory', 'all'); }
  uiToast(`Category "${cat.name}" deleted.`, { type: 'info' });
}

async function buildRestockChecklist() {
  if (!currentUser) {
    showAuthModal("Sign in or create an account to generate restock checklists.");
    return;
  }
  const mItems = getModeItems();
  const needed = [];
  for (const it of mItems) {
    const st = getItemStatus(it);
    const dep = getDepletionInfo(it);
    if (st === 'out') {
      needed.push({ item: it, reason: 'Out of stock' });
    } else if (st === 'low') {
      const detail = it.trackType === 'level' ? `${it.fillLevel ?? 25}% left` : `${it.qty}${it.unit ? ' ' + it.unit : ''} left`;
      needed.push({ item: it, reason: `Low · ${detail}` });
    } else if (dep && dep.daysLeft <= 7) {
      const when = dep.daysLeft <= 0 ? 'Due now' : `~${Math.ceil(dep.daysLeft)}d left`;
      needed.push({ item: it, reason: when });
    }
  }
  if (!needed.length) {
    uiToast('All stocked up — no low or running-out items to add.', { type: 'info' });
    return;
  }
  const dateLbl = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  const listName = `Restock List · ${dateLbl}`;
  const tasks = needed.map(({ item, reason }) => ({
    text: `${item.name} (${reason})`,
    done: false,
    assigneeUid: '',
    assigneeName: ''
  }));
  const docRef = await userCol('lists').add({
    name: listName,
    mode: activeMode,
    cat: '',
    desc: `Auto-generated from ${needed.length} low or running-out item${needed.length === 1 ? '' : 's'}.`,
    tasks
  });
  logAct(`Built ${listName} (${needed.length} items)`, '', activeMode);
  uiToast(`Created "${listName}" with ${needed.length} item${needed.length === 1 ? '' : 's'}.`, { type: 'success' });
  go('checklists');
  setTimeout(() => {
    if (lists.some(l => l.id === docRef.id)) openCl(docRef.id);
  }, 250);
}

function exportInventoryCsv() {
  if (!currentUser) {
    showAuthModal("Sign in or create an account to export your inventory to CSV.");
    return;
  }
  const modeCats = getModeCategories(activeMode);
  const inSpecificCat = activeCat !== 'all' && activeCat !== '' && modeCats.some(c => c.id === activeCat);
  let rows = getModeItems();
  if (activeCat === '') rows = rows.filter(x => !x.cat);
  else if (inSpecificCat) rows = rows.filter(x => x.cat === activeCat);

  if (!rows.length) {
    uiToast('No items to export in this view.', { type: 'info' });
    return;
  }
  const escCsv = val => {
    const s = String(val ?? '');
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = ['Name', 'Category', 'Sub-category', 'Tracking', 'Quantity', 'Unit', 'Fill Level (%)', 'Status', 'Value ($)', 'Location', 'Condition', 'Notes'];
  const lines = [header.join(',')];
  for (const it of rows) {
    const catName = it.cat ? getCatMeta(it.cat, activeMode).label : 'Uncategorized';
    const st = getItemStatus(it);
    lines.push([
      it.name,
      catName,
      it.subCat || '',
      it.trackType === 'level' ? 'Fill Level' : 'Count',
      it.trackType === 'level' ? '' : (it.qty ?? 0),
      it.unit || '',
      it.trackType === 'level' ? (it.fillLevel ?? 100) : '',
      st === 'out' ? 'Out' : (st === 'low' ? 'Low' : 'In Stock'),
      it.value ? Number(it.value).toFixed(2) : '0.00',
      it.location || '',
      it.condition || 'good',
      it.notes || ''
    ].map(escCsv).join(','));
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = inSpecificCat ? getCatMeta(activeCat, activeMode).label.toLowerCase().replace(/[^a-z0-9]+/g, '-') : activeMode;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `inventarium-${slug}-${dateStr}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  uiToast(`Exported ${rows.length} item${rows.length === 1 ? '' : 's'} to CSV.`, { type: 'success' });
}

// ═══════════════════════════════════════
// MISC & MOBILE NAV
// ═══════════════════════════════════════
function handleSearch() {
  if (curPage === 'inventory') renderInv();
  else if (document.getElementById('g-search').value.trim()) go('inventory');
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (pendingDialogResolve) { resolveUiDialog(false); return; }
    closeAuthModal();
    if (hasChosenMode) closeModePicker();
    document.querySelectorAll('.modal-overlay.open, .drawer-overlay.open, .sidebar.open').forEach(m => {
      m.classList.remove('open');
      const bd = document.getElementById('sidebar-backdrop');
      if (bd) bd.style.display = 'none';
    });
  }
});

function toggleMobileSidebar() {
  const sb = document.querySelector('.sidebar');
  const bd = document.getElementById('sidebar-backdrop');
  if (sb) {
    const isOpen = sb.classList.toggle('open');
    if (bd) bd.style.display = isOpen ? 'block' : 'none';
  }
}

// ═══════════════════════════════════════
// INIT
// ═══════════════════════════════════════
const _initialRoute = getSavedRoute(null);
applyModeUI();
go(_initialRoute.page, _initialRoute.cat, { persist: false });
