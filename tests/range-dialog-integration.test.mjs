import assert from "node:assert/strict";
import test from "node:test";

class ApplicationStub {
    constructor() { this.options = {}; }
    static get defaultOptions() { return {}; }
}
globalThis.Application = ApplicationStub;
globalThis.Actor = class {};
globalThis.Item = class {};
globalThis.window = globalThis;
globalThis.CONST = {ACTIVE_EFFECT_MODES: {ADD: 2}};
globalThis.CONFIG = {MGT2: {WEAPONS: {traits: {}}, SPACE_MOUNTS: {}}};
const messages = [];
globalThis.Roll = class {
    constructor(formula) { this.formula = formula; this.total = 8; this.dice = [{total: 8, results: [{result: 4}, {result: 4}]}]; }
    async evaluate() { return this; }
    toMessage(message) { messages.push(message); }
};
globalThis.ChatMessage = {getSpeaker: () => ({}), create: message => messages.push(message)};
globalThis.foundry = {applications: {
    api: {ApplicationV2: ApplicationStub, HandlebarsApplicationMixin: Base => class extends Base {}},
    handlebars: {renderTemplate: async () => ""},
    ux: {TextEditor: {enrichHTML: async value => value}}
}};
globalThis.game = {
    i18n: {localize: key => key, format: key => key},
    settings: {get: () => false}, user: {id: "test"}, users: {current: {targets: new Set()}}
};
const warnings = [];
globalThis.ui = {notifications: {warn: message => warnings.push(message)}};
globalThis.canvas = {scene: {}, tokens: {controlled: [], placeables: []}, grid: {size: 100, distance: 1, units: "m"}};

const {MgT2eAttackApp} = await import("../mgt2e/module/helpers/dialogs/MgT2eAttackApp.mjs");
const {MgT2AttackDialog} = await import("../mgt2e/module/helpers/attack-dialog.mjs");
const {getTargetData} = await import("../mgt2e/module/helpers/utils/combat-utils.mjs");
const {rollAttack} = await import("../mgt2e/module/helpers/dice-rolls.mjs");

function actor() {
    return {
        name: "Test Traveller", id: "actor", type: "traveller", thumbnail: "test.svg",
        system: {
            skills: {
                guncombat: {id: "guncombat", label: "Gun Combat", trained: true, value: 0,
                    specialities: {slug: {id: "slug", label: "Slug", trained: true, value: 0}}},
                jackofalltrades: {trained: false, value: 0}
            },
            characteristics: {DEX: {dm: 0}},
            modifiers: {guncombat: {dm: 0}, melee: {dm: 0}, encumbrance: {dm: 0}, physical: {dm: 0}}
        },
        items: [], getEffect: () => null, getEffectValue: () => 2, getSkillValue: () => 0,
        getSkillLabel: () => "Gunner", getRollData: () => ({}), update() {}
    };
}
function weapon(range, scale = "traveller", traits = "") {
    return {
        name: "Test ranged item", img: "test.svg",
        system: {tl: 7, quantity: 1, weapon: {
            characteristic: "DEX", skill: "guncombat.slug", traits, damage: "1D6",
            damageType: "standard", range, scale, attackBonus: 0, damageBonus: null, magazine: 1, ammo: 1
        }},
        useAmmo: () => false, hasTrait: () => false
    };
}
function token(id, x, y = 0) {
    return {
        id, name: id, center: {x, y},
        document: {_id: id, id, rotation: 0, actor: {system: {size: 0}}},
        actor: {type: "traveller", system: {size: 0, modifiers: {}}, effects: []}
    };
}
function configureScene(units, distance, targets, attacker = token("attacker", 0)) {
    canvas.scene = {};
    canvas.grid = {size: 100, distance, units};
    canvas.tokens.controlled = [];
    canvas.tokens.placeables = [];
    game.users.current.targets = new Set(targets);
    return attacker;
}
function makeDialog(range, scale, traits = "", shotType = "single") {
    const app = Object.create(MgT2eAttackApp.prototype);
    app.actor = actor();
    app.weaponItem = weapon(range, scale, traits);
    app.attackOptions = {dm: 0};
    app.shotType = shotType;
    return app;
}

test("V2 vehicle range retains fractional kilometres and displays the same bands as metres used for comparison", async () => {
    const app = makeDialog("2.5", "vehicle", "scope");
    app.ATTACKER_TOKEN = configureScene("km", 1, [token("short", 62.5)]);
    const context = await app._prepareContext({window: {}});
    assert.deepEqual(app.range, {short: 625, medium: 2500, long: 5000, extreme: 10000});
    assert.equal(context.rangeUnit, "km");
    assert.match(context.RANGE_SELECT["+1"], /0[.,]625km/);
    assert.equal(app.aimingBonus, 2);
    assert.ok(context.SHOT_SELECT.aimed);
});

test("V2 exact and just-beyond vehicle boundaries use unrounded target distance", async () => {
    const distances = [[625, 1], [625.1, 0], [2500, 0], [2500.1, -2], [5000, -2], [5000.1, -4], [10000, -4], [10000.1, -99]];
    const app = makeDialog(2.5, "vehicle", "scope", "aimed");
    app.ATTACKER_TOKEN = configureScene("km", 1, distances.map(([d], i) => token(String(i), d / 10)));
    await app._prepareContext({window: {}});
    for (const [i, [distance, expected]] of distances.entries()) {
        const target = getTargetData(app.ATTACKER_TOKEN).find(t => t.token.id === String(i));
        assert.ok(Math.abs(target.distanceMetres - distance) < 1e-8);
        assert.equal(app._getRawRangeDM(target), expected, String(distance));
        assert.equal(app._getRangeDM(target), expected, String(distance));
    }
});

test("metre scene distance preserves fractional pixel coordinates and does not round range comparisons", () => {
    const attacker = configureScene("m", 1, [token("t", 650.05)], token("attacker", 25.05));
    const [target] = getTargetData(attacker);
    assert.equal(target.distance, 6.3);
    assert.ok(Math.abs(target.distanceMetres - 6.25) < 1e-8);
});

test("spelled kilometre units are recognised and unsupported scene units warn rather than computing bogus targets", () => {
    let attacker = configureScene("kilometres", 1, [token("t", 100)]);
    assert.equal(getTargetData(attacker)[0].distanceMetres, 1000);
    warnings.length = 0;
    attacker = configureScene("ft", 1, [token("t", 100)]);
    assert.deepEqual(getTargetData(attacker), []);
    assert.match(warnings.at(-1), /unsupported scene distance unit/);
});

test("V2 preserves current upstream scope and aiming behavior, laser-sight bonus and spacecraft approximation", async () => {
    const app = makeDialog(100, "traveller", "laserSight", "single");
    app.ATTACKER_TOKEN = configureScene("m", 1, [token("t", 4900)]);
    await app._prepareContext({window: {}});
    const t = {distance: 49, distanceMetres: 49};
    assert.equal(app._getRangeDM(t), 1);
    assert.equal(t.laserSightDM, 1);
    assert.equal(app._getRangeDM({distance: 101, distanceMetres: 101}), -4);
    app.shotType = "aimed";
    assert.equal(app._getRangeDM({distance: 101, distanceMetres: 101}), -2);
    const spacecraft = makeDialog(1, "spacecraft");
    spacecraft.ATTACKER_TOKEN = configureScene("m", 1, []);
    await spacecraft._prepareContext({window: {}});
    assert.deepEqual(spacecraft.range, {short: 250, medium: 1000, long: 2000, extreme: 4000});
});

test("legacy dialog labels preserve fractional personal and vehicle ranges", () => {
    configureScene("m", 1, []);
    const personal = new MgT2AttackDialog(actor(), weapon(25));
    assert.equal(personal.shortRange, 6.25);
    assert.match(personal.RANGES["+1"], /6\.25m/);
    const vehicle = new MgT2AttackDialog(actor(), weapon(2.5, "vehicle"));
    assert.equal(vehicle.shortRange, .625);
    assert.equal(vehicle.extremeRange, 10);
    assert.match(vehicle.RANGES["+1"], /0\.625km/);
});

test("legacy manual target distance is displayed in metres even on a kilometre scene", async () => {
    const attacker = configureScene("km", .5, [token("t", 250)]);
    canvas.tokens.controlled = [attacker];
    const dialog = new MgT2AttackDialog(actor(), weapon(2.5, "vehicle"));
    await dialog.calculateTargets();
    assert.equal(dialog.TARGETS[0].distance, 1250);
});

test("attack chat range uses fractional weapon bands and correct units", async () => {
    messages.length = 0;
    await rollAttack(actor(), weapon(2.5, "vehicle"), {rollType: "standard", autoOption: "single", skillDM: 0, dm: 0, rangeDM: 1});
    assert.ok(messages.some(message => (message.content ?? message.flavor ?? "").includes("@ 0.625km")));
});

test("attack chat without a selected band displays the same fractional table", async () => {
    messages.length = 0;
    await rollAttack(actor(), weapon(2.5, "vehicle"), {rollType: "standard", autoOption: "single", skillDM: 0, dm: 0});
    assert.ok(messages.some(message => (message.content ?? message.flavor ?? "").includes("<td>0.625km</td><td>2.5km</td><td>5km</td><td>10km</td>")));
});
