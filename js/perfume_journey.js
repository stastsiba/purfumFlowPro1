// ==========================================
//  PERFUME JOURNEY — "Шлях парфуму"
// ==========================================

window.openPerfumeJourney = function (perfumeName) {
    const txs = getTransactions().filter(t => t.perfumeName === perfumeName);
    const pData = PERFUME_PRICES[perfumeName] || {};
    const stock = PERFUME_STOCK[perfumeName] || 0;

    // --- Статистика ---
    const totalML = txs.reduce((a, t) => a + (t.quantityML || 0), 0);
    const totalRevenue = txs.reduce((a, t) => a + (t.revenue || 0), 0);
    const totalProfit = txs.reduce((a, t) => a + (t.profit || 0), 0);
    const uniqueClients = [...new Set(txs.map(t => t.clientName).filter(Boolean))];
    const sources = {};
    txs.forEach(t => { const s = t.source || 'Інше'; sources[s] = (sources[s] || 0) + 1; });
    const topSource = Object.entries(sources).sort((a, b) => b[1] - a[1])[0];

    // --- Популярний обʼєм ---
    const volStats = {};
    txs.forEach(t => { volStats[t.quantityML] = (volStats[t.quantityML] || 0) + 1; });
    const topVolume = Object.entries(volStats).sort((a, b) => b[1] - a[1])[0];

    // --- Гендер / Сезони / Теги ---
    const genderIcon = pData.gender === 'Жіночий' ? '👩' : pData.gender === 'Чоловічий' ? '👨' : '🚻';
    const seasons = (pData.seasons || []).join(', ') || '—';
    const tags = (pData.tags || []).slice(0, 5).join(', ') || '—';

    // --- Timeline ---
    const sorted = [...txs].sort((a, b) => b.timestamp - a.timestamp);
    const timelineHTML = sorted.length === 0
        ? `<div style="text-align:center;padding:30px;color:var(--text-muted);"><i class="fa-solid fa-box-open" style="font-size:2rem;margin-bottom:10px;display:block;"></i>Ще немає продажів цього парфуму</div>`
        : sorted.map((t, i) => {
            const date = new Date(t.timestamp);
            const dateStr = date.toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' });
            const timeStr = date.toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' });
            const isLast = i === sorted.length - 1;
            return `
            <div style="display:flex;gap:14px;margin-bottom:${isLast ? '0' : '12px'};position:relative;">
                <!-- Лінія таймлайну -->
                ${!isLast ? `<div style="position:absolute;left:17px;top:36px;width:2px;height:calc(100% + 0px);background:linear-gradient(to bottom,rgba(124,58,237,0.4),transparent);"></div>` : ''}
                <!-- Крапка -->
                <div style="flex-shrink:0;width:36px;height:36px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#db2777);display:flex;align-items:center;justify-content:center;box-shadow:0 0 10px rgba(124,58,237,0.4);">
                    <i class="fa-solid fa-bottle-droplet" style="color:#fff;font-size:0.75rem;"></i>
                </div>
                <!-- Картка події -->
                <div style="flex:1;background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px 14px;">
                    <div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:6px;">
                        <div>
                            <div style="font-weight:700;font-size:0.95rem;color:var(--text-main);">
                                ${t.clientName || 'Без імені'}
                            </div>
                            <div style="font-size:0.78rem;color:var(--text-muted);margin-top:2px;">
                                ${dateStr} · ${timeStr} · <i class="fa-solid fa-circle-dot" style="color:var(--violet);font-size:0.6rem;"></i> ${t.source || 'Інше'}
                            </div>
                        </div>
                        <div style="text-align:right;">
                            <div style="font-weight:800;font-size:1.1rem;color:var(--primary);">${t.quantityML} мл</div>
                            <div style="font-size:0.8rem;color:var(--text-muted);">${t.revenue ? t.revenue.toFixed(0) + ' ₴' : ''}</div>
                        </div>
                    </div>
                    ${t.fullName || t.city ? `
                    <div style="margin-top:8px;padding-top:8px;border-top:1px solid var(--border);font-size:0.78rem;color:var(--text-muted);display:flex;gap:10px;flex-wrap:wrap;">
                        ${t.fullName ? `<span><i class="fa-solid fa-user"></i> ${t.fullName}</span>` : ''}
                        ${t.city ? `<span><i class="fa-solid fa-location-dot"></i> ${t.city}</span>` : ''}
                        ${t.ttnNumber ? `<span><i class="fa-solid fa-truck"></i> ${t.ttnNumber}</span>` : ''}
                    </div>` : ''}
                </div>
            </div>`;
        }).join('');

    // --- Мінігарфік (Chart.js) за місяцями ---
    const last6 = [];
    for (let i = 5; i >= 0; i--) {
        const d = new Date();
        d.setMonth(d.getMonth() - i);
        last6.push(d.toISOString().substring(0, 7));
    }
    const monthlyML = {};
    last6.forEach(m => monthlyML[m] = 0);
    txs.forEach(t => {
        const m = new Date(t.timestamp).toISOString().substring(0, 7);
        if (monthlyML.hasOwnProperty(m)) monthlyML[m] += t.quantityML || 0;
    });
    const chartLabels = last6.map(m => {
        const [y, mo] = m.split('-');
        return new Date(y, mo - 1).toLocaleDateString('uk-UA', { month: 'short' });
    });
    const chartData = last6.map(m => monthlyML[m]);

    // --- Рендер модалки ---
    let modal = document.getElementById('perfumeJourneyModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'perfumeJourneyModal';
        modal.className = 'modal';
        document.body.appendChild(modal);
    }
    modal.style.display = 'flex';
    modal.innerHTML = `
    <div class="modal-content" style="max-width:640px;width:96vw;max-height:90vh;display:flex;flex-direction:column;padding:0;overflow:hidden;">

        <!-- Шапка -->
        <div style="padding:22px 24px 18px;background:linear-gradient(135deg,rgba(124,58,237,0.12),rgba(219,39,119,0.08));border-bottom:1px solid var(--border);flex-shrink:0;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
                <div style="flex:1;">
                    <div style="font-size:0.75rem;color:var(--text-muted);font-weight:600;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:4px;">
                        <i class="fa-solid fa-route" style="color:var(--violet);"></i> Шлях парфуму
                    </div>
                    <h2 style="margin:0;font-size:1.25rem;font-weight:800;line-height:1.2;">${perfumeName}</h2>
                    <div style="margin-top:6px;display:flex;gap:8px;flex-wrap:wrap;">
                        ${pData.gender ? `<span style="background:rgba(124,58,237,0.15);color:var(--violet);border-radius:20px;padding:2px 10px;font-size:0.75rem;font-weight:600;">${genderIcon} ${pData.gender}</span>` : ''}
                        ${pData.seasons?.length ? `<span style="background:rgba(245,158,11,0.15);color:var(--secondary);border-radius:20px;padding:2px 10px;font-size:0.75rem;font-weight:600;">🌿 ${seasons}</span>` : ''}
                    </div>
                </div>
                <button onclick="document.getElementById('perfumeJourneyModal').style.display='none'"
                    style="background:none;border:none;font-size:1.6rem;cursor:pointer;color:var(--text-muted);padding:0;line-height:1;flex-shrink:0;">×</button>
            </div>
        </div>

        <!-- Прокручуваний контент -->
        <div style="flex:1;overflow-y:auto;padding:20px 24px;">

            <!-- Статистика-карточки -->
            <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;margin-bottom:20px;">
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.5rem;font-weight:800;color:var(--violet);">${txs.length}</div>
                    <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">Продажів</div>
                </div>
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.5rem;font-weight:800;color:var(--success);">${totalML}</div>
                    <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">мл продано</div>
                </div>
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.4rem;font-weight:800;color:var(--primary);">${totalRevenue.toFixed(0)} ₴</div>
                    <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">Виручка</div>
                </div>
                <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:12px;text-align:center;">
                    <div style="font-size:1.5rem;font-weight:800;color:var(--secondary);">${stock}</div>
                    <div style="font-size:0.72rem;color:var(--text-muted);margin-top:2px;">мл на складі</div>
                </div>
            </div>

            <!-- Інфо-рядки -->
            ${uniqueClients.length > 0 ? `
            <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:16px;font-size:0.85rem;">
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                    <div><span style="color:var(--text-muted);">👥 Унікальних клієнтів:</span> <strong>${uniqueClients.length}</strong></div>
                    ${topSource ? `<div><span style="color:var(--text-muted);">📡 Топ джерело:</span> <strong>${topSource[0]}</strong></div>` : ''}
                    ${topVolume ? `<div><span style="color:var(--text-muted);">📦 Популярний обʼєм:</span> <strong>${topVolume[0]} мл</strong></div>` : ''}
                    ${totalProfit > 0 ? `<div><span style="color:var(--text-muted);">💰 Прибуток:</span> <strong style="color:var(--success);">${totalProfit.toFixed(0)} ₴</strong></div>` : ''}
                </div>
            </div>` : ''}

            <!-- Мінічарт -->
            ${txs.length > 0 ? `
            <div style="background:var(--bg-input);border:1px solid var(--border);border-radius:12px;padding:14px;margin-bottom:20px;">
                <div style="font-size:0.8rem;color:var(--text-muted);font-weight:600;margin-bottom:10px;">📊 Продажі (мл) по місяцях</div>
                <div style="height:100px;"><canvas id="journeyChart"></canvas></div>
            </div>` : ''}

            <!-- Таймлайн -->
            <div style="font-size:0.8rem;color:var(--text-muted);font-weight:700;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:12px;">
                <i class="fa-solid fa-timeline" style="color:var(--violet);"></i> Хронологія
            </div>
            <div>${timelineHTML}</div>
        </div>
    </div>`;

    // Рендер чарту
    if (txs.length > 0) {
        setTimeout(() => {
            const canvas = document.getElementById('journeyChart');
            if (!canvas) return;
            new Chart(canvas, {
                type: 'bar',
                data: {
                    labels: chartLabels,
                    datasets: [{
                        data: chartData,
                        backgroundColor: chartData.map(v => v > 0 ? 'rgba(124,58,237,0.7)' : 'rgba(124,58,237,0.1)'),
                        borderRadius: 6,
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => ctx.raw + ' мл' } } },
                    scales: {
                        y: { beginAtZero: true, display: false },
                        x: { grid: { display: false }, ticks: { color: '#94a3b8', font: { size: 10 } } }
                    }
                }
            });
        }, 50);
    }

    // Закрити по кліку на фон
    modal.onclick = function (e) {
        if (e.target === modal) modal.style.display = 'none';
    };
};
