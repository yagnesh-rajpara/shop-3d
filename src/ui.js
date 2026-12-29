import { PRODUCTS, money, optionsFor } from './products.js';
import { createInspector } from './inspector.js';
import { fetchFull } from './jewelry.js';
import { createSpin } from './spin.js';
import { whatsappLink } from './shop.js';
import { TEXT } from './content.js';

const LS_WISH = 'aurelia-wishlist';
const LS_BAG = 'aurelia-bag';

export function initUI({ onEnter, onReset, onRelock, onZone, onInspectClose, onSelectById, onAriaQuery, onAriaAction }) {
  const unlock = () => { try { document.exitPointerLock?.(); } catch { /* not locked */ } };
  const relock = () => { try { onRelock?.()?.catch?.(() => {}); } catch { /* gesture required */ } };
  const $ = (id) => document.getElementById(id);
  const enter = $('enter'), enterBtn = $('enterButton'), hint = $('hint'), cross = $('cross');
  const panel = $('panel'), drawer = $('drawer'), bagDrawer = $('bagDrawer'), toastEl = $('toast');
  const inspector = createInspector($('inspect3d'));
  const spin = createSpin($('spinView'));
  const viewButtons = [...$('viewPick').children];

  // real photos where the shop has them, the 3D model otherwise or on request
  function showView(product, view) {
    const photos = view === 'photo' && product.spin;
    $('spinView').hidden = !photos;
    $('inspect3d').hidden = Boolean(photos);
    for (const b of viewButtons) b.classList.toggle('active', b.dataset.view === view);
    spin.close();
    if (photos) {
      inspector.hide();
      spin.open(product.spin);
      return;
    }
    inspector.show(product.id);
    // some pieces turn here as a light copy first, and sharpen when the full file lands
    fetchFull(product.id)?.then(() => {
      if (current === product && panel.classList.contains('open') && !$('inspect3d').hidden) inspector.show(product.id);
    });
  }
  for (const b of viewButtons) b.addEventListener('click', () => showView(current, b.dataset.view));
  const isTouch = matchMedia('(pointer: coarse)').matches;

  if (isTouch) {
    $('keysHint').textContent = TEXT.controlsTouch;
    $('hint').innerHTML = TEXT.hintTouch;
    document.body.classList.add('touch');
  }

  const loadJSON = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fallback; } catch { return fallback; }
  };
  const saveJSON = (k, v) => {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ }
  };

  let wishlist = loadJSON(LS_WISH, []);
  let bag = loadJSON(LS_BAG, []); // [{ id, variant, qty }]

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function refreshWishUI() {
    $('wishCount').textContent = wishlist.length;
    const ul = $('wishList');
    ul.innerHTML = '';
    if (!wishlist.length) {
      const li = document.createElement('li');
      li.innerHTML = `<div class="empty">${TEXT.savedEmpty}</div>`;
      ul.appendChild(li);
    } else {
      for (const id of wishlist) {
        const p = PRODUCTS.find((x) => x.id === id);
        if (!p) continue;
        const li = document.createElement('li');
        const left = document.createElement('div');
        const n = document.createElement('span'); n.className = 'n'; n.textContent = p.name;
        const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = p.cat;
        left.append(n, meta);
        const right = document.createElement('span');
        const pr = document.createElement('span'); pr.className = 'p'; pr.textContent = money(p.price) + '  ';
        const rm = document.createElement('button'); rm.className = 'link-btn'; rm.textContent = TEXT.remove;
        rm.addEventListener('click', () => {
          wishlist = wishlist.filter((x) => x !== id);
          saveJSON(LS_WISH, wishlist);
          refreshWishUI();
          syncWishButton();
        });
        right.append(pr, rm);
        li.append(left, right);
        ul.appendChild(li);
      }
    }
    const total = wishlist.reduce((s, id) => s + (PRODUCTS.find((x) => x.id === id)?.price || 0), 0);
    $('wishTotal').textContent = money(total);
  }

  function refreshBagUI() {
    const count = bag.reduce((s, item) => s + item.qty, 0);
    $('bagCount').textContent = count;
    const ul = $('bagList');
    ul.innerHTML = '';
    $('checkoutBtn').disabled = bag.length === 0;
    if (!bag.length) {
      $('checkoutForm').classList.remove('open');
      const li = document.createElement('li');
      li.innerHTML = `<div class="empty">${TEXT.bagEmpty}</div>`;
      ul.appendChild(li);
    } else {
      for (const item of bag) {
        const p = PRODUCTS.find((x) => x.id === item.id);
        if (!p) continue;
        const li = document.createElement('li');
        const left = document.createElement('div');
        const n = document.createElement('span'); n.className = 'n'; n.textContent = p.name;
        const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = `${p.cat} · ${item.variant}`;
        const ctrl = document.createElement('div'); ctrl.className = 'qty-ctrl';
        const minus = document.createElement('button'); minus.textContent = '−';
        const q = document.createElement('span'); q.textContent = item.qty;
        const plus = document.createElement('button'); plus.textContent = '+';
        minus.addEventListener('click', () => {
          item.qty -= 1;
          if (item.qty <= 0) bag = bag.filter((x) => x !== item);
          saveJSON(LS_BAG, bag);
          refreshBagUI();
        });
        plus.addEventListener('click', () => {
          item.qty += 1;
          saveJSON(LS_BAG, bag);
          refreshBagUI();
        });
        ctrl.append(minus, q, plus);
        left.append(n, meta, ctrl);

        const right = document.createElement('div');
        right.style.textAlign = 'right';
        const pr = document.createElement('span'); pr.className = 'p'; pr.textContent = money(p.price * item.qty);
        const rm = document.createElement('button'); rm.className = 'link-btn'; rm.style.display = 'block'; rm.style.marginLeft = 'auto'; rm.textContent = TEXT.remove;
        rm.addEventListener('click', () => {
          bag = bag.filter((x) => x !== item);
          saveJSON(LS_BAG, bag);
          refreshBagUI();
        });
        right.append(pr, rm);
        li.append(left, right);
        ul.appendChild(li);
      }
    }
    const total = bag.reduce((s, item) => s + (PRODUCTS.find((x) => x.id === item.id)?.price || 0) * item.qty, 0);
    $('bagTotal').textContent = money(total);
  }

  let current = null;
  let selectedVariant = '';

  function syncWishButton() {
    const btn = $('wishBtn');
    if (!current) return;
    const saved = wishlist.includes(current.id);
    btn.textContent = saved ? TEXT.savedDone : TEXT.save;
    btn.classList.toggle('saved', saved);
  }

  function openPanel(product) {
    current = product;
    const catList = PRODUCTS.filter((x) => x.cat === product.cat);
    const catPos = catList.findIndex((x) => x.id === product.id) + 1;
    $('pCount').textContent = `${product.cat} · ${catPos} / ${catList.length}`;
    $('pCat').textContent = product.cat;
    $('pName').textContent = product.name;
    $('pPrice').textContent = money(product.price);
    $('pSku').textContent = product.sku;
    $('pDesc').textContent = product.desc;
    $('pMetal').textContent = product.metal;
    $('pGem').textContent = product.gem;
    $('pSetting').textContent = product.setting;

    $('viewPick').hidden = !product.spin;
    showView(product, product.spin ? 'photo' : 'model');
    $('pPhoto').hidden = !product.photo;
    const photo = $('pPhoto').querySelector('img');
    if (product.photo) { photo.src = product.photo; photo.alt = product.name; }

    const opts = optionsFor(product);
    $('pVarLabel').textContent = opts.label;
    const list = $('pVarList');
    list.innerHTML = '';
    selectedVariant = opts.choices[0];
    for (const choice of opts.choices) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'vchip' + (choice === selectedVariant ? ' active' : '');
      chip.textContent = choice;
      chip.addEventListener('click', () => {
        selectedVariant = choice;
        for (const el of list.children) el.classList.toggle('active', el === chip);
      });
      list.appendChild(chip);
    }

    syncWishButton();
    drawer.classList.remove('open');
    bagDrawer.classList.remove('open');
    panel.classList.add('open');
    unlock();
  }

  function closePanel(relockAfter = false) {
    if (panel.classList.contains('open')) {
      panel.classList.remove('open');
      current = null;
      inspector.hide();
      spin.close();
      onInspectClose?.();
    }
    if (relockAfter) relock();
  }

  const stepPiece = (dir) => {
    if (!current) return;
    const idx = PRODUCTS.findIndex((x) => x.id === current.id);
    if (idx === -1) return;
    const next = PRODUCTS[(idx + dir + PRODUCTS.length) % PRODUCTS.length];
    onSelectById?.(next.id);
  };
  $('prevPiece').addEventListener('click', () => stepPiece(-1));
  $('nextPiece').addEventListener('click', () => stepPiece(1));

  for (const id of ['closePanel', 'closePanelTop']) $(id).addEventListener('click', () => closePanel(false));

  function addToBag(product, variant) {
    const existing = bag.find((x) => x.id === product.id && x.variant === variant);
    if (existing) existing.qty += 1;
    else bag.push({ id: product.id, variant, qty: 1 });
    saveJSON(LS_BAG, bag);
    refreshBagUI();
    $('orderDone').classList.remove('open');
    toast(TEXT.addedToBag(product.name, variant));
  }

  $('addBagBtn').addEventListener('click', () => {
    if (!current) return;
    addToBag(current, selectedVariant);
  });

  $('wishBtn').addEventListener('click', () => {
    if (!current) return;
    if (wishlist.includes(current.id)) wishlist = wishlist.filter((x) => x !== current.id);
    else { wishlist.push(current.id); toast(TEXT.savedToast(current.name)); }
    saveJSON(LS_WISH, wishlist);
    refreshWishUI();
    syncWishButton();
  });

  $('wishBtnTop').addEventListener('click', () => {
    const willOpen = !drawer.classList.contains('open');
    closePanel(false);
    bagDrawer.classList.remove('open');
    drawer.classList.toggle('open');
    if (willOpen) unlock();
  });
  $('drawerClose').addEventListener('click', () => drawer.classList.remove('open'));

  $('bagBtnTop').addEventListener('click', () => {
    const willOpen = !bagDrawer.classList.contains('open');
    closePanel(false);
    drawer.classList.remove('open');
    bagDrawer.classList.toggle('open');
    if (willOpen) unlock();
  });
  $('bagClose').addEventListener('click', () => bagDrawer.classList.remove('open'));

  $('checkoutBtn').addEventListener('click', () => {
    $('orderDone').classList.remove('open');
    $('checkoutForm').classList.toggle('open');
  });

  $('checkoutForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = $('custName').value.trim() || 'Guest';
    const method = $('custDelivery').value === 'pickup' ? TEXT.pickup : TEXT.courier;
    const ref = 'AUR-' + Math.floor(1000 + Math.random() * 9000);
    bag = [];
    saveJSON(LS_BAG, bag);
    refreshBagUI();
    $('checkoutForm').classList.remove('open');
    $('checkoutForm').reset();
    const done = $('orderDone');
    done.textContent = '';
    const title = document.createElement('strong');
    title.textContent = TEXT.orderTitle(ref);
    const msg = document.createElement('div');
    msg.textContent = TEXT.orderThanks(name, method.toLowerCase());
    done.append(title, msg);
    done.classList.add('open');
    toast(TEXT.orderTitle(ref));
  });

  const sendWhatsApp = (text) => window.open(whatsappLink(text), '_blank', 'noopener');
  $('waPiece').addEventListener('click', () => {
    if (!current) return;
    sendWhatsApp(TEXT.whatsappPieceMessage(current, money(current.price), optionsFor(current).label, selectedVariant));
  });
  $('waBag').addEventListener('click', () => {
    if (!bag.length) { toast(TEXT.emptyToast); return; }
    const lines = bag.map((item) => {
      const p = PRODUCTS.find((x) => x.id === item.id);
      return p ? `• ${p.name} (${p.sku}), ${item.variant} × ${item.qty}: ${money(p.price * item.qty)}` : '';
    });
    sendWhatsApp(TEXT.whatsappBagMessage(lines.join('\n'), $('bagTotal').textContent));
  });

  const zoneBtns = [...document.querySelectorAll('.zone-btn')];
  const setActiveZone = (zone) => zoneBtns.forEach((b) => b.classList.toggle('active', b.dataset.zone === zone));
  for (const btn of zoneBtns) {
    btn.addEventListener('click', () => {
      closePanel(false);
      drawer.classList.remove('open');
      bagDrawer.classList.remove('open');
      setActiveZone(btn.dataset.zone);
      onZone?.(btn.dataset.zone);
    });
  }

  $('restartBtn').addEventListener('click', () => {
    closePanel(false);
    drawer.classList.remove('open');
    bagDrawer.classList.remove('open');
    setActiveZone('entrance');
    onReset();
    toast(TEXT.backAtDoor);
  });

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (bagDrawer.classList.contains('open')) bagDrawer.classList.remove('open');
      else if (drawer.classList.contains('open')) drawer.classList.remove('open');
      else if (panel.classList.contains('open')) closePanel(false);
    } else if (panel.classList.contains('open') && !['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepPiece(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepPiece(1); }
    }
  });

  enterBtn.addEventListener('click', () => {
    enter.classList.add('hidden');
    document.body.classList.add('entered');
    onEnter();
    setTimeout(() => { enter.style.display = 'none'; }, 700);
    setTimeout(() => { hint.classList.add('faded'); }, 7500);
  });

  const conciergeEl = $('concierge'), ariaLog = $('ariaLog'), ariaChips = $('ariaChips'), ariaForm = $('ariaForm'), ariaInput = $('ariaInput');

  new ResizeObserver(() => { ariaLog.scrollTop = ariaLog.scrollHeight; }).observe(ariaLog);

  function appendAriaBubble(role, text) {
    const div = document.createElement('div');
    div.className = 'c-msg ' + role;
    const parts = String(text || '').split('**');
    parts.forEach((seg, i) => {
      if (i % 2 === 1) {
        const b = document.createElement('strong');
        b.textContent = seg;
        div.appendChild(b);
      } else {
        div.appendChild(document.createTextNode(seg));
      }
    });
    ariaLog.appendChild(div);
    ariaLog.scrollTop = ariaLog.scrollHeight;
  }

  function showAriaReply(reply) {
    if (!reply) return;
    conciergeEl.classList.add('open');
    if (reply.text) appendAriaBubble('aria', reply.text);
    ariaChips.innerHTML = '';
    if (reply.chips?.length) {
      for (const ch of reply.chips) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'c-chip';
        b.textContent = ch.label;
        b.addEventListener('click', () => {
          appendAriaBubble('user', ch.label);
          onAriaAction?.(ch.action);
        });
        ariaChips.appendChild(b);
      }
    }
  }

  $('ariaMin').addEventListener('click', () => conciergeEl.classList.remove('open'));
  $('ariaBtnTop').addEventListener('click', () => conciergeEl.classList.toggle('open'));
  ariaForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const txt = ariaInput.value.trim();
    if (!txt) return;
    ariaInput.value = '';
    appendAriaBubble('user', txt);
    onAriaQuery?.(txt);
  });

  refreshWishUI();
  refreshBagUI();

  const seatBtn = $('seatBtn');
  function setSeatButton(label) {
    seatBtn.hidden = !label;
    if (label && seatBtn.dataset.label !== label) {
      seatBtn.dataset.label = label;
      seatBtn.textContent = `${label}${isTouch ? '' : ' (E)'}`;
    }
  }

  return {
    openPanel, closePanel, toast, addToBag, setActiveZone, setSeatButton,
    openConcierge: () => conciergeEl.classList.add('open'),
    closeConcierge: () => conciergeEl.classList.remove('open'),
    conciergeOpen: () => conciergeEl.classList.contains('open'),
    showAriaReply,
    setHot: (hot) => cross.classList.toggle('hot', !!hot),
    anyOverlayOpen: () => panel.classList.contains('open') || drawer.classList.contains('open') || bagDrawer.classList.contains('open'),
  };
}
