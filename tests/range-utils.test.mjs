import assert from "node:assert/strict";
import test from "node:test";
import {normaliseWeaponRange, getWeaponRangeBands, distanceToMetres, getRangeBandDistance, renderWeaponRangeTable} from "../mgt2e/module/helpers/utils/range-utils.mjs";
test("normalise finite positive decimal range, rejecting blank/invalid ranges", () => {
    assert.equal(normaliseWeaponRange("2.5"), 2.5);
    for (const invalid of ["", -1, "bad", Infinity, NaN, null, undefined]) assert.equal(normaliseWeaponRange(invalid), 0);
});
test("vehicle display and comparison units agree", () => {
    assert.deepEqual(getWeaponRangeBands(2.5, "vehicle"), {
        unit: "km", display: {short: .625, medium: 2.5, long: 5, extreme: 10},
        metres: {short: 625, medium: 2500, long: 5000, extreme: 10000}
    });
});
test("personal display stays in metres", () => {
    assert.deepEqual(getWeaponRangeBands(25, "traveller").metres, {short: 6.25, medium: 25, long: 50, extreme: 100});
});
test("scene aliases and unknown units", () => {
    for (const unit of ["km", "kilometre", "kilometers", " KM "]) assert.equal(distanceToMetres(2.5, unit), 2500);
    for (const unit of ["m", "metres", "meter"]) assert.equal(distanceToMetres(2.5, unit), 2.5);
    for (const unit of ["", "ft"]) assert.equal(distanceToMetres(2.5, unit), null);
    assert.equal(distanceToMetres(-1, "m"), null);
});
test("chat and vehicle mount table keep fractional band labels", () => {
    assert.deepEqual(getRangeBandDistance(2.5, 1), {band: "Short", distance: .625});
    assert.deepEqual(getRangeBandDistance(2.5, -2), {band: "Long", distance: 5});
    assert.match(renderWeaponRangeTable({range: 2.5, scale: "vehicle"}), /<td>0\.625km<\/td><td>2\.5km<\/td><td>5km<\/td><td>10km<\/td>/);
});
