// ==========================================
//  KREMCHIK SYNC — Auto price import from kremchik.ua
// ==========================================

window.kremchikPendingUpdates = [];

// -------------------------------------------------------
//  PARSER — extract products from raw text
// -------------------------------------------------------
function parseKremchikHtml(text) {
    const results = [];
    const lines = text.split('\n');

    for (let i = 0; i < lines.length; i++) {
        let line = lines[i].trim();
        if (!line) continue;

        // --- Find the Price Line First: "160 ₴ Цена за 1 мл" ---
        const priceMatch = line.match(/(\d+)\s*[₴грн\.]+.*за\s*1\s*мл/i);
        
        if (priceMatch) {
            const basePrice = parseFloat(priceMatch[1]);
            let currentName = '';

            // Look backwards (up to 10 lines) to find the perfume name
            for (let j = i - 1; j >= Math.max(0, i - 10); j--) {
                const prevLine = lines[j].trim();
                
                // Skip garbage lines: volume, info buttons, cart buttons, short numbers
                if (!prevLine || 
                    prevLine.match(/^\d+\/\d+\s*мл/) || 
                    prevLine.includes('В корзину') || 
                    prevLine.toLowerCase() === 'info' ||
                    prevLine.match(/^(\d+\s*)+info$/i)) {
                    continue;
                }
                
                // Skip long descriptions (usually > 60 chars and contain cyrillic)
                if (prevLine.length > 50 && prevLine.match(/[А-Яа-яЄєІіЇї]/)) {
                    continue;
                }
                
                // If it contains English words (at least 3 chars), it's the perfume name!
                if (prevLine.match(/[a-zA-Z]{3,}/)) {
                    currentName = prevLine
                        .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|\uD83C[\uDF00-\uDFFF]|\uD83D[\uDC00-\uDE4F]/g, '') // remove emojis
                        .replace(/\s+/g, ' ')
                        .trim();
                    break;
                }
            }

            if (!currentName) continue; // Couldn't find a valid name for this price

            let discountPrice = null;
            let discountVolume = 5;

            // Look ahead 1-2 lines for the discount: "від 5мл. - 155 ₴" or "от 5мл. - 155 ₴"
            for (let j = 1; j <= 2 && i + j < lines.length; j++) {
                const aheadLine = lines[i + j].trim();
                const discMatch = aheadLine.match(/(?:від|от)\s*(\d+)\s*мл[. ]*[-–]\s*(\d+)/i);
                if (discMatch) {
                    discountVolume = parseInt(discMatch[1]);
                    discountPrice = parseFloat(discMatch[2]);
                    break;
                }
            }

            // Deduplicate by name
            if (!results.find(r => r.name === currentName)) {
                results.push({ name: currentName, basePrice, discountPrice, discountVolume });
            }
        }
    }

    return results;
}

// -------------------------------------------------------
//  MATCHER — fuzzy match kremchik name → CRM name
// -------------------------------------------------------
function kremchikMatchName(kremchikName, crmNames) {
    const norm = s => s.toLowerCase().replace(/[^a-zа-яіїєё0-9]/gi, '');
    const getConc = s => {
        const match = s.toLowerCase().match(/\b(edp|edt|edc|parfum|extrait)\b/);
        return match ? match[1] : null;
    };

    const targetNorm = norm(kremchikName);
    const targetConc = getConc(kremchikName);

    // 1. CRM name is substring of kremchik name or vice versa
    const partials = crmNames.filter(n => {
        const cn = norm(n);
        return targetNorm.includes(cn) || cn.includes(targetNorm);
    });

    if (partials.length === 0) return null;
    if (partials.length === 1) {
        // Double check concentration if CRM name has one
        const crmConc = getConc(partials[0]);
        if (crmConc && targetConc && crmConc !== targetConc) return null; // Concentration mismatch!
        return partials[0];
    }

    // Overlapping matches (e.g. found both EDP and EDT in CRM)
    // Find the one that matches concentration
    if (targetConc) {
        const concMatch = partials.find(n => getConc(n) === targetConc);
        if (concMatch) return concMatch;
    }

    // Fallback: pick the longest CRM name match
    return partials.sort((a,b) => b.length - a.length)[0];
}

// -------------------------------------------------------
//  SYNC — main function
// -------------------------------------------------------
window.syncKremchikPrices = async function () {
    const textInput = document.getElementById('kremchikDataInput');
    const btn = document.getElementById('kremchikSyncBtn');
    const statusEl = document.getElementById('kremchikSyncStatus');

    if (!textInput || !textInput.value.trim()) {
        showToast('❌ Вставте текст у поле', 'error');
        return;
    }

    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Аналіз...'; }
    if (statusEl) statusEl.innerHTML = '';

    try {
        const rawText = textInput.value;
        const parsed = parseKremchikHtml(rawText);
        
        if (parsed.length === 0) throw new Error('Не знайдено жодного товару у тексті. Перевірте, чи правильно скопійовано ціни.');

        const crmNames = Object.keys(PERFUME_PRICES);
        let changedItems = [];
        let skipped = 0;
        
        // Reset pending
        window.kremchikPendingUpdates = [];

        parsed.forEach(item => {
            const crmName = kremchikMatchName(item.name, crmNames);

            if (crmName) {
                const prev = PERFUME_PRICES[crmName];
                // Check if price actually changed
                if (prev.basePrice !== item.basePrice || prev.discountPrice !== item.discountPrice) {
                    changedItems.push({ 
                        crm: crmName, 
                        oldBase: prev.basePrice,
                        oldDisc: prev.discountPrice,
                        newBase: item.basePrice, 
                        newDisc: item.discountPrice,
                        discVol: item.discountVolume 
                    });

                    // Stage for commit
                    window.kremchikPendingUpdates.push({
                        name: crmName,
                        basePrice: item.basePrice,
                        discountPrice: item.discountPrice,
                        discountVolume: item.discountVolume
                    });
                }
            } else {
                skipped++;
            }
        });

        // Render result report (STAGING)
        renderKremchikSyncReport(changedItems, skipped);
        
        if (changedItems.length > 0) {
            showToast(`Значення відрізняються у ${changedItems.length} ароматів. Перевірте та збережіть.`, 'warning');
        } else {
            showToast('Всі ціни у вашій базі є актуальними!', 'success');
        }

    } catch (e) {
        console.error('[Kremchik Sync]', e);
        if (statusEl) {
            statusEl.innerHTML = `<div style="color:var(--danger);padding:10px;background:rgba(239,68,68,0.1);border-radius:8px;">
                ❌ Помилка: ${e.message}</div>`;
        }
        showToast('❌ Помилка синхронізації Kremchik', 'error');
    } finally {
        if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-brands fa-searchengin"></i> Синхронізувати ціни'; }
    }
};

// -------------------------------------------------------
//  REPORT — show results in UI
// -------------------------------------------------------
function renderKremchikSyncReport(changedItems, skippedCount) {
    const el = document.getElementById('kremchikSyncStatus');
    if (!el) return;

    if (changedItems.length === 0) {
        el.innerHTML = `<div style="padding:15px;background:rgba(16,185,129,0.1);color:var(--success);border-radius:8px;font-weight:600;display:flex;align-items:center;gap:10px;">
            <i class="fa-solid fa-check-circle" style="font-size:1.2rem;"></i> Оновлювати нічого не потрібно, всі ціни збігаються!
        </div>`;
        return;
    }

    let html = `<div style="margin-bottom:12px;">
        <div style="font-weight:700;color:var(--danger);margin-bottom:6px;">
            ⚠️ Знайдено змінені ціни (${changedItems.length}):
        </div>
        <div style="max-height:250px;overflow-y:auto;border:1px solid var(--border);border-radius:8px;">
        <table style="width:100%;font-size:0.82rem;border-collapse:collapse;">
            <thead><tr style="background:var(--bg-input);">
                <th style="padding:6px;text-align:center;width:30px;"><input type="checkbox" checked onchange="document.querySelectorAll('.kremchik-sync-cb').forEach(cb => cb.checked = this.checked)"></th>
                <th style="padding:6px 8px;text-align:left;">Назва в CRM</th>
                <th style="padding:6px 8px;text-align:right;">Базова (Було → Стало)</th>
                <th style="padding:6px 8px;text-align:right;">Опт (Було → Стало)</th>
            </tr></thead>
            <tbody>`;

    changedItems.forEach(m => {
        const baseChange = m.oldBase !== m.newBase 
            ? `<span style="color:var(--text-muted);text-decoration:line-through;">${m.oldBase}</span> → <strong style="color:var(--danger);">${m.newBase}</strong>` 
            : `<span style="color:var(--text-muted);">${m.oldBase}</span>`;
            
        const discChange = m.oldDisc !== m.newDisc 
            ? `<span style="color:var(--text-muted);text-decoration:line-through;">${m.oldDisc || '-'}</span> → <strong style="color:var(--danger);">${m.newDisc || '-'}</strong>` 
            : `<span style="color:var(--text-muted);">${m.oldDisc || '-'}</span>`;

        html += `<tr style="border-top:1px solid var(--border);">
            <td style="padding:5px;text-align:center;"><input type="checkbox" class="kremchik-sync-cb" value="${m.crm}" checked></td>
            <td style="padding:5px 8px;font-weight:500;">${m.crm}</td>
            <td style="padding:5px 8px;text-align:right;">${baseChange} ₴</td>
            <td style="padding:5px 8px;text-align:right;">${discChange} ₴</td>
        </tr>`;
    });
    
    html += `</tbody></table></div></div>
    
    <button class="btn-success" onclick="commitKremchikUpdates()" style="width:100%;padding:10px;font-size:1rem;">
        <i class="fa-solid fa-check"></i> Зберегти ці ${changedItems.length} змін у базу
    </button>`;

    el.innerHTML = html;
}

// -------------------------------------------------------
//  COMMIT — save to DB
// -------------------------------------------------------
window.commitKremchikUpdates = function() {
    if (!window.kremchikPendingUpdates || window.kremchikPendingUpdates.length === 0) return;

    // Get checked items
    const checkboxes = Array.from(document.querySelectorAll('.kremchik-sync-cb:checked'));
    if (checkboxes.length === 0) {
        showToast('❌ Ви не вибрали жодного аромату для оновлення', 'error');
        return;
    }
    const selectedNames = checkboxes.map(cb => cb.value);

    let count = 0;
    window.kremchikPendingUpdates.forEach(item => {
        if (selectedNames.includes(item.name) && PERFUME_PRICES[item.name]) {
            PERFUME_PRICES[item.name].basePrice = item.basePrice;
            PERFUME_PRICES[item.name].discountPrice = item.discountPrice;
            if (item.discountPrice) {
                PERFUME_PRICES[item.name].discountVolume = item.discountVolume;
            } else {
                delete PERFUME_PRICES[item.name].discountVolume;
            }
            count++;
        }
    });

    savePerfumePrices();
    
    if (typeof logAction === 'function') {
        logAction('kremchik_sync', `Змінено ціни для ${count} позицій`);
    }

    showToast(`✅ Успішно оновлено ${count} ароматів!`, 'success');
    
    // Clear UI
    document.getElementById('kremchikDataInput').value = '';
    document.getElementById('kremchikSyncStatus').innerHTML = `<div style="color:var(--success);padding:10px;font-weight:bold;">
        <i class="fa-solid fa-check-circle"></i> Синхронізація успішно завершена.
    </div>`;
    window.kremchikPendingUpdates = [];
    if (typeof renderPerfumeList === 'function') renderPerfumeList();
};
