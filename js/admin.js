// ==========================================
//  ADMIN — Perfume CRUD, catalog filters
// ==========================================

window.addOrUpdatePerfume = function () {
    const name = document.getElementById('adminPerfumeName').value.trim();
    const basePrice = document.getElementById('adminBasePrice').value.trim();
    const discountVolume = document.getElementById('adminDiscountVolume').value.trim();
    const discountPrice = document.getElementById('adminDiscountPrice').value.trim();
    const barcode = document.getElementById('adminBarcode').value.trim();
    const gender = document.getElementById('adminGender').value;
    const seasons = Array.from(document.querySelectorAll('input[name="adminSeason"]:checked')).map(el => el.value);
    const tags = document.getElementById('adminTags').value.split(',').map(t => t.trim()).filter(t => t);
    const pyramid = document.getElementById('adminPyramid').value.trim();
    const description = document.getElementById('adminDescription').value.trim();

    // Keep existing photo if no new one uploaded
    const existingPhoto = (PERFUME_PRICES[name] || {}).photo || null;
    const photoData = window._pendingPerfumePhoto !== undefined ? window._pendingPerfumePhoto : existingPhoto;

    if (!name || !basePrice) { showToast("Заповніть назву та ціну", "error"); return; }
    PERFUME_PRICES[name] = {
        basePrice: parseFloat(basePrice), discountVolume: parseFloat(discountVolume) || 5,
        discountPrice: parseFloat(discountPrice) || null, barcode: barcode || null,
        gender: gender || null, seasons: seasons, tags: tags,
        pyramid: pyramid || null, description: description || null,
        photo: photoData || null
    };
    if (PERFUME_STOCK[name] === undefined) PERFUME_STOCK[name] = 0;
    savePerfumePrices(); saveInventory(); renderPerfumeList(); populateFormOptions();
    logAction('perfume_saved', `${name} · ${parseFloat(basePrice).toFixed(2)} ₴/мл`);
    showToast(`Збережено: ${name}`, "success");
    ['adminPerfumeName', 'adminBasePrice', 'adminBarcode', 'adminTags', 'adminPyramid', 'adminDescription'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('adminGender').value = '';
    document.querySelectorAll('input[name="adminSeason"]').forEach(el => el.checked = false);
    clearPerfumePhoto();
}

window.autoFillPerfumeData = async function () {
    const name = document.getElementById('adminPerfumeName').value.trim();
    if (!name) { showToast("⚠️ Спочатку введіть назву парфуму!", "warning"); return; }
    const btn = document.querySelector('button[onclick="autoFillPerfumeData()"]');
    const originalContent = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'; btn.disabled = true;
    try {
        const prompt = `Ти — експерт-парфумер. Надай дані для парфуму "${name}" у строгому форматі JSON (без зайвого тексту).
            Формат відповіді: { "gender": "Жіночий" | "Чоловічий" | "Унісекс", "seasons": ["Літо", "Зима"], "tags": ["свіжий", "квітковий", "мускусний"], "pyramid": "текст піраміди", "description": "короткий професійний опис" }
            Дані мають бути українською мовою.`;
        const responseText = await callGemini(prompt);
        const data = JSON.parse(responseText.replace(/```json|```/g, '').trim());
        if (data.gender) document.getElementById('adminGender').value = data.gender;
        if (data.seasons) document.querySelectorAll('input[name="adminSeason"]').forEach(el => { el.checked = data.seasons.includes(el.value); });
        if (data.tags) document.getElementById('adminTags').value = data.tags.join(', ');
        if (data.pyramid) document.getElementById('adminPyramid').value = data.pyramid;
        if (data.description) document.getElementById('adminDescription').value = data.description;
        showToast("✨ Дані заповнено за допомогою AI!", "success");
    } catch (err) {
        console.error("AutoFill Error:", err); showToast("❌ Не вдалося отримати дані від AI", "error");
    } finally { btn.innerHTML = originalContent; btn.disabled = false; }
}

window.editPerfume = function (name) {
    const pData = PERFUME_PRICES[name]; if (!pData) return;
    document.getElementById('adminPerfumeName').value = name;
    document.getElementById('adminBasePrice').value = pData.basePrice;
    document.getElementById('adminDiscountVolume').value = pData.discountVolume || 5;
    document.getElementById('adminDiscountPrice').value = pData.discountPrice || '';
    document.getElementById('adminBarcode').value = pData.barcode || '';
    document.getElementById('adminGender').value = pData.gender || '';
    document.querySelectorAll('input[name="adminSeason"]').forEach(el => el.checked = (pData.seasons || []).includes(el.value));
    document.getElementById('adminTags').value = (pData.tags || []).join(', ');
    document.getElementById('adminPyramid').value = pData.pyramid || '';
    document.getElementById('adminDescription').value = pData.description || '';
    // Load existing photo preview
    window._pendingPerfumePhoto = undefined; // reset so we keep existing
    const previewEl = document.getElementById('adminPhotoPreview');
    if (previewEl) {
        if (pData.photo) {
            previewEl.innerHTML = `<img src="${pData.photo}" style="width:100%; height:100%; object-fit:cover;">`;
        } else {
            previewEl.innerHTML = '<i class="fa-solid fa-image" style="color:var(--text-muted); font-size:1.4rem;"></i>';
        }
    }
    document.getElementById('adminPerfumeName').focus();
}

window.renderPerfumeList = function () {
    const tbody = document.getElementById('perfume-list-table').getElementsByTagName('tbody')[0];
    const search = (document.getElementById('perfumeSearchInput')?.value || '').toLowerCase();
    const rows = [];
    Object.keys(PERFUME_PRICES).sort().forEach(name => {
        const pData = PERFUME_PRICES[name];
        if (CATALOG_FILTERS.gender !== 'all' && pData.gender !== CATALOG_FILTERS.gender) return;
        if (CATALOG_FILTERS.season !== 'all' && !(pData.seasons || []).includes(CATALOG_FILTERS.season)) return;
        if (search && !name.toLowerCase().includes(search) && (!pData.barcode || !pData.barcode.includes(search)) && !(pData.tags || []).some(t => t.toLowerCase().includes(search))) return;
        const barcodeDisplay = pData.barcode ? `<span style="font-size:0.75rem; color:var(--text-muted); display:block;">Код: ${pData.barcode}</span>` : '';
        const genderClass = pData.gender === 'Чоловічий' ? 'gender-male' : (pData.gender === 'Жіночий' ? 'gender-female' : 'gender-unisex');
        const genderBadge = pData.gender ? `<span class="badge-gender ${genderClass}">${pData.gender[0]}</span>` : '';
        const seasonBadges = (pData.seasons || []).map(s => `<span class="season-badge">${s === 'Літо' ? '☀️' : '❄️'}</span>`).join('');
        const tagsHtml = (pData.tags || []).map(t => `<span class="tag-badge">${t}</span>`).join('');
        const thumbHtml = pData.photo
            ? `<img src="${pData.photo}" style="width:38px;height:38px;object-fit:cover;border-radius:8px;margin-right:8px;flex-shrink:0;border:1px solid var(--border);" alt="${name}">`
            : `<div style="width:38px;height:38px;border-radius:8px;margin-right:8px;flex-shrink:0;background:var(--bg-input);border:1px dashed var(--border);display:flex;align-items:center;justify-content:center;"><i class="fa-solid fa-image" style="color:var(--text-muted);font-size:0.8rem;"></i></div>`;
        rows.push(`<tr><td><div style="display:flex;align-items:center;">${thumbHtml}<div>${genderBadge}${seasonBadges}<span class="text-bold">${name}</span>${barcodeDisplay}${tagsHtml}</div></div></td><td class="text-right">${pData.basePrice.toFixed(2)} ₴</td><td class="text-right"><button class="btn-sm btn-warning" onclick="editPerfume('${name.replace(/'/g, "\\'")}')"><i class="fa-solid fa-edit"></i></button> <button class="btn-sm btn-danger" onclick="deletePerfume('${name.replace(/'/g, "\\'")}')"><i class="fa-solid fa-trash"></i></button></td></tr>`);
    });
    tbody.innerHTML = rows.join('');
}

window.setCatalogFilter = function (type, value, el) {
    CATALOG_FILTERS[type] = value;
    el.parentElement.querySelectorAll('.filter-chip').forEach(btn => btn.classList.remove('active'));
    el.classList.add('active'); renderPerfumeList();
}

window.deletePerfume = function (name) {
    if (confirm('Видалити?')) {
        logAction('perfume_deleted', `Видалено парфум: ${name}`);
        delete PERFUME_PRICES[name]; delete PERFUME_STOCK[name]; savePerfumePrices(); saveInventory(); renderPerfumeList(); renderInventoryList(); populateFormOptions();
    }
}

window.addOrUpdateFlacon = function () {
    const vol = parseFloat(document.getElementById('adminFlaconVolume').value); const cost = parseFloat(document.getElementById('adminFlaconCost').value);
    if (vol && cost) { FLACON_COSTS[vol] = cost; if (!FLACON_VOLUMES.includes(vol)) FLACON_VOLUMES.push(vol); saveToLocalStorage(CONFIG_KEYS.FLACONS, FLACON_COSTS); saveToLocalStorage(CONFIG_KEYS.VOLUMES, FLACON_VOLUMES); populateFormOptions(); showToast("Флакон додано", "success"); }
}

window.addOrUpdateMarkupPreset = function () {
    const name = document.getElementById('adminMarkupName').value; const val = parseFloat(document.getElementById('adminMarkupValue').value);
    if (name && val) { MARKUP_PRESETS[name] = val; saveToLocalStorage(CONFIG_KEYS.MARKUPS, MARKUP_PRESETS); populateFormOptions(); showToast("Націнку додано", "success"); }
}

window.addOrUpdateSource = function () {
    const name = document.getElementById('adminSourceName')?.value?.trim();
    if (!name) { showToast('⚠️ Введіть назву джерела', 'warning'); return; }
    if (SALES_SOURCES.includes(name)) { showToast('⚠️ Таке джерело вже є!', 'warning'); return; }
    SALES_SOURCES.push(name);
    saveToLocalStorage(CONFIG_KEYS.SOURCES, SALES_SOURCES);
    populateFormOptions();
    document.getElementById('adminSourceName').value = '';
    showToast(`✅ Джерело "${name}" додано!`, 'success');
}

window.removeSource = function (name) {
    if (!confirm(`Видалити джерело "${name}"?`)) return;
    const idx = SALES_SOURCES.indexOf(name);
    if (idx !== -1) SALES_SOURCES.splice(idx, 1);
    saveToLocalStorage(CONFIG_KEYS.SOURCES, SALES_SOURCES);
    populateFormOptions();
    showToast(`🗑️ "${name}" видалено`, 'primary');
}

// ==========================================
//  PHOTO UPLOAD HELPERS
// ==========================================

window.previewPerfumePhoto = function (input) {
    const file = input.files[0];
    if (!file) return;

    // Limit to 2MB
    if (file.size > 2 * 1024 * 1024) {
        showToast('⚠️ Фото занадто велике! Макс. 2 МБ', 'warning');
        input.value = '';
        return;
    }

    const reader = new FileReader();
    reader.onload = function (e) {
        window._pendingPerfumePhoto = e.target.result;
        const previewEl = document.getElementById('adminPhotoPreview');
        if (previewEl) {
            previewEl.innerHTML = `<img src="${e.target.result}" style="width:100%; height:100%; object-fit:cover; border-radius:8px;">`;
        }
    };
    reader.readAsDataURL(file);
};

window.clearPerfumePhoto = function () {
    window._pendingPerfumePhoto = null;
    const input = document.getElementById('adminPerfumePhoto');
    if (input) input.value = '';
    const previewEl = document.getElementById('adminPhotoPreview');
    if (previewEl) {
        previewEl.innerHTML = '<i class="fa-solid fa-image" style="color:var(--text-muted); font-size:1.4rem;"></i>';
    }
};

// ==========================================
//  VISUAL PRICE LIST (with photos)
// ==========================================

window.openVisualPriceList = function () {
    const markupKey = document.getElementById('priceListMarkup').value;
    if (!markupKey) { showToast('Оберіть націнку', 'warning'); return; }

    const filter = document.getElementById('priceListFilter')?.value || 'all';
    const customTitle = (document.getElementById('priceListTitle')?.value || '').trim();
    const markup = MARKUP_PRESETS[markupKey] || 0.12;

    const categoryLabels = {
        'all': '🧴 ВСІ АРОМАТИ', 'Жіночий': '👩 ЖІНОЧІ', 'Чоловічий': '👨 ЧОЛОВІЧІ',
        'Унісекс': '🚻 УНІСЕКС', 'свіжий': '🌿 СВІЖІ', 'Зима': '❄️ ЗИМОВІ',
        'Літо': '☀️ ЛІТНІ', 'амбра': '🌙 АМБРОВІ', 'квітковий': '🌸 КВІТКОВІ', 'фруктовий': '🍑 ФРУКТОВІ',
    };
    const categoryTitle = customTitle || categoryLabels[filter] || '🧴 АРОМАТИ';

    const genderFilters = ['Жіночий', 'Чоловічий', 'Унісекс'];
    const seasonFilters = ['Зима', 'Літо'];

    const filtered = Object.entries(PERFUME_PRICES).filter(([name, data]) => {
        if (filter === 'all') return true;
        if (genderFilters.includes(filter)) return data.gender === filter;
        if (seasonFilters.includes(filter)) return (data.seasons || []).includes(filter);
        return (data.tags || []).map(t => t.toLowerCase()).some(t => t.includes(filter.toLowerCase()));
    });

    if (filtered.length === 0) {
        showToast('У цій категорії немає парфумів', 'warning');
        return;
    }

    // Build cards
    const grid = document.getElementById('visualPriceGrid');
    const titleEl = document.getElementById('visualPriceModalTitle');
    const dateEl = document.getElementById('visualPriceModalDate');

    titleEl.textContent = categoryTitle;
    dateEl.textContent = `📅 ${new Date().toLocaleDateString('uk-UA')} · ${filtered.length} позицій`;

    const PLACEHOLDER = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;background:linear-gradient(135deg,#2d1b69,#1a0533);"><i class="fa-solid fa-spray-can-sparkles" style="font-size:2rem;color:rgba(255,255,255,0.3);"></i></div>`;

    grid.innerHTML = filtered.sort(([a], [b]) => a.localeCompare(b)).map(([name, data]) => {
        const price = Math.round(data.basePrice * (1 + markup));
        const gIcon = data.gender === 'Жіночий' ? '👩' : data.gender === 'Чоловічий' ? '👨' : '🚻';
        const imgHtml = data.photo
            ? `<img src="${data.photo}" alt="${name}" style="width:100%;height:100%;object-fit:cover;">`
            : PLACEHOLDER;
        const tagHtml = (data.tags || []).slice(0, 2).map(t => `<span style="font-size:0.62rem;background:rgba(124,58,237,0.18);color:#a78bfa;border-radius:20px;padding:1px 7px;">${t}</span>`).join('');

        return `<div style="background:var(--bg-input);border-radius:14px;overflow:hidden;border:1px solid var(--border);display:flex;flex-direction:column;transition:transform 0.2s,box-shadow 0.2s;" onmouseover="this.style.transform='translateY(-4px)';this.style.boxShadow='0 8px 24px rgba(124,58,237,0.2)'" onmouseout="this.style.transform='';this.style.boxShadow=''">
            <div style="width:100%;height:140px;overflow:hidden;position:relative;">${imgHtml}</div>
            <div style="padding:10px 10px 12px;flex:1;display:flex;flex-direction:column;gap:5px;">
                <div style="font-size:0.8rem;font-weight:700;line-height:1.2;color:var(--text);">${gIcon} ${name}</div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;">${tagHtml}</div>
                <div style="margin-top:auto;font-size:1.05rem;font-weight:800;color:#a78bfa;">${price} ₴/мл</div>
            </div>
        </div>`;
    }).join('');

    document.getElementById('visualPriceModal').style.display = 'block';
};

window.printVisualPriceList = function () {
    const html = _buildPriceListHTML({ forPrint: true });
    const printWin = window.open('', '_blank');
    printWin.document.write(html);
    printWin.document.close();
    setTimeout(() => printWin.print(), 500);
};

window.downloadVisualPriceListHTML = function () {
    const html = _buildPriceListHTML({ forPrint: false });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const title = document.getElementById('visualPriceModalTitle').textContent.replace(/[^\wА-ЯҐЄІЇа-яґєії\s]/gu, '').trim() || 'Прайс';
    const date = new Date().toISOString().split('T')[0];
    a.href = url;
    a.download = `Прайс_${title}_${date}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
    showToast('✅ HTML-файл скачано! Надішліть його клієнту 📤', 'success');
};

// Internal: build the standalone HTML string for the price list
function _buildPriceListHTML({ forPrint = false } = {}) {
    const markupKey = document.getElementById('priceListMarkup').value;
    const filter = document.getElementById('priceListFilter')?.value || 'all';
    const customTitle = (document.getElementById('priceListTitle')?.value || '').trim();
    const markup = MARKUP_PRESETS[markupKey] || 0.12;
    const contactInfo = (document.getElementById('priceContactInfo')?.value || '').trim();

    const categoryLabels = {
        'all': '🧴 ВСІ АРОМАТИ', 'Жіночий': '👩 ЖІНОЧІ', 'Чоловічий': '👨 ЧОЛОВІЧІ',
        'Унісекс': '🚻 УНІСЕКС', 'свіжий': '🌿 СВІЖІ', 'Зима': '❄️ ЗИМОВІ',
        'Літо': '☀️ ЛІТНІ', 'амбра': '🌙 АМБРОВІ', 'квітковий': '🌸 КВІТКОВІ', 'фруктовий': '🍑 ФРУКТОВІ',
    };
    const categoryTitle = customTitle || categoryLabels[filter] || '🧴 АРОМАТИ';
    const dateStr = new Date().toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' });

    const genderFilters = ['Жіночий', 'Чоловічий', 'Унісекс'];
    const seasonFilters = ['Зима', 'Літо'];

    const filtered = Object.entries(PERFUME_PRICES).filter(([name, data]) => {
        if (filter === 'all') return true;
        if (genderFilters.includes(filter)) return data.gender === filter;
        if (seasonFilters.includes(filter)) return (data.seasons || []).includes(filter);
        return (data.tags || []).map(t => t.toLowerCase()).some(t => t.includes(filter.toLowerCase()));
    }).sort(([a], [b]) => a.localeCompare(b));

    const PLACEHOLDER_SVG = `data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'><rect fill='%232d1b69' width='200' height='200'/><text x='50%25' y='55%25' dominant-baseline='middle' text-anchor='middle' font-size='52' fill='rgba(255,255,255,0.2)'>🌸</text></svg>`;

    const cardsHtml = filtered.map(([name, data]) => {
        const price = Math.round(data.basePrice * (1 + markup));
        const gIcon = data.gender === 'Жіночий' ? '👩' : data.gender === 'Чоловічий' ? '👨' : '🚻';
        const imgSrc = data.photo || PLACEHOLDER_SVG;
        const tags = (data.tags || []).slice(0, 3);
        const tagHtml = tags.map(t => `<span class="tag">${t}</span>`).join('');
        const seasonHtml = (data.seasons || []).map(s => s === 'Літо' ? '<span class="season">☀️</span>' : '<span class="season">❄️</span>').join('');
        return `
        <div class="card">
            <div class="card-img-wrap">
                <img class="card-img" src="${imgSrc}" alt="${name}" loading="lazy">
                <div class="card-gender">${gIcon}</div>
            </div>
            <div class="card-body">
                <div class="card-name">${name}${seasonHtml ? ' ' + seasonHtml : ''}</div>
                <div class="card-tags">${tagHtml}</div>
                <div class="card-price">${price} ₴<span class="card-per">/мл</span></div>
            </div>
        </div>`;
    }).join('');

    const contactSection = contactInfo
        ? `<div class="contact-bar"><i>📱</i> <span>${contactInfo}</span></div>`
        : '';

    const flaconRows = [3, 5, 10, 15, 20, 30, 50, 100]
        .filter(v => FLACON_COSTS[v])
        .map(v => `<span class="fl-item">${v} мл — <b>${FLACON_COSTS[v]} ₴</b></span>`)
        .join('');

    const flaconSection = flaconRows
        ? `<div class="flacons-section"><div class="flacons-title">🧴 Вартість флаконів</div><div class="flacons-grid">${flaconRows}</div></div>`
        : '';

    const printStyle = forPrint ? `
        @media print {
            body { background: #fff !important; color: #111 !important; }
            .card { background: #f5f3ff !important; border-color: #ddd8fe !important; }
            .card-name { color: #1f2937 !important; }
            .card-price { color: #7c3aed !important; }
            .tag { background: #ede9fe !important; color: #5b21b6 !important; }
            .header-bar, .contact-bar, .flacons-section { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
            .no-print { display: none !important; }
        }` : '';

    return `<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${categoryTitle}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',system-ui,sans-serif;background:#0b0718;color:#e2e8f0;min-height:100vh;}
  
  /* HEADER */
  .header-bar{background:linear-gradient(135deg,#1e1b4b 0%,#2e1065 50%,#1e1b4b 100%);padding:32px 24px 28px;text-align:center;border-bottom:1px solid rgba(167,139,250,0.2);}
  .header-title{font-size:clamp(1.5rem,4vw,2.4rem);font-weight:800;color:#fff;letter-spacing:-0.02em;text-shadow:0 0 40px rgba(167,139,250,0.5);}
  .header-sub{color:rgba(255,255,255,0.5);font-size:0.85rem;margin-top:8px;}
  .header-badge{display:inline-block;background:rgba(167,139,250,0.15);border:1px solid rgba(167,139,250,0.3);color:#c4b5fd;border-radius:20px;padding:4px 14px;font-size:0.75rem;margin-top:10px;}

  /* CONTACT BAR */
  .contact-bar{background:rgba(167,139,250,0.08);border:1px solid rgba(167,139,250,0.2);border-radius:12px;padding:14px 20px;margin:20px auto;max-width:900px;display:flex;align-items:center;gap:10px;font-size:0.9rem;color:#c4b5fd;}
  .contact-bar span{font-weight:600;}

  /* FLACONS */
  .flacons-section{max-width:900px;margin:0 auto 24px;padding:0 16px;}
  .flacons-title{font-size:0.8rem;font-weight:700;color:#94a3b8;text-transform:uppercase;letter-spacing:0.08em;margin-bottom:10px;}
  .flacons-grid{display:flex;flex-wrap:wrap;gap:8px;}
  .fl-item{background:rgba(255,255,255,0.05);border:1px solid rgba(255,255,255,0.1);border-radius:8px;padding:6px 12px;font-size:0.8rem;color:#cbd5e1;}
  .fl-item b{color:#e2e8f0;}

  /* GRID */
  .grid-wrap{max-width:900px;margin:0 auto;padding:0 16px 40px;}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(155px,1fr));gap:14px;}

  /* CARD */
  .card{background:#13102a;border:1px solid rgba(167,139,250,0.15);border-radius:16px;overflow:hidden;display:flex;flex-direction:column;transition:transform 0.25s,box-shadow 0.25s;}
  .card:hover{transform:translateY(-5px);box-shadow:0 12px 32px rgba(124,58,237,0.3);}
  .card-img-wrap{position:relative;width:100%;padding-top:100%;overflow:hidden;}
  .card-img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;}
  .card-gender{position:absolute;top:6px;right:6px;background:rgba(0,0,0,0.55);border-radius:50%;width:26px;height:26px;display:flex;align-items:center;justify-content:center;font-size:0.85rem;backdrop-filter:blur(4px);}
  .card-body{padding:10px 10px 14px;flex:1;display:flex;flex-direction:column;gap:6px;}
  .card-name{font-size:0.78rem;font-weight:700;color:#e2e8f0;line-height:1.3;}
  .card-tags{display:flex;flex-wrap:wrap;gap:4px;min-height:18px;}
  .tag{font-size:0.6rem;background:rgba(124,58,237,0.2);color:#c4b5fd;border-radius:20px;padding:2px 8px;border:1px solid rgba(124,58,237,0.25);}
  .season{font-size:0.7rem;}
  .card-price{margin-top:auto;font-size:1.1rem;font-weight:800;color:#a78bfa;letter-spacing:-0.01em;}
  .card-per{font-size:0.65rem;font-weight:500;color:#64748b;margin-left:2px;}

  /* CTA FOOTER */
  .cta-footer{text-align:center;padding:24px 16px 40px;color:#64748b;font-size:0.82rem;border-top:1px solid rgba(255,255,255,0.06);margin-top:16px;}
  .cta-footer strong{color:#a78bfa;display:block;font-size:1rem;margin-bottom:6px;}

  ${printStyle}
</style>
</head>
<body>

<div class="header-bar">
  <div class="header-title">✨ ${categoryTitle}</div>
  <div class="header-sub">Розливна парфумерія · Від 3 мл</div>
  <div class="header-badge">📅 ${dateStr} · ${filtered.length} позицій</div>
</div>

${contactSection}

<div class="grid-wrap">
  ${flaconSection}
  <div class="grid">${cardsHtml}</div>
</div>

<div class="cta-footer">
  <strong>💌 Для замовлення — пишіть!</strong>
  ${contactInfo ? `<span>${contactInfo}</span>` : ''}
  <div style="margin-top:8px;">Мінімальний обʼєм розливу — 3 мл &nbsp;·&nbsp; Ціна вказана за 1 мл</div>
</div>

</body>
</html>`;
}



