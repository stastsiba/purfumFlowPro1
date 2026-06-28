// ==========================================
//  WAITLIST — Лист очікування
// ==========================================

function getWaitlist() {
    if (!WAITLIST) WAITLIST = [];
    return WAITLIST;
}

function saveWaitlist(list) {
    WAITLIST = list;
    if (typeof saveToLocalStorage === 'function') {
        saveToLocalStorage(CONFIG_KEYS.WAITLIST, list);
    } else {
        localStorage.setItem(CONFIG_KEYS.WAITLIST, JSON.stringify(list));
    }
}

window.openWaitlistManager = function () {
    let modal = document.getElementById('waitlistManagerModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'waitlistManagerModal';
        modal.className = 'modal';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    _renderWaitlistManager(modal);
    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };
};

function _renderWaitlistManager(modal) {
    const wl = getWaitlist();
    
    // Check which perfumes are in stock
    const inStock = {};
    wl.forEach(item => {
        if (!inStock.hasOwnProperty(item.perfumeName)) {
            const currentStock = typeof PERFUME_STOCK !== 'undefined' ? (PERFUME_STOCK[item.perfumeName] || 0) : 0;
            inStock[item.perfumeName] = currentStock;
        }
    });

    const sortedList = [...wl].sort((a, b) => b.timestamp - a.timestamp);

    const itemsHTML = sortedList.length === 0 ? 
        `<div style="text-align:center;padding:30px;color:var(--text-muted);"><i class="fa-solid fa-clipboard-list" style="font-size:2rem;display:block;margin-bottom:10px;"></i>Лист очікування порожній</div>` 
        : sortedList.map((item, i) => {
        
        const originalIndex = wl.indexOf(item);
        const dateStr = new Date(item.timestamp).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' });
        const availableStock = inStock[item.perfumeName] || 0;
        const requestedML = item.requestedML || 0;
        const isReady = availableStock >= requestedML && requestedML > 0;
        
        const statusBadge = isReady 
            ? `<span style="background:rgba(16,185,129,0.12);color:var(--success);padding:3px 8px;border-radius:6px;font-size:0.7rem;font-weight:700;"><i class="fa-solid fa-check-circle"></i> В наявності (${availableStock} мл)</span>`
            : `<span style="background:rgba(245,158,11,0.12);color:var(--warning);padding:3px 8px;border-radius:6px;font-size:0.7rem;font-weight:700;"><i class="fa-solid fa-clock"></i> Очікує (на складі ${availableStock} мл)</span>`;

        return `
        <div style="background:var(--bg-input);border:1px solid ${isReady ? 'var(--success)' : 'var(--border)'};border-radius:12px;padding:14px;margin-bottom:10px;position:relative;box-shadow:${isReady ? '0 0 8px rgba(16,185,129,0.1)' : 'none'};">
            
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:8px;">
                <div>
                    <div style="font-weight:700;font-size:0.95rem;color:var(--text-main);">${item.clientName}</div>
                    <div style="font-size:0.75rem;color:var(--text-muted);"><i class="fa-solid fa-calendar-day"></i> Додано: ${dateStr}</div>
                </div>
                <div>${statusBadge}</div>
            </div>
            
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:8px;">
                <div style="width:32px;height:32px;border-radius:8px;background:linear-gradient(135deg,#7c3aed,#db2777);display:flex;align-items:center;justify-content:center;color:#fff;font-size:0.8rem;flex-shrink:0;">
                    <i class="fa-solid fa-flask"></i>
                </div>
                <div style="font-weight:600;font-size:0.9rem;">
                    ${item.perfumeName} <span style="color:var(--primary);">${item.requestedML} мл</span>
                </div>
            </div>
            
            ${item.notes ? `<div style="font-size:0.8rem;color:var(--text-muted);background:var(--bg-body);padding:6px 10px;border-radius:6px;margin-bottom:10px;border-left:2px solid var(--primary);"><i class="fa-solid fa-note-sticky"></i> ${item.notes}</div>` : ''}
            
            <div style="display:flex;gap:8px;margin-top:12px;border-top:1px solid var(--border);padding-top:10px;">
                ${isReady ? `
                <button onclick="fulfillWaitlist(${originalIndex})" style="flex:1;background:rgba(16,185,129,0.1);color:var(--success);border:1px solid rgba(16,185,129,0.3);border-radius:8px;padding:6px;cursor:pointer;font-weight:600;font-size:0.8rem;transition:all 0.2s;" onmouseover="this.style.background='var(--success)';this.style.color='#fff';" onmouseout="this.style.background='rgba(16,185,129,0.1)';this.style.color='var(--success)';">
                    <i class="fa-solid fa-clipboard-check"></i> Виконано
                </button>
                ` : ''}
                <button onclick="editWaitlist(${originalIndex})" style="width:auto;background:none;border:1px solid var(--border);color:var(--text-muted);border-radius:8px;padding:6px 12px;cursor:pointer;font-size:0.8rem;">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button onclick="deleteWaitlist(${originalIndex})" style="width:auto;background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:var(--danger);border-radius:8px;padding:6px 12px;cursor:pointer;font-size:0.8rem;">
                    <i class="fa-solid fa-trash"></i>
                </button>
            </div>
        </div>`;
    }).join('');

    modal.innerHTML = `
    <div class="modal-content" style="max-width:560px;width:96vw;max-height:90vh;display:flex;flex-direction:column;padding:0;overflow:hidden;background:var(--bg-card);">
        
        <!-- Header -->
        <div style="padding:22px 24px 18px;background:linear-gradient(135deg,rgba(245,158,11,0.12),rgba(124,58,237,0.08));border-bottom:1px solid var(--border);flex-shrink:0;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                <div style="display:flex;align-items:center;gap:14px;flex:1;">
                    <div style="width:48px;height:48px;border-radius:12px;background:linear-gradient(135deg,#f59e0b,#7c3aed);display:flex;align-items:center;justify-content:center;font-size:1.4rem;color:#fff;flex-shrink:0;box-shadow:0 4px 14px rgba(245,158,11,0.35);"><i class="fa-solid fa-clipboard-list"></i></div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px;">
                            Клієнти чекають на товар
                        </div>
                        <h2 style="margin:0;font-size:1.3rem;font-weight:800;">Лист очікування</h2>
                    </div>
                </div>
                <button onclick="document.getElementById('waitlistManagerModal').style.display='none'"
                    style="background:none;border:none;font-size:1.6rem;cursor:pointer;color:var(--text-muted);padding:0;flex-shrink:0;">×</button>
            </div>
        </div>

        <!-- Scrollable Content -->
        <div style="flex:1;overflow-y:auto;padding:20px 24px;">
            
            <!-- Add New Block -->
            <div style="background:var(--bg-body);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:20px;">
                <div style="font-size:0.85rem;font-weight:700;color:var(--warning);margin-bottom:12px;"><i class="fa-solid fa-plus-circle"></i> Додати клієнта в список</div>
                
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">
                    <div>
                        <label style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px;display:block;">Клієнт</label>
                        <input type="text" id="wlNewClient" placeholder="Ім'я клієнта..." style="margin:0;width:100%;">
                    </div>
                    <div>
                        <label style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px;display:block;">Об'єм (мл)</label>
                        <input type="number" id="wlNewML" placeholder="Скільки мл?" style="margin:0;width:100%;">
                    </div>
                </div>
                
                <div style="margin-bottom:12px;">
                    <label style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px;display:block;">Парфум</label>
                    <input type="text" id="wlNewPerfume" placeholder="Назва парфуму..." style="margin:0;width:100%;" list="wlPerfumeList">
                    <datalist id="wlPerfumeList"></datalist>
                </div>
                
                <div style="margin-bottom:12px;">
                    <label style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px;display:block;">Нотатки (необов'язково)</label>
                    <input type="text" id="wlNewNotes" placeholder="Наприклад: 'напишу коли буде знижка'..." style="margin:0;width:100%;">
                </div>
                
                <button onclick="addWaitlistEntry()" class="btn-warning" style="width:100%;margin:0;"><i class="fa-solid fa-plus"></i> Додати до очікування</button>
            </div>

            <!-- List -->
            <div style="font-size:0.8rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px;">Поточний список (${wl.length})</div>
            <div>${itemsHTML}</div>

        </div>
    </div>`;

    // Populate datalist
    setTimeout(() => {
        const dlist = document.getElementById('wlPerfumeList');
        if (dlist && typeof PERFUME_PRICES !== 'undefined') {
            dlist.innerHTML = Object.keys(PERFUME_PRICES).map(p => `<option value="${p.replace(/"/g, '&quot;')}">`).join('');
        }
    }, 50);
}

window.addWaitlistEntry = function () {
    const clientName = document.getElementById('wlNewClient').value.trim();
    const perfumeName = document.getElementById('wlNewPerfume').value.trim();
    const requestedML = parseInt(document.getElementById('wlNewML').value) || 0;
    const notes = document.getElementById('wlNewNotes').value.trim();

    if (!clientName || !perfumeName || requestedML <= 0) {
        if (typeof showToast === 'function') showToast('⚠️ Заповніть ім\'я, парфум та об\'єм!', 'warning');
        else alert('Заповніть всі обов\'язкові поля');
        return;
    }

    const wl = getWaitlist();
    wl.push({
        id: 'wl_' + Date.now(),
        clientName,
        perfumeName,
        requestedML,
        notes,
        timestamp: Date.now()
    });
    
    saveWaitlist(wl);
    if (typeof showToast === 'function') showToast('✅ Клієнта додано в лист очікування!', 'success');
    
    const modal = document.getElementById('waitlistManagerModal');
    if (modal) _renderWaitlistManager(modal);
};

window.deleteWaitlist = function(index) {
    if (!confirm('Видалити цей запис?')) return;
    const wl = getWaitlist();
    wl.splice(index, 1);
    saveWaitlist(wl);
    if (typeof showToast === 'function') showToast('🗑️ Запис видалено', 'primary');
    const modal = document.getElementById('waitlistManagerModal');
    if (modal) _renderWaitlistManager(modal);
};

window.fulfillWaitlist = function(index) {
    const wl = getWaitlist();
    const item = wl[index];
    if (!confirm(`Клієнт ${item.clientName} купив ${item.perfumeName}? Видалити зі списку?`)) return;
    
    wl.splice(index, 1);
    saveWaitlist(wl);
    if (typeof showToast === 'function') showToast('🎉 Чудово! Запис закрито', 'success');
    const modal = document.getElementById('waitlistManagerModal');
    if (modal) _renderWaitlistManager(modal);
};

window.editWaitlist = function(index) {
    const wl = getWaitlist();
    const item = wl[index];
    
    const newML = prompt(`Скільки мл очікує клієнт?`, item.requestedML);
    if (newML === null) return;
    const parsedML = parseInt(newML);
    
    const newNotes = prompt(`Нотатки:`, item.notes || '');
    if (newNotes === null) return;

    if (!isNaN(parsedML) && parsedML > 0) {
        item.requestedML = parsedML;
    }
    item.notes = newNotes.trim();
    
    saveWaitlist(wl);
    if (typeof showToast === 'function') showToast('✏️ Запис оновлено', 'success');
    const modal = document.getElementById('waitlistManagerModal');
    if (modal) _renderWaitlistManager(modal);
};

window.checkWaitlistNotifications = function() {
    const wl = getWaitlist();
    if (!wl || wl.length === 0) return;
    
    let readyCount = 0;
    let readyNames = [];
    
    wl.forEach(item => {
        const availableStock = typeof PERFUME_STOCK !== 'undefined' ? (PERFUME_STOCK[item.perfumeName] || 0) : 0;
        if (availableStock >= item.requestedML && item.requestedML > 0) {
            readyCount++;
            if (readyNames.length < 2) readyNames.push(item.clientName);
        }
    });
    
    if (readyCount > 0) {
        setTimeout(() => {
            if (typeof showToast === 'function') {
                const namesStr = readyNames.join(', ') + (readyCount > 2 ? ` та ще ${readyCount - 2}` : '');
                showToast(`🔔 В наявності товар для листа очікування! Чекають: ${namesStr}`, 'warning', 6000);
            }
        }, 3000); // Wait 3 seconds after load so the user sees it
    }
};

// Check notifications when script loads
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        if (typeof window.checkWaitlistNotifications === 'function') {
            window.checkWaitlistNotifications();
        }
    }, 1000);
});
