let myChart = null;
const STORAGE_KEY = 'adokalkulator_elozmenyek_v2';

// Családi kedvezmény mezők megjelenítése
document.getElementById('familyDiscount').addEventListener('change', function() {
    document.getElementById('familyDetails').style.display = this.checked ? 'grid' : 'none';
});

// Negatív érték tiltása gépeléskor
document.getElementById('grossAmount').addEventListener('input', function() {
    if (this.value < 0) this.value = 0;
});

// Számítás gomb (számol és elmenti az előzményekbe)
document.getElementById('calcBtn').addEventListener('click', function() {
    hideLoadedBanner();
    calculateTax(true);
});

// Oldal betöltésekor előzmények betöltése
document.addEventListener('DOMContentLoaded', loadHistory);

function showLoadedBanner(dateText, typeText) {
    let banner = document.getElementById('loadedInfoBanner');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'loadedInfoBanner';
        banner.style.cssText = `
            margin-bottom: 15px;
            padding: 10px 14px;
            background: #eef6fc;
            border-left: 4px solid #3498db;
            border-radius: 6px;
            font-size: 13px;
            color: #2c3e50;
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 10px;
        `;
        const calcBtn = document.getElementById('calcBtn');
        calcBtn.parentNode.insertBefore(banner, calcBtn);
    }

    banner.innerHTML = `
        <span><strong>Visszatöltve:</strong> ${dateText} (${typeText})</span>
        <button type="button" onclick="hideLoadedBanner()" style="background:none;border:none;color:#3498db;font-weight:bold;cursor:pointer;">Bezár</button>
    `;
    banner.style.display = 'flex';
}

function hideLoadedBanner() {
    const banner = document.getElementById('loadedInfoBanner');
    if (banner) {
        banner.style.display = 'none';
    }
}

function calculateTax(shouldSave = false) {
    const incomeType = document.getElementById('incomeType').value;
    let grossAmount = parseFloat(document.getElementById('grossAmount').value) || 0;

    if (grossAmount < 0) {
        grossAmount = 0;
        document.getElementById('grossAmount').value = 0;
    }

    const under25 = document.getElementById('under25').checked;
    const under30mother = document.getElementById('under30mother').checked;
    const firstMarriage = document.getElementById('firstMarriage').checked;
    const personalDiscount = document.getElementById('personalDiscount').checked;
    const familyDiscount = document.getElementById('familyDiscount').checked;

    const dependents = Math.max(1, parseInt(document.getElementById('dependents').value) || 1);
    const beneficiaries = Math.max(0, parseInt(document.getElementById('beneficiaries').value) || 0);

    // 1. Adóalap meghatározása
    let taxBase = grossAmount;
    if (incomeType === 'Megbízási díj') {
        taxBase = grossAmount * 0.90;
    } else if (incomeType === 'Egyszerűsített foglalkoztatás') {
        taxBase = 0;
    }

    let calculatedSzja = taxBase * 0.15;

    // 2. TB járulék (18.5%)
    let tb = 0;
    if (incomeType === 'Munkabér') {
        tb = grossAmount * 0.185;
    } else if (incomeType === 'Megbízási díj') {
        tb = taxBase * 0.185;
    }

    // 3. Kedvezmények kiszámítása
    let totalDiscount = 0;

    if ((under25 || under30mother) && taxBase > 0) {
        const maxExemptBase = 656785;
        const exemptBase = Math.min(taxBase, maxExemptBase);
        totalDiscount += exemptBase * 0.15;
    }

    if (firstMarriage) {
        totalDiscount += 5000;
    }

    if (personalDiscount) {
        totalDiscount += 14500;
    }

    let familyTaxSave = 0;
    if (familyDiscount && beneficiaries > 0) {
        if (beneficiaries === 1) {
            familyTaxSave = 10000;
        } else if (beneficiaries === 2) {
            familyTaxSave = 20000 * beneficiaries;
        } else {
            familyTaxSave = 33000 * beneficiaries;
        }
    }

    let szjaDiscountUsed = Math.min(calculatedSzja, totalDiscount + familyTaxSave);
    let finalSzja = calculatedSzja - szjaDiscountUsed;

    let remainingFamilySave = Math.max(0, (totalDiscount + familyTaxSave) - calculatedSzja);
    let tbDiscountUsed = 0;
    if (familyDiscount && remainingFamilySave > 0 && tb > 0) {
        tbDiscountUsed = Math.min(tb, remainingFamilySave);
    }

    let finalTb = tb - tbDiscountUsed;
    let allDiscountsApplied = szjaDiscountUsed + tbDiscountUsed;

    // 4. Nettó bér és munkáltatói SZOCHO (13%)
    let netto = grossAmount - finalSzja - finalTb;
    let szocho = (incomeType === 'Munkabér') ? grossAmount * 0.13 : 0;
    let totalCost = grossAmount + szocho;

    // 5. Eredmények kiírása
    document.getElementById('resGross').innerText = formatFt(grossAmount);
    document.getElementById('resGrossSzja').innerText = formatFt(calculatedSzja);
    document.getElementById('resSzjaDiscount').innerText = "-" + formatFt(allDiscountsApplied);
    document.getElementById('resFinalSzja').innerText = formatFt(finalSzja);
    document.getElementById('resTb').innerText = formatFt(finalTb);
    document.getElementById('resNetto').innerText = formatFt(netto);
    document.getElementById('resSzocho').innerText = formatFt(szocho);
    document.getElementById('resTotalCost').innerText = formatFt(totalCost);

    document.getElementById('resultsContainer').style.display = 'block';
    updateChart(netto, finalSzja, finalTb);

    // 6. Mentés LocalStorage-ba (csak gombnyomásra)
    if (shouldSave) {
        saveHistoryItem({
            datum: new Date().toLocaleString('hu-HU'),
            tipus: incomeType,
            brutto: Math.round(grossAmount),
            kedvezmeny: Math.round(allDiscountsApplied),
            netto: Math.round(netto),
            options: {
                under25,
                under30mother,
                firstMarriage,
                personalDiscount,
                familyDiscount,
                dependents,
                beneficiaries
            }
        });
    }
}

// Korábbi számítás visszatöltése az űrlapba és újraszámolása
function loadCalculationFromHistory(index) {
    const list = getHistoryList();
    const item = list[index];
    if (!item) return;

    document.getElementById('incomeType').value = item.tipus;
    document.getElementById('grossAmount').value = item.brutto;

    const opts = item.options || {};
    document.getElementById('under25').checked = Boolean(opts.under25);
    document.getElementById('under30mother').checked = Boolean(opts.under30mother);
    document.getElementById('firstMarriage').checked = Boolean(opts.firstMarriage);
    document.getElementById('personalDiscount').checked = Boolean(opts.personalDiscount);

    const familyCheck = document.getElementById('familyDiscount');
    familyCheck.checked = Boolean(opts.familyDiscount);
    document.getElementById('familyDetails').style.display = familyCheck.checked ? 'grid' : 'none';

    document.getElementById('dependents').value = opts.dependents || 1;
    document.getElementById('beneficiaries').value = opts.beneficiaries || 1;

    showLoadedBanner(item.datum, item.tipus);
    calculateTax(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function getHistoryList() {
    try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    } catch {
        return [];
    }
}

function saveHistoryItem(item) {
    const list = getHistoryList();
    list.unshift(item);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list.slice(0, 50)));
    loadHistory();
}

function loadHistory() {
    const tbody = document.getElementById('historyTableBody');
    const list = getHistoryList();

    if (!list.length) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">Még nincs mentett számítás.</td></tr>';
        return;
    }

    tbody.innerHTML = '';
    list.slice(0, 10).forEach((row, idx) => {
        const discountVal = Number(row.kedvezmeny) || 0;
        const discountText = discountVal > 0 ? formatFt(discountVal) : '—';

        tbody.innerHTML += `
            <tr class="history-row" onclick="loadCalculationFromHistory(${idx})">
                <td>${row.datum}</td>
                <td>${row.tipus}</td>
                <td>${Number(row.brutto).toLocaleString('hu-HU')} Ft</td>
                <td class="text-green">${discountText}</td>
                <td><strong>${Number(row.netto).toLocaleString('hu-HU')} Ft</strong></td>
                <td><button type="button" class="btn-load" onclick="event.stopPropagation(); loadCalculationFromHistory(${idx})">Betölt</button></td>
            </tr>
        `;
    });
}

function clearHistory() {
    localStorage.removeItem(STORAGE_KEY);
    loadHistory();
    hideLoadedBanner();

    document.getElementById('resultsContainer').style.display = 'none';
    document.getElementById('resGross').innerText = '0 Ft';
    document.getElementById('resGrossSzja').innerText = '0 Ft';
    document.getElementById('resSzjaDiscount').innerText = '-0 Ft';
    document.getElementById('resFinalSzja').innerText = '0 Ft';
    document.getElementById('resTb').innerText = '0 Ft';
    document.getElementById('resNetto').innerText = '0 Ft';
    document.getElementById('resSzocho').innerText = '0 Ft';
    document.getElementById('resTotalCost').innerText = '0 Ft';

    if (myChart) {
        myChart.destroy();
        myChart = null;
    }
}

// TXT fájl letöltése
function exportToTxt() {
    const list = getHistoryList();
    if (!list.length) {
        alert("Nincs mentett előzmény az exportáláshoz!");
        return;
    }

    const lines = list.map(r => {
        const optsJson = encodeURIComponent(JSON.stringify(r.options || {}));
        return `${r.datum};${r.tipus};${r.brutto};${r.kedvezmeny};${r.netto};${optsJson}`;
    });
    const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = 'elozmenyek.txt';
    a.click();
    URL.revokeObjectURL(url);
}

// TXT fájl visszatöltése
function importFromTxt(event) {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = function(e) {
        const lines = e.target.result.split(/\r?\n/).filter(Boolean);
        const parsed = [];

        lines.forEach(line => {
            const parts = line.split(';');
            if (parts.length >= 5) {
                let parsedOpts = {};
                if (parts[5]) {
                    try {
                        parsedOpts = JSON.parse(decodeURIComponent(parts[5]));
                    } catch {
                        parsedOpts = {};
                    }
                }
                parsed.push({
                    datum: parts[0],
                    tipus: parts[1],
                    brutto: Number(parts[2]) || 0,
                    kedvezmeny: Number(parts[3]) || 0,
                    netto: Number(parts[4]) || 0,
                    options: parsedOpts
                });
            }
        });

        localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
        loadHistory();
        event.target.value = '';
    };
    reader.readAsText(file, 'utf-8');
}

function formatFt(amount) {
    return Math.round(amount).toLocaleString('hu-HU') + " Ft";
}

function updateChart(netto, szja, tb) {
    const ctx = document.getElementById('taxChart').getContext('2d');
    if (myChart) myChart.destroy();

    myChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Nettó bér', 'SZJA', 'TB járulék'],
            datasets: [{
                data: [netto, szja, tb],
                backgroundColor: ['#2ecc71', '#e74c3c', '#e67e22']
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { position: 'bottom' } }
        }
    });
}