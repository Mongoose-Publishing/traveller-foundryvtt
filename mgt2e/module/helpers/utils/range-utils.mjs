// Personal ranges are stored in metres, vehicle ranges in kilometres.
export function normaliseWeaponRange(value) {
    const range = Number(value);
    return Number.isFinite(range) && range > 0 ? range : 0;
}

export function getWeaponRangeUnit(scale) {
    return scale === "vehicle" ? "km" : "m";
}

export function distanceToMetres(distance, unit = "m") {
    if (distance === null || distance === undefined || distance === "") return null;
    const value = Number(distance);
    if (!Number.isFinite(value) || value < 0) return null;
    const normalisedUnit = String(unit).trim().toLowerCase();
    if (["km", "kilometer", "kilometers", "kilometre", "kilometres"].includes(normalisedUnit)) return value * 1000;
    if (["m", "meter", "meters", "metre", "metres"].includes(normalisedUnit)) return value;
    return null;
}

export function getWeaponRangeBands(rangeValue, scale) {
    const medium = normaliseWeaponRange(rangeValue);
    const unit = getWeaponRangeUnit(scale);
    const display = {short: medium / 4, medium, long: medium * 2, extreme: medium * 4};
    return {
        unit,
        display,
        metres: Object.fromEntries(Object.entries(display).map(([band, distance]) => [band, distanceToMetres(distance, unit)]))
    };
}

export function getRangeBandDistance(rangeValue, rangeDM) {
    const range = normaliseWeaponRange(rangeValue);
    switch (rangeDM) {
        case 1: return {band: "Short", distance: range / 4};
        case 0: return {band: "Medium", distance: range};
        case -2: return {band: "Long", distance: range * 2};
        case -4: return {band: "Extreme", distance: range * 4};
        default: return {band: null, distance: range};
    }
}

export function renderWeaponRangeTable(weapon, localize = key => key) {
    const bands = getWeaponRangeBands(weapon?.range, weapon?.scale);
    const {short, medium, long, extreme} = bands.display;
    return `<table><tr><th>${localize("MGT2.Attack.short")} (+1)</th><th>${localize("MGT2.Attack.medium")}</th><th>${localize("MGT2.Attack.long")} (-2)</th><th>${localize("MGT2.Attack.extreme")} (-4)</th></tr>` +
        `<tr><td>${short}${bands.unit}</td><td>${medium}${bands.unit}</td><td>${long}${bands.unit}</td><td>${extreme}${bands.unit}</td></tr></table>`;
}
