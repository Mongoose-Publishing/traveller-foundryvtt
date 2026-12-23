/**
 * Get the l10n'd label for a skill. If a label is set directly on the skill,
 * we use that. This is used for custom skills.
 *
 * @param skill     Skill to get label for.
 * @returns {string|*}
 */

import {MGT2} from "./config.mjs";

const { renderTemplate } = foundry.applications.handlebars;
const TextEditor = foundry.applications.ux.TextEditor;

export function isNonZero(value) {
    if (!value) {
        return false;
    }
    return value && !Number.isNaN(parseInt(value));
}

export function isNumber(value) {
    if (!value) {
        return false;
    }
    return !Number.isNaN(parseInt(value));
}

export function toFloat(number) {
    number = "" + parseFloat(number).toFixed(4);
    number = number.replaceAll(/0+$/g, "");
    number = number.replaceAll(/\.$/g, "");

    return number;
}

export function choose(values) {
    let i = parseInt(Math.random() * (values.length));
    return values[i];
}

export function getFloat(number) {
    let value = parseFloat(number);
    if (isNaN(value)) {
        value = 0;
    }
    return value;
}

// Really basic dice rolling functions
export async function roll(dice) {
    const roll = await new Roll(dice, null).evaluate();
    return parseInt(roll.total);
}
export async function roll1D6() {
    const roll = await new Roll("1D6", null).evaluate();
    return parseInt(roll.total);
}
export async function roll2D6() {
    const roll = await new Roll("2D6", null).evaluate();
    return parseInt(roll.total);
}

export function skillLabel(skill, skillId) {
    if (!skill) {
        return "";
    }
    if (skill.label && skill.label.length > 0) {
        return skill.label;
    } else {
        if (!skillId) skillId = skill.id;
        let label = game.i18n.localize("MGT2.Skills." + skillId);
        if (label.indexOf("MGT2.Skills.") === 0) {
            label = skillId;
        }
        return label;
    }
}

export function getSkillValue(actor, skill, speciality) {
    const data = actor.system;

    if (skill) {
        if (skill.indexOf(".") > -1) {
            speciality = skill.split(".")[1];
            skill = skill.split(".")[0];
        }
        let value = (data.skills["jackofalltrades"]?.trained)?parseInt(data.skills["jackofalltrades"].value) - 3:-3;
        if (data.skills[skill] && data.skills[skill].trained) {
            value = data.skills[skill].value;
            if (speciality) {
                if (skill.individual && !data.skills[skill].specialities[speciality].trained) {
                    // Treat as untrained.
                } else {
                    value = data.skills[skill].specialities[speciality].value;
                }
            }
        }
        return parseInt(value);
    }
    return -3;
}
export function hasTrait(traits, trait) {
    if (traits) {
        const regex = new RegExp(`(^|[, ])${trait}[^,]*($|[, ])`, 'gi');
        return traits.match(regex) != null;
    } else {
        return false;
    }
}

export function getTraitValue(traits, trait) {
    if (!traits || ! trait) {
        return 0;
    }
    traits = traits.toLowerCase();
    trait = trait.toLowerCase();

    if (traits.indexOf(trait) > -1) {
        traits = traits.substring(traits.indexOf(trait));
        traits = traits.replace(/[a-z]* *([0-9]*).*/, "$1");
        return parseInt(traits);
    }
    return 0;
}

export function printWeaponTraits(traits) {
    let text = "";
    if (traits) {
        const list = traits.split(",");
        for (let t of list) {
            const trait = t.replaceAll(/[^a-zA-Z]/g, "");
            const value = t.replaceAll(/[^0-9]/g, "");
            if (CONFIG.MGT2.WEAPONS.traits[trait]) {
                let label = game.i18n.localize("MGT2.Item.WeaponTrait.Label." + trait);
                if (text) {
                    text += ", ";
                }
                text += label;
                if (value) {
                    text += " " + value;
                }
            }
        }
    }
    return text;
}

export async function rollAttack(actor, weapon, attackOptions) {
    const   system = actor?actor.system:null;
    let     content = "Attack";

    if (!attackOptions.dm) {
        attackOptions.dm = 0;
    }
    if (!attackOptions.skillDM) {
        attackOptions.skillDM = 0;
    }

    let baseRange = weapon?weapon.system.weapon.range:0;
    let rangeBand = null;
    let rangeDistance = baseRange;
    let rangeUnit = "m";
    if (attackOptions.rangeDM !== undefined && attackOptions.rangeDM !== null && !attackOptions.isParry) {
        switch (attackOptions.rangeDM) {
            case +1:
                rangeBand = "Short";
                rangeDistance = parseInt(rangeDistance / 4);
                break;
            case 0:
                rangeBand = "Medium";
                break;
            case -2:
                rangeBand = "Long";
                rangeDistance = parseInt(rangeDistance * 2);
                break;
            case -4:
                rangeBand = "Extreme";
                rangeDistance = parseInt(rangeDistance * 4);
                break;
        }
        if (weapon.system.weapon.scale === "vehicle") {
            rangeUnit = "km";
        }
    }

    // Normal, Boon or Bane dice roll.
    let dice = "2D6";
    if (attackOptions.rollType === "boon") {
        dice = "3D6k2";
    } else if (attackOptions.rollType === "bane") {
        dice = "3D6kl2";
    }

    if (attackOptions.skillDM !== 0) {
        dice += ` + ${attackOptions.skillDM}[Skill]`;
    }
    if (system) {
        if (system.modifiers && (parseInt(system.modifiers.encumbrance.dm)||0) !== 0) {
            dice += ` - ${Math.abs(parseInt(system.modifiers.encumbrance.dm))}[Enc]`;
        }
        if (baseRange === 0) {
            if (system.modifiers && system.modifiers.melee.dm !== 0) {
                if (system.modifiers.melee.dm > 0) {
                    dice += ` + ${parseInt(system.modifiers.melee.dm)}[Melee]`;
                } else {
                    dice += ` - ${Math.abs(parseInt(system.modifiers.melee.dm))}[Melee]`;
                }
            }
        } else {
            if (system.modifiers && system.modifiers.guncombat.dm !== 0 && weapon.system.weapon.skill.indexOf("guncombat") === 0) {
                if (system.modifiers.guncombat.dm > 0) {
                    dice += ` + ${parseInt(system.modifiers.guncombat.dm)}[Guns]`;
                } else {
                    dice += ` - ${Math.abs(parseInt(system.modifiers.guncombat.dm))}[Guns]`;
                }
            }
        }
        if (system.modifiers && (parseInt(system.modifiers.physical.dm) || 0) !== 0) {
            if (system.modifiers.physical.dm > 0) {
                dice += ` + ${parseInt(system.modifiers.physical.dm)}[Phy]`;
            } else if (system.modifiers.physical.dm < 0) {
                dice += ` - ${Math.abs(parseInt(system.modifiers.physical.dm))}[Phy]`;
            }
        }
    }
    if (actor && actor.getEffect("reaction")) {
        const react = Math.abs(parseInt(actor.getEffect("reaction").getFlag("mgt2e", "value")) ||0);
        if (react !== 0) {
            dice += ` - ${react}[Reaction]`;
        }
    }

    if (weapon && weapon.system.weapon.attackBonus) {
        const attackBonus = parseInt(weapon.system.weapon.attackBonus);
        if (attackBonus !== 0) {
            dice += " + " + attackBonus;
        }
    }

    // Header information
    content = `<div class="attack-message">`;
    if (weapon) {
        content += `<h2>${weapon.name} ${(baseRange > 0 && rangeBand) ? (" @ " + rangeDistance + rangeUnit) : ""}</h2>`;
    } else if (attackOptions.title) {
        content += `<h2>${attackOptions.title}</h2>`
    }
    content += `<div class="message-content"><div>`;
    if (actor) {
        content += `<img class="skillcheck-thumb" alt="${actor.name}" src="${actor.thumbnail}"/>`;
    }
    if (weapon) {
        content += `<img class="skillcheck-thumb" alt="${weapon.name}" src="${weapon.img}"/>`;
        content += `<b>${game.i18n.localize("MGT2.SkillDM")}:</b> ${attackOptions.skillDM}`;
        if (attackOptions.dm && parseInt(attackOptions.dm) < 0) {
            content += " " + attackOptions.dm;
        } else if (attackOptions.dm && parseInt(attackOptions.dm) > 0) {
            content += " +" + attackOptions.dm;
        }
        if (attackOptions.rollType && attackOptions.rollType === "boon") {
            content += "<span class='boon'> (boon)</span>";
        } else if (attackOptions.rollType && attackOptions.rollType === "bane") {
            content += "<span class='bane'> (bane)</span>";
        }
        content += "<br/>";
    } else if (attackOptions.description) {
        content += `<div class="skill-description">${attackOptions.description}</div>`;
    }
    // Work out damage.
    let dmg = weapon?weapon.system.weapon.damage:attackOptions.damage;
    let damageType = weapon?weapon.system.weapon.damageType:"standard";
    if (!damageType) {
        damageType = "standard";
    }
    if (attackOptions.damageType) {
        damageType = attackOptions.damageType;
    }

    let traits = weapon?weapon.system.weapon.traits:"";
    if (attackOptions.traits) {
        if (traits.length > 0) {
            traits = ", " + attackOptions.traits;
        } else {
            traits = attackOptions.traits;
        }
    }
    let destructive = false;
    let bonusPsiAP = 0;
    if (weapon || traits) {
        if (hasTrait(traits, "psiDmg")) {
            let psi = attackOptions.psiDM;
            let psiDmg = getTraitValue(traits, "psiDmg");
            let bonus = 0;
            if (attackOptions.psiDM) {
                bonus += psi * psiDmg;
            }
            if (attackOptions.psiPoints) {
                bonus += attackOptions.psiPoints * psiDmg;
            }
            if (bonus) {
                dmg += ` + ${bonus}[PSI]`;
            }
        }
        if (hasTrait(traits,"psiAp")) {
            let psi = attackOptions.psiDM;
            let psiAp = getTraitValue(traits, "psiAp");
            if (attackOptions.psiDM) {
                bonusPsiAP += psi * psiAp;
            }
            if (attackOptions.psiPoints) {
                bonusPsiAP += attackOptions.psiPoints * psiAp;
            }
        }

        destructive = hasTrait(traits,"destructive");
        let damageBonus = weapon?weapon.system.weapon.damageBonus:null;
        if (damageBonus && actor && actor.system.characteristics && actor.system.characteristics[damageBonus]) {
            damageBonus = actor.system.characteristics[damageBonus].dm;
            if (damageBonus > 0) {
                dmg += " +" + damageBonus;
            } else if (damageBonus < 0) {
                dmg += " " + damageBonus;
            }
        }

        if (!attackOptions.isParry) {
            let scale = "";
            if (weapon && weapon.system.weapon.scale === "spacecraft") {
                scale = " [Spacecraft]";
            }
            content += `<b>${game.i18n.localize("MGT2.Damage")}:</b> ${dmg.toUpperCase()}${scale} ${(damageType === "standard") ? "" : (" (" + damageType + ")")}<br/>`;
            if (baseRange > 0) {
                content += `<b>${game.i18n.localize("MGT2.Range")}:</b> ${baseRange}${rangeUnit}<br/>`;
            } else {
                content += `<b>${game.i18n.localize("MGT2.Melee")}</b><br/>`;
            }
        }
        if (traits && traits !== "") {
            content += `<b>${game.i18n.localize("MGT2.Item.WeaponTraits")}:</b> ${printWeaponTraits(traits)}<br/>`
        } else {
            traits = "";
        }
    } else {
        let scale = "";
        if (attackOptions.scale === "spacecraft") {
            scale = " [Spacecraft]";
        }
        content += `<b>Damage:</b> ${dmg.toUpperCase()}${scale} ${(damageType === "standard") ? "" : (" (" + damageType + ")")}<br/>`;
    }
    content += '</div>';
    // End of header.

    if (actor && actor.system.characteristics) {
        let str = parseInt(actor.system["STR"]);
        let bulky = 0;
        if (hasTrait(traits, "veryBulky")) {
            if (str < 2) {
                bulky = (2 - str);
            }
        } else if (hasTrait(traits, "bulky")) {
            if (str < 1) {
                bulky =  (1 - str);
            }
        }
        if (bulky > 0) {
            content += `<b>${game.i18n.localize("MGT2.Item.WeaponTrait.Label.bulky")}:</b> -${bulky}`;
            attackOptions.dm -= bulky;
        }
    }

    if (attackOptions.dm && parseInt(attackOptions.dm) !== 0) {
        if (attackOptions.dm > 0) {
            dice += ` + ${parseInt(attackOptions.dm)}[DM]`;
        } else {
            dice += ` - ${Math.abs(parseInt(attackOptions.dm))}[DM]`;
        }
    }
    if (attackOptions.rangeDM) {
        if (attackOptions.rangeDM > 0) {
            dice += ` + ${attackOptions.rangeDM}[Range]`;
        } else if (attackOptions.rangeDM < 0) {
            dice += ` - ${Math.abs(attackOptions.rangeDM)}[Range]`;
        }
    }
    if (attackOptions.aimDM) {
        dice += ` + ${attackOptions.aimDM}[Aim]`;
    }
    if (attackOptions.laserSightDM) {
        dice += ` + ${attackOptions.laserSightDM}[Sight]`;
    }
    // Target Dodge/Parry is a signed DM; do not fold it into the attacker's
    // reaction penalty or custom DM (which may be reused for another attack).
    const dodgeDM = Number(attackOptions.dodgeDM);
    if (!attackOptions.isParry && Number.isFinite(dodgeDM) && dodgeDM < 0) {
        dice += ` - ${Math.abs(dodgeDM)}[Dodge]`;
    }
    let attacks = 1;
    if (attackOptions.autoOption && attackOptions.autoOption === "burst") {
        let autoBonus = attackOptions.shotsFired?attackOptions.shotsFired:getTraitValue(traits, "auto");
        dmg = dmg + " + " + autoBonus;
    } else if (attackOptions.autoOption && attackOptions.autoOption === "full") {
        attacks = attackOptions.shotsFired?attackOptions.shotsFired:getTraitValue(traits, "auto");
    } else if (attackOptions.autoOption && attackOptions.autoOption === "noammo") {
        attacks = 0;
        content += "<p>No ammo</p>";
    }

    // Fire linked weapons which get a damage bonus.
    if (weapon && parseInt(weapon.system.quantity) > 1 && hasTrait(traits, "linked")) {
        let found = dmg.match(/[0-9][0-9]*[dD]/);
        if (found) {
            let quantityBonus = parseInt(found[0]);
            dmg = `${dmg} + ${quantityBonus * (parseInt(weapon.system.quantity) -1)}`;
        }
    }

    // Creatures sometimes take reduced (D6 -> D3) or minimum (D6 -> D1) damage.
    // We try to convert the damage dice, and
    let redDice = dmg.replaceAll(/D6/g, "D3").replaceAll(/d6/g, "D3");
    let minDice = dmg.replaceAll(/D6/g, "D1").replaceAll(/d6/g, "D1");
    // Also need to remove plus/minuses. This doesn't work if there are multiple dice
    // numbers in the damage, such as "2D6 + 3D6".
    minDice = minDice.replaceAll(/.*([0-9])D1.*/g, "$1D1");

    let roll = null;
    let damageRoll = null;
    for (let attack=1; attack <= attacks; attack++) {
        if (attacks > 1) {
            content += `<h3 class="fullauto">Full auto attack ${attack} of ${attacks}</h3>`;
        }

        damageRoll = await new Roll(dmg, actor?actor.getRollData():null).evaluate();
        let damageTotal = damageRoll.total;
        let reducedTotal = (await new Roll(redDice, actor?actor.getRollData():null).evaluate()).total;
        let minimumTotal = (await new Roll(minDice, actor?actor.getRollData():null).evaluate()).total;

        let effect = 0, attackTotal = 0, attackDiceTotal = 0;
        let attackRollText = "";
        let isDoubleOne = false;
        let isDoubleSix = false;
        if (actor) {
            const attackRoll = await new Roll(dice, actor ? actor.getRollData() : null).evaluate();
            if (!roll) {
                roll = attackRoll;
            }
            isDoubleSix = true;
            isDoubleOne = true;
            attackRoll.dice.forEach((d) => {
                d.results.forEach((r) => {
                    if (r.active) {
                        attackRollText += `${r.result} `;
                        if (r.result !== 6) {
                            isDoubleSix = false;
                        }
                        if (r.result !== 1) {
                            isDoubleOne = false;
                        }
                    } else {
                        attackRollText += `(${r.result}) `;
                    }
                });
            });
            attackTotal = attackRoll.total;
            attackDiceTotal = attackRoll.dice.reduce((total, die) => total + die.total, 0);
            effect = attackTotal - 8;
        }

        let effectClass = "rollFailure";
        let effectText = "Miss";
        if (effect <= -5 && (hasTrait(traits, "dangerous")||hasTrait(traits, "veryDangerous"))) {
            effectText = game.i18n.localize("MGT2.Attack.Dangerous");
        } else if (effect <= -3 && (hasTrait(traits, "veryDangerous"))) {
            effectText = game.i18n.localize("MGT2.Attack.Dangerous");
        } else if (effect === 0) {
            effectClass = "rollMarginal";
            effectText = "Hit";
        } else if (effect > 0 && effect < 6) {
            effectClass = "rollSuccess";
            effectText = `Hit (+${effect})`;
        } else if (effect >= 6) {
            effectClass = "rollCritical";
            effectText = `Critical (+${effect})`;
        }

        if (destructive) {
            damageTotal *= 10;
        }

        let damageEffect = damageTotal;
        let isExplosive = false;
        if (effect > 0) {
            if (weapon && weapon.system.weapon.skill === "explosives") {
                if (effect > 0) isExplosive = true;
                damageEffect = damageTotal * ((effect>0)?effect:1);
            } else {
                damageEffect = damageTotal + effect * (destructive ? 10 : 1);
            }
        }
        let ap = bonusPsiAP;
        if (hasTrait(traits, "ap")) {
            ap += getTraitValue(traits, "ap");
        }
        let tl = weapon?weapon.system.tl:0;

        if (weapon && attackOptions.isParry) {
            let parryBonus = parseInt(weapon.system.weapon.parryBonus);
            if (actor) {
                content += `<b>Parry DM:</b> ${attackOptions.skillDM + parryBonus}<br/><br/>`;
            } else {
                content += `<b>Parry DM:</b> ${parryBonus}<br/><br/>`;
            }
            if (actor) {
                if (actor.system.status) {
                    actor.system.status -= 1;
                }
                actor.update({ "system.status": actor.system.status });
            }
        } else {
            let dmgText = `Damage ${damageTotal}`;
            if (effect > 0) {
                if (isExplosive) {
                    dmgText += `&nbsp;x&nbsp;${effect}&nbsp;(${damageEffect})`;
                } else {
                    dmgText += `&nbsp;+&nbsp;${effect * (destructive ? 10 : 1)}&nbsp;(${damageEffect})`;
                }
            }
            if (ap > 0) {
                dmgText += ` /&nbsp;AP&nbsp;${ap}`;
            }
            let radiationDamage = 0;
            if (damageType === "radiation") {
                radiationDamage = damageTotal;
                damageTotal = 0;
                damageEffect = 0;
            } else if (hasTrait(traits, "radiation") || hasTrait(attackOptions.traits, "radiation")) {
                const radRoll = await new Roll("2D6 * 20", actor ? actor.getRollData() : null).evaluate();
                radiationDamage = radRoll.total;
                dmgText += ` /&nbsp;${radRoll.total} Rads`;
                if (destructive) {
                    dmgText += `&nbsp;(10m)`;
                }
            }

            let blastRadius = 0;
            if (hasTrait(traits, "blast")) {
                dmgText += ` /&nbsp;Blast&nbsp;${getTraitValue(traits, "blast")}m`;
                blastRadius = getTraitValue(traits, "blast");
            }

            let titleText = game.i18n.localize("MGT2.Attack.DragMe");
            let damageOptions = {
                "damage": damageTotal,
                "damageDice": dmg,
                "reducedDice": redDice,
                "minimumDice": minDice,
                "reducedDamage": reducedTotal,
                "minimumDamage": minimumTotal,
                "effect": effect,
                "multiplier": 1,
                "scale": weapon?weapon.system.weapon.scale:"traveller",
                "traits": traits,
                "ap": ap,
                "tl": tl,
                "damageType": damageType,
                "radiation": radiationDamage,
                "ranged": (baseRange>0)
            };
            if (attackOptions.traits) {
                damageOptions.traits = attackOptions.traits;
            }
            if (attackOptions.scale) {
                damageOptions.scale = attackOptions.scale;
            }
            if (attackOptions.facing) {
                damageOptions.facing = attackOptions.facing;
            }
            if (blastRadius) {
                damageOptions.blastRadius = blastRadius;
                titleText += " " + game.i18n.localize("MGT2.Attack.DragMeBlast");
            }
            if (actor) {
                damageOptions.actorId = actor.uuid;
            }
            if (weapon) {
                damageOptions.weaponId = weapon.uuid;
            }
            let json = JSON.stringify(damageOptions);

            if (actor) {
                content += `<b>${game.i18n.localize("MGT2.AttackRoll")}:</b> ${dice}<br/>`
                content += `<span class="skill-roll inline-roll inline-result" title="${attackRollText}">`;
                content += `<i class="fas fa-dice ${isDoubleOne?'doubleOne':''} ${isDoubleSix?'doubleSix':''}"> </i> ${attackTotal}</span> <span class="${effectClass}">${effectText}</span><br/>`;
                if (attackOptions.showBreakdown) {
                    const modifierTotal = attackTotal - attackDiceTotal;
                    const modifierSign = modifierTotal >= 0 ? "+" : "-";
                    content += `Dice ${attackDiceTotal} ${modifierSign} Modifiers ${Math.abs(modifierTotal)} = Total ${attackTotal}<br/>`;
                }
            } else {
                content += "<br/>";
            }

            if (game.settings.get("mgt2e", "splitAttackDamage")) {
                let splitTitle = `${dmg}`;
                if (effect > 0) {
                    splitTitle += ` + ${effect}`;
                }
                content += `<button data-options='${json}'
                                title="Click to roll damage"
                                class="damage-roll-button">Roll Damage ${splitTitle}</button>`;
            } else {
                content += `<div class="damage-message" data-damage="${damageEffect}" data-options='${json}'>`;
                content += `<button data-damage="${damageEffect}" data-options='${json}'
                                title="${titleText}"
                                class="damage-button">${dmgText}</button>`;
                content += `</div>`;
            }
        }
    }

    if (!rangeBand && baseRange > 0) {
        let shortRange = parseInt(baseRange / 4);
        let longRange = parseInt(baseRange * 2);
        let extremeRange = parseInt(baseRange * 4);
        let unit = "m";
        if (weapon.system.weapon.scale === "vehicle") {
            unit = "km";
        }

        content += `<table><tr><th>${game.i18n.localize("MGT2.Attack.short")} (+1)</th><th>${game.i18n.localize("MGT2.Attack.medium")}</th><th>${game.i18n.localize("MGT2.Attack.long")} (-2)</th><th>${game.i18n.localize("MGT2.Attack.extreme")} (-4)</th></tr>`;
        content += `<tr><td>${shortRange}${unit}</td><td>${baseRange}${unit}</td><td>${longRange}${unit}</td><td>${extremeRange}${unit}</td></tr>`;
        content += "</table>";
    }

    if (weapon && weapon.system.notes && weapon.system.notes.length > 0) {
        let enriched = await TextEditor.enrichHTML(weapon.system.notes);
        content += `<span class="weapon-notes">${enriched}</span>`;
    }
    content += "</div>";

    if (roll && actor && (!game.settings.get("mgt2e", "splitAttackDamage") || attacks > 0)) {
        roll.toMessage({
            speaker: ChatMessage.getSpeaker({actor: actor}),
            content: content,
            rollMode: game.settings.get("core", "rollMode")
        });
    } else if (roll && actor) {
        roll.toMessage({
            speaker: ChatMessage.getSpeaker({actor: actor}),
            flavor: content,
            rollMode: game.settings.get("core", "rollMode")
        });
    } else if (damageRoll) {
        damageRoll.toMessage({
            speaker: ChatMessage.getSpeaker({actor: actor}),
            flavor: content,
            rollMode: game.settings.get("core", "rollMode")
        });
    }
/*
    console.log("NEW STUFF");
    if (weapon) {
        content += `<h2>${weapon.name} ${(baseRange > 0 && rangeBand) ? (" @ " + rangeDistance + rangeUnit) : ""}</h2>`;
    } else if (attackOptions.title) {
        content += `<h2>${attackOptions.title}</h2>`
    }

    let contentData = {
        actor: actor,
        weapon: weapon,
        damage: dmg,
        baseRange: baseRange,
        rangeBand: rangeBand,
        rangeDistance: rangeDistance,
        rangeUnit: rangeUnit,
        attackOptions: attackOptions,
        useChatIcons: game.settings.get("mgt2e", "useChatIcons"),
    }

    const html = await renderTemplate("systems/mgt2e/templates/chat/attack-roll.html", contentData);
    roll.toMessage({
        speaker: ChatMessage.getSpeaker({actor: actor}),
        flavor: html,
        rollMode: game.settings.get("core", "rollMode")
    });
*/

}

export async function rollDamage(actor, weapon, options) {

}

function addTitle(text, options, property) {
    if (options && options.results && options.results[property]) {
        let value = options.results[property];
        if (!isNaN(value) && parseInt(value) !== 0) {
            value = parseInt(value);
            if (value > 0) {
                value = "+" + value;
            }
            text += ` ${property} ${value}`;
        }
    }
    return text;
}

export async function rollSpaceAttack(starship, gunner, weaponItem, options) {
    let text = "";

    // score will include the default DM from the options
    let score = gunner?gunner.getAttackSkill(weaponItem, options):0;
    if (options.attackDM) {
        // If attackDM is set, replaces any skill score. Used in missile and squadron attacks.
        score = options.attackDM;
    }
    let dice = `${options.results?options.results.dice:"2D6"} + ${score}`;

    let damageDice = weaponItem.system.weapon.damage;

    if (options && !Number.isNaN(options.quantity) && parseInt(options.quantity) > 1) {
        let found = damageDice.match(/[0-9][0-9]*[dD]/);
        if (found) {
            let quantityBonus = parseInt(found[0]);
            damageDice += ` + ${quantityBonus * (options.quantity - 1)}`;
        }
    }
    if (options.rangeDM) {
        if (options.rangeDM > 0) {
            dice += " + " + options.rangeDM;
        } else if (options.rangeDM < 0) {
            dice += " " + options.rangeDM;
        }
    }
    let isMissile = false;
    let isSquadron = false;
    if (options.salvoSize) {
        isMissile = true;
    } else if (options.squadronSize) {
        isSquadron = true;
        dice += ` + ${options.squadronSize - 1}`;
    }

    const attackRoll = await new Roll(dice, gunner?gunner.getRollData():null).evaluate();
    let effect = Math.max(0, attackRoll.total - 8);
    if (isMissile) {
        effect = Math.min(effect, options.salvoSize);
    } else if (isSquadron) {
        effect = Math.min(effect, options.squadronSize);
    }
    const damageRoll = await new Roll(damageDice, null).evaluate();

    let title = "";

    if (options.results) {
        title = `${options.results["cha"]} ${options.results["chadm"]} Skill ${options.results["base"]}`;
        title = addTitle(title, options, "weapon");
        title = addTitle(title, options, "dm");
        title = addTitle(title, options, "rangeDM");
    }

    let mount = weaponItem.system.weapon.mount;
    let multiplier = 1;
    if (CONFIG.MGT2.SPACE_MOUNTS[mount] && !isMissile) {
        multiplier = parseInt(CONFIG.MGT2.SPACE_MOUNTS[mount].multiplier);
    }

    let totalMultipliedDamage = (damageRoll.total + effect) * multiplier;
    let dmgText = `Damage ${damageRoll.total}`;
    if (isMissile) {
        dmgText += ` (x${effect} impacts)`;
    } else if (isSquadron) {
        dmgText += ` (x${effect} attacks)`;
    } else if (effect > 0) {
        dmgText += ` (+${effect})`;
    }
    if (multiplier > 1) {
        dmgText += ` x${multiplier}`;
    }
    let swarmLabel = "";
    if (isMissile || isSquadron) {
        multiplier = effect;
        effect = 0;
        if (isMissile) {
            swarmLabel = `<span class="swarm-label">x${options.salvoSize} Missiles</span>`;
        } else {
            swarmLabel = `<span class="swarm-label">x${options.squadronSize} Fighters</span>`;
        }
    }
    let ap = 0;
    if (weaponItem.hasTrait("ap")) {
        ap = getTraitValue(weaponItem.system.weapon.traits, "ap");
        dmgText += ` AP ${ap} `;
    }
    let radiationDamage = 0;
    if (weaponItem.hasTrait("radiation")) {
        const radRoll = await new Roll("2D6 * 60", null).evaluate();
        radiationDamage = radRoll.total;
        dmgText += ` /&nbsp;${radRoll.total} Rads`;
    }

    let damageOptions = {
        "damage": damageRoll.total,
        "effect": effect,
        "multiplier": multiplier,
        "ap": ap,
        "scale": weaponItem.system.weapon.scale,
        "traits": weaponItem.system.weapon.traits,
        "tl": weaponItem.system.tl,
        "damageType": weaponItem.system.damageType,
        "radiation": radiationDamage,
        "ranged": true,
        "isMissile": isMissile,
        "isSquadron": isSquadron
    };
    let json = JSON.stringify(damageOptions);
    text = `
        <div class="attack-message">
            <h2>${weaponItem.name}</h2>
            `;
    if (options.results) {
        text += `
            <div class="message-content">
                <div>
                    <img class="skillcheck-thumb" src="${starship ? starship.thumbnail : ""}" title="${starship ? starship.name : ""}"/>
                    <img class="skillcheck-thumb" src="${gunner ? gunner.thumbnail : ""}" title="${gunner ? gunner.name : ""}"/>
                    <b title="${title}">${options.results.label} ${score}</b><br/>
                    ${game.i18n.localize("MGT2.Item.SpaceRange." + options.range)}
                    ${(options.rangeDM>=0)?("+"+options.rangeDM):(options.rangeDM)}
                    <br/>
                    ${weaponItem.system.weapon.damage}<br/>
                    ${swarmLabel}
                </div>
            `;
    };

    text += `
                <div class="rollResult" style="margin-top: 8px;">
                    <b>Attack Roll: </b>
                    <span class="skill-roll inline-roll inline-result" title="${dice}">
                        <i class="fas fa-dice"> </i> ${attackRoll.total}
                    </span>
                    Effect ${(effect>0)?"+":""}${effect}
                </div>
                <div class="damage-message" data-damage="${damageRoll.total + effect}" data-vers="2" data-options='${json}'>
                    <button data-damage="${(damageRoll.total + effect)}" data-vers="2"
                            data-options='${json}' class="damage-button"
                            title="${multiplier}">
                        ${dmgText}
                    </button>
                </div>
            </div>
        </div>
    `;

    attackRoll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: starship }),
        content: text,
        rollMode: game.settings.get("core", "rollMode")
    });

}

function getDifficultyLabel(difficulty) {
    if (difficulty >= 0 && difficulty <= 16) {
        return game.i18n.localize("MGT2.TaskDifficulty." + difficulty);
    }
    return "";
}

export function getEffectLabel(effect) {
    let effectType, effectClass;
    let chain = "+0";
    if (effect <= -6) {
        effectType = game.i18n.localize("MGT2.ExceptionalFailure");
        effectClass = "rollFailure";
        chain = "-3";
    } else if (effect <= -2) {
        effectType = game.i18n.localize("MGT2.AverageFailure");
        effectClass = "rollFailure";
        chain = "-2";
    } else if (effect <= -1) {
        effectType = game.i18n.localize("MGT2.MarginalFailure");
        effectClass = "rollMarginal";
        chain = "-1";
    } else if (effect <= 0) {
        effectType = game.i18n.localize("MGT2.MarginalSuccess");
        effectClass = "rollSuccess";
        chain = "+1";
    } else if (effect <= 5) {
        effectType = game.i18n.localize("MGT2.AverageSuccess");
        effectClass = "rollSuccess";
        chain = "+2";
    } else {
        effectType = game.i18n.localize("MGT2.ExceptionalSuccess");
        effectClass = "rollSuccess";
        chain = "+3";
    }

    return `<span class='effectRoll ${effectClass}'>${effectType} [${effect>=0?"+":""}${effect}]</span><br/>${game.i18n.localize("MGT2.ChainBonus")} ${chain}`;
}

function getSkillBonus(data, skill, speciality) {
    let bonus = 0;

    if (skill && (typeof skill === 'string' || skill instanceof String)) {
        skill = data.skills[skill];
    }

    if (speciality && (typeof speciality === 'string' || skill instanceof String)) {
        speciality = skill.specialities[speciality];
    }

    if (isNumber(skill.augdm)) {
        bonus += parseInt(skill.augdm);
    }
    if (skill.bonus) {

    }

    return bonus;
}

// actor - actor object making the roll.
// skill - skillFqn
// options - data object holding options for this roll
export async function rollSkill(actor, skill, options) {
    const data = actor?actor.system:null;
    let   title = "";
    let   label = "";
    let   skillText = "";
    let   text = "";
    let   creatureCheck = false;
    let   isPerson = false;
    let   untrainedCheck = false;
    let   specialityCheck = false;
    let   skillCheck = false;
    let   defaultCha = true;
    let   chaDm = 0;
    let   dice = "2D6";

    if (!options) {
        options = {};
    }
    // Keep track of bonuses and penalties.
    let skillDM = 0, skillAug = 0, skillBonus = 0
    let specDM = 0, specAug = 0, specBonus = 0;
    let skillNotes = "";
    let specNotes = "";

    if (actor && (actor.type === "traveller" || actor.type === "npc")) {
        isPerson = true;
    }
    let speciality = null;
    let noSpeciality = false;
    if (options.agent) {
        // This is an agent roll, which doesn't have an associated actor.
        let skillId, specId;
        if (skill.indexOf(".")) {
            specId = skill.split(".")[1];
            skillId = skill.split(".")[0];
            if (specId === "") {
                speciality = null;
                noSpeciality = true;
            }
        }
        skill = MGT2.getDefaultSkills()[skillId];
        skill.id = skillId;
        title = skillLabel(skill, skillId);
        if (specId) {
            speciality = skill.specialities[specId];
            title += ` (${skillLabel(speciality, specId)})`;
        }
        label = title;
        skillText = `${title} ${options.level}`;
    } else if (skill && (typeof skill === 'string' || skill instanceof String)) {
        // If a skill has been passed as a string, we need to find the skill object.
        if (skill.indexOf(".")) {
            speciality = skill.split(".")[1];
            skill = skill.split(".")[0];
            if (speciality === "") {
                speciality = null;
                noSpeciality = true;
            }
        } else if (options.speciality) {
            speciality = options.speciality;
        }
        skill = data.skills[skill];
        label = skillLabel(skill);
        if (speciality) {
            speciality = skill.specialities[speciality];
            label = `${label} (${skillLabel(speciality)})`;
        }
    } else if (skill) {
        // We have been passed a skill object (probably).
        label = skillLabel(skill);
        if (options.speciality) {
            speciality = options.speciality;
            label = `${label} (${skillLabel(speciality)})`;
        }
    }

    // Normal, Boon or Bane dice roll.
    if (options.rollType === "boon" || (skill && skill.boon === "boon") || (speciality && speciality.boon === "boon")) {
        dice = "3D6k2";
    } else if (options.rollType === "bane" || (skill && skill.boon === "bane") || (speciality && speciality.boon === "bane")) {
        dice = "3D6kl2";
    }

    let cha = options.cha;
    if (isPerson) {
        if (cha) {
            defaultCha = false;
            if (data.characteristics[cha]) {
                chaDm = data.characteristics[cha].dm;
            } else {
                // Don't use a characteristic.
                chaDm = 0;
                cha = null;
            }
        } else if (skill) {
            cha = skill.default;
            if (speciality && speciality.default) {
                cha = speciality.default;
            }
        } else {
            cha = null;
        }
    } else {
        creatureCheck = true;
        cha = null;
    }
    if (cha) {
        // Apply characteristic boon/bane from augmentation effects if not already set
        if ((!options.rollType || options.rollType === "normal") && data.characteristics[cha]?.boon) {
            const chaBoon = data.characteristics[cha].boon;
            dice = chaBoon === "boon" ? "3D6k2" : "3D6kl2";
            options.rollType = chaBoon;
        }
        chaDm = data.characteristics[cha].dm;
        // Bonus is a manually added bonus throught he XPDialog.
        if (data.characteristics[cha].bonus && parseInt(data.characteristics[cha].bonus) !== 0) {
            chaDm += parseInt(data.characteristics[cha].bonus);
        }
        dice += ` ${chaDm>=0?"+":""}${chaDm}[${cha}]`;
        title = cha;
        skillText += cha;
        if (chaDm < 0) {
            skillText += " (" + chaDm + ")";
        } else {
            skillText += " (+" + chaDm + ")";
        }
        // AugmentDM is a straight bonus to any roll using that characteristic.
        if (data.characteristics[cha].augdm && parseInt(data.characteristics[cha].augdm) !== 0) {
            let chaAugDm = parseInt(data.characteristics[cha].augdm);
            dice += ` ${(chaAugDm>=0)?"+":""}${chaAugDm}[AugDM]`;
            skillNotes += " (" + chaAugDm + "Aug)";
        }
        if (cha === "STR" || cha === "DEX" || cha === "END") {
            if (data.modifiers.encumbrance.dm) {
                let encDm = parseInt(data.modifiers.encumbrance.dm);
                if (encDm !== 0) {
                    dice += ` ${(encDm >= 0) ? "+" : ""}${encDm}[Enc]`;
                    skillNotes += ` (${encDm}Enc)`;
                }
            }
            if (data.modifiers.physical.dm) {
                let phyDm = parseInt(data.modifiers.physical.dm);
                if (phyDm !== 0) {
                    dice += ` ${(phyDm >= 0) ? "+" : ""}${phyDm}[Phy]`;
                    skillNotes += ` (${phyDm}Phy)`;
                }
            }
        }
    }
    if (actor && actor.getEffect("reaction")) {
        const react = Math.abs(parseInt(actor.getEffect("reaction").getFlag("mgt2e", "value")) ||0);
        if (react !== 0) {
            dice += ` - ${react}[Dodge]`;
            skillNotes += ` (-${react}Dodge)`;
        }
    }

    // There are several ways of adding bonuses to a roll.
    // .bonus - Generic bonus that is manually set on a skill
    // .augment - Bonus which applies to the skill level, only if the skill is trained
    // .augdm - Bonus that always applies to the skill roll.
    // .expert - Expert software, which sets or gives bonus to a skill.
    let notes = "";

    if (actor && skill) {
        // AugmentDMs are applied to the roll, regardless of the actor's skill level.
        if (skill.augdm && parseInt(skill.augdm) !== 0) {
            skillDM += parseInt(skill.augdm);
            skillNotes += `DM&nbsp;(${parseInt(skill.augdm)}) `;
        }
        if (speciality && speciality.augdm && parseInt(speciality.augdm) !== 0) {
            specDM += parseInt(speciality.augdm);
            specNotes += `DM&nbsp;(${parseInt(speciality.augdm)}) `;
        }
        // The bonus is set manually, and always applied to the roll.
        if (skill.bonus && parseInt(skill.bonus) !== 0) {
            skillDM += parseInt(skill.bonus);
            skillNotes += `${skill.notes}&nbsp;(${parseInt(skill.bonus)}) `;
        }
        if (speciality && speciality.bonus && parseInt(speciality.bonus) !== 0) {
            specDM += parseInt(speciality.bonus);
            specNotes += `${speciality.notes}&nbsp;(${speciality.bonus}) `;
        }

        title += ((title === "")?"":" + ") + skillLabel(skill);
        skillCheck = true;
        let value = (data.skills["jackofalltrades"]?.trained)?data.skills["jackofalltrades"].value - 3:-3;
        // Athletics can always be rolled using basic characteristic.
        if (skill.id === "athletics" && value < 0) {
            value = 0;
        }
        if (skillText.length > 0) {
            skillText += " + ";
        }
        skillText += skillLabel(skill);
        if (skill.trained) {
            if (!skill.individual || !speciality) {
                value = parseInt(skill.value);
            }
            // For expert, it could be set by an active effect (skill.expert) or by
            // externally run software (options.expert).
            if (!speciality && (options.expert || skill.expert) && (cha === "INT" || cha === "EDU")) {
                value += 1;
                let expert = 0;
                if (!speciality && (Number(options.expert) > expert)) {
                    expert = Number(options.expert);
                }
                if (Number(skill.expert) > expert) {
                    expert = Number(skill.expert);
                }
                skillNotes += `Expert/${expert}`;
            }
            if (skill.augment) {
                value += parseInt(skill.augment);
                skillNotes += `Aug&nbsp;${skill.augment}`;
            }
            if (speciality) {
                if (skill.individual) {
                    // Profession skill is wierd.
                    if (speciality.trained) {
                        value = parseInt(speciality.value) || 0;
                    }
                } else {
                    value = parseInt(speciality.value) || 0;
                }
                title += " (" + skillLabel(speciality) + ")";
                skillText += " (" + skillLabel(speciality) + ")";
                specialityCheck = true;
                if ((options.expert || isNonZero(speciality.expert)) && (cha === "INT" || cha === "EDU")) {
                    value += 1;
                    let expert = 0;
                    if (parseInt(options.expert) > expert) {
                        expert = parseInt(options.expert) || 0;
                    }
                    if (parseInt(speciality.expert) > expert) {
                        expert = parseInt(speciality.expert) || 0;
                    }
                    specNotes += `Expert/${expert}`;
                }
                if (isNonZero(speciality.augment)) {
                    value += parseInt(speciality.augment);
                    //specNotes += `Aug&nbsp;${speciality.augment}`
                }
            }
        } else if (!speciality && (options.expert || (skill.expert && parseInt(skill.expert) > 0)) && (cha === "INT" || cha === "EDU")) {
            let expert = 0;
            if (Number(options.expert) > expert) {
                expert = Number(options.expert);
            }
            if (Number(skill.expert) > expert) {
                expert = Number(skill.expert);
            }
            value = parseInt(expert) - 1;
            skillNotes = "Expert Software/" + value;
        } else if (speciality && speciality.expert && (cha === "INT" || cha === "EDU")) {
            let expert = 0;
            if (Number(options.expert) > expert) {
                expert = Number(options.expert);
            }
            if (Number(speciality.expert) > expert) {
                expert = Number(speciality.expert);
            }
            value = parseInt(expert) - 1;
            skillNotes = "Expert Software";
        } else {
            untrainedCheck = true;
        }
        if (value < 0) {
            dice += " " + value;
            skillText += " (" + value + ")";
        } else {
            dice += " + " + value;
            skillText += " (+" + value + ")";
        }
    }
    if (options.agent) {
        dice += ` + ${options.level}`;
    }
    if (skillDM !== 0) {
        dice += " + " + skillDM + "[AugDM]";
    }
    if (specDM !== 0) {
        dice += " + " + specDM + "[AugDM]";
    }
    if (options.dm) {
        if (options.dm > 0) {
            dice += " +" + options.dm;
            skillText += " +" + options.dm;
        } else if (options.dm < 0) {
            dice += " " + options.dm;
            skillText += " " + options.dm;
        }
    }
    if (options.rollType === "boon") {
        skillText += ` <span class='boon'>[${game.i18n.localize("MGT2.TravellerSheet.Boon")}]</span>`;
    } else if (options.rollType === "bane") {
        skillText += ` <span class='bane'>[${game.i18n.localize("MGT2.TravellerSheet.Bane")}]</span>`;
    }
    const rollMode = options.rollMode ? options.rollMode : game.settings.get("core", "rollMode")
    let checkText;
    if (options.agent) {
        checkText = `Agent check by <b>${options.agent}</b>`;
    } else if (creatureCheck) {
        checkText = game.i18n.localize("MGT2.SkillCheck.Creature");
    } else if (specialityCheck) {
        checkText = game.i18n.localize("MGT2.SkillCheck.Specialisation");
    } else if (skillCheck) {
        checkText = game.i18n.localize("MGT2.SkillCheck.Skill");
    } else {
        checkText = game.i18n.localize("MGT2.SkillCheck.Characteristic");
    }
    if (untrainedCheck) {
        checkText += ` (${game.i18n.localize("MGT2.SkillCheck.Untrained")})`;
    }
    let difficulty = 8;
    if (options.difficulty !== undefined) {
        difficulty = options.difficulty;
    }
    if (game.settings.get("mgt2e", "verboseSkillRolls")) {
        let difficultyLabel = getDifficultyLabel(difficulty);
        if (difficultyLabel !== "") {
            checkText = `<b>${difficultyLabel}</b> ${checkText}`;
        }
    }
    let roll = await new Roll(dice, actor?.getRollData()).evaluate();
    if (roll) {
        text = `<div class='skill-message'><h2>${title}</h2><div class="message-content">`;
        let total = roll.total;
        if (actor && game.settings.get("mgt2e", "useChatIcons")) {
            text += `<img class='skillcheck-thumb' src='${actor.thumbnail}' alt='${actor.name}'/>`;
            text += `<div class="skill-with-icon">`;
        } else {
            text += `<div class="skill-without-icon">`;
        }
        text += `<span class="skill-intro">${checkText}</span><br/>${skillText}`;
        text += `<div class="skill-augment-text">${skillNotes}</div>`;
        if (specNotes !== "") {
            text += `<div class="skill-augment-text">${specNotes}</div>`;
        }
        text += "</div><br/>";

        if (options.description) text += `<div class="skill-description">${options.description}</div>`;

        let effect = total - difficulty;
        if (game.settings.get("mgt2e", "verboseSkillRolls")) {
            text += `<span class="skill-roll inline-roll inline-result"><i class="fas fa-dice"> </i> ${total}</span> ` + getEffectLabel(effect);
        }
        if (actor && cha && options.cost) {
            let cost = 1;
            if (effect >= 0) cost = Number(options.cost);
            if (actor.system.damage) {
                if (!actor.system.damage[cha]) {
                    actor.system.damage[cha] = {
                        value: 0
                    }
                }
                actor.system.damage[cha].value += cost;
                actor.update({"system.damage": actor.system.damage});

                if (actor.system.characteristics && actor.system.characteristics[cha]) {
                    if (actor.system.damage[cha].value > actor.system.characteristics[cha].value) {
                        let dmg = actor.system.damage[cha].value - actor.system.characteristics[cha].value;
                        actor.applyActualDamageToTraveller(dmg, {

                        });
                    }
                }
            }
            text += `<p>${cha} cost is ${cost}</p>`;
        }
        let bestEffect = effect;
        let specialities = [];
        if (skill && skill.specialities != null && speciality == null && !noSpeciality) {
            for (let sp in skill.specialities) {
                let spec = skill.specialities[sp];
                let speciality = {};
                let untrainedValue = (data.skills["jackofalltrades"]?.trained)?data.skills["jackofalltrades"].value - 3:-3;

                if (skill.individual && !spec.trained && !(spec.augdm || spec.bonus || spec.expert)) {
                    continue;
                }

                if (spec.trained || spec.value > 0 || spec.augment || spec.augdm || spec.bonus || spec.expert) {
                    let stotal = parseInt(total) + parseInt(spec.value);
                    let slabel = `${skillLabel(spec)} (${spec.value})`;

                    if (skill.individual && !spec.trained) {
                        stotal = parseInt(total) + parseInt(untrainedValue);
                        slabel = `${skillLabel(spec)} (${untrainedValue})`;
                    }

                    specDM = 0;
                    specAug = 0;
                    specBonus = 0;
                    specNotes = "";
                    if (spec.expert && !isNaN(spec.expert) && parseInt(spec.expert) > 0) {
                        if (spec.value < parseInt(spec.expert) - 1) {
                            stotal = parseInt(total) + parseInt(spec.expert) - 1;
                        } else {
                            stotal ++;
                        }
                        slabel += ` Expert/${spec.expert}`;
                    }
                    if (spec.augment && !isNaN(spec.augment) && parseInt(spec.augment) !== 0) {
                        stotal += parseInt(spec.augment);
                        slabel += ` (+${spec.augment})`;
                    }
                    if (spec.augdm && !isNaN(spec.augdm) && parseInt(spec.augdm) !== 0) {
                        stotal += parseInt(spec.augdm);
                        specNotes += ` DM ${parseInt(spec.augdm)}`;
                    }
                    if (spec.bonus && !isNaN(spec.bonus) && parseInt(spec.bonus) !== 0) {
                        stotal += parseInt(spec.bonus);
                        specNotes += ` ${spec.notes} ${parseInt(spec.bonus)}`
                    }

                    if (isPerson && defaultCha && spec.default && spec.default !== skill.default) {
                        stotal -= parseInt(chaDm);
                        stotal += parseInt(data.characteristics[spec.default].dm);
                        slabel += ` (${spec.default})`;
                    }
                    if (stotal - difficulty > bestEffect) {
                        bestEffect = (stotal - difficulty);
                    }

                    if (game.settings.get("mgt2e", "verboseSkillRolls")) {
                        text += `<h3 class="subroll">${slabel}</h3>`;
                        if (specNotes !== "") {
                            text += `<div class="skill-augment-text">${specNotes}</div>`;
                        }
                        text += `<span class="skill-roll inline-roll inline-result"><i class="fas fa-dice"> </i> ${stotal}</span> ` + getEffectLabel(stotal - difficulty);
                    } else {
                        text += `<h3 class="subroll">${slabel} <span class="skill-roll inline-roll inline-result"><i class="fas fa-dice"> </i> ${stotal}</span></h3>`;
                    }

                    speciality = {
                        label: slabel,
                        specNotes: specNotes,
                        total: stotal,
                        effectLabel: getEffectLabel(stotal - difficulty)
                    }
                    specialities.push(speciality);
                }
            }
        }
        if (options.success || options.failure) {
            if (bestEffect >= 0 && options.success) {
                text += `<div class="skill-success">${options.success}</div>`;
            } else if (options.failure) {
                text += `<div class="skill-fail">${options.failure}</div>`;
            }
        }
        text += "</div></div>";

        if (options.dm > 0) {
            title += ` + ${options.dm}`;
        } else if (options.dm < 0) {
            title += ` - ${Math.abs(options.dm)}`;
        }
        let skillFqn = null;
        if (skill) {
            skillFqn = skill.id;
            if (speciality) {
                skillFqn = `${skillFqn}.${speciality.id}`;
            }
        }
        let timeTaken = null;
        if ((parseInt(options.time)||0) > 0) {
            const timeData = MGT2.TIMEFRAMES[options.time] || null;
            if (timeData) {
                const timeRoll = await new Roll(timeData.roll, null).evaluate();
                timeTaken = `${timeRoll.total} ${game.i18n.localize("MGT2.Time." + timeData.units)}`;
            }
        }
        let contentData = {
            actor: actor,
            agent: options.agent,
            skillIcon: skill?`systems/mgt2e/icons/skills/${skill.id}.svg`:"",
            skillFqn: skillFqn,
            label: label,
            skillTitle: title,
            skillText: skillText,
            skillNotes: skillNotes,
            checkText: checkText,
            effect: effect,
            total: total,
            difficulty: difficulty,
            effectLabel: getEffectLabel(effect),
            specialities: specialities,
            description: options.description,
            success: (bestEffect >= 0)?options.success:null,
            failure: (bestEffect >= 0)?null:options.failure,
            useChatIcons: game.settings.get("mgt2e", "useChatIcons"),
            options: JSON.stringify(options)
        }
        if (timeTaken) {
            contentData.time = timeTaken;
        }

        const html = await foundry.applications.handlebars.renderTemplate("systems/mgt2e/templates/chat/skill-roll.html", contentData);
        roll.toMessage({
            speaker: ChatMessage.getSpeaker({actor: actor}),
            flavor: html},
            {
                rollMode: rollMode
            }
        );
    }
    return roll.total;
}
