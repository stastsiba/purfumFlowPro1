// ==========================================
//  CLIENT PORTRAIT — "Портрет Клієнта"
// ==========================================

window.openClientPortrait = function (clientName) {
    const allTxs = getTransactions();
    // Group by orderId to avoid counting each item of the same order separately
    const orderMap = {};
    allTxs.forEach(t => {
        const key = t.orderId || ('single_' + t.id);
        if (!orderMap[key]) orderMap[key] = { ...t, items: [] };
        orderMap[key].items.push(t);
        orderMap[key].totalRevenue = (orderMap[key].totalRevenue || 0) + (t.revenue || 0);
        orderMap[key].totalProfit = (orderMap[key].totalProfit || 0) + (t.profit || 0);
        orderMap[key].totalML = (orderMap[key].totalML || 0) + (t.quantityML || 0);
    });

    const clientOrders = Object.values(orderMap).filter(o =>
        (o.clientName || '').toLowerCase() === clientName.toLowerCase()
    );

    const totalSpend = clientOrders.reduce((a, o) => a + (o.totalRevenue || o.revenue || 0), 0);
    const totalProfit = clientOrders.reduce((a, o) => a + (o.totalProfit || o.profit || 0), 0);
    const totalML = clientOrders.reduce((a, o) => a + (o.totalML || o.quantityML || 0), 0);

    // Loyalty level
    const stats = typeof getClientStats === 'function' ? getClientStats(clientName) : { level: 'Новачок', discount: 0 };

    // Favorite perfumes
    const perfumeStats = {};
    allTxs.filter(t => (t.clientName || '').toLowerCase() === clientName.toLowerCase()).forEach(t => {
        perfumeStats[t.perfumeName] = (perfumeStats[t.perfumeName] || 0) + (t.quantityML || 0);
    });
    const topPerfumes = Object.entries(perfumeStats).sort((a, b) => b[1] - a[1]).slice(0, 5);

    // Last order info
    const lastOrder = clientOrders.sort((a, b) => b.timestamp - a.timestamp)[0];
    const avgCheck = clientOrders.length > 0 ? totalSpend / clientOrders.length : 0;

    // Source breakdown
    const sourceStats = {};
    clientOrders.forEach(o => { const s = o.source || 'Інше'; sourceStats[s] = (sourceStats[s] || 0) + 1; });
    const topSource = Object.entries(sourceStats).sort((a, b) => b[1] - a[1])[0];

    // Days since last order
    const daysSince = lastOrder ? Math.floor((Date.now() - lastOrder.timestamp) / 86400000) : null;
    const daysSinceText = daysSince === null ? '—' : daysSince === 0 ? 'сьогодні' : `${daysSince} дн. тому`;

    // Delivery info from last order
    const city = lastOrder?.city || '';
    const postOffice = lastOrder?.postOffice || '';
    const phone = lastOrder?.phone || '';

    // Level styling
    const levelColors = {
        '💎 VIP Platinum': { bg: 'rgba(219,39,119,0.12)', color: '#db2777', border: 'rgba(219,39,119,0.3)' },
        '🥇 Gold':         { bg: 'rgba(245,158,11,0.12)', color: '#d97706', border: 'rgba(245,158,11,0.3)' },
        '🥈 Silver':       { bg: 'rgba(148,163,184,0.12)', color: '#64748b', border: 'rgba(148,163,184,0.3)' },
    };
    const lvlStyle = levelColors[stats.level] || { bg: 'rgba(124,58,237,0.08)', color: 'var(--violet)', border: 'rgba(124,58,237,0.25)' };

    // Monthly chart
    const last6 = [];
    for (let i = 5; i >= 0; i--) { const d = new Date(); d.setMonth(d.getMonth() - i); last6.push(d.toISOString().substring(0, 7)); }
    const monthlySpend = {};
    last6.forEach(m => monthlySpend[m] = 0);
    clientOrders.forEach(o => {
        const m = new Date(o.timestamp).toISOString().substring(0, 7);
        if (monthlySpend.hasOwnProperty(m)) monthlySpend[m] += (o.totalRevenue || o.revenue || 0);
    });
    const chartLabels = last6.map(m => { const [y, mo] = m.split('-'); return new Date(y, mo - 1).toLocaleDateString('uk-UA', { month: 'short' }); });
    const chartData = last6.map(m => monthlySpend[m]);

    // Timeline
    const sorted = [...clientOrders].sort((a, b) => b.timestamp - a.timestamp);
    const timelineHTML = sorted.length === 0
        ? `<div style="text-align:center;padding:30px;color:var(--text-muted);"><i class="fa-solid fa-user-slash" style="font-size:2rem;display:block;margin-bottom:10px;"></i>Замовлень ще немає</div>`
        : sorted.map((o, i) => {
            const date = new Date(o.timestamp);
            const dateStr = date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });
            const timeStr = date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
            const isLast = i === sorted.length - 1;
            const itemsList = (o.items || [o]).map(t => `<span style="background:rgba(124,58,237,0.1);border-radius:6px;padding:2px 8px;font-size:0.75rem;">${t.perfumeName} ${t.quantityML}мл</span>`).join(' ');
            return `
            <div style="display:flex;gap:14px;margin-bottom:${isLast ? '0' : '12px'};position:relative;">
                ${!isLast ? `<div style="position:absolute;left:17px;top:36px;width:2px;height:calc(100% + 0px);background:linear-gradient(to bottom,rgba(124,58,237,0.4),transparent);"></div>` : ''}
                <div style="flex-shrink:0;width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#db2777);display:flex;align-items:center;justify-content:center;box-shadow:0 0 10px rgba(124,58,237,0.4);">
                    <i class="fa-solid fa-bag-shopping" style="color:#fff;font-size:0.75rem;"></i>
                </div>
                <div style="flex:1;background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px 14px;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:6px;">
                        <div>
                            <div style="font-size:0.78rem;color:var(--text-muted);">${dateStr} · ${timeStr} · ${o.source || 'Інше'}</div>
                            <div style="margin-top:5px;display:flex;gap:4px;flex-wrap:wrap;">${itemsList}</div>
                        </div>
                        <div style="text-align:right;flex-shrink:0;">
                            <div style="font-weight:800;color:var(--primary);">${(o.totalRevenue || o.revenue || 0).toFixed(0)} ₴</div>
                            ${o.ttnNumber ? `<div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;"><i class="fa-solid fa-truck"></i> ${o.ttnNumber}</div>` : ''}
                        </div>
                    </div>
                </div>
            </div>`;
        }).join('');

    // Render
    let modal = document.getElementById('clientPortraitModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'clientPortraitModal';
        modal.className = 'modal';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';

    const avatarLetter = clientName.trim()[0]?.toUpperCase() || '?';
    modal.innerHTML = `
    <div class="modal-content" style="max-width:640px;width:96vw;max-height:90vh;display:flex;flex-direction:column;padding:0;overflow:hidden;">

        <!-- Header -->
        <div style="padding:22px 24px 18px;background:linear-gradient(135deg,rgba(124,58,237,0.12),rgba(219,39,119,0.08));border-bottom:1px solid var(--border);flex-shrink:0;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                <div style="display:flex;align-items:center;gap:14px;flex:1;">
                    <div style="width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#db2777);display:flex;align-items:center;justify-content:center;font-size:1.4rem;font-weight:800;color:#fff;flex-shrink:0;box-shadow:0 4px 14px rgba(124,58,237,0.35);">${avatarLetter}</div>
                    <div>
                        <div style="font-size:0.72rem;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px;">
                            <i class="fa-solid fa-id-card" style="color:var(--violet);"></i> Портрет клієнта
                        </div>
                        <h2 style="margin:0;font-size:1.3rem;font-weight:800;">${clientName}</h2>
                        <div style="margin-top:5px;">
                            <span style="background:${lvlStyle.bg};color:${lvlStyle.color};border:1px solid ${lvlStyle.border};border-radius:20px;padding:2px 10px;font-size:0.78rem;font-weight:700;">${stats.level}</span>
                            ${stats.discount > 0 ? `<span style="margin-left:6px;background:rgba(16,185,129,0.12);color:var(--success);border-radius:20px;padding:2px 10px;font-size:0.75rem;font-weight:600;">Знижка ${(stats.discount*100).toFixed(0)}%</span>` : ''}
                        </div>
                    </div>
                </div>
                <button onclick="document.getElementById('clientPortraitModal').style.display='none'"
                    style="background:none;border:none;font-size:1.6rem;cursor:pointer;color:var(--text-muted);padding:0;flex-shrink:0;">×</button>
            </div>
        </div>

        <!-- Scrollable Content -->
        <div style="flex:1;overflow-y:auto;padding:20px 24px;">

            <!-- Stats -->
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-bottom:18px;">
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.5rem;font-weight:800;color:var(--violet);">${clientOrders.length}</div>
                    <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px;">Замовлень</div>
                </div>
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.3rem;font-weight:800;color:var(--primary);">${totalSpend.toFixed(0)} ₴</div>
                    <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px;">Витрачено</div>
                </div>
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.3rem;font-weight:800;color:var(--secondary);">${avgCheck.toFixed(0)} ₴</div>
                    <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px;">Сер. чек</div>
                </div>
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.5rem;font-weight:800;color:var(--text-main);">${totalML}</div>
                    <div style="font-size:0.7rem;color:var(--text-muted);margin-top:2px;">мл куплено</div>
                </div>
            </div>

            <!-- Info block -->
            <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:16px;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.84rem;">
                    ${phone ? `<div><span style="color:var(--text-muted);">📱 Телефон:</span> <strong>${phone}</strong></div>` : ''}
                    ${daysSince !== null ? `<div><span style="color:var(--text-muted);">📅 Ост. замовлення:</span> <strong>${daysSinceText}</strong></div>` : ''}
                    ${city ? `<div><span style="color:var(--text-muted);">📍 Місто:</span> <strong>${city}</strong></div>` : ''}
                    ${postOffice ? `<div><span style="color:var(--text-muted);">🏪 Відділення:</span> <strong>${postOffice}</strong></div>` : ''}
                    ${topSource ? `<div><span style="color:var(--text-muted);">📡 Джерело:</span> <strong>${topSource[0]}</strong></div>` : ''}
                </div>
            </div>

            <!-- Top perfumes -->
            ${topPerfumes.length > 0 ? `
            <div style="margin-bottom:16px;">
                <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">❤️ Улюблені аромати</div>
                <div style="display:flex;flex-direction:column;gap:6px;">
                    ${topPerfumes.map(([name, ml], i) => {
                        const maxML = topPerfumes[0][1];
                        const pct = Math.round((ml / maxML) * 100);
                        const medals = ['🥇','🥈','🥉','4️⃣','5️⃣'];
                        return `<div style="background:var(--bg-input);border:1px solid var(--border);border-radius:10px;padding:10px 12px;">
                            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;">
                                <span style="font-size:0.85rem;font-weight:600;">${medals[i]} ${name}</span>
                                <span style="font-size:0.75rem;color:var(--text-muted);">${ml} мл</span>
                            </div>
                            <div style="height:4px;background:var(--border);border-radius:4px;">
                                <div style="height:100%;width:${pct}%;background:linear-gradient(90deg,#7c3aed,#db2777);border-radius:4px;transition:width 0.5s;"></div>
                            </div>
                        </div>`;
                    }).join('')}
                </div>
            </div>` : ''}

            <!-- Chart -->
            ${clientOrders.length > 0 ? `
            <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:18px;">
                <div style="font-size:0.78rem;color:var(--text-muted);font-weight:600;margin-bottom:10px;">📊 Витрати (₴) по місяцях</div>
                <div style="height:90px;"><canvas id="clientPortraitChart"></canvas></div>
            </div>` : ''}

            <!-- Timeline -->
            <div style="font-size:0.78rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px;">
                <i class="fa-solid fa-timeline" style="color:var(--violet);"></i> Хронологія
            </div>
            <div>${timelineHTML}</div>
        </div>
    </div>`;

    if (clientOrders.length > 0) {
        setTimeout(() => {
            const canvas = document.getElementById('clientPortraitChart');
            if (!canvas) return;
            new Chart(canvas, {
                type: 'bar',
                data: {
                    labels: chartLabels,
                    datasets: [{ data: chartData, backgroundColor: chartData.map(v => v > 0 ? 'rgba(219,39,119,0.7)' : 'rgba(219,39,119,0.1)'), borderRadius: 6, borderWidth: 0 }]
                },
                options: {
                    responsive: true, maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ctx.raw.toFixed(0) + ' ₴' } } },
                    scales: { y: { beginAtZero: true, display: false }, x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } } }
                }
            });
        }, 50);
    }

    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };
};

// ==========================================
//  SOURCES MANAGER — Управління джерелами
// ==========================================

window.openSourcesManager = function () {
    let modal = document.getElementById('sourcesManagerModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'sourcesManagerModal';
        modal.className = 'modal';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    _renderSourcesManager(modal);
    modal.onclick = e => { if (e.target === modal) modal.style.display = 'none'; };
};

function _renderSourcesManager(modal) {
    const sourceIcons = { 'Instagram': 'fa-instagram', 'Telegram': 'fa-telegram', 'Viber': 'fa-viber', 'OLX': 'fa-tag', 'Facebook': 'fa-facebook', 'TikTok': 'fa-tiktok', 'Особиста зустріч': 'fa-handshake', 'Телефон': 'fa-phone' };

    const itemsHTML = SALES_SOURCES.map((src, i) => {
        const icon = sourceIcons[src] || 'fa-circle-dot';
        return `
        <div id="src-item-${i}" style="display:flex;align-items:center;gap:10px;padding:10px 12px;background:var(--bg-input);border:1px solid var(--border);border-radius:10px;">
            <div style="width:34px;height:34px;border-radius:8px;background:rgba(124,58,237,0.12);display:flex;align-items:center;justify-content:center;color:var(--violet);flex-shrink:0;">
                <i class="fa-brands ${icon}" style="font-size:0.95rem;"></i>
            </div>
            <span style="flex:1;font-weight:600;font-size:0.9rem;">${src}</span>
            <button onclick="editSource(${i})" style="background:rgba(59,130,246,0.1);border:1px solid rgba(59,130,246,0.3);color:#3b82f6;border-radius:7px;padding:5px 10px;cursor:pointer;font-size:0.8rem;">
                <i class="fa-solid fa-pen"></i>
            </button>
            <button onclick="deleteSource(${i})" style="background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.3);color:#ef4444;border-radius:7px;padding:5px 10px;cursor:pointer;font-size:0.8rem;">
                <i class="fa-solid fa-trash"></i>
            </button>
        </div>`;
    }).join('');

    modal.innerHTML = `
    <div class="modal-content" style="max-width:480px;width:96vw;max-height:85vh;display:flex;flex-direction:column;padding:0;overflow:hidden;">
        <div style="padding:20px 22px 16px;background:linear-gradient(135deg,rgba(124,58,237,0.1),rgba(59,130,246,0.06));border-bottom:1px solid var(--border);flex-shrink:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
                <div>
                    <div style="font-size:0.72rem;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:3px;">
                        <i class="fa-solid fa-sitemap" style="color:var(--violet);"></i> Управління джерелами
                    </div>
                    <h3 style="margin:0;font-size:1.1rem;font-weight:800;">Де знаходять вас клієнти</h3>
                </div>
                <button onclick="document.getElementById('sourcesManagerModal').style.display='none'"
                    style="background:none;border:none;font-size:1.5rem;cursor:pointer;color:var(--text-muted);">×</button>
            </div>
        </div>

        <div style="flex:1;overflow-y:auto;padding:18px 22px;">
            <!-- Add new source -->
            <div style="margin-bottom:18px;padding:14px;background:rgba(124,58,237,0.05);border:1px dashed rgba(124,58,237,0.3);border-radius:12px;">
                <div style="font-size:0.82rem;font-weight:700;color:var(--violet);margin-bottom:10px;"><i class="fa-solid fa-plus-circle"></i> Нове джерело</div>
                <div style="display:flex;gap:8px;">
                    <input type="text" id="newSourceInput" placeholder="Напр: Pinterest, Rozetka..." style="flex:1;margin:0;" onkeydown="if(event.key==='Enter') addNewSource()">
                    <button onclick="addNewSource()" class="btn-primary" style="width:auto;padding:0 16px;margin:0;">
                        <i class="fa-solid fa-plus"></i> Додати
                    </button>
                </div>
            </div>

            <!-- Quick presets -->
            <div style="margin-bottom:16px;">
                <div style="font-size:0.72rem;color:var(--text-muted);font-weight:600;margin-bottom:8px;">⚡ Швидке додавання:</div>
                <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${['Pinterest','Facebook','TikTok','YouTube','Сайт','Телефон','Знайомі','Ярмарок'].filter(s => !SALES_SOURCES.includes(s)).map(s =>
                        `<button onclick="quickAddSource('${s}')" style="background:var(--bg-input);border:1px solid var(--border);color:var(--text-muted);border-radius:20px;padding:4px 12px;font-size:0.78rem;cursor:pointer;transition:all 0.15s;" onmouseover="this.style.borderColor='var(--violet)';this.style.color='var(--violet)'" onmouseout="this.style.borderColor='var(--border)';this.style.color='var(--text-muted)'">${s}</button>`
                    ).join('')}
                </div>
            </div>

            <!-- Sources list -->
            <div style="font-size:0.72rem;color:var(--text-muted);font-weight:600;margin-bottom:8px;text-transform:uppercase;letter-spacing:0.5px;">Поточні джерела (${SALES_SOURCES.length})</div>
            <div style="display:flex;flex-direction:column;gap:8px;" id="sourcesList">
                ${itemsHTML}
            </div>
        </div>
    </div>`;
}

window.addNewSource = function () {
    const input = document.getElementById('newSourceInput');
    const name = input?.value?.trim();
    if (!name) { showToast('⚠️ Введіть назву джерела!', 'warning'); return; }
    if (SALES_SOURCES.includes(name)) { showToast('⚠️ Таке джерело вже є!', 'warning'); return; }
    SALES_SOURCES.push(name);
    saveToLocalStorage(CONFIG_KEYS.SOURCES, SALES_SOURCES);
    if (typeof populateFormOptions === 'function') populateFormOptions();
    showToast(`✅ Джерело "${name}" додано!`, 'success');
    const modal = document.getElementById('sourcesManagerModal');
    if (modal) _renderSourcesManager(modal);
};

window.quickAddSource = function (name) {
    if (SALES_SOURCES.includes(name)) { showToast('⚠️ Вже є!', 'warning'); return; }
    SALES_SOURCES.push(name);
    saveToLocalStorage(CONFIG_KEYS.SOURCES, SALES_SOURCES);
    if (typeof populateFormOptions === 'function') populateFormOptions();
    showToast(`✅ "${name}" додано!`, 'success');
    const modal = document.getElementById('sourcesManagerModal');
    if (modal) _renderSourcesManager(modal);
};

window.deleteSource = function (index) {
    const name = SALES_SOURCES[index];
    if (!confirm(`Видалити джерело "${name}"?`)) return;
    SALES_SOURCES.splice(index, 1);
    saveToLocalStorage(CONFIG_KEYS.SOURCES, SALES_SOURCES);
    if (typeof populateFormOptions === 'function') populateFormOptions();
    showToast(`🗑️ "${name}" видалено`, 'primary');
    const modal = document.getElementById('sourcesManagerModal');
    if (modal) _renderSourcesManager(modal);
};

window.editSource = function (index) {
    const oldName = SALES_SOURCES[index];
    const newName = prompt(`Нова назва для "${oldName}":`, oldName);
    if (!newName || newName.trim() === oldName) return;
    const trimmed = newName.trim();
    if (SALES_SOURCES.includes(trimmed)) { showToast('⚠️ Таке джерело вже є!', 'warning'); return; }
    SALES_SOURCES[index] = trimmed;
    saveToLocalStorage(CONFIG_KEYS.SOURCES, SALES_SOURCES);
    if (typeof populateFormOptions === 'function') populateFormOptions();
    showToast(`✏️ "${oldName}" → "${trimmed}"`, 'success');
    const modal = document.getElementById('sourcesManagerModal');
    if (modal) _renderSourcesManager(modal);
};
