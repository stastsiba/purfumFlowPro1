function openClientProfile(phone) {
    const clients = getClients();
    const client = clients[phone];
    if (!client) return;

    // --- Header ---
    document.getElementById('profileClientName').value = client.name || '';
    document.getElementById('profileClientPhone').value = phone.startsWith('name:') ? '' : phone;

    // Avatar initials
    const initials = (client.name || '?').trim().split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
    const avatarEl = document.getElementById('profileAvatarCircle');
    if (avatarEl) avatarEl.textContent = initials || '?';

    // Loyalty badge
    const stats = getClientStats(client.name);
    const badgeEl = document.getElementById('profileLoyaltyBadge');
    if (badgeEl) {
        if (stats.level !== 'Новачок') {
            badgeEl.style.display = 'block';
            badgeEl.textContent = stats.level;
            const colors = {
                '💎 VIP Platinum': { bg: 'rgba(99,102,241,0.15)', color: '#6366f1' },
                '🥇 Gold':         { bg: 'rgba(245,158,11,0.15)', color: '#d97706' },
                '🥈 Silver':       { bg: 'rgba(148,163,184,0.2)', color: '#64748b' }
            };
            const c = Object.entries(colors).find(([k]) => stats.level.includes(k.replace(/^.*? /, '')));
            const style = c ? c[1] : { bg: 'rgba(99,102,241,0.1)', color: 'var(--primary)' };
            badgeEl.style.background = style.bg;
            badgeEl.style.color = style.color;
        } else {
            badgeEl.style.display = 'none';
        }
    }

    // KPI strip
    document.getElementById('profileClientSpend').textContent = (client.totalSpend || 0).toFixed(0) + ' ₴';
    document.getElementById('profileClientOrders').textContent = client.totalOrders || 0;
    const lastOrderEl = document.getElementById('profileLastOrder');
    if (lastOrderEl) {
        lastOrderEl.textContent = client.lastOrder
            ? new Date(client.lastOrder).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
            : '—';
    }

    // Editable fields
    document.getElementById('profileInputNotes').value = client.notes || '';
    document.getElementById('profileInputSocial').value = client.socialLink || '';

    // Set active client phone as data attribute
    const modal = document.getElementById('clientProfileModal');
    modal.dataset.phone = phone;

    // Render delivery addresses & order history
    renderClientAddresses(phone);
    renderClientTransactions(phone);

    modal.classList.add('active');
    modal.style.display = 'flex';
}

function closeClientProfile() {
    const modal = document.getElementById('clientProfileModal');
    if (modal) {
        modal.classList.remove('active');
        modal.style.display = 'none';
        modal.dataset.phone = '';
    }
}

// ---- Delivery Addresses ----
function renderClientAddresses(phone) {
    const container = document.getElementById('profileAddressList');
    if (!container) return;
    const targetKey = window.normalizePhone(phone) || phone;

    const txs = getTransactions().filter(t => window.getTxClientKey(t) === targetKey);

    // Collect unique addresses by orderId
    const seen = new Map(); // key: "city|postOffice"
    const byOrder = {};
    txs.forEach(t => {
        if (!t.orderId) return;
        if (!byOrder[t.orderId]) byOrder[t.orderId] = t;
    });

    const addresses = [];
    Object.values(byOrder)
        .sort((a, b) => b.timestamp - a.timestamp)
        .forEach(t => {
            const city = (t.city || '').trim();
            const po = (t.postOffice || '').trim();
            const dt = t.deliveryType || '';
            if (!city && !po) return;
            const key = `${city}|${po}`;
            if (!seen.has(key)) {
                seen.set(key, true);
                addresses.push({ city, postOffice: po, deliveryType: dt, date: t.timestamp });
            }
        });

    if (addresses.length === 0) {
        container.innerHTML = '<span style="color:var(--text-muted);font-size:0.85rem;">Адреси відсутні</span>';
        return;
    }

    const deliveryIcon = { np: '🚚', ukr: '📮', self: '🚶' };
    container.innerHTML = addresses.map(a => `
        <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;background:var(--bg-card);border-radius:8px;border:1px solid var(--border);cursor:pointer;"
            onclick="fillAddressFromProfile('${a.city.replace(/'/g,"\\'")}','${a.postOffice.replace(/'/g,"\\'")}','${a.deliveryType}')"
            title="Клікніть щоб підставити у нове замовлення">
            <span style="font-size:1.1rem;">${deliveryIcon[a.deliveryType] || '📦'}</span>
            <div style="flex:1;min-width:0;">
                <div style="font-weight:600;font-size:0.88rem;color:var(--text-main);">${a.city || '—'}</div>
                <div style="font-size:0.78rem;color:var(--text-muted);">${a.postOffice || '—'}</div>
            </div>
            <div style="font-size:0.7rem;color:var(--text-muted);">${new Date(a.date).toLocaleDateString('uk-UA')}</div>
            <i class="fa-solid fa-arrow-up-right-from-square" style="color:var(--primary);font-size:0.75rem;"></i>
        </div>
    `).join('');
}

// ---- Order History ----
function renderClientTransactions(phone) {
    const list = document.getElementById('profileTransactionList');
    const countEl = document.getElementById('profileOrderCount');
    if (!list) return;

    const targetKey = window.normalizePhone(phone) || phone;
    const allTxs = getTransactions().filter(t => window.getTxClientKey(t) === targetKey);

    if (allTxs.length === 0) {
        list.innerHTML = '<div style="color:var(--text-muted);font-size:0.85rem;padding:10px 0;">Немає покупок</div>';
        if (countEl) countEl.textContent = '0';
        return;
    }

    // Group by orderId (or by individual tx id)
    const groups = {};
    allTxs.forEach(t => {
        const gKey = t.orderId ? `order_${t.orderId}` : `tx_${t.id}`;
        if (!groups[gKey]) groups[gKey] = { items: [], meta: t };
        groups[gKey].items.push(t);
    });

    const sorted = Object.values(groups).sort((a, b) => b.meta.timestamp - a.meta.timestamp);
    if (countEl) countEl.textContent = sorted.length + ' ' + (sorted.length === 1 ? 'замовлення' : 'замовлень');

    list.innerHTML = sorted.map(g => {
        const meta = g.meta;
        const date = new Date(meta.timestamp).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });
        const total = g.items.reduce((s, t) => s + (t.revenue || 0), 0);
        const profit = g.items.reduce((s, t) => s + (t.profit || 0), 0);

        const itemsList = g.items.map(t =>
            `<div style="font-size:0.8rem;color:var(--text-muted);padding:2px 0;">
                ${t.perfumeName} <span style="color:var(--primary);">${t.quantityML} мл</span>
                <span style="float:right;color:var(--text-main);font-weight:600;">${(t.revenue||0).toFixed(0)} ₴</span>
            </div>`
        ).join('');

        const ttn = meta.ttnNumber
            ? `<a href="https://novaposhta.ua/tracking/?cargo_key=${meta.ttnNumber}" target="_blank"
                style="font-size:0.75rem;color:var(--primary);text-decoration:none;" title="Відстежити">
                <i class="fa-solid fa-truck"></i> ${meta.ttnNumber}</a>`
            : '';

        const city = meta.city ? `<span style="font-size:0.75rem;color:var(--text-muted);"><i class="fa-solid fa-location-dot"></i> ${meta.city}${meta.postOffice ? ', від. ' + meta.postOffice : ''}</span>` : '';
        const source = meta.source ? `<span style="font-size:0.72rem;background:rgba(99,102,241,0.1);color:var(--primary);padding:1px 7px;border-radius:10px;">${meta.source}</span>` : '';

        return `
        <div style="border:1px solid var(--border);border-radius:10px;overflow:hidden;">
            <div style="padding:10px 12px;background:var(--bg-card);display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap;">
                <div style="display:flex;flex-direction:column;gap:3px;">
                    <div style="font-weight:700;font-size:0.85rem;">📅 ${date}</div>
                    <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">${source}${city}</div>
                    ${ttn ? `<div>${ttn}</div>` : ''}
                </div>
                <div style="text-align:right;flex-shrink:0;">
                    <div style="font-weight:800;font-size:1rem;color:var(--success);">${total.toFixed(0)} ₴</div>
                    <div style="font-size:0.72rem;color:var(--text-muted);">прибуток: ${profit.toFixed(0)} ₴</div>
                </div>
            </div>
            <div style="padding:8px 12px;border-top:1px solid var(--border);">${itemsList}</div>
        </div>`;
    }).join('');
}


function saveClientProfileEdits() {
    const modal = document.getElementById('clientProfileModal');
    const oldKey = modal.dataset.phone;
    if (!oldKey) return;

    const clientsDb = getClients();
    if (!clientsDb[oldKey]) return;

    const newNameInput = document.getElementById('profileClientName').value.trim();
    const newPhoneInput = document.getElementById('profileClientPhone').value.trim();
    
    let newKey = window.normalizePhone(newPhoneInput);
    if (!newKey && newNameInput.length > 1) {
        newKey = 'name:' + newNameInput.toLowerCase();
    }
    
    if (!newKey) {
        showToast("Помилка: вкажіть ім'я або правильний телефон", "error");
        return;
    }

    // Handle key change (phone or fallback name edit)
    if (newKey !== oldKey) {
        // Transfer client profile to new key
        clientsDb[newKey] = clientsDb[oldKey];
        delete clientsDb[oldKey];
        clientsDb[newKey].phone = newKey; // Internal logic stores key here
        
        // Update all related transactions
        const txs = getTransactions();
        let txsUpdated = false;
        txs.forEach(t => {
            if (window.getTxClientKey(t) === oldKey) {
                // Determine whether we should re-stamp their phone or name
                if (newKey.startsWith('name:')) {
                    t.clientName = newNameInput;
                    t.fullName = newNameInput;
                    t.phone = '';
                } else {
                    t.phone = newKey;
                    if (newNameInput) { t.clientName = newNameInput; t.fullName = newNameInput; }
                }
                txsUpdated = true;
            }
        });
        
        if (txsUpdated) {
            saveTransactions(txs);
        }
        
        // Update modal reference
        modal.dataset.phone = newKey;
    }

    clientsDb[newKey].name = newNameInput || 'Невідомий';
    clientsDb[newKey].notes = document.getElementById('profileInputNotes').value;
    clientsDb[newKey].socialLink = document.getElementById('profileInputSocial').value;
    
    saveClients(clientsDb);
    showToast("✅ Профіль збережено", "success");
    renderClientList();
}

function renderClientList() {
    const clientsDb = getClients();
    const tbody = document.getElementById('clients-table-body');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    const search = document.getElementById('crmClientSearchInput').value.toLowerCase();
    
    let clientArray = Object.values(clientsDb);
    
    if (search) {
        clientArray = clientArray.filter(c => 
            c.name.toLowerCase().includes(search) || 
            c.phone.includes(search)
        );
    }
    
    // Sort by recent order
    clientArray.sort((a, b) => b.lastOrder - a.lastOrder);
    
    if (clientArray.length === 0) {
        // If empty, try one-time migration check
        const txs = getTransactions();
        if (txs.length > 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="padding:20px;"><i class="fa-solid fa-spinner fa-spin"></i> Спроба завантаження клієнтів з історії...</td></tr>';
            setTimeout(() => {
                migrateClientsFromTransactions();
                renderClientList();
            }, 500);
            return;
        }
        tbody.innerHTML = '<tr><td colspan="5" class="text-center" style="padding:20px;">Клієнтів не знайдено. <br><button class="btn-sm btn-primary" onclick="migrateClientsFromTransactions(); renderClientList();" style="margin-top:10px;">Спробувати оновити з транзакцій</button></td></tr>';
        return;
    }

    clientArray.forEach(c => {
        const lastOrderDate = c.lastOrder ? new Date(c.lastOrder).toLocaleDateString() : 'Ніколи';
        const notesIcon = c.notes ? '<i class="fa-solid fa-note-sticky text-warning" title="Є нотатки"></i> ' : '';
        const linkIcon = c.socialLink ? '<a href="' + (c.socialLink.startsWith('http') ? c.socialLink : 'https://' + c.socialLink) + '" target="_blank" onclick="event.stopPropagation()" style="color:var(--primary)"><i class="fa-brands fa-instagram"></i></a> ' : '';
        
        let displayPhone = c.phone;
        if (displayPhone.startsWith('name:')) {
            displayPhone = '<span style="color:var(--text-muted); font-size:0.85rem;"><i class="fa-solid fa-user-tag"></i> Без телефону (Ім\'я)</span>';
        }
        
        const row = document.createElement('tr');
        row.style.cursor = 'pointer';
        row.onclick = () => openClientProfile(c.phone);
        row.innerHTML = `
            <td><strong>${c.name}</strong><br><small class="text-muted">${linkIcon}${notesIcon}Ост: ${lastOrderDate}</small></td>
            <td>${displayPhone}</td>
            <td class="text-center">${c.totalOrders}</td>
            <td class="text-right"><strong>${c.totalSpend.toFixed(0)} ₴</strong></td>
            <td class="text-right">
                <button class="btn-sm" style="background:rgba(219,39,119,0.1);color:#db2777;border:1px solid rgba(219,39,119,0.3);margin-right:4px;" onclick="event.stopPropagation(); openClientPortrait('${c.name.replace(/'/g, "\\'")}')" title="Портрет клієнта">
                    <i class="fa-solid fa-id-badge"></i>
                </button>
                <button class="btn-sm btn-secondary" onclick="event.stopPropagation(); openClientProfile('${c.phone}')" title="Редагувати профіль та історію">
                    <i class="fa-solid fa-pen"></i>
                </button>
            </td>
        `;
        tbody.appendChild(row);
    });
}

// Phone normalizer helper
window.normalizePhone = function(phone) {
    if (!phone) return '';
    const str = String(phone);
    if (str.startsWith('name:')) return str.trim().toLowerCase();
    
    let digits = str.replace(/\D/g, '');
    if (digits.length === 10 && digits.startsWith('0')) digits = '38' + digits;
    else if (digits.length === 9) digits = '380' + digits;
    return digits ? '+' + digits : '';
};

// Helper for extracting a comparable key from a raw transaction
window.getTxClientKey = function(tx) {
    if (tx.phone && tx.phone.trim().length >= 9) {
        return window.normalizePhone(tx.phone);
    }
    const name = tx.clientName || tx.fullName || '';
    if (name.trim().length > 1 && name !== 'Клієнт') {
        return 'name:' + name.trim().toLowerCase();
    }
    return '';
};


window.analyzeClientProfile = async function() {
    const phone = document.getElementById('clientProfileModal').dataset.phone;
    if (!phone) return;
    const clients = getClients();
    const client = clients[phone];
    const targetKey = window.normalizePhone(phone);
    
    const txs = getTransactions().filter(t => {
        return window.getTxClientKey(t) === targetKey;
    });

    const btn = document.getElementById('aiClientProfileAnalysisBtn');
    const originalContent = btn.innerHTML;
    const container = document.getElementById('profileAiAnalysisContainer');
    
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Аналізую...';
    btn.disabled = true;
    
    try {
        const purchaseHistory = txs.map(t => { 
            const pData = PERFUME_PRICES[t.perfumeName] || {}; 
            return { perfume: t.perfumeName, volume: t.quantityML, gender: pData.gender || '', tags: (pData.tags || []).join(', ') }; 
        });
        
        const prompt = `Ти — психолог-парфумер та експерт CRM. Проаналізуй історію покупок клієнта "${client.name}" та створи його "Ароматний Портрет".
        ІСТОРІЯ ПОКУПОК: ${JSON.stringify(purchaseHistory)}
        ТВОЄ ЗАВДАННЯ:
        1. Визнач домінуючі смаки.
        2. Опиши характер клієнта як покупця.
        3. Сформуй 3-5 коротких міток для CRM.
        4. Порекомендуй 1-2 типи ароматів.
        Відповідай українською мовою. Форматуй відповідь емодзі та жирним текстом.`;
        
        const responseText = await window.callGemini(prompt);
        container.innerHTML = `<div style="margin-top:10px; padding:15px; background:rgba(var(--primary-rgb), 0.05); border:1px dashed var(--primary); border-radius:8px; font-size:0.9rem; line-height:1.5;">${responseText.replace(/\n/g, '<br>').replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')}</div>`;
    } catch (err) {
        showToast("Помилка АІ аналізу", "error");
    } finally {
        btn.innerHTML = originalContent;
        btn.disabled = false;
    }
}

// --- Quick: fill order form from profile ---
window.fillOrderFromClientProfile = function () {
    const modal = document.getElementById('clientProfileModal');
    const phone = modal.dataset.phone;
    const clients = getClients();
    const client = clients[phone];
    closeClientProfile();
    showSection('multi-calculator', document.querySelectorAll('.nav-btn')[1]);
    setTimeout(() => {
        if (client) {
            const nameInput = document.getElementById('clientNameOrder');
            if (nameInput) { nameInput.value = client.name || ''; checkClientLoyalty(nameInput); }
        }
        const rawPhone = phone && !phone.startsWith('name:') ? phone : '';
        if (rawPhone) {
            const phoneInput = document.getElementById('phoneOrder');
            if (phoneInput) phoneInput.value = rawPhone;
        }
        // Pre-fill last known delivery address
        if (client && client.city) {
            const cityInput = document.getElementById('cityOrder');
            if (cityInput) cityInput.value = client.city;
        }
        if (client && client.postOffice) {
            const poInput = document.getElementById('postOfficeOrder');
            if (poInput) poInput.value = client.postOffice;
        }
        showToast('✅ Дані клієнта підставлено у замовлення!', 'success');
    }, 200);
};

// --- Quick: fill address from history click ---
window.fillAddressFromProfile = function (city, postOffice, deliveryType) {
    closeClientProfile();
    showSection('multi-calculator', document.querySelectorAll('.nav-btn')[1]);
    setTimeout(() => {
        if (city) { const el = document.getElementById('cityOrder'); if (el) el.value = city; }
        if (postOffice) { const el = document.getElementById('postOfficeOrder'); if (el) el.value = postOffice; }
        if (deliveryType && window.setDeliveryType) setDeliveryType(deliveryType);
        showToast('📦 Адресу підставлено у замовлення!', 'success');
    }, 200);
};
