
import { MgT2eActorV2 } from "./MgT2eActorV2.mjs";
import {MgT2VehicleDamageApp} from "../../helpers/dialogs/vehicle-damage-app.mjs";
import {skillLabel} from "../../helpers/dice-rolls.mjs";
import {MGT2} from "../../helpers/config.mjs";

export class MgT2eVehicleSheet extends MgT2eActorV2 {

    static DEFAULT_OPTIONS = {
        classes: ["mgt2e", "sheet", "actor" ],
        position: {width: 720, height: 640},
        window: {
            resizable: true,
            controls: [] // Header buttons go here
        },
        // Map your HTML [data-action] attributes to JS functions
        actions: {
            rollCheck: MgT2eActorV2.onRollCheck,
            test: MgT2eVehicleSheet.#test,
            removeEffect: MgT2eVehicleSheet.#removeEffect,
            addFeature: {
                handler: MgT2eVehicleSheet.#addFeature,
                buttons: [0, 1, 2],
                event: "change"
            },
            removeFeature: MgT2eVehicleSheet.#removeFeature,
            editItem: MgT2eVehicleSheet.#editItem,
            deleteItem: MgT2eVehicleSheet.#deleteItem,
            editImage: MgT2eVehicleSheet.#onEditImage
        },
        form: {
            handler: MgT2eVehicleSheet.#onFormSubmit,
            submitOnChange: true,
            closeOnSubmit: false
        }
    };


    static PARTS = {
        main: {
            template: "systems/mgt2e/templates/actor/v2/vehicle/vehicle.html",
            scrollable: ['']
        },
        tabs: {
            template: "templates/generic/tab-navigation.hbs",
            scrollable: [""]
        },
        description: {
            template: "systems/mgt2e/templates/actor/v2/vehicle/description.html",
            scrollable: ['']
        },
        design: {
            template: "systems/mgt2e/templates/actor/v2/vehicle/design.html",
            scrollable: [""],
            classes: ["vehicle-design-tab"],
        },
        combat: {
            template: "systems/mgt2e/templates/actor/v2/vehicle/combat.html",
            scrollable: ['']
        },
        crew: {
            template: "systems/mgt2e/templates/actor/v2/vehicle/crew.html",
            scrollable: ['']
        },
        equipment: {
            template: "systems/mgt2e/templates/actor/v2/vehicle/equipment.html",
            scrollable: ['']
        },
        footer: {
            template: "systems/mgt2e/templates/actor/v2/footer.html"
        }
    };

    static TABS = {
        primary: {
            tabs: [
                { id: "description" },
                { id: "design" },
                { id: "combat" },
                { id: "crew" },
                { id: "equipment" },
            ],
            labelPrefix: "MGT2.VehicleTab",
            initial: "description"
        }
    }

    static async #removeEffect(event, target) {
        console.log("removeEffect:");
        const effectId = event.target.dataset["id"];

        if (effectId) {
            console.log(effectId);
            this.document.deleteEmbeddedDocuments("ActiveEffect", [ effectId ]);
        }
    }

    static async #addFeature(event, target) {
        let feature = event.target.value;

        if (!feature || feature.length === 0) {
            return;
        }
        if (this.document.system.vehicle.features === "") {
            this.document.system.vehicle.features = feature;
        } else if (this.document.system.vehicle.features.indexOf(feature) === -1) {
            this.document.system.vehicle.features += "," + feature;
        }
        await this.document.update({"system.vehicle.features": this.document.system.vehicle.features});
    }

    static async #removeFeature(event, target) {
        let featureId = event.target.dataset["featureId"];

        let features = this.document.system.vehicle.features;
        let re = new RegExp(` ?${featureId},?`, "g");
        let b = features.replaceAll(re, "").replaceAll(/,$/g, "").trim();
        b = b.replaceAll(/,,/g, ",");
        this.actor.update({"system.vehicle.features": b});
    }

    static async #editItem(event, target) {
        let itemId = event.target.dataset["itemId"];

        const item = this.document.items.get(itemId);
        if (item) {
            item.sheet.render(true);
        }
    }

    static async #deleteItem(event, target) {
        let itemId = event.target.dataset["itemId"];

        const item = this.document.items.get(itemId);
        if (item) {
            item.delete();
        }
    }

    static async #test(event, target) {
        console.log("TEST");
    }

    _hasTrait(trait) {
        if (this.document?.system?.vehicle?.traits) {
            if (this.document.system.vehicle.traits.indexOf(trait) > -1) {
                return true;
            }
        }
        return false;
    }

    async _calculateTypes() {
        const vehicleType = this.document.system.vehicle.type;
        const typeConfig = CONFIG.MGT2.VEHICLES.TYPE[vehicleType];

        if (!typeConfig) {
            console.log(`Unknown vehicle type [${vehicleType}]`);
            return;
        }
        let traits = "";//this.document.system.vehicle.traits;
        for (let t of typeConfig.traits) {
            if (traits.indexOf(t) === -1) {
                traits = traits + "," + t;
            }
        }
        if (traits !== this.document.system.vehicle.traits) {
            await this.document.update({"system.vehicle.traits": traits});
        }

        const spaces = parseInt(this.document.system.vehicle.spaces) || 0;
        const shipping = parseInt(Math.ceil(typeConfig.shipping * spaces));
        if (shipping !== parseInt(this.document.system.vehicle.shipping)) {
            await this.document.update({"system.vehicle.shipping": shipping});
        }
    }

    async _calculateHits() {

    }

    getVehicleHitDM() {
        const spaces = parseInt(this.document.system.vehicle.spaces);

        if (isNaN(spaces)) {
            return 0;
        }
        if (spaces < 4) {
            return 0;
        } else if (spaces < 20) {
            return 1;
        } else if (spaces < 100) {
            return 2;
        } else if (spaces < 200) {
            return 3;
        } else if (spaces < 1000) {
            return 4;
        } else if (spaces < 2000) {
            return 5;
        }
        return 6;
    }

    getVehicleSize() {
        const spaces = parseInt(this.document.system.vehicle.spaces);

        if (spaces < 4) {
            return "small";
        } else if (spaces < 20) {
            return "light";
        } else if (spaces < 200) {
            return "heavy";
        } else if (spaces < 2000) {
            return "huge";
        }
        return "massive";
    }

    prepareData() {
        console.log("prepareDerivedData:");
    }


    async _prepareContext(options) {
        const context = {
            actor: this.document,
            owner: this.document.permission > 2,
            system: this.document.system,
            items: this.document.items,
            config: CONFIG.MGT2,
            tabs: this._prepareTabs("primary")
        };

        // BASIC TYPE AND SIZE OF VEHICLE
        await this._calculateTypes();
        const VEHICLE = this.document.system.vehicle;
        context.VEHICLE_SIZE = this.getVehicleSize();

        // STRUCTURE AND HITS
        const HITS = this.document.system.hits;
        context.MAX_DAMAGE = context.structure * 10;
        context.VEHICLE_DAMAGE = HITS.damage;

        const speedBand = Object.keys(CONFIG.MGT2.VEHICLES.SPEED).find(s => CONFIG.MGT2.VEHICLES.SPEED[s].band == VEHICLE.speedBand);
        context.VEHICLE_SPEED = game.i18n.localize("MGT2.Vehicle.SpeedBand." + speedBand);
        context.VEHICLE_SKILL = MGT2.getFqnSkillLabel(VEHICLE.skill);

        context.cost = this.document.system.vehicle.cost;
        if (context.cost > 2000000) {
            context.cost = game.i18n.format("MGT2.MCr", { "cost": context.cost / 1000000 });
        } else {
            context.cost = game.i18n.format("MGT2.Cr", { "cost": context.cost });
        }

        // List Items
        await this._prepareItems(context);
        await this._prepareCrew(context);

        VEHICLE.armour.total = 0;
        VEHICLE.armour.max = 0;
        VEHICLE.armour.base = 0;
        context.hasArmourItem = (context.ITEMS_ARMOUR.length > 0);
        for (let armour of context.ITEMS_ARMOUR) {
            const v = parseInt(armour.system?.option?.armour?.value) || 0;
            if (v && v > 0) {
                VEHICLE.armour.total += v;
            }
            VEHICLE.armour.max = Math.max(VEHICLE.armour.max, parseInt(armour.system?.option?.armour?.maxProtection) || 0);
            VEHICLE.armour.base = Math.max(VEHICLE.armour.base, parseInt(armour.system?.option?.armour?.baseProtection) || 0);
        }
        if (this._hasTrait("AFV")) {
            VEHICLE.armour.max = VEHICLE.armour.max * 3;
        }
        VEHICLE.armour.total += VEHICLE.armour.base;
        VEHICLE.armour.total = Math.min(VEHICLE.armour.max, VEHICLE.armour.total);

        context.MOUNTS = [];
        for (let mountItem of context.ITEMS_MOUNTS) {
            let mount = {
                item: mountItem,
                weapon: null,
                quantity: 0
            }
            if (mountItem.system.option.weapon.weaponId) {
                const weaponItem = await this.document.items.get(mountItem.system.option.weapon.weaponId);
                if (weaponItem) {
                    mount.weapon = weaponItem;
                    mount.quantity = mountItem.system.option.weapon.quantity;
                }
            }
            context.MOUNTS.push(mount);
        }

        // Work out Armour
        let assigned = 0;
        for (let a of [ "front", "rear", "top", "bottom", "port", "starboard"]) {
            if (VEHICLE.armour[a] > 0) {
                assigned += VEHICLE.armour[a];
            }
        }
        context.unassignedArmour = 5 * VEHICLE.armour.total - assigned;

        context.TYPE_SELECT = {};
        for (let t in CONFIG.MGT2.VEHICLES.TYPE) {
            context.TYPE_SELECT[t] = game.i18n.localize(`MGT2.Vehicle.Type.${t}`);
        }

        context.SELECT_CREW_TYPES = {
            "": "",
            "gunner": game.i18n.localize("MGT2.Role.BuiltIn.Name.Gunner"),
            "mechanic": game.i18n.localize("MGT2.Role.BuiltIn.Name.Mechanic"),
            "medic": game.i18n.localize("MGT2.Role.BuiltIn.Name.Medic"),
            "driver": game.i18n.localize("MGT2.Role.BuiltIn.Name.Driver"),
            "sensors": game.i18n.localize("MGT2.Role.BuiltIn.Name.Sensors"),
            "steward": game.i18n.localize("MGT2.Role.BuiltIn.Name.Steward")
        };

        context.SELECT_FEATURES = {};
        context.SELECT_FEATURES[""] = "";
        if (CONFIG.MGT2.VEHICLES.TYPE[this.document.system.vehicle.type]) {
            let allowedFeatures = CONFIG.MGT2.VEHICLES.TYPE[this.document.system.vehicle.type].allowedFeatures;
            if (allowedFeatures) {
                for (let f of allowedFeatures) {
                    let conflict = false;
                    if (CONFIG.MGT2.VEHICLES.FEATURES[f]?.conflicts) {
                        for (let c of CONFIG.MGT2.VEHICLES.FEATURES[f].conflicts) {
                            if (this.document.system.vehicle?.features?.indexOf(c) > -1) {
                                conflict = true;
                                continue;
                            }
                        }
                    }
                    if (!conflict && this.document.system.vehicle?.features?.indexOf(f) === -1) {
                        context.SELECT_FEATURES[f] = game.i18n.localize("MGT2.Vehicle.Feature." + f);
                    }
                }
            }
        }
        context.TRAITS = {};

        context.SELECT_TECHLEVEL = {};
        for (let tl=0; tl < 20; tl++) {
            context.SELECT_TECHLEVEL[tl] = tl;
        }

        const TL = parseInt(this.document.system.vehicle.tl);
        context.SELECT_POWER = {};
        context.SELECT_SECOND_POWER = {}
        for (let p in CONFIG.MGT2.VEHICLES.POWER) {
            if (CONFIG.MGT2.VEHICLES.POWER[p].conflicts?.includes(this.document.system.vehicle.type)) {
                continue;
            }
            if (CONFIG.MGT2.VEHICLES.POWER[p].tl > TL) {
                continue;
            }
            if (CONFIG.MGT2.VEHICLES.POWER[p].tl) {
                context.SELECT_POWER[p] = game.i18n.localize(`MGT2.Vehicle.Power.${p}`);
            }
            if (CONFIG.MGT2.VEHICLES.POWER[p].secondary) {
                context.SELECT_SECOND_POWER[p] = game.i18n.localize(`MGT2.Vehicle.Power.${p}`);
            }
        }

        context.SELECT_SPEED = null;
        if (TL >= 4) {
            context.SELECT_SPEED = { };
            let max = Math.min(3,TL - 3);
            for (let i=-max; i <= max; i++) {
                let v = (i<0)?i:"+"+i;
                context.SELECT_SPEED[v] = game.i18n.localize("MGT2.Vehicle.SpeedModification"+v);
            }
        } else {
            this.document.system.vehicle.speedModification = 0;
        }
        context.SELECT_EFFICIENCY = null;
        if (TL >= 3) {
            context.SELECT_EFFICIENCY = { };
            let max = Math.min(3, TL - 2);
            for (let i=-max; i <= max; i++) {
                let v = (i<0)?i:"+"+i;
                let idx = ((i>=0)?"+":"") + i;
                context.SELECT_EFFICIENCY[idx] = game.i18n.localize("MGT2.Vehicle.FuelEfficiency"+v);
            }
        } else {
            this.document.system.vehicle.fuelEfficiency = 0;
        }
        context.SELECT_FUEL_CAPACITY = null;
        if (TL >= 3) {
            context.SELECT_FUEL_CAPACITY = { };
            for (let i=-2; i <= 10; i++) {
                let v = (i<0)?(i*25):"+"+(i*25);
                let idx = ((i>=0)?"+":"") + i;
                context.SELECT_FUEL_CAPACITY[idx] = game.i18n.format("MGT2.Vehicle.FuelCapacity.Label",
                    { capacity: v });
            }
        } else {
            this.document.system.vehicle.fuelCapacity = 0;
        }

        const spaces = parseInt(this.document.system.vehicle.spaces);
        if (spaces >= 2000) {
            context.sizeLabel = "massive";
        } else if (spaces >= 1000) {
            context.sizeLabel = "huge";
        } else if (spaces >= 200) {
            context.sizeLabel = "huge";
        } else if (spaces >= 100) {
            context.sizeLabel = "heavy";
        } else if (spaces >= 20) {
            context.sizeLabel = "heavy";
        } else if (spaces >= 4) {
            context.sizeLabel = "light";
        } else {
            context.sizeLabel = "small";
        }

        const core = this.document.system.vehicle.core;
        context.CONTROL_SYSTEMS = "-";
        context.AUTOPILOT = "-";
        if (core.autopilotSkill >= 0) {
            context.AUTOPILOT = game.i18n.format("MGT2.Vehicle.Core.AutopilotValue", {
                dm: parseInt(core.autopilotSkill)||0
            });
        }
        context.COMMUNICATIONS = "-";
        if (core.commsRange > 0) {
            context.COMMUNICATIONS = game.i18n.format("MGT2.Vehicle.Core.CommunicationsValue", {
                range: parseInt(core.commsRange)||0
            });
        }
        context.NAVIGATION = "-";
        if (core.navigationDM > 0) {
            context.NAVIGATION = game.i18n.format("MGT2.Vehicle.Core.NavigationValue", {
                dm: parseInt(core.navigationDM)||0
            });
        }
        context.SENSORS = "-";
        if (core.sensorsRange > 0) {
            context.SENSORS = game.i18n.format("MGT2.Vehicle.Core.SensorsValue", {
                dm: parseInt(core.sensorsDM)||0,
                range: parseInt(core.sensorsRange)||0
            });
        }
        context.CAMOUFLAGE = "-";
        if (core.camouflageDM > 0) {
            context.CAMOUFLAGE = game.i18n.format("MGT2.Vehicle.Core.CamouflageDM", {
                dm: parseInt(core.camouflageDM)||0
            })
        }

        for (const item of this.document.items) {
            if (item.type === "option" && item.system.option?.model === "vehicle") {
                const option = item.system.option;
                if (option.type === "comms") {
                    context.COMMUNICATIONS += ", " + item.name;
                } else if (option.type === "sensors") {
                    context.SENSORS += ", " + item.name;
                } else if (option.type === "camouflage") {
                    context.CAMOUFLAGE += ", " + item.name;
                }
            }
        }


        let spaceRemaining = spaces;

        // Combat
        context.VEHICLE_SIZE_DM = this.getVehicleHitDM();
        if (context.VEHICLE_SIZE_DM !== this.document.system.size) {
            this.document.update({"system.size": context.VEHICLE_SIZE_DM});
        }

        context.VEHICLE_DAMAGE = 0;

        return context;
    }

    async _preparePartContext(partId, context) {
        context.tab = context.tabs[partId];

        if (!this.document.system.vehicle.primaryPower) {
            this.document.system.vehicle.primaryPower = "unpowered";
        }
        if (partId === "description") {
            context.enrichedDescription = await foundry.applications.ux.TextEditor.enrichHTML(
                this.document.system.description,
                { secrets: ((this.document.permission > 2)) }
            );
        }


        return context;
    }

    _onRender(context, options) {
        super._onRender(context, options);

        const traitSelect = this.element.querySelector('select[data-action="addFeature"]');
        if (traitSelect) {
            //traitSelect.removeEventListener("change", this.#addTrait.bind(this));
            traitSelect.addEventListener("change", (ev) => {
                // Manually trigger your private static method
                MgT2eVehicleSheet.#addFeature.call(this, ev, ev.currentTarget);
            });
        }
        const crewRoleSelect = this.element.querySelector('select[data-action="addRole"]');
        if (crewRoleSelect) {
            console.log("Add event listener for crewRole");
            crewRoleSelect.addEventListener("change", (ev) => {
                let role = ev.target.value;
                console.log("Role is " + role);
                this._createCrewRole(role);
            })
        }
    }

    static async #onFormSubmit(event, form, formData) {
        console.log("onFormSubmit:");
        await this.document.update(formData.object);
    }

    async _onDrop(event) {
        let data;
        try {
            data = JSON.parse(event.dataTransfer.getData('text/plain'));
        } catch (err) {
            return false;
        }
        switch (data.type) {
            case "Item":
                await this._onDropItem(event, data);
                break;
            case "Damage":
                await this._onDropDamage(event, data);
                break;
            case "Actor":
                await this._onDropActor(event, data);
                break;
        }
    }

    async _onDropItem(event, data) {
        const item = await Item.fromDropData(data);

        if (!item || this.document.uuid === item.parent?.uuid) {
            console.log("Not allowed");
            return;
        }
        const itemData = item.toObject();
        try {
            const r = await this.document.createEmbeddedDocuments("Item", [ itemData ]);
            return r;
        } catch (err) {
            console.error("Failed to create", err);
            return false;
        }
    }

    async _onDropActor(event, data) {
        const actor = await Actor.fromDropData(data);

        if (["traveller", "npc", "robot"].includes(actor.type)) {
            // Can be added as a passenger.
            // TODO: What about creatures?
            if (!this.document.system.crewed) {
                this.document.system.crewed = { crew: {}, passengers: {}, roles: []};
            }
            await this.document.update({[`system.crewed.passengers.${actor._id}`]: {roles: ["NONE"]}});
        }
        return false;
    }

    async _onDropDamage(event, data) {
        const damageOptions = JSON.parse(data.options);
        this.applyDamageToVehicle(damageOptions);
    }

    // Apply damage to a vehicle. This uses the damage rules from the Vehicle Update book.
    async applyDamageToVehicle(options) {
        console.log("applyDamageToVehicle:");
        console.log(options);
        if (!options) {
            return;
        }
        if (!options.traits) {
            options.traits = "";
        }
        if (options.traits.indexOf("stun") > -1) {
            console.log("Ignore stun damage");
            return;
        }
        let techLevelArmour = false;
        if (!options.scale || options.scale === "traveller") {
            // Traveller scale damage.
            if (options.effect > 5) {
                techLevelArmour = true;
            } else if (options.traits) {
                if (options.traits.indexOf("blast") > -1) {
                    techLevelArmour = true;
                } else if (options.traits.indexOf("destructive")) {
                    techLevelArmour = true;
                }
            }
        }
        new MgT2VehicleDamageApp(this.document, options).render(true);
    }

    static async #onEditImage(event, target) {
        const field = target.dataset.field || "img";
        const current = foundry.utils.getProperty(this.document, field) || "";
        const fp = new foundry.applications.apps.FilePicker({
            type: "image",
            current: current,
            callback: async (path) => {
                await this.document.update({ [field]: path});
            }
        }).render(true);
    }

}
