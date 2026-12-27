import {MgT2Item} from "../../documents/item.mjs";
import {Tools} from "../chat/tools.mjs";
import {getTraitValue, hasTrait, rollAttack, rollSpaceAttack} from "../dice-rolls.mjs";
import {getAttackerTokens, getTargetData} from "../utils/combat-utils.mjs";
import {getWeaponRangeBands} from "../utils/range-utils.mjs";
import {MGT2} from "../config.mjs";
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

// see: https://foundryvtt.wiki/en/development/api/applicationv2
export class MgT2eAttackApp extends HandlebarsApplicationMixin(ApplicationV2) {

    // this.actor : The character actually doing the firing.
    // attackOptions:
    //    vehicle: if attached to a vehicle, the vehicle actor.
    constructor(actor, weaponItem, attackOptions) {
        super();
        this.actor = actor;
        this.weaponItem = weaponItem;
        this.attackOptions = attackOptions;
        this.shotType = "single";

        if (this.attackOptions?.vehicle) {
            this.ATTACKER_TOKENS = getAttackerTokens(this.attackOptions.vehicle);
        } else {
            this.ATTACKER_TOKENS = getAttackerTokens(this.actor);
        }
        if (this.ATTACKER_TOKENS?.length === 1) {
            // Exactly one possible attacker token.
            this.ATTACKER_TOKEN = this.ATTACKER_TOKENS[0];
            this.TARGETS = getTargetData(this.ATTACKER_TOKEN);
            this.ATTACKER_TOKEN.control({ releaseOthers: true });
            this.ATTACKER_TOKENS = null;
        } else {
            ui.notifications.warn("No unique attacker token selected");
        }
    }

    static DEFAULT_OPTIONS = {
        tag: "form",
        form: {
            handler: MgT2eAttackApp.formHandler,
            submitOnChange: false,
            closeOnSubmit: false
        },
        position: {
            width: 600
        },
        actions: {
            selectTarget: MgT2eAttackApp.selectTargetAction,
            addTargets: MgT2eAttackApp.#addTargets
        },
        window: {
            title: "MGT2.AttackRoll",
            resizable: true
        }
    }

    static PARTS = {
        form: {
            template: "systems/mgt2e/templates/dialogs/attack-dialog.html"
        },
        footer: {
            template: "templates/generic/form-footer.hbs"
        }
    }

    _getSkillText() {
        const cha = this.weaponItem.system.weapon.characteristic;
        const skillFqdn = this.weaponItem.system.weapon.skill;

        if (!this.actor) {
            return Tools.getSkillLabel(MGT2.getDefaultSkills(), skillFqdn);
        }

        let text = cha + " + " + this.actor.getSkillLabel(skillFqdn, false);

        return text;
    }

    _getRawRangeDM(target) {
        const distance = target.distanceMetres ?? target.distance;
        if (distance <= this.range.short) {
            return 1;
        } else if (distance <= this.range.medium) {
            return 0;
        } else if (distance <= this.range.long) {
            return -2;
        } else if (distance <= this.range.extreme) {
            return -4;
        }
        return -99;
    }

    _getRangeDM(target) {
        if (!target) return -99;
        const distance = target.distanceMetres ?? target.distance;
        // Out of range.
        if (distance > this.range.extreme) {
            target.rangeText = game.i18n.localize("MGT2.AttackDialog.OutOfRange");
            return -99;
        }
        // If not aiming with a scope, any range beyond 100m is extreme.
        if (distance >= 100 && this.shotType !== "aimed") {
            if (!hasTrait(this.weaponItem.system.weapon.traits, "scope")) {
                target.rangeText = game.i18n.localize("MGT2.AttackDialog.NoScope");
                return -4;
            }
        }
        let bonus = 0;
        target.rangeText = "";
        if (distance < 50 && hasTrait(this.weaponItem.system.weapon.traits, "laserSight")) {
            target.rangeText = game.i18n.localize("MGT2.AttackDialog.LaserSight");
            target.laserSightDM = 1;
            bonus = 1;
        }
        if (this.shotType === "aimed") {
            target.aimDM = this.aimingBonus;
        } else {
            target.aimDM = null;
        }

        if (distance <= this.range.short) {
            target.rangeText += game.i18n.localize("MGT2.Attack.short")
            return bonus + 1;
        } else if (distance <= this.range.medium) {
            target.rangeText += game.i18n.localize("MGT2.Attack.medium")
            return bonus + 0;
        } else if (distance <= this.range.long) {
            target.rangeText += game.i18n.localize("MGT2.Attack.long")
            return bonus - 2;
        } else if (distance <= this.range.extreme) {
            target.rangeText += game.i18n.localize("MGT2.Attack.extreme")
            return bonus - 4;
        }
        target.rangeText = game.i18n.localize("MGT2.AttackDialog.OutOfRange");
        return -99;
    }

    _getLinkedDamage(weapon) {
        const dmg = weapon.system.weapon.damage;
        const quantity = parseInt(weapon.system.quantity) || 0;
        if (quantity > 1) {
            let found = dmg.match(/[0-9][0-9]*[dD]/);
            if (found) {
                let quantityBonus = parseInt(found[0]);
                return  `${dmg} + ${quantityBonus * (parseInt(weapon.system.quantity) -1)}`;
            }
        }
        return dmg;
    }

    async _prepareContext(options) {
        const characteristic = this.weaponItem.system.weapon.characteristic;
        const skill = this.weaponItem.system.weapon.skill;
        const characteristicDM = this.actor?.system.characteristics?.[characteristic]?.dm || 0;
        this.skillDM = (this.actor?.getSkillValue(skill, { cha: characteristic }) + characteristicDM) || 0;
        this.isMelee = (this.weaponItem.system.weapon.range > 0)?false:true;
        this.isAutoFire = hasTrait(this.weaponItem.system.weapon.traits, "auto");
        this.aimingBonus = 1;
        this.isOutOfAmmo = false;
        this.currentAmmo = this.weaponItem.useAmmo()?this.weaponItem.system.weapon.ammo:0;
        this.autoFire = getTraitValue(this.weaponItem.system.weapon.traits, "auto");
        this.linked = null;
        if (parseInt(this.weaponItem.system.quantity) > 1) {
            if (hasTrait(this.weaponItem.system.weapon.traits, "linked")) {
                this.linked = game.i18n.format("MGT2.Attack.FireLinked", {
                    number: parseInt(this.weaponItem.system.quantity)
                });
            }
        }

        if (this.actor) {
            this.aimingBonus = Math.max(1, this.actor.getEffectValue("aiming") || 0);
        }

        const context = {
            actor: this.actor,
            weaponItem: this.weaponItem,
            rangeUnit: "m",
            skillText: this._getSkillText(),
            skillDM: this.skillDM,
            linked: this.linked,
            linkedDamage: this._getLinkedDamage(this.weaponItem),
            buttons: [
                { type: "submit", icon: "fa-solid fa-save", label: "Attack" }
            ]
        }
        const bands = getWeaponRangeBands(this.weaponItem.system.weapon.range, this.weaponItem.system.weapon.scale);
        this.range = bands.metres;
        let displayRanges = bands.display;
        context.rangeUnit = bands.unit;
        if (this.weaponItem.system.weapon.scale === "spacecraft") {
            // Preserve the existing fighter-scale approximation.
            const range = 1000;
            this.range = {short: range / 4, medium: range, long: range * 2, extreme: range * 4};
            displayRanges = this.range;
            context.rangeUnit = "km";
        }

        context.customDM = parseInt(this.attackOptions.dm) || 0;

        context.ROLLTYPE_SELECT = {}
        context.ROLLTYPE_SELECT["standard"] = game.i18n.localize("MGT2.TravellerSheet.Normal");
        context.ROLLTYPE_SELECT["boon"] = game.i18n.localize("MGT2.TravellerSheet.Boon");
        context.ROLLTYPE_SELECT["bane"] = game.i18n.localize("MGT2.TravellerSheet.Bane");

        const formatRange = new Intl.NumberFormat(undefined, {maximumFractionDigits: 12});
        context.RANGE_SELECT = {};
        if (this.isMelee) {
            context.RANGE_SELECT["+0"] = "Melee";
        } else {
            context.RANGE_SELECT["+1"] = `${game.i18n.localize("MGT2.Attack.short")} (${formatRange.format(displayRanges.short)}${context.rangeUnit}, +1)`;
            context.RANGE_SELECT["+0"] = `${game.i18n.localize("MGT2.Attack.medium")} (${formatRange.format(displayRanges.medium)}${context.rangeUnit}, +0)`;
            context.RANGE_SELECT["-2"] = `${game.i18n.localize("MGT2.Attack.long")} (${formatRange.format(displayRanges.long)}${context.rangeUnit}, -2)`;
            context.RANGE_SELECT["-4"] = `${game.i18n.localize("MGT2.Attack.extreme")} (${formatRange.format(displayRanges.extreme)}${context.rangeUnit}, -4)`;
        }
        context.RANGE_SELECTED = "+1";
        if (this.currentTarget) {
            let r = this._getRawRangeDM(this.currentTarget);
            if (r >= 0) {
                r = "+" + r;
            }
            context.RANGE_SELECTED = r;
        }

        context.shotType = this.shotType;
        context.SHOT_SELECT = {};
        if (this.isMelee) {
            context.SHOT_SELECT["melee"] = game.i18n.format("MGT2.AttackDialog.ShotType.melee");
        } else {
            context.SHOT_SELECT["single"] = game.i18n.format("MGT2.AttackDialog.ShotType.single");
            if (this.isAutoFire) {
                // Automatic Fire
                this.fullAuto = Math.min(this.autoFire, parseInt(this.currentAmmo / 3) || 0);
                this.burstFire = Math.min(this.autoFire, this.currentAmmo);

                context.SHOT_SELECT["burst"] = game.i18n.format("MGT2.AttackDialog.ShotType.burst", {
                    shots: this.burstFire,
                    ammo: this.burstFire
                });
                context.SHOT_SELECT["full"] = game.i18n.format("MGT2.AttackDialog.ShotType.full", {
                    shots: this.fullAuto,
                    ammo: this.fullAuto * 3
                });
            }
            context.SHOT_SELECT["aimed"] = game.i18n.format("MGT2.AttackDialog.ShotType.aimed", {bonus: this.aimingBonus});
        }
        // Get possible targets
        this.TARGETS = getTargetData(this.ATTACKER_TOKEN);
        console.log(this.TARGETS);
        if (this.ATTACKER_TOKEN) {
            context.ATTACKER_TOKEN = this.ATTACKER_TOKEN;
            context.TARGETS = this.TARGETS;
            context.TARGET_SELECT = { "": game.i18n.localize("MGT2.AttackDialog.NoTargetSelected") };
            if (this.TARGETS.length > 0 && this.TARGETS[0].manual) {
                context.TARGET_SELECT = {};
            }
            for (let t of this.TARGETS) {
                let text = `${t.distance}m ${t.name}`;
                if (t.type) {
                    text += ` [${game.i18n.localize("TYPES.Actor." + t.type)}]`;
                }
                if (t.sizeDM) {
                    text += ` [Size ${t.sizeDM>0?"+":""}${t.sizeDM}]`
                }
                if (t.facing) {
                    text += ` - ${game.i18n.localize("MGT2.Vehicle.Face." + t.facing)}`;
                }
                if (this.isMelee) {
                    if ((t.distanceMetres ?? t.distance) < 6) {
                        context.TARGET_SELECT[t.token.document._id] = text;
                    }
                } else {
                    t.rangeDM = this._getRangeDM(t);
                    if (t.rangeDM) {
                        text += ` [${t.rangeDM}]`;
                    }
                    if (parseInt(t.rangeDM) > -99) {
                        context.TARGET_SELECT[t.token.document._id] = text;
                    }
                }
            }
            if (this.currentTarget) {
                // If a refresh has just been done, it's possible what we
                // previously had selected is no longer in the list.
                if (!this.TARGETS.find(e => e.token.document.id === this.currentTarget.token.document.id )) {
                    this.currentTarget = null;
                }
            }
            if (!this.currentTarget && this.TARGETS.length > 0) {
                // If player has manually selected targets, assume they want to shoot one of them.
                if (this.TARGETS[0].manual) {
                    this.currentTarget = this.TARGETS[0];
                }
            }
        }
        if (this.ATTACKER_TOKENS && this.ATTACKER_TOKENS.length > 1) {
            context.ATTACKER_TOKENS = this.ATTACKER_TOKENS;
            context.ATTACKER_SELECT = {};
            context.ATTACKER_SELECT["-"] = "-";
            for (let t of this.ATTACKER_TOKENS) {
                context.ATTACKER_SELECT[t.document.uuid] = t.name;
            }
        }
        if (this.ATTACKER_TOKEN && options?.window) {
            options.window.title = game.i18n.format("MGT2.AttackDialog.Title", { name: this.ATTACKER_TOKEN.name });
        } else if (this.actor && options?.window) {
            options.window.title = game.i18n.format("MGT2.AttackDialog.Title", { name: this.actor.name });
        }
        context.currentTarget = this.currentTarget;

        return context;
    }

    static async #addTargets() {
        this.TARGETS = getTargetData(this.ATTACKER_TOKEN)
        this.render();
    }

    /*
     *
     * @param partId
     * @param context
     * @returns {Promise<*>}
     * @private
     */
    async _preparePartContext(partId, context) {
        context.partId = `${this.id}-${partId}`;

        return context;
    }

    _onRender(context, options) {
        super._onRender(context, options);

        // When target is changed, update the range for the attack.
        const targetSelect = this.element.querySelector('select[data-action="changeTarget"]');
        if (targetSelect) {
            targetSelect.addEventListener("change", (ev) => {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                const id = ev.target.value;
                const target = this.TARGETS.filter(t => t.token.document._id === id)[0];
                this.currentTarget = target;
                this.render();
            });
        }

        const attackerSelect = this.element.querySelector('select[data-action="changeAttacker"]');
        if (attackerSelect) {
            attackerSelect.addEventListener("change", (ev) => {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                const id = ev.target.value;
                const attacker = this.ATTACKER_TOKENS.filter(t => t.document.uuid === id)[0];
                this.ATTACKER_TOKEN = attacker;
                this.ATTACKER_TOKEN.control({ releaseOthers: true });
                this.TARGETS = getTargetData(this.ATTACKER_TOKEN);
                this.render();
            });
        }

        const shotSelect = this.element.querySelector('select[data-action="changeShotType"]');
        if (shotSelect) {
            shotSelect.addEventListener("change", (ev) => {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                this.shotType = ev.target.value;
                this._getRangeDM(this.currentTarget);
                this.render();
            });
        }

    }


    // Despite being static, formHandler has access to `this`
    static async formHandler(event, form, formData) {

        let customDM = parseInt(formData.object.DM);
        if (isNaN(customDM)) {
            customDM = 0;
        }
        const rangeDM = parseInt(formData.object.range);

        this.attackOptions.autoOption = formData.object.shotType;
        this.attackOptions.rollType = formData.object.rollType;

        if (event.type === "submit") {
            this.rollAttack(customDM, rangeDM);
        }

        return null;
    }

    // Despite being static, action methods have access to `this`
    static selectTargetAction(event, target) {
        // Do nothing. We should already have a target by this point.
    }

    rollAttack(customDM, rangeDM) {
        this.attackOptions.skillDM = this.skillDM;
        this.attackOptions.dm = customDM;
        this.attackOptions.rangeDM = rangeDM;
        this.attackOptions.showBreakdown = true;
        if (this.shotType === "aimed") {
            this.attackOptions.aimDM = this.aimingBonus;
        } else if (this.shotType === "burst") {
            this.attackOptions.autoOption = "burst";
        } else if (this.shotType === "full") {
            this.attackOptions.autoOption = "full";
        }
        // Lose aiming bonus (if any) after shooting.
        if (this.actor) this.actor.setAimingEffect(0);

        // There won't always be a currentTarget. There might not even be a scene.
        if (this.currentTarget) {
            if (this.currentTarget.laserSightDM) {
                this.attackOptions.laserSightDM = this.currentTarget.laserSightDM;
            }
            if (this.currentTarget?.dodgeDM && !hasTrait(this.attackOptions.traits, "blast")) {
                this.attackOptions.dodgeDM = this.currentTarget.dodgeDM;
                // Remove dodge from the target being attacked.
                this.currentTarget.token.actor.setDodgeEffect(0);
            }

            if (this.currentTarget?.type === "vehicle") {
                this.attackOptions.facing = this.currentTarget.facing;
            }
        }
        rollAttack(this.actor, this.weaponItem, this.attackOptions);
        this.close();
    }

}

