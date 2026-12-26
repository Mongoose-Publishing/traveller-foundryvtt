export const MGT2 = {};

globalThis.mgt2eJournalHotbarQueue = globalThis.mgt2eJournalHotbarQueue || Promise.resolve();

// Useful scripts
MGT2.addHotbarJournalMacro = async function(journalId, title, image, options) {
    if (!options) {
        options = {};
    }
    if (options.gmOnly && !game.user.isGM) {
        return;
    }

    const document = await fromUuid(journalId);
    if (document) {
        // Now add to hotbar. This is called by compendium modules, and if multiple are
        // starting up they can clash. Ensure each request to add a macro is queued.
        globalThis.mgt2eJournalHotbarQueue = globalThis.mgt2eJournalHotbarQueue.then(async () => {
            const folderName = options.folder?options.folder:game.i18n.localize("MGT2.Mongoose");
            let folder = await game.macros.folders.getName(folderName);
            if (!folder) {
                folder = await Folder.create({
                    "name": folderName,
                    "type": "Macro",
                    color: options.colour?options.colour:"#F1511B"
                });
            }

            const macroName = title;
            const existingSlot = Object.entries(game.user.hotbar).find(
                ([slot, macroId]) => {
                    if (!macroId) return false;
                    const macro = game.macros.get(macroId);
                    return macro?.command.includes(journalId);
                });

            if (!existingSlot) {
                let emptySlot = null;
                for (let slot = 1; slot <= 50; slot++) {
                    const macroId = game.user.hotbar[slot];
                    if (!macroId || !game.macros.has(macroId)) {
                        emptySlot = slot;
                        break;
                    }
                }
                if (emptySlot) {
                    const command = `(await fromUuid("${journalId}"))?.sheet.render(true);`;
                    let macro = game.macros.find(m => m.name === macroName && m.command === command);
                    if (!macro) {
                        macro = await Macro.create({
                            name: macroName,
                            type: "script",
                            img: image,
                            command: command,
                            folder: folder?folder._id:null,
                            ownership: {
                                default: CONST.DOCUMENT_OWNERSHIP_LEVELS.OBSERVER
                            }
                        });
                    }
                    if (!options.noHotbar && game.settings.get("mgt2e", "autoHotbarLinks")) {
                        await game.user.assignHotbarMacro(macro, emptySlot);
                        document.sheet.render(true);
                    }
                }
            }
        });
    }
};

MGT2.STATUS = {
  OKAY: 0,
  HURT: 1,
  UNCONSCIOUS: 2,
  DISABLED: 3,
  DEAD: 4,
  DESTROYED: 5
};

// List of status effects that can be applied to an actor.
// locked: Can't be manually added or removed.
// mono: Monochromatic. Don't change CSS style when modifying.
// replace: Setting a new value will replace the old one, rather than adding to it.
MGT2.STATUS_EFFECTS = {
    "destroyed": { overlay: true },
    "injured": {},
    "needsFirstAid": {},
    "needsSurgery": {},
    "encumbered": { locked: true },
    "vaccSuit": { locked: true },
    "surprised": {},
    "aware": {},
    "reaction": { value: -1, max: -1 },
    "fatigued": { value: 2, mono: true, min: 1 },
    "physical": { value: -1 },
    "melee": { value: 1 },
    "gunCombat": { value: 1 },
    "armour": { value: 1, min: 1 },
    "inCover": { value: -2, min: -2, max: -2, fixed: true, replace: true },
    "hiding": { value: 2, min: 1, replace: true },
    "prone": { value: -1, min: -1, max: -1, fixed: true },
    "dead": {},
    "unconscious": { overlay: true },
    "stunned": { value: 1, min: 1, mono: true },
    "tactics": { value: 0 },
    "initiative": { value: 1 },
    "dodge": { value: 1, min: 1, fixed: true, replace: true },
    "aiming": { value: 1, min: 1, max: 6 }
}

// Note: STATUS_EFFECTS are registered in CONFIG.statusEffects via the 'init' hook in mgt2.mjs

MGT2.HARDWARE_GENERAL = "general";
MGT2.HARDWARE_ARMOUR = "armour";
MGT2.HARDWARE_JUMP = "jump";

MGT2.ALPHABET = [ "Alfa", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel",
                  "India", "Juliett", "Kilo", "Lima", "Mike", "November", "Oscar", "Papa",
                  "Quebec", "Romeo", "Sierra", "Tango", "Uniform", "Victor", "Whiskey",
                  "Xray", "Yankee", "Zulu" ];

MGT2.DEFAULT_ITEM_ICON = "systems/mgt2e/icons/items/item.svg";

MGT2.TIMEFRAMES = {
    1: { increment: "oneSecond", roll: "1D6", units: "Seconds" },
    2: { increment: "oneRound", roll: "1D6", units: "Rounds" },
    3: { increment: "tenSeconds", roll: "1D6 * 10", units: "Seconds" },
    4: { increment: "oneMinute", roll: "1D6", units: "Minutes" },
    5: { increment: "tenMinutes", roll: "1D6 * 10", units: "Minutes" },
    6: { increment: "oneHour", roll: "1D6", units: "Hours" },
    7: { increment: "fourHours", roll: "1D6 * 4", units: "Hours" },
    8: { increment: "tenHours", roll: "1D6 * 10", units: "Hours" },
    9: { increment: "oneDay", roll: "1D6", units: "Days" },
    10: { increment: "fourDays", roll: "1D6 * 4", units: "Days" },
};

MGT2.SHIP_HARDWARE = {
    "j-drive": {
        "cost": 1.5,
        "minimum": 10,
        "tonnage": 5,
        "rating": {
            1: { "tonnage": 2.5, "power": 10, "tl": 9 },
            2: { "tonnage": 5.0, "power": 20, "tl": 11 },
            3: { "tonnage": 7.5, "power": 30, "tl": 12 },
            4: { "tonnage": 10, "power": 40, "tl": 13 },
            5: { "tonnage": 12.5, "power": 50, "tl": 14 },
            6: { "tonnage": 15, "power": 60, "tl": 15 },
            7: { "tonnage": 17.5, "power": 70, "tl": 16 },
            8: { "tonnage": 20, "power": 80, "tl": 17 },
            9: { "tonnage": 22.5, "power": 90, "tl": 18 }
        }
    },
    "m-drive": {
        "cost": 2,
        "rating": {
            0: { "tonnage": 0.5, "power": 0.25, "tl": 9 },
            1: { "tonnage": 1, "power": 10, "tl": 9 },
            2: { "tonnage": 2, "power": 20, "tl": 10 },
            3: { "tonnage": 3, "power": 30, "tl": 10 },
            4: { "tonnage": 4, "power": 40, "tl": 11 },
            5: { "tonnage": 5, "power": 50, "tl": 11 },
            6: { "tonnage": 6, "power": 60, "tl": 12 },
            7: { "tonnage": 7, "power": 70, "tl": 13 },
            8: { "tonnage": 8, "power": 80, "tl": 14 },
            9: { "tonnage": 9, "power": 90, "tl": 15 },
            10: { "tonnage": 10, "power": 100, "tl": 16 },
            11: { "tonnage": 11, "power": 110, "tl": 17 }
        }
    },
    "r-drive": {
        "cost": 0.2,
        "rating": {
            0: { "tonnage": 1, "power": 0, "tl": 7 },
            1: { "tonnage": 2, "power": 0, "tl": 7 },
            2: { "tonnage": 4, "power": 0, "tl": 7 },
            3: { "tonnage": 6, "power": 0, "tl": 7 },
            4: { "tonnage": 8, "power": 0, "tl": 8 },
            5: { "tonnage": 10, "power": 0, "tl": 8 },
            6: { "tonnage": 12, "power": 0, "tl": 8 },
            7: { "tonnage": 14, "power": 0, "tl": 9 },
            8: { "tonnage": 16, "power": 0, "tl": 9 },
            9: { "tonnage": 18, "power": 0, "tl": 9 },
            10: { "tonnage": 20, "power": 0, "tl": 10 },
            11: { "tonnage": 22, "power": 0, "tl": 10 },
            12: { "tonnage": 24, "power": 0, "tl": 10 },
            13: { "tonnage": 26, "power": 0, "tl": 11 },
            14: { "tonnage": 28, "power": 0, "tl": 11 },
            15: { "tonnage": 30, "power": 0, "tl": 11 },
            16: { "tonnage": 32, "power": 0, "tl": 12 }
        }
    }
}

MGT2.ROBOTS = {
    SIZE: {
        0: {slots: 0, hits: 1, attack: -4, vehicleSpaces: 0, cost: 100},
        1: {slots: 1, hits: 1, attack: -4, vehicleSpaces: 0, cost: 100},
        2: {slots: 2, hits: 4, attack: -3, vehicleSpaces: 0.02, cost: 200},
        3: {slots: 4, hits: 8, attack: -2, vehicleSpaces: 0.1, cost: 400},
        4: {slots: 8, hits: 12, attack: -1, vehicleSpaces: 0.25, cost: 800},
        5: {slots: 16, hits: 20, attack: +0, vehicleSpaces: 0.5, cost: 1000},
        6: {slots: 32, hits: 32, attack: +1, vehicleSpaces: 1, cost: 2000},
        7: {slots: 64, hits: 50, attack: +2, vehicleSpaces: 2, cost: 4000},
        8: {slots: 128, hits: 72, attack: +3, vehicleSpaces: 4, cost: 8000}
    },
    LOCOMOTION: {
        "none": { tl: 5, endurance: 216, cost: 1 },
        "wheels": { tl: 5, agility: 0, endurance: 72, cost: 2 },
        "ATV": { tl: 5, agility: 0, traits: "ATV", endurance: 72, cost: 3 },
        "tracks": { tl: 5, agility: -1, traits: "ATV", endurance: 72, cost: 2 },
        "grav": { tl: 9, agility: 1, traits: "flyer", endurance: 24, cost: 20 },
        "aeroplane": { tl: 5, agility: 1, traits: "flyer", endurance: 12, cost: 12 },
        "aquatic": { tl: 6, agility: -2, traits: "seafarer", endurance: 72, cost: 4 },
        "VTOL": { tl: 7, agility: 0, traits: "flyer", endurance: 72, cost: 10 },
        "walker": { tl: 8, agility: 0, traits: "ATV", endurance: 72, cost: 10 },
        "hovercraft": { tl: 7, agility: 1, traits: "ACV", endurance: 24, cost: 10 },
        "thruster": { tl: 7, agility: 1, endurance: 2, cost: 20 }
    },
    MANIPULATORS: {
        "+2": { slots: 40, robotSize: [ 1, 1, 2, 4, 7, 13, 26, 52 ]},
        "+1": { slots: 20, robotSize: [ 1, 1, 1, 2, 4, 7, 13, 26 ]},
        "0":  { slots: 10, robotSize: [ 1, 1, 1, 1, 2, 4, 7, 13 ]},
        "-1": { slots: 5,  robotSize: [ 1, 1, 1, 1, 1, 2, 4, 7 ]},
        "-2": { slots: 2,  robotSize: [ 1, 1, 1, 1, 1, 1, 2, 3 ]},
        "-3": { slots: 1,  robotSize: [ 1, 1, 1, 1, 1, 1, 1, 2 ]},
    },
    OPTIONS: {
        "general": {},
        "armour": {},
        "endurance": {},
        "resiliency": {},
        "agility": {},
        "manipulator" : {}
    }
}

MGT2.VEHICLES = {
  // Chassis is deprecated in 2026 vehicle design rules.
  "CHASSIS": {
      "lightGround": {
          "tl": 4, "skill": "drive.wheel", "agility": 0, "minSpaces": 1, "maxSpaces": 20,
          "cost": 750, "hull": 2, "shipping": 0.5,
          "subtypes": {
              "standard": { },
              "openFrame": {
                  "tl": 0, "agility": 1, "minSpaces": 1, "maxSpaces": 3, "cost": 750,
                  "speed": 1, "traits": "openVehicle"
              },
              "monowheel": {
                  "tl": 9, "agility": 2, "minSpaces": 1, "maxSpaces": 3, "cost": 2500,
                  "speed": 1, "traits": "openVehicle"
              },
              "railRider": {
                  "agility": -2, "cost": 400, "speed": -1
              },
              "roughTerrain": {
                  "cost": 100, "traits": "offRoader"
              },
              "tracks": {
                  "tl": 5, "skill": "drive.track", "cost": 750, "speed": -1, "traits": "tracked"
              }
          }
      },
      "heavyGround": {
        "tl": 4, "skill": "drive.wheel", "agility": -2, "minSpaces": 20, "cost": 3000,
        "hull": 3, "shipping": 0.5,
        "subtypes": {
            "standard": { },
            "afv": { "tl": 5, "cost": 3000, "speed": -1, "traits": "afv offRoader" },
            "railRider": { "agility": -2, "cost": 1000, "speed": 1 },
            "roughTerrain": { "cost": 500, "traits": "offRoader" },
            "tracks": { "tl": 5, "skill": "drive.track", "cost": 2000, "speed": -1, "traits": "tracked" },
            "tunneller": { "tl": 7, "skill": "drive.mole", "cost": 25000, "speed": -1 }
        }
      },
      "lightGrav": {
          "tl": 8, "skill": "flyer.grav", "agility": 1, "minSpaces": 1, "maxSpaces": 20,
          "cost": 30000, "hull": 2, "shipping": 0.5,
          "subtypes": {
              "standard": { },
              "openFrame": {
                  "tl": 0, "agility": 1, "minSpaces": 1, "maxSpaces": 3, "cost": 10000,
                  "speed": 1, "traits": "openVehicle"
              },
              "streamlined": {
                  "tl": 0, "agility": 1, "cost": 30000, "speed": 1
              }
          }
      },
      "heavyGrav": {
          "tl": "8", "skill": "flyer.grav", "agility": -1, "minSpaces": 20,
          "cost": 80000, "hull": 2, "shipping": 0.5,
          "subtypes": {
              "standard": { },
              "afv": {
                  "cost": 100000, "speed": -1, "traits": "afv"
              },
              "streamlined": {
                  "cost": 50000, "speed": 1
              }
          }
      },
      "unpoweredVehicle": {
          "tl": 1, "skill": "drive.wheel", "agility": -1, "minSpaces": 1, "maxSpaces": 10,
          "cost": 100, "hull": 1, "shipping": 0.5,
          "subtypes": {
              "standard": { },
              "windPowered": {
                  "cost": 200
              }
          }
      },
      "unpoweredBoat": {
          "tl": 1, "skill": "seafarer.personal", "agility": -1, "minSpaces": 1,
          "cost": 150, "hull": 1, "shipping": 1,
          "subtypes": {
              "standard": {},
              "outboardMotorSlow": {
                  "tl": 3, "cost": 100, "speed": 0
              },
              "outboardMotorFast": {
                  "tl": 3, "cost": 250, "speed": 1
              }
          }
      },
      "poweredBoat": {
          "tl": 3, "skill": "seafarer.personal", "agility": -2, "minSpaces": 5, "maxSpaces": 50,
          "cost": 2000, "hull": 2, "shipping": 0.5,
          "subtypes": {
              "standard": {},
              "hydrofoil": {
                  "cost": 4000, "speed": 1
              }
          }
      },
      "ship": {
          "tl": 4, "skill": "seafarer.oceanShips", "agility": -6, "minSpaces": 50,
          "cost": 5000, "hull": 4, "shipping": 0.5,
          "subtypes": {
              "standard": {},
              "hydrofoil": {
                  "cost": 8000, "speed": 1
              }
          }
      },
      "lightSubmersible": {
          "tl": 4, "skill": "seafarer.submarine", "agility": -2, "minSpaces": 1, "maxSpaces": 20,
          "cost": 50000, "hull": 3, "shipping": 0.5,
          "subtypes": {
              "standard": {}
          }
      },
      "heavySubmersible": {
          "tl": 4, "skill": "seafarer.submarine", "agility": -4, "minSpaces": 20,
          "cost": 100000, "hull": 3, "shipping": 0.5,
          "subtypes": {
              "standard": {}
          }
      },
      "airship": {
          "tl": 3, "skill": "flyer.airship", "agility": -3, "minSpaces": 10,
          "cost": 300,
          "subtypes": {
              "standard": {},
              "liftingBody": {}
          }
      },
      "lightAeroplane": {
          "tl": 4, "skill": "flyer.wing", "agility": 1, "minSpaces": 1, "maxSpaces": 10,
          "cost": 15000, "hull": 0.5,
          "subtypes": {
              "standard": {}
          }
      },
      "heavyAeroplane": {
          "subtypes": {
              "standard": {}
          }
      },
      "lightJet": {
          "subtypes": {
              "standard": {}
          }
      },
      "heavyJet": {
          "subtypes": {
              "standard": {}
          }
      },
      "helicopter": {
          "subtypes": {
              "standard": {}
          }
      },
      "aerodyne": {
          "subtypes": {
              "standard": {}
          }
      },
      "ornithopter": {
          "subtypes": {
              "standard": {}
          }
      },
      "lightWalker": {
          "subtypes": {
              "standard": {}
          }
      },
      "heavyWalker": {
          "subtypes": {
              "standard": {}
          }
      },
      "lightHovercraft": {
          "subtypes": {
              "standard": {}
          }
      },
      "heavyHovercraft": {
          "subtypes": {
              "standard": {}
          }
      }
  },
  "SPEED": {
      "stopped": { band: 0, max: 0 },
      "idle": { band: 1, max: 1 },
      "verySlow": { band: 2, max: 50 },
      "slow": { band: 3, max: 100 },
      "medium": { band: 4, max: 200 },
      "high": { band: 5, max: 300 },
      "fast": { band: 6, max: 500 },
      "veryFast": { band: 7, max: 800 },
      "subsonic": { band: 8, max: 1200 },
      "supersonic": { band: 9, max: 6000 },
      "hypersonic": { band: 10, max: 10000 },
      "orbital": { band: 11 }
  },
    "SIZE": {
        "small": { min: 1, max: 3, speed: 0, agility: 0, armour: 4, traits: [], features: [ "openFrame"] },
        "light": { min: 4, max: 19, speed: 0, agility: 0, armour: 2, traits: [], features: [] },
        "heavy": { min: 20, max: 199, speed: -1, agility: -1, armour: 1, traits: [],
            features: [ "AFV", "locomotive", "tunneller" ]
        },
        "huge": { min: 200, max: 1999, speed: -1, agility: -2, armour: 0.5, traits: [ "unresponsive" ],
            features: [ "AFV", "locomotive", "tunneller" ]
        },
        "massive": { min: 2000, speed: -1, agility: -4, armour: 0.5, traits: [ "unresponsive" ],
            features: [ "AFV", "locomotive", "tunneller" ]
        }
    },
    "TYPE": {
        "aeroplane": {
            tl: 4,
            skill: [ "flyer.wing" ],
            agility: 1,
            hull: 0.5,
            shipping: 1,
            cost: 15000,
            traits: [ ],
            allowedFeatures: [
                "agile", "fast", "floats", "foldingWings", "hypersonic", "jetEngines",
                "openFrame", "openTopped", "responsive", "slow", "STOL", "supersonic", "tiltEngines",
                "unresponsive"
            ],
            performance: [
                { min: 4, max: 4, speed: "medium", range: 300 },
                { min: 5, max: 6, speed: "high", range: 600 },
                { min: 7, max: 8, speed: "fast", range: 1200 },
                { min: 9, max: 10, speed: "veryFast", range: 2400 },
                { min: 11, speed: "veryFast", range: 4800 }
            ]
        },
        "airship": {
            tl: 3,
            skills: [ "flyer.airship" ],
            agility: -3,
            hull: 0.2,
            shipping: 0.1,
            traits: [ "VTOL" ],
            cost: 300,
            allowedFeatures: [
                "agile", "fast", "openFrame", "responsive", "rigid", "slow", "streamlined", "unresponsive"
            ],
            performance: [
                { min: 3, max: 3, speed: "idle", range: 100 },
                { min: 4, max: 4, speed: "slow", range: 4000 },
                { min: 5, max: 7, speed: "medium", range: 6000 },
                { min: 8, max: 9, speed: "medium", range: 8000 },
                { min: 10, max: 11, speed: "medium", range: 12000 },
                { min: 12, speed: "medium", range: 18000 }
            ]
        },
        "gravVehicle": {
            tl: 8,
            skills: [ "flyer.grav" ],
            agility: 1,
            hull: 2,
            shipping: 0.5,
            traits: [ "VTOL" ],
            cost: 30000,
            allowedFeatures: [
                "AFV", "agile", "fast", "locomotive", "openFrame", "openTopped", "responsive", "slow",
                "streamlined", "unresponsive"
            ],
            performance: [
                { min: 8, max: 8, speed: "high", range: 1000 },
                { min: 9, max: 10, speed: "fast", range: 2000 },
                { min: 11, max: 12, speed: "fast", range: 3000 },
                { min: 13, max: 14, speed: "veryFast", range: 4000 },
                { min: 15, speed: "veryFast", range: 5000 }
            ]
        },
        "groundVehicle": {
            tl: 1,
            skills: [ "drive.wheel", "drive.track", "drive.mole" ],
            agiliy: 0,
            hull: 2,
            shipping: 1,
            traits: [],
            cost: 750,
            allowedFeatures: [
                "AFV", "agile", "ATV", "fast", "locomotive", "monowheel", "offRoader", "openFrame",
                "openTopped", "railRider", "responsive", "slow", "smartWheels", "streamlined", "tracks",
                "tunneller", "unresponsive"
            ],
            performance: [
                { min: 1, max: 2, speed: "idle", range: 0 },
                { min: 3, max: 3, speed: "idle", range: 50 },
                { min: 4, max: 4, speed: "verySlow", range: 100 },
                { min: 5, max: 6, speed: "slow", range: 300 },
                { min: 7, max: 8, speed: "medium", range: 500 },
                { min: 9, max: 10, speed: "high", range: 800 },
                { min: 11, speed: "fast", range: 1000 }
            ]
        },
        "hovercraft": {
            tl: 5,
            skills: [ "drive.hovercraft" ],
            agility: 1,
            hull: 0.5,
            shipping: 0.5,
            traits: [],
            cost: 10000,
            allowedFeatures: [
                "agile", "fast", "openFrame", "openTopped", "responsive", "slow", "unresponsive"
            ],
            performance: [
                { min: 5, max: 5, speed: "slow", range: 300 },
                { min: 6, max: 7, speed: "medium", range: 400 },
                { min: 8, max: 9, speed: "high", range: 500 },
                { min: 10, max: 11, speed: "high", range: 600 },
                { min: 12, speed: "fast", range: 800 }
            ]
        },
        "rotorcraft": {
            tl: 5,
            skills: [ "flyer.rotor", "flyer.ornithopter" ],
            agility: 0,
            hull: 0.5,
            shipping: 1,
            traits: [ "VTOL" ],
            cost: 25000,
            allowedFeatures: [
                "aerodyne", "agile", "fast", "floats", "foldingWings", "openFrame", "openTopped",
                "ornithopter", "responsive", "slow", "streamlined", "unresponsive"
            ],
            performance: [
                { min: 5, max: 6, speed: "medium", range: 500 },
                { min: 7, max: 7, speed: "high", range: 1000 },
                { min: 8, max: 10, speed: "high", range: 2000 },
                { min: 11, speed: "fast", range: 4000 }
            ]
        },
        "structure": {
            tl: 0,
            skills: [],
            agility: -6,
            hull: 1,
            shipping: 0.5,
            traits: [],
            cost: 50,
            allowedFeatures: [
                "AFV", "openFrame", "openTopped", "streamlined"
            ],
            performance: [
                { min: 0, speed: "stopped", range: 0 }
            ]
        },
        "submersible": {
            tl: 4,
            skills: [ "seafarer.submarine" ],
            agility: -2,
            hull: 3,
            shipping: 0.5,
            traits: [],
            cost: 50000,
            allowedFeatures: [
                "AFV", "agile", "fast", "locomotive", "openFrame", "openTopped", "responsive", "slow",
                "tunneller", "unresponsive"
            ],
            performance: [
                { min: 4, max: 4, speed: "idle", range: 50, safeDepth: 50, crushDepth: 150 },
                { min: 5, max: 5, speed: "verySlow", range: 100, safeDepth: 200, crushDepth: 600 },
                { min: 6, max: 8, speed: "slow", range: 150, safeDepth: 300, crushDepth: 900 },
                { min: 9, max: 11, speed: "slow", range: 200, safeDepth: 600, crushDepth: 1800 },
                { min: 12, max: 14, speed: "medium", range: 300, safeDepth: 2000, crushDepth: 6000 },
                { min: 15, speed: "high", range: 500, safeDepth: 4000, crushDepth: 12000 }
            ]
        },
        "walker": {
            tl: 8,
            skills: [ "drive.walker" ],
            agility: 0,
            hull: 2,
            shipping: 0.5,
            traits: [ "ATV" ],
            cost: 10000,
            allowedFeatures: [
                "AFV", "agile", "fast", "locomotive", "multiLegged", "openFrame", "openTopped", "responsive",
                "slow", "tunneller", "unresponsive"
            ],
            performance: [
                { min: 8, max: 8, speed: "verySlow", range: 150 },
                { min: 9, max: 10, speed: "slow", range: 300 },
                { min: 11, max: 12, speed: "medium", range: 450 },
                { min: 13, max: 14, speed: "high", range: 600 },
                { min: 15, speed: "high", range: 750 }
            ]
        },
        "watercraft": {
            tl: 0,
            skills: [ "seafarer.oceanShips", "seafarer.personal", "seafarer.sail"],
            agility: -2,
            hull: 2,
            shipping: 0.5,
            traits: [],
            cost: 2000,
            allowedFeatures: [
                "AFV", "agile", "fast", "floats", "hydrofoil", "locomotive", "openFrame",
                "openTopped", "responsive", "slow", "unresponsive"
            ],
            performance: [
                { min: 0, max: 2, speed: "idle", range: 0 },
                { min: 3, max: 3, speed: "idle", range: 100 },
                { min: 4, max: 4, speed: "verySlow", range: 200 },
                { min: 5, max: 5, speed: "verySlow", range: 400 },
                { min: 6, max: 7, speed: "slow", range: 600 },
                { min: 8, max: 11, speed: "slow", range: 800 },
                { min: 12, speed: "medium", range: 1200 }
            ]
        }
    },
    AUXILIARY_DRIVES: {
        "aquatic": { type: "watercraft", speed: -1, agility: -1, range: 10, spaces: 5, cost: 1500 },
        "grav": { type: "gravVehicle", speed: -1, agility: -1, range: 50, spaces: 25, cost: 20000 },
        "ground": { type: "groundVehicle", agility: 0, range: 50, spaces: 5, cost: 3000 },
        "leg": { type: "walker", speed: -1, agility: -1, range: 50, spaces: 10, cost: 20000 },
        "lifters": { type: "gravVehicle", speed: -5, agility: -3, range: 10, spaces: 10, cost: 5000 },
        "rail": { type: "groundVehicle", agility: -2, range: 100, spaces: 5, cost: 400 },
        "submarine": { type: "submersible", speed: -1, agility: -1, range: 50, spaces: 10, cost: 3000 },
        "track": { type: "groundVehicle", speed: -2, agility: -1, range: 50, spaces: 10, cost: 1000 }
    },
    FEATURES: {
        "aerodyne": { tl: 7, conflicts: [ "foldingWings", "ornithopter" ], speed: +1, shipping: 0.5, cost: +30 },
        "AFV": { tl: 5, conflict: [ "hydrofoil", "openTopped" ], traits: [ "AFV", "offRoader" ],
            minSize: 20, speed: -1, cost: +100, speedOnce: true
        },
        "agile": { tl: 1, conflicts: [ "railRider" ], agility: +1, cost: +100 },
        "ATV": { tl: 0, conflicts: [ "offRoader", "railRider", "tracks" ], traits: [ "ATV"], cost: +30 },
        "biotech": { tl: 0 },
        "fast": { tl: 0, conflicts: [ "slow", "supersonic" ], speed: +1, range: 0.5, cost: +100 },
        "floats": { tl: 4, speed: -1, cost: +20 },
        "foldingWings": { tl: 4, conflicts: [ "aerodyne" ], shipping: 0.75, cost: +20 },
        "hydrofoil": { tl: 3, conflicts: [ "AFV"], speed: +1, cost: +200 },
        "hypersonic": { tl: 8, conflicts: [ "openFrame", "openTopped", "supersonic"],
            requires: [ "jet" ], speedBand: "hypersonic", range: 0.5, cost: +400
        },
        "jetEngines": { tl: 6, speed: +1, range: 1.5, cost: +200 },
        "locomotive": { tl: 3, minSize: 20, agility: -1, cost: +50, traits: [ "unresponsive" ] },
        "monowheel": { tl: 9, conflicts: [ "tracks" ], agility: +2, speed: +1, shipping: 0.5, cost: +200 },
        "multiLegged": { tl: 8, agility: +1, cost: +100 },
        "offRoader": { tl: 0, conflicts: [ "ATV", "railRider", "tracks"], traits: [ "offRoader" ], cost: +15 },
        "openFrame": { tl: 0, conflicts: [ "hypersonic", "openTopped", "supersonic" ],
            minSize: 1, maxSize: 3, agility: +1, speed: +1, range: 0.8, shipping: 0.5, cost: -30
        },
        "openTopped": { tl: 0, conflicts: [ "AFV", "hypersonic", "openFrame", "supersonic" ],
            traits: [ "openTopped"], cost: -15
        },
        "ornithopter": { tl: 8, conflicts: [ "aerodyne" ], agility: +1, speed: -1, range: 0.75, shipping: 0.75, cost: +20 },
        "railRider": { tl: 1, conflicts: [ "agile", "ATV", "offRoader", "tracked" ], agility: -2, speed: +1, cost: +50 },
        "responsive": { tl: 0, conflicts: [ "unresponsive" ], traits: [ "responsive" ], range: 0.75, cost: +100 },
        "rigid": { tl: 4, range: 1.5, shipping: 5, cost: +200 },
        "slow": { tl: 0, conflicts: [ "fast" ], speed: -1, range: 1.5, cost: -25 },
        "smartWheels": { tl: 9, agility: +1, range: 1.1, cost: +130 },
        "STOL": { tl: 4, cost: +30 },
        "streamlined": { tl: 1, conflicts: [ "tunneller" ], agility: +1, speed: +1, cost: +200 },
        "supersonic": { tl: 6, conflicts: [ "fast", "hypersonic", "openFrame", "openTopped" ],
            speedBand: "supersonic", range: 0.8, cost: +200
        },
        "tiltEngines": { tl: 8, speed: -1, cost: +100, traits: [ "VTOL" ] },
        "tracks": { tl: 5, conflicts: [ "ATV", "monowheel", "offRoader" ], traits: [ "tracked"], speed: -1, speedOnce: true, cost: +100 },
        "tunneller": { tl: 7, conflicts: [ "streamlined" ], minSize: 20, agility: -1, speed: -1, cost: +800 },
        "unresponsive": { tl: 0, conflicts: [ "locomotive", "responsive" ], cost: -25, traits: [ "unresponsive "]}
    },
    TRAITS: {
        "AFV": { armour: 3 },
        "ATV": {},
        "offRoader": {},
        "openVehicle": {},
        "openTopped": {},
        "responsive": {},
        "tracked": {},
        "unresponsive": {},
        "VTOL": {}
    },
    ARMOUR: {
        "0": { base: 0, max: 10, spaces: 2.5, costArmour: 1000, costVehicle: 25 },
        "3": { base: 1, max: 15, spaces: 1.5, costArmour: 5000, costVehicle: 75 },
        "5": { base: 2, max: 20, spaces: 1, costArmour: 7500, costVehicle: 75 },
        "7": { base: 3, max: 30, spaces: 1, costArmour: 12500, costVehicle: 125 },
        "10": { base: 5, max: 40, spaces: 0.5, costArmour: 50000, costVehicle: 250 },
        "12": { base: 6, max: 50, spaces: 0.4, costArmour: 75000, costVehicle: 300 },
        "14": { base: 8, max: 60, spaces: 0.32, costArmour: 125000, costVehicle: 400 },
        "16": { base: 10, max: 80, spaces: 0.20, costArmour: 375000, costVehicle: 750 },
        "17": { base: 15, max: 100, spaces: 0.16, costArmour: 500000, costVehicle: 800 },
        "18": { base: 20, max: 160, spaces: 0.10, costArmour: 1000000, costVehicle: 1000 }
    },
    POWER: {
        "none": {
            secondary: {}
        },
        "standard": {
          tl: 3
        },
        "unpowered": {
            tl: 0, spaces: +50, speedBand: "stopped", cost: -80,
            conflicts: [ "gravVehicle", "hovercraft", "rotorcraft", "submersible", "walker" ]
        },
        "muscle": {
            tl: 0, spaces: +40, speedBand: "idle", cost: -70,
            conflicts: [ "airship", "gravVehicle", "hovercraft", "walker" ],
            secondary: { spaces: -5, costPerSpace: 100 }
        },
        "wind": {
            tl: 1, spaces: +20, speedBand: "idle", cost: -60, shipping: 2,
            conflicts: [ "gravVehicle", "hovercraft", "submersible", "walker" ],
            secondary: { spaces: -25, costPerSpace: 200 }
        },
        "wind5": {
            tl: 5, spaces: +20, speedBand: "verySlow", cost: -60, shipping: 2,
            conflicts: [ "gravVehicle", "hovercraft", "submersible", "walker" ],
            secondary: { spaces: -25, costPerSpace: 200 }
        },
        "wind9": {
            tl: 9, spaces: +20, speedBand: "slow", cost: -60, shipping: 2,
            conflicts: [ "gravVehicle", "hovercraft", "submersible", "walker" ],
            secondary: { spaces: -25, costPerSpace: 200 }
        },
        "grid": {
            tl: 4, spaces: +40, cost: 100,
            conflicts: [ "aeroplane", "airship", "gravVehicle", "hovercraft", "rotorcraft",
                "submersible", "watercraft"
            ],
            secondary: { spaces: -10, cost: 100 }
        },
        "beamed": {
            tl: 8, spaces: +30, cost: 10000,
            conflicts: [ "submersible" ],
            secondary: { spaces: -20, cost: 10000, minSpaces: 2 }
        },
        "fissionBasic": {
            tl: 6, spaces: -50, costPerSpace: 100000, powerPerSpace: 2, minSpaces: 10,
            conflicts: [],
            secondary: { spaces: -35 }
        },
        "fissionImproved": {
            tl: 7, spaces: -40, costPerSpace: 150000, powerPerSpace: 2, minSpaces: 10,
            conflicts: [],
            secondary: { spaces: -28 }
        },
        "fissionAdvanced": {
            tl: 8, spaces: -30, costPerSpace: 200000, powerPerSpace: 2, minSpaces: 10,
            conflicts: [],
            secondary: { spaces: -21 }
        },
        "fusionBasic": {
            tl: 8, spaces: -25, costPerSpace: 125000, powerPerSpace: 2.5, minSpaces: 10,
            conflicts: [],
            secondary: { spaces: -21 }
        },
        "fusionImproved": {
            tl: 12, spaces: -20, costPerSpace: 125000, powerPerSpace: 3.5, minSpaces: 10,
            conflicts: [],
            secondary: { spaces: -15 }
        },
        "fusionAdvanced": {
            tl: 15, spaces: -10, costPerSpace: 125000, powerPerSpace: 5, minSpaces: 10,
            conflicts: [],
            secondary: { spaces: -12 }
        },
        "antimatter": {
            tl: 20, spaces: -10, costPerSpace: 2500000, powerPerSpace: 25,
            conflicts: [],
            secondary: { spaces: -6 }
        },
        "fusionPlusBasic": {
            tl: 10, spaces: -10, costPerSpace: 15000, powerPerSpace: 1,
            conflicts: [],
            secondary: { spaces: -5 }
        },
        "fusionPlusImproved": {
            tl: 13, spaces: -10, costPerSpace: 25000, powerPerSpace: 2,
            conflicts: [],
            secondary: { spaces: -5 }
        },
        "fusionPlusAdvanced": {
            tl: 16, spaces: -10, costPerSpace: 50000, powerPerSpace: 3,
            conflicts: [],
            secondary: { spaces: -5 }
        },
        "solarBasic": {
            tl: 8, spaces: -20, costPerSpace: 50000,
            conflicts: [],
            secondary: { spaces: -10 }
        },
        "solarImproved": {
            tl: 8, spaces: -20, costPerSpace: 50000,
            conflicts: [],
            secondary: { spaces: -10 }
        },
        "solarAdvanced": {
            tl: 8, spaces: -20, costPerSpace: 50000,
            conflicts: [],
            secondary: { spaces: -10 }
        }
    },
    SPEED_MODIFICATIONS: {
        "faster1": { tl: 4, speed: +1, spaces: -20, limit: "orbital", cost: +100 },
        "faster2": { tl: 5, speed: +1, spaces: -20, limit: "orbital", cost: +100 },
        "faster3": { tl: 6, speed: +1, spaces: -20, limit: "orbital", cost: +100 },
        "slower1": { tl: 4, speed: -1, spaces: -10, limit: "idle", cost: -10 },
        "slower2": { tl: 5, speed: -1, spaces: -10, limit: "idle", cost: -10 },
        "slower3": { tl: 6, speed: -1, spaces: -10, limit: "idle", cost: -10 }
    },
    OPTIONS: {
        "general": {},
        "core": {},
        "control": {},
        "autopilot": {},
        "comms": {},
        "sensors": {},
        "armour": {},
        "weapon": {},
        "seating": {}
    }
};

MGT2.SHIP_CONFIGURATION = {
  "standard":    {
      "armour": 1.0, "cost": 1.0, "hull": 1.0, "volume": 1.0, "streamlined": "partial", "armourBonus": 0
  },
  "streamlined": {
      "armour": 1.2, "cost": 1.2, "hull": 1.0, "volume": 1.0, "streamlined": "yes", "armourBonus": 0
  },
  "dispersed":   {
      "armour": 2.0, "cost": 0.5, "hull": 0.9, "volume": 1.0, "streamlined": "no", "armourBonus": 0
  },
  "sphere": {
      "armour": 0.9, "cost": 1.1, "hull": 1.0, "volume": 1.0, "streamlined": "partial", "armourBonus": 0
  },
  "close": {
      "armour": 1.5, "cost": 0.8, "hull": 1.0, "volume": 1.0, "streamlined": "partial", "armourBonus": 0
  },
  "planetoid": {
      "armour": 1.0, "cost": 0.08, "hull": 1.25, "volume": 0.8, "streamlined": "no", "armourBonus": 2
  },
  "buffered": {
      "armour": 1.0, "cost": 0.08, "hull": 1.5, "volume": 0.65, "streamlined": "no", "armourBonus": 4
  }
};

MGT2.SPACE_RANGES = {
    "adjacent": { "distance": 1, "dm": 0 },
    "close": { "distance": 10, "dm": 0 },
    "short": { "distance": 1250, "dm": 1 },
    "medium": { "distance": 10000, "dm": 0 },
    "long": { "distance": 25000, "dm": -2 },
    "verylong": { "distance": 50000, "dm": -4 },
    "distant": { "distance": 300000, "dm": -6 },
    "verydistant": { "distance": 5000000, "dm": -12 },
    "far": { "distance": 1000000000, "dm": -18 }
}

MGT2.SPACE_MOUNTS = {
    "fixed": { "multiplier": 1, "hardpoints": 1 },
    "turret": { "multiplier": 1, "hardpoints": 1 },
    "barbette": { "multiplier": 3, "hardpoints": 1 },
    "bay.small": { "multiplier": 10, "hardpoints": 1 },
    "bay.medium": { "multiplier": 20, "hardpoints": 1 },
    "bay.large": { "multiplier": 100, "hardpoints": 5 },
    "spinal": { "multiplier": 1000, "hardpoints": 0.01 }
}

MGT2.SPACECRAFT_DEFENCES = {
    "meson": { "damageType": "meson", "skill": "gunner.screen" },
    "nuclear": { "damageType": "nuclear", "skill": "gunner.screen" },
    "blackGlobe": { "damageType": "all", "capacitors": true },
    "laserPD": { "damageType": "missile" },
    "gaussPD": { "damageType": "missile" },
    "repulsor": { "damagaType": "missile", "skill": "gunner.capital" }
}

MGT2.SPACECRAFT_ADVANCES = {
    "earlyPrototype": { "tl": -2, "tonnage": 2, "cost": 11, "modifications": -2 },
    "prototype": { "tl": -1, "tonnage": 1, "cost": 6, "modifications": -1 },
    "budget": { "tl": 0, "tonnage": 1, "cost": 0.75, "modifications": -1 },
    "standard": { "tl": 0, "tonnage": 1, "cost": 1, "modifications": 0 },
    "advanced": { "tl": 2, "tonnage": 1, "cost": 1.1, "modifications": 1 },
    "veryAdvanced": { "tl": 2, "tonnage": 1, "cost": 1.25, "modifications": 2 },
    "highTech": { "tl": 3, "tonnage": 1, "cost": 1.5, "modifications": 3 }
}

MGT2.SPACECRAFT_HULLS = {
    "reinforced": { "conflict": [ "light"], "cost": +50, "hits": 1.1 },
    "light": { "conflict": [ "reinforced"], "cost": -25, "hits": 0.9 },
    "military": { "cost": +25, "min": 5000 },
    "nonGravity": { "cost": -50, "max": 500000 },
    "basicStealth": { "tl": 8, "tonPc": 2, "tonCost": 0.04, "conflict": [ "improvedStealth", "enhancedStealth", "advancedStealth", "reflec" ]},
    "improvedStealth": { "tl": 10, "tonCost": 0.1, "conflict": [ "basicStealth", "enhancedStealth", "advancedStealth", "reflec" ]},
    "enhancedStealth": { "tl": 12, "tonCost": 0.5, "conflict": [ "basicStealth", "improvedStealth", "advancedStealth", "reflec" ]},
    "advancedStealth": { "tl": 14, "tonCost": 1, "conflict": [ "basicStealth", "improvedStealth", "enhancedStealth", "reflec" ]},
    "doubleHull": { },
    "hamsterCage": { },
    "heatShielding": { "tonCost": 100000 },
    "radiationShielding": { "tonCost": 0.025, "radiation": 500 },
    "reflec": { "laserProt": 3, "tonCost": 0.1, "conflict": [ "basicStealth", "improvedStealth", "enhancedStealth", "advancedStealth" ] },
    "solarCoating": {}
}

MGT2.SPACECRAFT_ADVANTAGES = {
   "j-drive": {
       "decreasedFuel": { "cost": 1, "fuel": -10, "multi": true },
       "earlyJump": { "cost": 1, "multi": true },
       "energyEfficient": { "cost": 1, "power": -25, "multi": true },
       "sizeReduction": { "cost": 1, "size": -10, "multi": true },
       "stealthJump": { "cost": 2 },
       "energyInefficient": { "cost": -1, "power": +30, "multi": true },
       "lateJump": { "cost": -1 },
       "increasedSize": { "cost": -1, "size": +25 }
   },
   "m-drive": {
       "energyEfficient": { "cost": 1, "power": -25, "multi": true },
       "sizeReduction": { "cost": 1, "size": -10, "multi": true },
       "energyInefficient": { "cost": -1, "power": +30, "multi": true },
       "limitedRange": { "cost": -1 },
       "increasedSize": { "cost": -1, "size": +25, "multi": true },
       "orbitalRange": { "cost": -2 }
   },
   "r-drive": {
       "fuelEfficient": { "cost": 1, "fuel": -20, "multi": true },
       "fuelInefficient": { "cost": -1, "fuel": +25, "multi": true }
   },
   "power": {
       "increasedPower": { "cost": 2, "output": +10, "multi": true },
       "sizeReduction": { "cost": 1, "size": -10, "multi": true },
       "energyInefficient": { "cost": -1, "output": -25, "multi": true },
       "increasedSize": { "cost": -1, "size": +25, "multi": true }
   }
};

MGT2.VEHICLE_CRITICALS = {
    "speed": [
        { "speedBand": "1" },
        { "speedBand": "1D3"},
        { "speedBand": "1D6" },
        { "speedBand": "1D6", "agility": "1" },
        { "speedBand": "0", "severity": "1" },
        { "speedBand": "0", "severity": "1D6" }
    ],
    "agility": [
        { "agility": "1" },
        { "agility": "1D3" },
        { "agility": "1D6" },
        { "steeringDisabled": true },
        { "speedBand": "0", "severity": "1", "steeringDisabled": true },
        { "speedBand": "0", "severity": "1D6", "steeringDisabled": true }
    ],
    "fuel": [
        { "leak": "2D6" },
        { "leak": "1D6 * 10" },
        { "leak": "50", "leakPerMinute": "10" },
        { "leakPerMinute": "50", "leakPerRound": "50" },
        { "explodes": true, "severity": "1" },
        { "explodes": true, "severity": "1D6" },
    ],
    "power": [
        { "speedBand": "1", "power": "10" },
        { "speedBand": "1D3", "power": "1D3 * 10" },
        { "speedBand": "1D6", "power": "1D6 * 10" },
        { "disabled": true, "speedBand": "0" },
        { "destroyed": true },
        { "destroyed": true, "severity": "1D6" }
    ],
    "armour": [
        { "armour": "1" },
        { "armour": "1D3" },
        { "armour": "1D6" },
        { "armour": "2D6" },
        { "armour": "0", "severity": "1" },
        { "armour": "0", "severity": "1D6" }
    ],
    "hull": [
        { "breach": "exposed" },
        { "breach": "exposed", "severity": 1 },
        { "breach": "compromised", "severity": "1D3" },
        { "breach": "compromised", "vehicleCompromised": "hours", "severity": "1D6" },
        { "breach": "compromised", "vehicleCompromised": "minutes", "severity": "1D6", "structure": "50" },
        { "breach": "compromised", "shattered": true, "severity": "1D6,1D6", "structure": "50" }
    ],
    "weapon": [
        { "weapon": "-2" },
        { "disabled": true },
        { "destroyed": true },
        { "destroyed": true, "severity": "1" },
        { "destroyed": true, "severity": "1D3" },
        { "destroyed": true, "severity": "1D6" }
    ],
    "cargo": [
        { "damaged": "10" },
        { "destroyed": "10" },
        { "destroyed": "1D3 * 10" },
        { "destroyed": "1D6 * 10", "severity": 1 },
        { "destroyed": "1D6 * 10", "severity": "1D3" },
        { "destroyed": "100", "severity": "1D6" }
    ],
    "occupants": [
        { "damage": "1,1D6" },
        { "damage": "1,2D6" },
        { "damage": "1D3,2D6" },
        { "damage": "1D6, 2D6" },
        { "damage": "1D6, 3D6" },
        { "damage": "1D6*1D6" }
    ],
    "equipment": [
        { "disabled": "1" },
        { "destroyed": "1" },
        { "destroyed": "1D3" },
        { "destroyed": "1D6", "severity": "1" },
        { "destroyed": "1D6", "severity": "1D3" },
        { "destroyed": "all", "severity": "1D6" }
    ],
    "operator": [
        { "damage": "1D6" },
        { "damage": "2D6" },
        { "damage": "3D6" },
        { "damage": "4D6", "severity": "1" },
        { "damage": "5D6", "severity": "1D3" },
        { "damage": "6D6", "severity": "1D6" }
    ]
}

MGT2.SPACECRAFT_CRITICALS = {
    "sensors": [
        { "sensorDM": -2 },
        { "sensorMax": "medium" },
        { "sensorMax": "short" },
        { "sensorMax": "close" },
        { "sensorMax": "adjacent" },
        { "sensorsDisabled": true }
    ],
    "powerPlant": [
        { "powerReduction": 10 },
        { "powerReduction": 20 },
        { "powerReduction": 70 },
        { "powerReduction": 100 },
        { "powerReduction": 100, "hull": "1" },
        { "powerReduction": 100, "hull": "1D6" }
    ],
    "fuel": [
        { "fuelLeak": "hour" },
        { "fuelLeak": "round" },
        { "lose": "1D6 * 10" },
        { "destroyed": true },
        { "destroyed": true, "hull": "1" },
        { "destroyed": true, "hull": "1D6" }
    ],
    "weapon": [
        { "weaponDM": -1 },
        { "disabled": true },
        { "destroyed": "1" },
        { "destroyed": "1", "hull": "1" },
        { "destroyed": "1D3", "hull": "1" },
        { "destroyed": "1D6", "hull": "1" }
    ],
    "armour": [
        { "armour": "1" },
        { "armour": "1D3" },
        { "armour": "1D6" },
        { "armour": "1D6" },
        { "armour": "2D6", "hull": "1" },
        { "armour": "2D6", "hull": "1" }
    ],
    "hull": [
        { "damage": "1D6" },
        { "damage": "2D6" },
        { "damage": "3D6" },
        { "damage": "4D6" },
        { "damage": "5D6" },
        { "damage": "6D6" }
    ],
    "mDrive": [
        { "pilotDM": -1 },
        { "pilotDM": -2, "thrust": -1 },
        { "pilotDM": -3, "thrust": -2 },
        { "pilotDM": -4, "thrust": -3 },
        { "disabled": true },
        { "disabled": true, "hull": "1" }
    ],
    "cargo": [
        { "cargoLoss": "10" },
        { "cargoLoss": "1D6 * 10" },
        { "cargoLoss": "2D6 * 10" },
        { "cargoLoss": "100" },
        { "cargoLoss": "100", "hull": "1" },
        { "cargoLoss": "100", "hull": "1" }
    ],
    "jDrive": [
        { "jumpDM": -2 },
        { "disabled": true },
        { "destroyed": true },
        { "destroyed": true, "hull": 1 },
        { "destroyed": true, "hull": 1 },
        { "destroyed": true, "hull": 1 }
    ],
    "crew": [
        { "crewDamaged": "1,1D6" },
        { "lifeSupportFails": "hours" },
        { "crewDamaged": "1D6,2D6" },
        { "lifeSupportFails": "rounds" },
        { "crewDamaged": "3D6" },
        { "lifeSupportFails": "immediate" }
    ],
    "bridge": [
        { "bridgeStation": true  },
        { "computer": "reboot" },
        { "computer": "damaged" },
        { "bridgeStation": true, "crewDamaged": "1,1D6 * 1D6" },
        { "computer": "destroyed" },
        { "bridgeStation": true, "crewDamaged": "1,1D6 * 1D6", "hull": 1 }
    ]
}

MGT2.SPACECRAFT_DAMAGE = {
  "fuelHour": {},
  "fuelRound": {},
  "powerPlant": {},
  "armour": {},
  "control": {},
  "thrust": {},
  "pilotDM": {},
  "jumpDM": {},
  "lifeSupport": {},
  "sensorDM": {},
  "sensorMax": {}
};

MGT2.getStatus = function(actor) {
  const data = actor.data.data;
  console.log(data);

};

MGT2.TRADE = {
    "codes": {
        "Ag": {},
        "As": {},
        "Ba": {},
        "De": {},
        "Fl": {},
        "Ga": {},
        "Hi": {},
        "Ht": {},
        "Ic": {},
        "In": {},
        "Lo": {},
        "Lt": {},
        "Na": {},
        "Ni": {},
        "Po": {},
        "Ri": {},
        "Va": {},
        "Wa": {}
    },
    "zones": {
        "Amber": {},
        "Red": {}
    }
}

MGT2.CHARACTERISTICS = {
  "STR": { "value": 7, "current": 7, "show": true,  "default": false  },
  "DEX": { "value": 7, "current": 7, "show": true,  "default": false  },
  "END": { "value": 7, "current": 7, "show": true,  "default": false  },
  "INT": { "value": 7, "current": 7, "show": true,  "default": false  },
  "EDU": { "value": 7, "current": 7, "show": true,  "default": false  },
  "SOC": { "value": 7, "current": 7, "show": true,  "default": false  },
  "CHA": { "value": 7, "current": 7, "show": false, "default": false  },
  "TER": { "value": 0, "current": 0, "show": false, "default": false  },
  "PSI": { "value": 0, "current": 0, "show": false, "default": false  },
  "WLT": { "value": 7, "current": 7, "show": false, "default": false  },
  "LCK": { "value": 7, "current": 7, "show": false, "default": false  },
  "MRL": { "value": 7, "current": 7, "show": false, "default": false  },
  "STY": { "value": 7, "current": 7, "show": false, "default": false  },
  "RES": { "value": 7, "current": 7, "show": false, "default": false  },
  "FOL": { "value": 0, "current": 0, "show": false, "default": false  },
  "REP": { "value": 0, "current": 0, "show": false, "default": false  }
};

MGT2.SKILLS = {
    "admin": { "default": "EDU", "background": true, "requires": "INT" },
    "advocate": { "default": "EDU", "requires": "INT" },
    "animals": { "default": "INT", "background": true, "requires": "INT",
      "specialities": {
        "handling": { "default": "DEX" },
        "veterinary": { "default": "EDU" },
        "training": { "default": "INT" }
      }
    },
    "art": { "default": "INT", "background": true, "requires": "INT",
      "specialities": {
        "performer": { },
        "holography": { },
        "instrument": { },
        "visualMedia": { },
        "write": { }
      }
    },
    "astrogation": { "default": "EDU", "requires": "INT" },
    "athletics": { "default": "DEX", "background": true, "creature": true, "requires": "DEX",
      "specialities": {
        "dexterity": { "default": "DEX", "combat": true },
        "endurance": { "default": "END" },
        "strength": { "default": "STR", "combat": true }
      }
    },
    "broker": { "default": "INT", "requires": "INT" },
    "carouse": { "default": "SOC", "background": true, "requires": "INT" },
    "deception": { "default": "INT", "requires": "INT", "creature": true },
    "diplomat": { "default": "SOC", "requires": "INT" },
    "drive": { "default": "DEX", "background": true, "requires": "DEX",
      "specialities": {
        "hovercraft": { },
        "mole": { },
        "track": { },
        "walker": { },
        "wheel": { }
      }
    },
    "electronics": { "default": "EDU", "background": true, "requires": "INT",
      "specialities": {
        "comms": {  },
        "computers": {  },
        "remoteOps": {  },
        "sensors": {  }
      }
    },
    "engineer": { "default": "EDU", "requires": "INT",
      "specialities": {
        "mDrive": {  },
        "jDrive": {  },
        "lifeSupport": {  },
        "power": { }
      }
    },
    "explosives": {
      "default": "EDU",
      "requires": "INT",
      "combat": true
    },
    "flyer": { "default": "DEX", "background": true, "requires": "DEX", "specialities": {
        "airship": { }, "grav": { }, "ornithopter": { }, "rotor": { }, "wing": { } }
    },
    "gambler": { "default": "INT", "requires": "INT"  },
    "gunner": { "default": "DEX", "requires": "INT", "specialities": {
        "turret": { "combat": true },
        "ortillery": { "combat": true },
        "screen": { "combat": true },
        "capital": { "default": "INT", "combat": true }
      }
    },
    "guncombat": { "default": "DEX", "requires": "DEX", "creature": true,
      "specialities": {
        "archaic": {
          "combat": true
        },
        "energy": {
          "combat": true
        },
        "slug": {
          "combat": true
        }
      }
    },
    "heavyweapons": {
      "default": "DEX",
      "requires": "INT",
      "specialities": {
        "artillery": {
          "combat": true
        },
        "portable": {
          "combat": true
        },
        "vehicle": {
          "combat": true
        }
      }
    },
    "independence": {
      "default": "INT",
      "requires": "TER"
    },
    "investigate": {
      "default": "INT",
      "requires": "INT"
    },
    "jackofalltrades": {
      "default": "INT",
      "requires": "INT"
    },
    "language": {
      "default": "EDU",
      "background": true,
      "requires": "INT",
      "specialities": {
        "galanglic": {
        },
        "vilani": {
        },
        "zdetl": {
        },
        "oynprith": {
        },
        "trokh": {
        },
        "gvegh": {
        }
      }
    },
    "leadership": {
      "default": "SOC",
      "requires": "INT"
    },
    "mechanic": {
      "default": "EDU",
      "background": true,
      "requires": "INT"
    },
    "medic": {
      "default": "EDU",
      "background": true,
      "requires": "INT"
    },
    "melee": {
      "default": "DEX",
      "requires": "DEX",
      "creature": true,
      "specialities": {
        "unarmed": {
          "combat": true
        },
        "blade": {
          "combat": true
        },
        "bludgeon": {
          "combat": true
        },
        "natural": {
          "combat": true
        }
      }
    },
    "navigation": {
      "default": "INT",
      "requires": "INT"
    },
    "persuade": {
      "default": "SOC",
      "requires": "INT",
      "creature": true
    },
    "pilot": {
      "default": "DEX",
      "requires": "INT",
      "specialities": {
        "smallCraft": {
        },
        "spacecraft": {
        },
        "capitalShips": {
        }
      }
    },
    "profession": {
      "default": "INT",
      "background": true,
      "requires": "INT",
      "individual": true,
      "specialities": {
        "belter": {
        },
        "biologicals": {
        },
        "civilEngineering": {
        },
        "construction": {
        },
        "hydroponics": {
        },
        "polymers": {
        },
        "robotics": {
        }
      }
    },
    "recon": {
      "default": "INT",
      "requires": "INT",
      "creature": true
    },
    "science": {
      "default": "EDU",
      "background": true,
      "requires": "INT",
      "specialities": {
        "archaeology": {
        },
        "astronomy": {
        },
        "biology": {
        },
        "chemistry": {
        },
        "cosmology": {
        },
        "cybernetics": {
        },
        "economics": {
        },
        "genetics": {
        },
        "history": {
        },
        "linguistics": {
        },
        "philosophy": {
        },
        "physics": {
        },
        "planetology": {
        },
        "psionicology": {
        },
        "psychology": {
        },
        "robotics": {
        },
        "sophontology": {
        },
        "xenology": {
        }
      }
    },
    "seafarer": {      "default": "INT",      "background": true,      "requires": "INT",      "specialities": {
      "oceanShips": { },
        "personal": { },
        "sail": { },
        "submarine": { }
      }
    },
    "stealth": { "default": "DEX", "requires": "INT", "creature": true },
    "steward": { "default": "SOC", "requires": "INT" },
    "streetwise": { "default": "INT", "background": true, "requires": "INT" },
    "survival": { "default": "EDU", "background": true, "requires": "INT", "creature": true },
    "tactics": { "default": "EDU",  "requires": "INT", "specialities": { "military": { }, "naval": { } } },
    "vaccsuit": { "default": "DEX", "background": true, "requires": "INT" },
    "telepathy": { "default": "PSI", "requires": "PSI", "trait": "psionic", "icon": "systems/mgt2e/icons/skills/psi.svg"    },
    "clairvoyance": { "default": "PSI", "requires": "PSI", "trait": "psionic", "icon": "systems/mgt2e/icons/skills/psi.svg"    },
    "telekinesis": { "default": "PSI", "requires": "PSI", "trait": "psionic", "icon": "systems/mgt2e/icons/skills/psi.svg"    },
    "awareness": { "default": "PSI", "requires": "PSI", "trait": "psionic", "icon": "systems/mgt2e/icons/skills/psi.svg"    },
    "teleportation": { "default": "PSI", "requires": "PSI", "trait": "psionic", "icon": "systems/mgt2e/icons/skills/psi.svg"    },
    "untrained": { "default": "INT", "requires": "XXX" }
};

MGT2.getDefaultSkills = function() {
    let skills = MGT2.SKILLS;

    let actorName = game.settings.get("mgt2e", "defaultTraveller");
    if (actorName && game.actors.getName(actorName)?.type === "traveller") {
        skills = game.actors.getName(actorName).system.skills;
    }
    // Return clone, so that modifying the returned skill list doesn't
    // modify skills for everybody else.
    return foundry.utils.deepClone(skills);
};

MGT2.getFqnSkillLabel = function(skillFqn, skills) {
    if (!skills) {
        skills = MGT2.getDefaultSkills();
    }
    const skillId = skillFqn.split(".")[0];
    const specId = skillFqn.split(".")[1];
    let   label = "?";

    const skill = skills[skillId];
    if (skill) {
        if (skill.label) {
            label = skill.label;
        } else {
            label = game.i18n.localize("MGT2.Skills." + skillId);
        }
        if (specId && skill.specialities[specId]) {
            const spec = skill.specialities[specId];
            if (spec.label) {
                label = `${label} (${spec.label})`;
            } else {
                label = `${label} (${game.i18n.localize("MGT2.Skills." + specId)})`;
            }
        }
    }

    return label;
}

MGT2.EFFECT_TYPES = {
  "CHA_AUG": "chaAug",
  "CHA_BASE": "chaBase",
  "CHA_DM": "chaDM",
  "CHA_BOON": "chaBoon",
  "CHA_BANE": "chaBane",
  "SKILL_AUG": "skillAug",
  "SKILL_DM": "skillDM",
  "SKILL_EXPERT": "skillExpert",
  "DM": "miscDM",
  "VEHICLE": "vehicle"
};

MGT2.EFFECTS = {
  "chaAug": { "targets": "char", "value": true, "property": "augment", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
  "chaBase": { "targets": "char", "value": true, "property": "value", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
  "chaDM": { "targets": "char", "value": true, "property": "augdm", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
  "chaBoon": { "targets": "char", "value": false, "property": "boon", mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE },
  "chaBane":  { "targets": "char", "value": false, "property": "bane", mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE },
  "chaMin": { "targets": "char", "value": true, "property": "min", mode: CONST.ACTIVE_EFFECT_MODES.OVERRIDE },
  "skillAug":  { "targets": "skills", "value": true, "property": "augment", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
  "skillDM": { "targets": "skills", "value": true, "property": "augdm", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
  "skillExpert": { "targets": "skills", "value": true, "property": "expert", mode: CONST.ACTIVE_EFFECT_MODES.UPGRADE },
  "miscDM": { "targets": "misc", "value": true, "property": "effect", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
  "vehicle": { "targets": "vehicle", "value": true, property: "effect", mode: CONST.ACTIVE_EFFECT_MODES.ADD }
};

MGT2.SOFTWARE_EFFECTS = {
    "spacecraft": {
        "type": [ "generic", "interface", "bonus" ],
        "bonus": {
            "evade": "system.spacecraft.modifiers.evadeDM",
            "init": "system.spacecraft.modifiers.initDM",
            "fireControl": "system.spacecraft.modifiers.fcDM"
        }
    },
    "personal": {
        "type": [ "generic", "interface", "bonus" ],
        "bonus": {
            "chaDM": { "targets": "char", "value": true, "property": "augdm", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
            "skillAug":  { "targets": "skills", "value": true, "property": "augment", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
            "skillDM": { "targets": "skills", "value": true, "property": "augdm", mode: CONST.ACTIVE_EFFECT_MODES.ADD },
            "skillExpert": { "targets": "skills", "value": true, "property": "expert", mode: CONST.ACTIVE_EFFECT_MODES.UPGRADE }
        }
    }
}
MGT2.COMPUTERS = {
  "techLevel": {
    "7": { computer: 5, core: 0 },
    "8": { computer: 5, core: 0 },
    "9": { computer: 10, core: 40 },
    "10": { computer: 10, core: 50 },
    "11": { computer: 15, core: 60 },
    "12": { computer: 20, core: 70 },
    "13": { computer: 25, core: 80 },
    "14": { computer: 30, core: 90 },
    "15": { computer: 35, core: 100 }
  }
};

MGT2.WEAPONS = {
    "energyTypes": [ "laser", "plasma", "fire", "energy", "cutting", "meson", "nuclear", "psionic" ],
    "traits": {
        "accurate": { "scale": "traveller", "conflict": [ "inaccurate" ]},
        "artillery": { "scale": "traveller" },
        "ap": {  "value": 1, "min": 1, "max": 999, "conflict": [ "loPen", "spinal" ] },
        "auto": {  "value": 2, "min": 2, "max": 99, "conflict": [ "oneUse" ] },
        "blast": { "scale": "traveller", "value": 1, "min": 1, "max": 10000 },
        "bulky": { "scale": "traveller", "conflict": [ "veryBulky" ] },
        "chainReaction": { "scale": "spacecraft" },
        "dangerous": { "scale": "traveller", "conflict": [ "veryDangerous" ] },
        "destructive": { },
        "fire": { "scale": "traveller" },
        "inaccurate": { "scale": "traveller", "conflict": [ "accurate"] },
        "ion": { "scale": "spacecraft" },
        "longRange": { "scale": "spacecraft" },
        "laserSight": { "scale": "traveller" },
        "linked": { "scale": "traveller", "conflict": [ "oneUse", "missile" ] },
        "loPen": { "value": 2, "min": 2, "max": 99, "conflict": [ "ap" ] },
        "missile": { "scale": "spacecraft", "value": 1, "min": 1, "max": 120 },
        "oneUse": { "conflict": [ "auto", "linked" ] },
        "orbitalBombardment": { "scale": "spacecraft" },
        "orbitalStrike": { "scale": "spacecraft" },
        "protection": { "scale": "traveller", "value": 1, "min": 1, "max": 20 },
        "psiDmg": { "value": 1, "min": 1, "max": 10 },
        "psiAp": { "value": 1, "min": 1, "max": 10 },
        "radiation": { "scale": "any" },
        "reductor": { "scale": "spacecraft" },
        "scope": { "scale": "traveller" },
        "shield": { "scale": "traveller", "value": 0, "min": 0, "max": 6 },
        "silent": { "scale": "traveller" },
        "smart": { },
        "smasher": { "scale": "traveller" },
        "spinal": { "scale": "spacecraft", "value": 3, "min": 1, "max": 5, "conflict": [ "ap"] },
        "stun": { "scale": "traveller" },
        "thrust": { "scale": "spacecraft", "value": 10, "min": 1, "max": 20 },
        "torpedo": { "scale": "spacecraft" },
        "veryBulky": { "scale": "traveller", "conflict": [ "bulky" ] },
        "veryDangerous": { "scale": "traveller", "conflict": [ "dangerous" ] },
        "zeroG": { "scale": "traveller" }
    }
}

MGT2.CREATURES = {
  "behaviours": {
    "herbivore": { "skills": [], "group": "diet" },
    "omnivore": { "skills": [], "group": "diet" },
    "carnivore": { "skills": [], "group": "diet" },
    "scavenger": { "skills": [], "group": "diet" },
    "metal": { "skills": [], "group": "diet" },
    "carrionEater": { "skills": ["recon"] },
    "chaser": { "skills": [ "athletics.dexterity", "athletics.endurance" ] },
    "eater": { "skills": [ ] },
    "filter": { "skills": [ ] },
    "gatherer": { "skills": [ "stealth" ] },
    "grazer": { "skills": [ ] },
    "hunter": { "skills": [ "survival" ] },
    "hijacker": { "skills": [ ] },
    "inexplicable": { "skills": [ ] },
    "intimidator": { "skills": [ "persuade" ] },
    "killer": { "skills": [ "melee.natural" ] },
    "intermittent": { "skills": [ ] },
    "mindless": { "skills": [ ] },
    "pouncer": { "skills": [ "stealth", "recon", "athletic.dexterity", "athletics.strength" ] },
    "reducer": { "skills": [ ] },
    "siren": { "skills": [ "deception" ] },
    "sophont": { "skills": [ ] },
    "trapper": { "skills": [ ] }
  },
  "traits": {
    "alarm": { },
    "amphibious": {},
    "camouflaged": { "skills": [ { skill: "stealth", bonus: 2 }] },
    "composite": { },
    "clever": { },
    "diseased": {},
    "dispersed": {},
    "echolocation": {},
    "energy": {},
    "explosive": {},
    "fastMetabolism": { "set": "initiative.base", "min": 1, "max": 6, "conflict": "slowMetabolism" },
    "floater": {},
    "flyer": { "default": 3, "choices": [ "idle", "verySlow", "slow", "medium", "high", "fast", "veryFast", "subsonic", "supersonic", "hypersonic" ]},
    "gigantic": { },
    "gossamer": {},
    "heightenedSenses": { "skills": [ { "skill": "recon", "bonus": 1 }, { "skill": "survival", "bonus": 1 }] },
    "iuVision": {},
    "ornery": {},
    "particulate": {  },
    "psionic": { "value": 7, "characteristic": "PSI" },
    "slowMetabolism": { "set": "initiative.base", "min": -6, "max": -1, "conflict": "fastMetabolism" },
    "strange": {},
    "tough": {},
    "toxic": {},
    "vacuum": {}
  },
  "sizes": {
    "-4": { "label": "small", "damage": "1", "minHits": 1, "maxHits": 2, "width": 0.5 },
    "-3": { "label": "small", "damage": "1D3", "minHits": 3, "maxHits": 5, "width": 0.5 },
    "-2": { "label": "small", "damage": "1D3", "minHits": 6, "maxHits": 7, "width": 0.5 },
    "-1": { "label": "small", "damage": "1D6", "minHits": 8, "maxHits": 13, "width": 1 },
    "0": { "label": "medium", "damage": "1D6", "minHits": 14, "maxHits": 28, "width": 1 },
    "1": { "label": "large", "damage": "2D6", "minHits": 29, "maxHits": 35, "width": 2 },
    "2": { "label": "large", "damage": "3D6", "minHits": 36, "maxHits": 49, "width": 2 },
    "3": { "label": "large", "damage": "4D6", "minHits": 50, "maxHits": 70, "width": 2 },
    "4": { "label": "large", "damage": "5D6", "minHits": 71, "maxHits": 90, "width": 3 },
    "5": { "label": "large", "damage": "6D6", "minHits": 91, "maxHits": 125, "width": 3 },
    "6": { "label": "large", "damage": "7D6", "minHits": 125, "maxHits": 250, "width": 4 }
  }
};

MGT2.WORLD = {
    "starport": {
        "A": { "berthCost": "1D6 * 1000", "fuel": true, "refined": true, "techBonus": 6 },
        "B": { "berthCost": "1D6 * 500", "fuel": true, "refined": true, "techBonus": 4 },
        "C": { "berthCost": "1D6 * 100", "fuel": true, "refined": false, "techBonus": 2 },
        "D": { "berthCost": "1D6 * 10", "fuel": true, "refined": false, "techBonus": 0 },
        "E": { "berthCost": "0", "fuel": false, "refined": false, "techBonus": 0 },
        "X": { "berthCost": "0", "fuel": false, "refined": false, "techBonus": -4 }
    },
    "size": {
        0: { "diameter": "< 1,000km", "techBonus": 2 },
        1: { "diameter": "1,600km", "techBonus": 2 },
        2: { "diameter": "3,200km", "techBonus": 1  },
        3: { "diameter": "4,800km", "techBonus": 1  },
        4: { "diameter": "6,400km", "techBonus": 1  },
        5: { "diameter": "8,000km"  },
        6: { "diameter": "9,600km"  },
        7: { "diameter": "11,200km"  },
        8: { "diameter": "12,800km"  },
        9: { "diameter": "14,400km"  },
        10: { "diameter": "16,000km"  },
        11: { "diameter": "17,600km"  },
        12: { "diameter": "19,200km"  },
        13: { "diameter": "20,800km"  },
        14: { "diameter": "22,400km"  },
        15: { "diameter": "24,000km"  }
    },
    "atmosphere": {
        0: { "techBonus": 1 },
        1: { "techBonus": 1  },
        2: { "techBonus": 1  },
        3: { "techBonus": 1  },
        4: {  },
        5: {  },
        6: {  },
        7: {  },
        8: {  },
        9: {  },
        10: { "techBonus": 1  },
        11: { "techBonus": 1  },
        12: { "techBonus": 1  },
        13: { "techBonus": 1  },
        14: { "techBonus": 1  },
        15: { "techBonus": 1  },
        16: { },
        17: { }
    },
    "hydrographics": {
        0: { "techBonus": 1  },
        1: {  },
        2: {  },
        3: {  },
        4: {  },
        5: {  },
        6: {  },
        7: {  },
        8: {  },
        9: { "techBonus": 1  },
        10: { "techBonus": 2  }
    },
    "population": {
        0: { "range": 0 },
        1: { "range": 10, "techBonus": 1  },
        2: { "range": 100, "techBonus": 1  },
        3: { "range": 1000, "techBonus": 1  },
        4: { "range": 10000, "techBonus": 1  },
        5: { "range": 100000, "techBonus": 1  },
        6: { "range": 1000000  },
        7: { "range": 10000000  },
        8: { "range": 100000000, "techBonus": 1  },
        9: { "range": 1000000000, "techBonus": 2  },
        10: { "range": 10000000000, "techBonus": 4  },
        11: { "range": 100000000000  },
        12: { "range": 1000000000000  }
    },
    "government": {
        0: { "techBonus": 1 },
        1: {  },
        2: {  },
        3: {  },
        4: {  },
        5: { "techBonus": 1 },
        6: {  },
        7: { "techBonus": 2 },
        8: {  },
        9: {  },
        10: {  },
        11: {  },
        12: {  },
        13: { "techBonus": -2 },
        14: { "techBonus": -2 },
        15: {  }
    },
    "lawLevel": {
        0: {  },
        1: {  },
        2: {  },
        3: {  },
        4: {  },
        5: {  },
        6: {  },
        7: {  },
        8: {  },
        9: {  },
        10: { },
        11: { },
        12: { },
        13: { },
        14: { },
        15: { },
        16: { },
        17: { },
        18: { }
    },
    "techLevel": {
        0: {  },
        1: {  },
        2: {  },
        3: {  },
        4: {  },
        5: {  },
        6: {  },
        7: {  },
        8: {  },
        9: {  },
        10: {  },
        11: {  },
        12: {  },
        13: {  },
        14: {  },
        15: {  },
        16: {  }
    },
    "bases": {
        "C": {},
        "D": {},
        "M": {},
        "N": {},
        "S": {},
        "W": {}
    },
    "stellar": {
        "luminosity": [ "Ia", "Ib", "II", "III", "IV", "V", "VI" ],
        "hr": [ "O", "B", "A", "F", "G", "K", "M", "BD", "D" ]
    }
}

MGT2.WORLD_DATA = {
    "factionStrength": {
        "obscure": {},
        "fringe": {},
        "minor": {},
        "notable": {},
        "significant": {},
        "overwhelming": {}
    }
}
