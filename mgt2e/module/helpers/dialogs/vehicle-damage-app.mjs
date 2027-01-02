import {MgT2Item} from "../../documents/item.mjs";
import {outputTradeChat, tradeBuyFreightHandler, tradeBuyGoodsHandler} from "../utils/trade-utils.mjs";
import {Tools} from "../chat/tools.mjs";
import {hasTrait, rollSpaceAttack} from "../dice-rolls.mjs";
import {MGT2} from "../config.mjs";
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api
const { renderTemplate } = foundry.applications.handlebars;

// see: https://foundryvtt.wiki/en/development/api/applicationv2
export class MgT2VehicleDamageApp extends HandlebarsApplicationMixin(ApplicationV2) {

    constructor(targetActor, damageOptions) {
        super();
        this.targetActor = targetActor;
        this.damageOptions = damageOptions;


        this.ARMOUR_SELECT = {
            "front": game.i18n.localize("MGT2.Vehicle.Face.front"),
            "rear": game.i18n.localize("MGT2.Vehicle.Face.rear"),
            "port": game.i18n.localize("MGT2.Vehicle.Face.port"),
            "starboard": game.i18n.localize("MGT2.Vehicle.Face.starboard"),
            "top": game.i18n.localize("MGT2.Vehicle.Face.top"),
            "bottom": game.i18n.localize("MGT2.Vehicle.Face.bottom")
        }
        this.armourFace = this.damageOptions.facing || "front";
        this.armourFaceValue = this.targetActor.system.vehicle.armour[this.armourFace];
    }

    static DEFAULT_OPTIONS = {
        tag: "form",
        form: {
            handler: MgT2VehicleDamageApp.formHandler,
            submitOnChange: false,
            closeOnSubmit: false,
        },
        actions: {
            selectTarget: MgT2VehicleDamageApp.selectTargetAction,
            changeFace: MgT2VehicleDamageApp.changeFaceAction
        },
        position: {
            width: 400,
            height: "auto"
        },
        window: {
            title: "MGT2.Dialog.VehicleDamage"
        }
    }

    static PARTS = {
        form: {
            template: "systems/mgt2e/templates/dialogs/vehicle-damage.html"
        },
        footer: {
            template: "templates/generic/form-footer.hbs"
        }
    }

    isCriticalHit() {
        if (this.damageOptions.effect > 5) {
            return true;
        }
        // TODO: Need to check size of vehicle.
        return false;
    }

    isLightDamage() {
        console.log(this.damageOptions);
        const traits = this.damageOptions.traits;

        if (hasTrait(traits, "blast") && !hasTrait(traits, "stun")) {
            return false;
        }
        if (hasTrait(traits, "destructive")) {
            return false;
        }
        if (this.isCriticalHit()) {
            return false;
        }

        return true;
    }

    async _prepareContext(options) {
        let totalArmourValue = this.armourFaceValue;
        if (this.isLightDamage()) {
            totalArmourValue += parseInt(this.targetActor.system.vehicle.tl);
        }
        let actualDamage = parseInt(this.damageOptions.damage);
        if (this.damageOptions.effect > 0) {
            actualDamage += this.damageOptions.effect * (hasTrait(this.damageOptions.traits, "destructive")?10:1);
        }
        if (actualDamage > totalArmourValue) {
            actualDamage -= totalArmourValue;
        } else {
            actualDamage = 0;
        }
        this.structureDamage = parseInt(actualDamage / parseInt(this.targetActor.system.hits.structure));
        let damageEffect = "None";
        if (actualDamage > 0 && actualDamage < this.targetActor.system.hits.structure) {
            damageEffect = "Minor";
        } else if (actualDamage >= this.targetActor.system.hits.structure) {
            damageEffect = "Significant";
            if (this.structureDamage > 1) {
                damageEffect += " x" + this.structureDamage;
            }
        }
        if (this.structureDamage >= 1) {
            // TODO: Vehicle criticals disabled.
            // await this.rollVehicleCritical(this.structureDamage);
        }

        const context = {
            buttons: [
                { type: "submit", icon: "fa-solid fa-save", label: "Apply Damage" }
            ],
            TARGET: this.targetActor,
            OPTIONS: this.damageOptions,
            ARMOUR_SELECT: this.ARMOUR_SELECT,
            armourFace: this.armourFace,
            armourFaceValue: this.armourFaceValue,
            totalArmourValue: totalArmourValue,
            actualDamage: actualDamage,
            damageEffect: damageEffect
        }

        return context;
    }

    /*
     *
     * @param partId
     * @param context
     * @returns {Promise<*>}
     * @private
     */
    async _preparePartContext(partId, context) {
        console.log("_preparePartContext: " + partId);
        context.partId = `${this.id}-${partId}`;



        return context;
    }

    static async #changeArmourFace(face) {
        console.log("changeArmourFace: " + face);
        this.armourFace = face;
        this.armourFaceValue = this.targetActor.system.vehicle.armour[face];

        this.render();

    }

    _onRender(context, options) {
        super._onRender(context, options);

        const armourSelect = this.element.querySelector('select[data-action="changeFace"]');
        if (armourSelect) {
            //traitSelect.removeEventListener("change", this.#addTrait.bind(this));
            armourSelect.addEventListener("change", (ev) => {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                // Manually trigger your private static method
                //MgT2eVehicleSheet.#addFeature.call(this, ev, ev.currentTarget);
                this.armourFace = ev.target.value;
                MgT2VehicleDamageApp.#changeArmourFace.call(this, ev.target.value);
            });
        }
    }

    // Despite being static, formHandler has access to `this`
    static async formHandler(event, form, formData) {
        console.log("formHandler:");

        if (event.type === "submit") {
            this.applyDamage();
        }

        return null;
    }


    // Despite being static, action methods have access to `this`
    static selectTargetAction(event, target) {
        console.log("selectTargetAction:");
        // Do nothing. We should already have a target by this point.
    }

    applyDamage() {
        if (this.structureDamage > 0) {
            this.targetActor.system.hits.damage += this.structureDamage;
            this.targetActor.update({"system.hits.damage": this.targetActor.system.hits.damage });
        }

        this.close();
    }

    async rollVehicleCritical(level) {
        const roll = await new Roll("2D6").evaluate();

        switch (roll.total) {
            case 2:
                level = await this._setVehicleCritical(this.targetActor, "speed", level);
                await this.applySpeedCritical(this.targetActor, level);
                break;
            case 3:
                level = await this._setVehicleCritical(this.targetActor, "agility", level);
                await this.applyAgilityCritical(this.targetActor, level);
                break;
            case 4:
                level = await this._setVehicleCritical(this.targetActor, "fuel", level);
                await this.applyFuelCritical(this.targetActor, level);
                break;
            case 5:
                level = await this._setVehicleCritical(this.targetActor, "power", level);
                await this.applyPowerCritical(this.targetActor, level);
                break;
            case 6:
                level = await this._setVehicleCritical(this.targetActor, "armour", level);
                await this.applyArmourCritical(this.targetActor, level);
                break;
            case 7:
                level = await this._setVehicleCritical(this.targetActor, "hull", level);
                await this.applyHullCritical(this.targetActor, level);
                break;
            case 8:
                level = await this._setVehicleCritical(this.targetActor, "weapon", level);
                await this.applyWeaponCritical(this.targetActor, level);
                break;
            case 9:
                level = await this._setVehicleCritical(this.targetActor, "cargo", level);
                await this.applyCargoCritical(this.targetActor, level);
                break;
            case 10:
                level = await this._setVehicleCritical(this.targetActor, "occupants", level);
                await this.applyOccupantsCritical(this.targetActor, level);
                break;
            case 11:
                level = await this._setVehicleCritical(this.targetActor, "equipment", level);
                await this.applyEquipmentCritical(this.targetActor, level);
                break;
            case 12:
                level = await this._setVehicleCritical(this.targetActor, "operator", level);
                await this.applyOperatorCritical(this.targetActor, level);
                break;
        }
    }

    async _setVehicleCritical(actor, critical, level) {
        if (MGT2.VEHICLE_CRITICALS[critical]) {
            const name = "critical_" + critical;
            let effect = actor.effects.find(e => e.name === name);
            if (effect) {
                let currentLevel = parseInt(effect.flags.mgt2e.severity) || 0;
                if (level <= currentLevel) {
                    level = currentLevel + 1;
                }
                await effect.update({
                    "flags.mgt2e": {
                        severity: level
                    }
                });
            } else {
                await actor.createEmbeddedDocuments("ActiveEffect", [{
                    name: name,
                    changes: null,
                    statuses: [],
                    flags: {
                        mgt2e: {
                            effect: "critical",
                            location: critical,
                            critical: critical,
                            severity: level,
                            css: "statusBad"
                        }
                    }
                }]);
            }
        }
        return level;
    }

    /**
     * Create an active effect to represent the critical.
     */
    async setCriticalEffect(actor, location, severity, value, name, changes) {
        await actor.createEmbeddedDocuments("ActiveEffect", [{
            name: name,
            changes: changes,
            statuses: [],
            flags: {
                "mgt2e": {
                    effect: "critical",
                    critical: name,
                    location: location,
                    severity: severity,
                    value: value,
                    css: "statusBad"
                }
            }
        }]);
    }

    setSpeedBandEffect(actor, severity, value) {
        let mode = CONST.ACTIVE_EFFECT_MODES.ADD;
        if (parseInt(value) === 0) {
            mode = CONST.ACTIVE_EFFECT_MODES.OVERRIDE;
        }
        const changes = [
            { key: "system.vehicle.speedBand", mode: mode, priority: 0, value: value}
        ];
        this.setCriticalEffect(actor, "speed", severity, value, "speedBand", changes);
    }

    setAgilityEffect(actor, severity, value) {
        let mode = CONST.ACTIVE_EFFECT_MODES.ADD;
        const changes = [
            { key: "system.vehicle.agility", mode: mode, priority: 0, value: value}
        ];
        this.setCriticalEffect(actor, "speed", severity, value, "agility", changes);
    }

    async applySeverityCritical(actor, level) {
        // Need to handle infinite loops before implementing this.
    }

    async applyGeneralCritical(actor, location, severity, name, level) {
        this.setCriticalEffect(actor, location, severity, name, level);
    }

    async applySpeedCritical(actor, level) {
        const data = MGT2.VEHICLE_CRITICALS["speed"];
        level = Math.max(1, Math.min(6, level));
        const results = data[level-1];

        if (results["speedBand"]) {
            const roll = await new Roll(results["speedBand"]).evaluate();
            this.setSpeedBandEffect(actor, level, 0 - roll.total);
            this.criticalToChat(actor, level, "Lose Speed", roll.total, {});
        }
        if (results["agility"]) {
            const roll = await new Roll(results["agility"]).evaluate();
            this.setAgilityEffect(actor, level, 0 - roll.total);
            this.criticalToChat(actor, level, "Lose Agility", roll.total, {});
        }
        if (results["severity"]) {
            const roll = await new Roll(results["severity"]).evaluate();
            this.applySeverityCritical(actor, roll.total);
        }
    }

    async applyAgilityCritical(actor, level) {
        const data = MGT2.VEHICLE_CRITICALS["agility"];
        level = Math.max(1, Math.min(6, level));
        const results = data[level-1];

        if (results["speedBand"]) {
            const roll = await new Roll(results["speedBand"]).evaluate();
            this.setSpeedBandEffect(actor, level, 0 - roll.total);
        }
        if (results["agility"]) {
            const roll = await new Roll(results["agility"]).evaluate();
            this.setAgilityEffect(actor, level, 0 - roll.total);
        }
        if (results["severity"]) {
            const roll = await new Roll(results["severity"]).evaluate();
            this.applySeverityCritical(actor, roll.total);
        }
        if (results["steeringDisabled"]) {
            this.setGeneralCritical(actor, "agility", level, "steering");
        }
    }

    async setFuelLeakCritical(actor, severity, value) {
        let mode = CONST.ACTIVE_EFFECT_MODES.MULTIPLY;
        const changes = [
            { key: "system.vehicle.fuelRange.max", mode: mode, priority: 0, value: value}
        ];
        this.setCriticalEffect(actor, "fuel", severity, value, "fuelLeak", changes);

    }

    async applyFuelCritical(actor, level) {
        const data = MGT2.VEHICLE_CRITICALS["fuel"];
        level = Math.max(1, Math.min(6, level));
        const results = data[level-1];

        if (actor.system.vehicle.fuelRange.value < 1) {
            // Can't be affected by fuel criticals any more.
            this.applyPowerCritical(actor, level);
            return;
        }

        if (results["leak"]) {
            const roll = await new Roll(results["leak"]).evaluate();
            const maxFuel = actor.system.vehicle.fuelRange.max;
            const loss = parseInt(maxFuel * (roll.total / 100));
            actor.update({"system.vehicle.fuelRange.value": Math.max(0, actor.system.vehicle.fuelRange.value - loss)})
            this.criticalToChat(actor, level, "Fuel Leak", loss, {});
        }
    }

    async applyPowerCritical(actor, level) {
        const data = MGT2.VEHICLE_CRITICALS["fuel"];
        level = Math.max(1, Math.min(6, level));
        const results = data[level-1];

        if (results["speedBand"]) {
            const roll = await new Roll(results["speedBand"]).evaluate();
            this.setSpeedBandEffect(actor, level, 0 - roll.total);
        }
    }

    async applyArmourCritical(actor, level) {}

    async applyHullCritical(actor, level) {}

    async applyWeaponCritical(actor, level) {}

    async applyCargoCritical(actor, level) {}

    async applyOccupantsCritical(actor, level) {}

    async applyEquipmentCritical(actor, level) {}

    async applyOperatorCritical(actor, level) {}


    async criticalToChat(actor, level, title, text, options) {
        if (!options) {
            options = {};
        }
        let shipName = actor.name;
        if (actor.token?.name) {
            shipName = actor.token.name;
        }
        let contentData = {
            shipName: shipName,
            shipActor: actor,
            severity: level,
            criticalTitle: title,
            criticalText: text,
            content: options.content,
            list: options.list,
            items: options.items,
            actors: options.actors
        }
        const html = await renderTemplate("systems/mgt2e/templates/chat/spaceship-critical.html", contentData);
        let chatData = {
            content: html
        }
        ChatMessage.create(chatData);
    }
}

