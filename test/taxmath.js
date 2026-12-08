// taxMath.js
export function calculateTaxValues({
    incomeType = 'Munkabér',
    grossAmount = 0,
    under25 = false,
    under30mother = false,
    firstMarriage = false,
    personalDiscount = false,
    familyDiscount = false,
    dependents = 1,
    beneficiaries = 0
} = {}) {
    const gross = Math.max(0, Number(grossAmount) || 0);
    const safeDependents = Math.max(1, parseInt(dependents, 10) || 1);
    const safeBeneficiaries = Math.max(0, parseInt(beneficiaries, 10) || 0);

    // 1. Adóalap
    let taxBase = gross;
    if (incomeType === 'Megbízási díj') {
        taxBase = gross * 0.90;
    } else if (incomeType === 'Egyszerűsített foglalkoztatás') {
        taxBase = 0;
    }

    const calculatedSzja = taxBase * 0.15;

    // 2. TB járulék (18.5%)
    let tb = 0;
    if (incomeType === 'Munkabér') {
        tb = gross * 0.185;
    } else if (incomeType === 'Megbízási díj') {
        tb = taxBase * 0.185;
    }

    // 3. Kedvezmények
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
    if (familyDiscount && safeBeneficiaries > 0) {
        if (safeBeneficiaries === 1) {
            familyTaxSave = 10000;
        } else if (safeBeneficiaries === 2) {
            familyTaxSave = 20000 * safeBeneficiaries;
        } else {
            familyTaxSave = 33000 * safeBeneficiaries;
        }
    }

    const szjaDiscountUsed = Math.min(calculatedSzja, totalDiscount + familyTaxSave);
    const finalSzja = calculatedSzja - szjaDiscountUsed;

    const remainingFamilySave = Math.max(0, (totalDiscount + familyTaxSave) - calculatedSzja);
    let tbDiscountUsed = 0;
    if (familyDiscount && remainingFamilySave > 0 && tb > 0) {
        tbDiscountUsed = Math.min(tb, remainingFamilySave);
    }

    const finalTb = tb - tbDiscountUsed;
    const allDiscountsApplied = szjaDiscountUsed + tbDiscountUsed;

    // 4. Nettó és SZOCHO
    const netto = gross - finalSzja - finalTb;
    const szocho = incomeType === 'Munkabér' ? gross * 0.13 : 0;
    const totalCost = gross + szocho;

    return {
        grossAmount: gross,
        dependents: safeDependents,
        beneficiaries: safeBeneficiaries,
        taxBase,
        calculatedSzja,
        allDiscountsApplied,
        finalSzja,
        finalTb,
        netto,
        szocho,
        totalCost
    };
}