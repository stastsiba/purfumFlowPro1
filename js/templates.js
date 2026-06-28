// ==========================================
//  MESSAGE TEMPLATES — Шаблони повідомлень
// ==========================================

const DEFAULT_TEMPLATES = [
    {
        id: 'tpl_ttn',
        icon: '🚀',
        name: 'ТТН відправлено',
        color: '#10b981',
        text: `Доброго дня, {{name}}! 👋\nВаше замовлення відправлено 🚀\nТТН: {{ttn}}\n\nДякуємо за покупку! Повертайтеся ще ✨`,
        readonly: true
    },
    {
        id: 'tpl_confirm',
        icon: '✅',
        name: 'Підтвердження',
        color: '#6366f1',
        text: `Доброго дня, {{name}}! ✅\nВаше замовлення прийнято і вже готується до відправки 📦\n\nЯк буде готове — одразу надішлю ТТН. Дякуємо! 🤗`,
        readonly: true
    },
    {
        id: 'tpl_payment',
        icon: '💳',
        name: 'Очікує оплату',
        color: '#f59e0b',
        text: `Доброго дня, {{name}}! 💳\nНагадуємо, що ваше замовлення на суму {{total}} ₴ очікує оплати.\n\n{{payment}}\n\nПісля оплати одразу починаємо готувати 🙏`,
        readonly: true
    },
    {
        id: 'tpl_address',
        icon: '📍',
        name: 'Уточнення адреси',
        color: '#8b5cf6',
        text: `Доброго дня! 📍\nУточніть, будь ласка:\n— Місто\n— Номер відділення Нової Пошти\n— ПІБ отримувача\n\nДякуємо! 🙏`,
        readonly: true
    },
    {
        id: 'tpl_delivered',
        icon: '📬',
        name: 'Отримали?',
        color: '#06b6d4',
        text: `Доброго дня, {{name}}! 📬\nХотіли уточнити — ви вже отримали своє замовлення?\nБудемо раді почути ваші враження! ✨`,
        readonly: true
    },
    {
        id: 'tpl_promo',
        icon: '🎁',
        name: 'Нова пропозиція',
        color: '#ec4899',
        text: `Доброго дня, {{name}}! 😊\nМаємо для вас нові надходження парфумів. Хочете підібрати щось нове для себе або в подарунок?\n\nПишіть — із задоволенням допоможу з вибором ✨`,
        readonly: true
    }
];

// ---- Storage ----
function getTemplates() {
    const custom = JSON.parse(localStorage.getItem('crm_msg_templates') || '[]');
    return [...DEFAULT_TEMPLATES, ...custom];
}

function getCustomTemplates() {
    return JSON.parse(localStorage.getItem('crm_msg_templates') || '[]');
}

function saveCustomTemplates(arr) {
    localStorage.setItem('crm_msg_templates', JSON.stringify(arr));
}

// ---- Placeholder substitution ----
function fillTemplate(text, context = {}) {
    const MY_PAYMENT = (typeof MY_PAYMENT_INFO !== 'undefined') ? MY_PAYMENT_INFO : '';

    const map = {
        '{{name}}':    context.name    || 'Клієнт',
        '{{phone}}':   context.phone   || '',
        '{{ttn}}':     context.ttn     || '(ТТН буде вказано)',
        '{{total}}':   context.total   || '0',
        '{{items}}':   context.items   || '',
        '{{city}}':    context.city    || '',
        '{{payment}}': MY_PAYMENT.trim(),
    };
    let result = text;
    for (const [key, val] of Object.entries(map)) {
        result = result.replaceAll(key, val);
    }
    return result;
}

// Gather current order context from the form
function getCurrentOrderContext() {
    const name  = document.getElementById('clientNameOrder')?.value?.trim() || '';
    const phone = document.getElementById('phoneOrder')?.value?.trim() || '';
    const ttn   = document.getElementById('ttnNumberOrder')?.value?.trim() || '';
    const city  = document.getElementById('cityOrder')?.value?.trim() || '';

    // Calculate total from CURRENT_ORDER_LIST
    let total = 0;
    const discountPct = parseInt(document.getElementById('discountSelectOrder')?.value || 0);
    if (typeof CURRENT_ORDER_LIST !== 'undefined') {
        CURRENT_ORDER_LIST.forEach(i => total += i.revenue || 0);
        total = total * (1 - discountPct / 100);
    }

    const items = (typeof CURRENT_ORDER_LIST !== 'undefined')
        ? CURRENT_ORDER_LIST.map(i => `${i.name} (${i.vol} мл)`).join(', ')
        : '';

    return { name, phone, ttn, city, total: total.toFixed(0), items };
}

// ---- Copy a template to clipboard ----
window.copyTemplate = function (tplId) {
    const tpls = getTemplates();
    const tpl = tpls.find(t => t.id === tplId);
    if (!tpl) return;

    const ctx = getCurrentOrderContext();
    const filled = fillTemplate(tpl.text, ctx);

    navigator.clipboard.writeText(filled).then(() => {
        showToast(`📋 "${tpl.name}" скопійовано!`, 'success');
    }).catch(() => {
        // Fallback
        const ta = document.createElement('textarea');
        ta.value = filled;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(`📋 "${tpl.name}" скопійовано!`, 'success');
    });
};

// ---- Preview a template in the order textarea ----
window.previewTemplate = function (tplId) {
    const tpls = getTemplates();
    const tpl = tpls.find(t => t.id === tplId);
    if (!tpl) return;

    const ctx = getCurrentOrderContext();
    const filled = fillTemplate(tpl.text, ctx);
    const out = document.getElementById('orderSummaryOutput');
    if (out) out.value = filled;
    showToast('👁️ Шаблон показано нижче', 'primary');
};

// ---- Render the template quick-buttons panel in the order form ----
window.renderOrderTemplates = function () {
    const container = document.getElementById('orderTemplateButtons');
    if (!container) return;

    const tpls = getTemplates();
    container.innerHTML = tpls.map(t => `
        <div style="display:flex;gap:4px;align-items:stretch;">
            <button
                onclick="previewTemplate('${t.id}')"
                title="Показати в полі тексту"
                style="flex:1;background:${t.color}18;border:1.5px solid ${t.color}44;color:${t.color};
                       border-radius:8px 0 0 8px;padding:8px 10px;font-size:0.78rem;font-weight:600;
                       cursor:pointer;text-align:left;line-height:1.3;transition:background .15s;"
                onmouseover="this.style.background='${t.color}30'"
                onmouseout="this.style.background='${t.color}18'">
                ${t.icon} ${t.name}
            </button>
            <button
                onclick="copyTemplate('${t.id}')"
                title="Копіювати текст одразу"
                style="background:${t.color}18;border:1.5px solid ${t.color}44;border-left:none;color:${t.color};
                       border-radius:0 8px 8px 0;padding:8px 10px;font-size:0.8rem;cursor:pointer;
                       transition:background .15s;flex-shrink:0;"
                onmouseover="this.style.background='${t.color}30'"
                onmouseout="this.style.background='${t.color}18'">
                <i class="fa-solid fa-copy"></i>
            </button>
        </div>
    `).join('');
};

// ---- Admin: render template manager ----
window.renderTemplateManager = function () {
    const container = document.getElementById('templateManagerList');
    if (!container) return;

    const custom = getCustomTemplates();

    if (custom.length === 0) {
        container.innerHTML = '<p style="color:var(--text-muted);font-size:0.85rem;">Власних шаблонів немає. Додайте перший! 👇</p>';
        return;
    }

    container.innerHTML = custom.map((t, idx) => `
        <div style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:8px;background:var(--bg-card);">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                <div style="font-weight:700;font-size:0.9rem;">${t.icon || '💬'} ${t.name}</div>
                <div style="display:flex;gap:6px;">
                    <button class="btn-sm btn-secondary" onclick="editCustomTemplate(${idx})" title="Редагувати">
                        <i class="fa-solid fa-pen"></i>
                    </button>
                    <button class="btn-sm btn-danger" onclick="deleteCustomTemplate(${idx})" title="Видалити">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
            <div style="font-size:0.78rem;color:var(--text-muted);white-space:pre-wrap;max-height:60px;overflow:hidden;text-overflow:ellipsis;">${t.text}</div>
        </div>
    `).join('');
};

// ---- Admin: save new/edited template ----
window.saveCustomTemplate = function () {
    const name = document.getElementById('tplName').value.trim();
    const icon = document.getElementById('tplIcon').value.trim() || '💬';
    const text = document.getElementById('tplText').value.trim();
    const color = document.getElementById('tplColor').value || '#6366f1';
    const editIdx = parseInt(document.getElementById('tplEditIdx').value);

    if (!name || !text) { showToast('⚠️ Заповніть назву та текст!', 'warning'); return; }

    const custom = getCustomTemplates();
    const tplData = { id: 'custom_' + Date.now(), icon, name, color, text, readonly: false };

    if (!isNaN(editIdx) && editIdx >= 0) {
        custom[editIdx] = { ...custom[editIdx], icon, name, color, text };
    } else {
        custom.push(tplData);
    }

    saveCustomTemplates(custom);
    clearTemplateForm();
    renderTemplateManager();
    renderOrderTemplates();
    showToast('✅ Шаблон збережено!', 'success');
};

window.editCustomTemplate = function (idx) {
    const custom = getCustomTemplates();
    const t = custom[idx];
    if (!t) return;
    document.getElementById('tplName').value = t.name;
    document.getElementById('tplIcon').value = t.icon || '';
    document.getElementById('tplText').value = t.text;
    document.getElementById('tplColor').value = t.color || '#6366f1';
    document.getElementById('tplEditIdx').value = idx;
    document.getElementById('tplSaveBtn').textContent = '💾 Зберегти зміни';
    document.getElementById('tplFormCard').scrollIntoView({ behavior: 'smooth' });
};

window.deleteCustomTemplate = function (idx) {
    if (!confirm('Видалити шаблон?')) return;
    const custom = getCustomTemplates();
    custom.splice(idx, 1);
    saveCustomTemplates(custom);
    renderTemplateManager();
    renderOrderTemplates();
    showToast('🗑️ Шаблон видалено', 'error');
};

window.clearTemplateForm = function () {
    document.getElementById('tplName').value = '';
    document.getElementById('tplIcon').value = '';
    document.getElementById('tplText').value = '';
    document.getElementById('tplColor').value = '#6366f1';
    document.getElementById('tplEditIdx').value = '-1';
    document.getElementById('tplSaveBtn').textContent = '➕ Додати шаблон';
};

// Init on load
document.addEventListener('DOMContentLoaded', () => {
    setTimeout(() => {
        renderOrderTemplates();
        renderTemplateManager();
    }, 600);
});
