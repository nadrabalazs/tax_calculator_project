// taxMath.test.js
import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTaxValues } from './taxMath.js';

test('500 000 Ft bruttó munkabér kedvezmények nélkül', () => {
    // 1. Előkészítés + 2. Futtatás
    const result = calculateTaxValues({
        incomeType: 'Munkabér',
        grossAmount: 500000
    });

    // 3. Ellenőrzés
    assert.equal(result.finalSzja, 75000);
    assert.equal(result.finalTb, 92500);
    assert.equal(result.netto, 332500);
    assert.equal(result.szocho, 65000);
    assert.equal(result.totalCost, 565000);
});

test('negatív bruttó bér nem mehet 0 alá', () => {
    const result = calculateTaxValues({
        incomeType: 'Munkabér',
        grossAmount: -50000
    });

    assert.equal(result.grossAmount, 0);
    assert.equal(result.netto, 0);
});

test('megbízási díjnál 90% az adóalap és nincs SZOCHO', () => {
    const result = calculateTaxValues({
        incomeType: 'Megbízási díj',
        grossAmount: 200000
    });

    assert.equal(result.taxBase, 180000);
    assert.equal(result.finalSzja, 27000);
    assert.equal(result.finalTb, 33300);
    assert.equal(result.netto, 139700);
    assert.equal(result.szocho, 0);
});