import {MgT2Item} from "../../documents/item.mjs";
import {Tools} from "../chat/tools.mjs";
import {MGT2} from "../config.mjs";
import {rollSkill, skillLabel} from "../dice-rolls.mjs";
import {MgT2AddSkillDialog} from "../add-skill-dialog.mjs";
const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api

// see: https://foundryvtt.wiki/en/development/api/applicationv2
export class MgT2eSkillApp extends HandlebarsApplicationMixin(ApplicationV2) {

    // this.actor : The character actually doing the firing.
    // attackOptions:
    //    vehicle: if attached to a vehicle, the vehicle actor.
    constructor(actor, skillFqn, skillOptions) {
        super();
        this.actor = actor;
        this.skillFqn = skillFqn;
        this.skillOptions = skillOptions || {};

        if (this.skillOptions.difficulty ||
            !(game.settings.settings.has("mgt2e-core.showDefinedTasks") && game.settings.get("mgt2e-core", "showDefinedTasks"))) {
            // Only show predefined tasks if this is a roll direct from actor sheet.
            this.hidePredefined = true;
        }

        if (skillFqn === "undefined") {
            this.skillFqn = null;
        }
        this.skillId = null;
        this.specId = null;
        this.chaOnly = false;

        this.CHA_OPTIONS = [];
        this._setChaOptions(this.skillOptions.cha);

        if (this.skillFqn) {
            this.skillId = this.skillFqn;
            if (this.skillFqn.indexOf(".")) {
                this.skillId = this.skillFqn.split(".")[0];
                this.specId = this.skillFqn.split(".")[1];

                if (actor) {
                    this.skillData = actor.system.skills[this.skillId];
                    if (this.specId === "") {
                        this.specId = null;
                    } else if (this.specId && this.skillData.specialities) {
                        this.specData = this.skillData.specialities[this.specId];
                    }
                } else {
                    this.skillData = MGT2.getDefaultSkills()[this.skillId];
                    if (this.specId) {
                        this.specData = this.skillData.specialities[this.specId];
                    }
                }
            } else {
                this.skillData = actor.system.skills[this.skillId];
                this.specData = null;
            }
        } else {
            this.chaOnly = true;
        }

        const data = actor?actor.system:null;

        let untrainedValue = -3;
        if (data?.skills["jackofalltrades"]?.trained) {
            untrainedValue = parseInt(data.skills["jackofalltrades"].value) - 3;
            if (isNaN(untrainedValue)) {
                untrainedValue = -3;
            }
        }
        this.value = untrainedValue;
        this.expert = skillOptions.expert?skillOptions.expert:0;
        this.augment = 0;
        this.augdm = 0;
        this.penalty = 0;

        this.defaultDm = skillOptions.dm?skillOptions.dm:0;
        this.boonBane = skillOptions.rollType?skillOptions.rollType:"normal";
        this.target = skillOptions.difficulty?skillOptions.difficulty:8;
        this.description = skillOptions.description;
        this.mode = skillOptions.rollMode?skillOptions.rollMode:game.settings.get("core", "rollMode");

        this.toolkitId = 0;
        this.expertId = 0;

        if (skillOptions.agent) {
            // This is a direct skill roll without a character.
            this.actor = null;
            this.data = null;
            this.cha = null;
            this.value = skillOptions.level;

            this.skillText = skillLabel(this.skillData, this.skillId);
            if (this.specId) {
                this.skillText += " (" + skillLabel(this.specData, this.specId) + ")";
            }
            return;
        }
        this.skillText = actor.getSkillLabel(skillFqn, false);

        if (this.skillData) {
            if (!this.cha) {
                this.cha = this.skillData.default;
            }
            if (this.skillData.expert) {
                this.expert = parseInt(this.skillData.expert);
            }
            if (this.skillData.augdm && parseInt(this.skillData.augdm) > 0) {
                this.augdm = parseInt(this.skillData.augdm);
            }
            if (this.skillData.boon === "boon") {
                this.boonBane = "boon";
            } else if (this.skillData.boon === "bane") {
                this.boonBane = "bane";
            }
            if (this.skillData.trained) {
                if (this.skillData.individual && this.specData) {
                    // Treat as untrained so far.
                } else {
                    this.value = this.skillData.value;
                }

                if (this.skillData.augment && parseInt(this.skillData.augment) > 0) {
                    this.skillData.augment = parseInt(this.skillData.augment);
                }
                if (this.specData) {
                    if (!this.skillData.individual || this.specData.trained) {
                        this.value = this.specData.value;
                    }
                    if (this.specData.default && !this.cha) {
                        this.cha = this.specData.default;
                    }
                    if (this.specData.expert) {
                        this.expert = parseInt(this.specData.expert);
                    }
                }
            } else {
                this.value = untrainedValue;
                if (this.specData && this.specData.expert) {
                    this.expert = parseInt(this.specData.expert);
                }
            }
        } else if (this.cha) {
            this.characteristic = actor.system.characteristics[this.cha];
            this.value = this.characteristic.dm;
        }
        // Apply characteristic boon/bane from augmentation effects
        if (this.cha && actor.system.characteristics?.[this.cha]?.boon) {
            this.boonBane = actor.system.characteristics[this.cha].boon;
        }
        this.skillText = actor.getSkillLabel(skillFqn, false);
        this.penalty = actor.system.physicalDM;
    }

    static DEFAULT_OPTIONS = {
        tag: "form",
        form: {
            handler: MgT2eSkillApp.formHandler,
            submitOnChange: false,
            closeOnSubmit: false
        },
        position: {
            width: 550
        },
        actions: {
            editSkill: MgT2eSkillApp.#editSkill
        },
        window: {
            title: "MGT2.SkillRoll",
            resizable: true
        },
        classes: [ "skill-dialog" ]
    }

    static PARTS = {
        form: {
            template: "systems/mgt2e/templates/dialogs/skill-dialog.html"
        },
        footer: {
            template: "templates/generic/form-footer.hbs"
        }
    }

    _findItems() {
        const optional = {
            expertSystems: [],
            skillActions: [],
            bonuses: []
        };
        let index = 0;
        if (!this.skillFqn || !this.actor) {
            // Only works with skills for now.
            return optional;
        }
        const effectFqn = "system.skills." + this.skillFqn.replaceAll(/\./g, ".specialities.");
        const baseFqn = this.skillFqn.replaceAll(/\..*/g, "");
        for (const item of this.actor.items) {
            if (["equipped", "body", "carried"].includes(item.system.status) && item.system.computer?.software) {
                for (const id of item.system.computer.software) {
                    const sw = this.actor.items.get(id);
                    if (sw.system.software?.skill === this.skillFqn) {
                        optional.expertSystems.push(sw);
                    }
                }
            }
            if (["equipped", "BODY", "carried"].includes(item.system.status) && item.system.skillActions) {
                for (const id in item.system.skillActions) {
                    const action = item.system.skillActions[id];
                    if (action?.skill === this.skillFqn || action?.skill === baseFqn) {
                        optional.skillActions.push({
                           item: item,
                           action: action
                        });
                    }
                }
            }
            if (["equipped", "BODY"].includes(item.system.status) && item.system.optionalAugment) {
                if (item.effects) {
                    for (const e of item.effects) {
                        for (const c of e.changes) {
                            if (c.key.startsWith(effectFqn)) {
                                if (c.key.endsWith(".augdm") || c.key.endsWith("augment")) {
                                    optional.bonuses.push({id: index++, name: item.name, value: c.value})
                                }
                            }
                        }
                    }
                }
            }
        }
        return optional;
    }

    async _prepareContext(options) {
        // Work out dialog title.
        if (options?.window?.title) {
            options.window.title = this.skillText;
            if (this.actor) {
                options.window.title = `${this.actor.name} (${this.skillText})`;
            }
        }

        this.ITEMS = this._findItems();

        const context = {
            actor: this.actor,
            skill: this.skillData,
            spec: this.specData,
            value: this.value,
            skillText: this.skillText,
            showCha: (this.actor && this.skillData && this.actor.type !== "creature"),
            chaOnly: this.chaOnly,
            characteristic: this.cha,
            defaultDM: this.defaultDm,
            target: this.target,
            boonBane: this.boonBane,
            description: this.skillOptions.description,
            expert: this.expert,
            expertId: this.expertId,
            toolkitId: this.toolkitId,
            cost: this.skillOptions.cost?this.skillOptions.cost:null,
            rollEffects: this._collectRollEffects(),
            buttons: [
                { type: "submit", icon: "fa-solid fa-dice", label: "Roll skill" }
            ]
        }
        // Pre-defined tasks
        if (!this.hidePredefined && this.skillFqn && MGT2.MGT2E_CORE?.skillTasks && (MGT2.MGT2E_CORE.skillTasks[this.skillFqn] || MGT2.MGT2E_CORE.skillTasks[this.skillId])) {
            this.PREDEFINED_TASKS = [];
            context.PREDEFINED_SELECT = {};
            let i = 0;
            context.PREDEFINED_SELECT[i++] = "-";
            if (this.skillFqn.indexOf(".") > -1) {
                if (MGT2.MGT2E_CORE.skillTasks[this.skillId]) {
                    for (let j = 0; j < MGT2.MGT2E_CORE.skillTasks[this.skillId].length; j++) {
                        context.PREDEFINED_SELECT[i++] = MGT2.MGT2E_CORE.skillTasks[this.skillId][j].text;
                        this.PREDEFINED_TASKS.push(MGT2.MGT2E_CORE.skillTasks[this.skillId][j]);
                    }
                }
            }
            if (MGT2.MGT2E_CORE.skillTasks[this.skillFqn]) {
                for (let j = 0; j < MGT2.MGT2E_CORE.skillTasks[this.skillFqn].length; j++) {
                    context.PREDEFINED_SELECT[i++] = MGT2.MGT2E_CORE.skillTasks[this.skillFqn][j].text;
                    this.PREDEFINED_TASKS.push(MGT2.MGT2E_CORE.skillTasks[this.skillFqn][j]);
                }
            }
        }

        // Optional item effects
        context.OPTIONAL_BONUSES = [];
        for (const b of this.ITEMS.bonuses) {
            context.OPTIONAL_BONUSES.push(b);
        }

        if (this.ITEMS.skillActions?.length > 0) {
            context.TOOLKIT_SELECT = {};
            let i = 0;
            context.TOOLKIT_SELECT[i++] = "-";
            for (const t in this.ITEMS.skillActions) {
                const action = this.ITEMS.skillActions[parseInt(t)];
                context.TOOLKIT_SELECT[parseInt(t)+1] = `${action.item.name} (${action.action.name})`;
                if (action.action.dm) {
                    const dm = parseInt(action.action.dm) || 0;
                    context.TOOLKIT_SELECT[parseInt(t)+1] += ` [${(dm>=0)?("+"+dm):dm}]`;
                }
                if (action.action.text) {
                    context.TOOLKIT_SELECT[parseInt(t)+1] += ` - ${action.action.text}`;
                }
            }
        }

        if (this.ITEMS.expertSystems?.length > 0) {
            context.SOFTWARE_SELECT = {};
            context.SOFTWARE_SELECT[0] = "-";
            for (const s in this.ITEMS.expertSystems) {
                const software = this.ITEMS.expertSystems[parseInt(s)];
                context.SOFTWARE_SELECT[parseInt(s)+1] = `${software.name}`;
            }
        }

        context.CHA_SELECT = {};
        context.CHA_SELECT["-"] = "-";
        if (this.CHA_OPTIONS) {
            for (let c of this.CHA_OPTIONS) {
                context.CHA_SELECT[c] = c;
            }
        }

        context.BOON_SELECT = {};
        context.BOON_SELECT["normal"] = game.i18n.localize("MGT2.TravellerSheet.Normal");
        context.BOON_SELECT["boon"] = game.i18n.localize("MGT2.TravellerSheet.Boon");
        context.BOON_SELECT["bane"] = game.i18n.localize("MGT2.TravellerSheet.Bane");

        context.MODE_SELECT = {};
        context.MODE_SELECT["publicroll"] = game.i18n.localize("MGT2.Dialog.Public");
        context.MODE_SELECT["gmroll"] = game.i18n.localize("MGT2.Dialog.Private");
        context.MODE_SELECT["blindroll"] = game.i18n.localize("MGT2.Dialog.Blind");
        context.MODE_SELECT["selfroll"] = game.i18n.localize("MGT2.Dialog.Self");

        context.TARGET_SELECT = {};
        for (let t=2; t <= 16; t += 2) {
            context.TARGET_SELECT[t] = game.i18n.localize("MGT2.TaskDifficulty." + t) + ` (${t}+)`;
        }
        if (!context.TARGET_SELECT[this.target]) {
            context.TARGET_SELECT[this.target] = this.target;
        }

        context.TIME_SELECT = {};
        if (parseInt(this.skillOptions.time) > 0) {
            this.time = parseInt(this.skillOptions.time) || 0;
        } else if (this.skillOptions.time) {
            this.time = 0;
            for (let i = 1; i <= 10; i++) {
                if (MGT2.TIMEFRAMES[i].increment === this.skillOptions.time) {
                    this.time = i;
                    break;
                }
            }
        }
        context.TIME_SELECT[""] = "-";
        context.TIME_SELECT["faster"] = game.i18n.localize("MGT2.Base.Faster");
        context.TIME_SELECT["slower"] = game.i18n.localize("MGT2.Base.Slower");
        if (this.time > 0 && this.time <= 9) {
            context.TIME_SELECT[""] = game.i18n.localize("MGT2.Time." + MGT2.TIMEFRAMES[this.time].increment);
            if (this.time > 1) {
                context.TIME_SELECT["faster"] += " " + game.i18n.localize("MGT2.Time." + MGT2.TIMEFRAMES[this.time - 1].increment);
            }
            if (this.time < 9) {
                context.TIME_SELECT["slower"] += " " + game.i18n.localize("MGT2.Time." + MGT2.TIMEFRAMES[this.time + 1].increment);
            }
        } else {
        }
        console.log("CONTEXT", context);

        return context;
    }

    static async #editSkill() {
        new MgT2AddSkillDialog(this.actor, this.skillId, this.specId).render(true);
        this.close();

        this.render();
    }

    /*
     * @param partId
     * @param context
     * @returns {Promise<*>}
     * @private
     */
    async _preparePartContext(partId, context) {
        context.partId = `${this.id}-${partId}`;

        return context;
    }

    _setChaOptions(list) {
        this.CHA_OPTIONS = [];
        if (list && list.length > 0) {
            this.cha = null;
            for (let c of list.split(",")) {
                if (!this.cha) this.cha = c;
                this.CHA_OPTIONS.push(c);
            }
        } else {
            if (this.actor?.system) {
                for (let c in this.actor.system.characteristics) {
                    if (this.actor.system.characteristics[c].show) {
                        this.CHA_OPTIONS.push(c);
                    }
                }
            }
        }
    }

    _onRender(context, options) {
        super._onRender(context, options);

        const predefinedSelect = this.element.querySelector('select[data-action="predefinedTask"]');
        if (predefinedSelect) {
            predefinedSelect.addEventListener("change", (ev) => {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                const id = parseInt(ev.target.value) || 0;
                if (id > 0) {
                    const data = this.PREDEFINED_TASKS[id-1];
                    if (data) {
                        this.target = data.target?data.target:8;
                        this._setChaOptions(data.cha);
                        this.skillOptions.description = data.text;
                        this.skillOptions.time = data.time;
                        if (data.dm !== undefined) {
                            this.defaultDm = data.dm;
                        }
                        if (data.cost !== undefined) {
                            this.skillOptions.cost = data.cost;
                        }
                    }
                }
                this.render(true);
            });
        }
        const actionSelect = this.element.querySelector('select[data-action="actionTask"]');
        if (actionSelect) {
            actionSelect.addEventListener("change", (ev) => {
               ev.preventDefault();
               ev.stopImmediatePropagation();
               const id = parseInt(ev.target.value) || 0;
               if (id > 0) {
                   const data = this.ITEMS.skillActions[id-1];
                   this.defaultDm = data.action.dm;
                   if (!this.skillOptions.description) {
                       this.skillOptions.description = data.action.text;
                   }
                   if (!this.skillOptions.time) {
                       this.skillOptions.time = data.action.time;
                   }
               }
               this.toolkitId = id;
               this.render(true);
            });
        }
        const expertSelect = this.element.querySelector('select[data-action="expertBonus"]');
        if (expertSelect) {
            expertSelect.addEventListener("change", (ev) => {
                ev.preventDefault();
                ev.stopImmediatePropagation();
                const id = parseInt(ev.target.value) || 0;
                if (id > 0) {
                    const item = this.ITEMS.expertSystems[id-1];
                    const level = parseInt(item.system.software?.skillLevel)||0;
                    this.expert = level;
                } else {
                    this.expert = 0;
                }
                this.expertId = id;
                this.render(true);
            });
        }
    }


    // Despite being static, formHandler has access to `this`
    static async formHandler(event, form, formData){
        let dm = parseInt(formData.object.dm);
        const cha = formData.object.characteristic || null;
        const remember = formData.object.remember || false;

        const rollType = formData.object.rolltype;
        const rollMode = formData.object.rollmode;
        const difficulty = parseInt(formData.object.difficulty) || 8;

        let time = this.time;

        if (formData.object.cost !== undefined) {
            this.skillOptions.cost = parseInt(formData.object.cost) || 0;
        }
        if (formData.object.time === "faster") {
            dm -= 2;
            time = Math.max(0, time - 1);
        } else if (formData.object.time === "slower") {
            dm += 2;
            if (time > 0) time = Math.min(10, time + 1);
        }

        for (const b of this.ITEMS.bonuses) {
            if (formData.object["bonus_" + b.id]) {
                dm += parseInt(b.value);
            }
        }

        if (this.actor) {
            if (remember && this.skillId && this.actor.system.skills[this.skillId]) {
                if (this.spec && this.actor.system.skills[this.skillId].specialities[this.specId]) {
                    this.actor.system.skills[this.skillId].specialities[this.specId].default = cha;
                } else {
                    this.actor.system.skills[this.skillId].default = cha;
                }
                this.actor.update({"system.skills": this.actor.system.skills});
            } else if (this.skillId) {
                this.cha = this.actor.system.skills[this.skillId].default;
            }
        }
        let options = {
            "cha": cha,
            "dm": parseInt(dm),
            "rollType": rollType,
            "difficulty": difficulty,
            "description": this.skillOptions.description,
            "success": this.skillOptions.success,
            "failure": this.skillOptions.failure,
            "cost": this.skillOptions.cost,
            "time": time,
            "rollMode": rollMode
        };
        if (this.skillOptions.agent) {
            options.agent = this.skillOptions.agent;
            options.level = this.skillOptions.level;
        }
        if (this.expert) {
            options.expert = this.expert;
        } else if (this.skillOptions.expert) {
            options.expert = this.skillOptions.expert;
        }
        await rollSkill(this.actor, this.skillFqn, options);
        this.close();

        return null;
    }

    /**
     * Collect active effects that are relevant to the current roll, for display in the dialog.
     * Returns an array of { name, typeLabel, summary } objects.
     */
    _collectRollEffects() {
        if (!this.actor) return [];
        const effects = [];
        const cha = this.cha;
        const skillPath = this.skillId ? `system.skills.${this.skillId}` : null;
        const specPath = (this.skillId && this.specId)
            ? `system.skills.${this.skillId}.specialities.${this.specId}`
            : null;

        for (const effect of this.actor.allApplicableEffects()) {
            if (effect.disabled) continue;
            const augmentType = effect.flags?.mgt2e?.augmentType ?? null;
            const typeLabel = augmentType
                ? game.i18n.localize("MGT2.Effects.Type." + augmentType)
                : effect.name;

            const relevantChanges = [];

            for (const change of effect.changes) {
                const key = change.key;
                // Characteristic-based effects for the current cha
                if (cha) {
                    if (key === `system.characteristics.${cha}.augdm`) {
                        const val = Number(change.value);
                        relevantChanges.push({
                            label: `MD ${val >= 0 ? "+" : ""}${val}`,
                            target: game.i18n.localize("MGT2." + cha)
                        });
                        continue;
                    }
                    if (key === `system.characteristics.${cha}.augment`) {
                        const val = Number(change.value);
                        relevantChanges.push({
                            label: `${game.i18n.localize("MGT2." + cha)} ${val >= 0 ? "+" : ""}${val}`,
                            target: ""
                        });
                        continue;
                    }
                    if (key === `system.characteristics.${cha}.boon`
                        || key === `system.characteristics.${cha}.bane`) {
                        const isBoon = key.endsWith(".boon");
                        relevantChanges.push({
                            label: isBoon
                                ? game.i18n.localize("MGT2.TravellerSheet.Boon")
                                : game.i18n.localize("MGT2.TravellerSheet.Bane"),
                            target: game.i18n.localize("MGT2." + cha)
                        });
                        continue;
                    }
                    if (key === `system.characteristics.${cha}.min`) {
                        relevantChanges.push({
                            label: `min ${change.value}`,
                            target: game.i18n.localize("MGT2." + cha)
                        });
                        continue;
                    }
                }
                // Skill-based effects for the current skill / spec
                if (skillPath && key === `${skillPath}.augdm`) {
                    const val = Number(change.value);
                    relevantChanges.push({
                        label: `MD ${val >= 0 ? "+" : ""}${val}`,
                        target: skillLabel(this.skillData, this.skillId)
                    });
                    continue;
                }
                if (skillPath && key === `${skillPath}.augment`) {
                    const val = Number(change.value);
                    relevantChanges.push({
                        label: `${val >= 0 ? "+" : ""}${val}`,
                        target: skillLabel(this.skillData, this.skillId)
                    });
                    continue;
                }
                if (specPath && key === `${specPath}.augdm`) {
                    const val = Number(change.value);
                    const specLabel = skillLabel(this.skillData, this.skillId)
                        + " (" + skillLabel(this.specData, this.specId) + ")";
                    relevantChanges.push({ label: `MD ${val >= 0 ? "+" : ""}${val}`, target: specLabel });
                    continue;
                }
                if (specPath && key === `${specPath}.augment`) {
                    const val = Number(change.value);
                    const specLabel = skillLabel(this.skillData, this.skillId)
                        + " (" + skillLabel(this.specData, this.specId) + ")";
                    relevantChanges.push({ label: `${val >= 0 ? "+" : ""}${val}`, target: specLabel });
                    continue;
                }
                // Misc DM (global bonus to all rolls)
                if (key.startsWith("system.modifiers.") && key.endsWith(".effect")) {
                    const val = Number(change.value);
                    if (val !== 0) {
                        relevantChanges.push({ label: `DM ${val >= 0 ? "+" : ""}${val}`, target: "" });
                    }
                    continue;
                }
            }

            if (relevantChanges.length > 0) {
                for (const c of relevantChanges) {
                    effects.push({
                        name: effect.name,
                        typeLabel,
                        label: c.label,
                        target: c.target
                    });
                }
            }
        }

        console.log("COLLECT");
        console.log(this.skillData);
        if (parseInt(this.skillData?.bonus)||0 !== 0) {
            effects.push({
                name: this.skillData.notes,
                typeLabel: "Bonus",
                label: "label",
                target: this.skillData.id
            })
        }


        return effects;
    }

}

