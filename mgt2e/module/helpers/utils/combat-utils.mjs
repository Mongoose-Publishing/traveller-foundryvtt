import {MGT2} from "../config.mjs";
import {distanceToMetres} from "./range-utils.mjs";

// Returns all the valid tokens that could be the attacker.
export function getAttackerTokens(actor) {
    if (!actor || !canvas.scene) {
        return null;
    }
    const selectedMatch = canvas.tokens.controlled.filter(t => t.actor?.id === actor.id);
    if (selectedMatch.length > 0) return selectedMatch;

    // 2. Fall back to any token on the active scene matching this actor
    return canvas.tokens.placeables.filter(t => t.actor?.id === actor.id);
}

// Rotation 0 assumes vehicle is pointing upwards (positive Y)
function getTargetFacingHit(shooterX, shooterY, targetX, targetY, targetRotation) {
    const dx = shooterX - targetX;
    const dy = shooterY - targetY;
    let angleToShooter = Math.atan2(dx, dy) * (180 / Math.PI);
    if (angleToShooter < 0) {
        angleToShooter += 360;
    }
    let relativeAngle = (angleToShooter + targetRotation) % 360;
    if (relativeAngle < 0) {
        relativeAngle += 360;
    }
    if (relativeAngle >= 315 || relativeAngle < 45) {
        return "front";
    } else if (relativeAngle >= 45 && relativeAngle < 135) {
        return "port";
    } else if (relativeAngle >= 135 && relativeAngle < 225) {
        return "rear";
    } else {
        return "starboard";
    }
}

export function getTargetData(attackerToken) {
    if (!canvas.scene) {
        return null;
    }

    if (!attackerToken) {
        return [];
    }

    const user = game.users.current;
    const userTargets = user.targets;

    let hasManualTargets = false;
    let targets = [];
    if (userTargets.size > 0) {
        // Player has specifically selected targets.
        targets = userTargets;
        hasManualTargets = true;
    } else {
        // No targets selected, so just list everything in line of sight.
        const visionSource = attackerToken.vision;
        if (!visionSource?.active) {
            targets = canvas.tokens.placeables.filter(t => {
                if (t.id === attackerToken.id) return false;
                return t.visible;
            });
        } else {
            console.log("Vision source active");
            const detectionModes = attackerToken.document?.detectionModes
                ?? attackerToken.actor?.system?.detectionModes
                ?? [];

            const visionSource = attackerToken.vision;
            if (!visionSource || typeof visionSource.elevation !== "number") {
                console.warn("Invalid vision Source:", visionSource);
            }
            targets = canvas.tokens.placeables.filter(t => {
                if (t.id === attackerToken.id) return false;

                const tests = [
                    {
                        point: {
                            x: t.center.x,
                            y: t.center.y,
                            elevation: t.document.elevation ?? 0
                        },
                        level: t.level?? canvas.scene?.levels?.get(t.document.level) ?? visionSource.level,
                        los: new Map() }
                ];
                try {
                    return Object.entries(detectionModes).some(([ key, mode ]) => {
                        if (!mode.enabled) return false;

                        const modeId = mode.id ?? key;
                        const detectionMode = CONFIG.Canvas.detectionModes[modeId];
                        if (!detectionMode) return false;
                        return detectionMode.testVisibility(visionSource, mode, { object: t, tests });
                    });
                } catch (e) {
                    console.error(`[CombatUtils] Error checking visibility for token ${t.name}:`, e);
                    return false;
                }
            });
        }
    }

    const X = Number(attackerToken.center.x);
    const Y = Number(attackerToken.center.y);
    if (!Number.isFinite(X) || !Number.isFinite(Y)) return [];
    if (distanceToMetres(0, canvas.grid.units) === null) {
        ui.notifications.warn(`Unable to calculate target ranges: unsupported scene distance unit '${canvas.grid.units}'.`);
        return [];
    }

    // Get data on every token.
    const targetData = [];
    for (let token of targets) {
        if (token.document.id === attackerToken.document.id) {
            // Can't shoot yourself.
            continue;
        }
        if (["traveller", "npc", "robot", "vehicle", "spacecraft", "swarm"].includes(token?.actor?.type)) {
            const x = Number(token.center.x);
            const y = Number(token.center.y);
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            const dx = Math.abs(X - x);
            const dy = Math.abs(Y - y);

            // True Euclidean distance.
            let d = Math.sqrt(dx * dx + dy * dy);
            const distanceMetres = distanceToMetres((d / canvas.grid.size) * canvas.grid.distance, canvas.grid.units);
            if (distanceMetres === null) continue;
            let metres = distanceMetres;
            if (metres > 10) {
                metres = Math.round(metres);
            } else {
                metres = parseFloat(metres.toFixed(1));
            }
            const target = {
                token: token,
                name: token.name,
                distance: metres,
                distanceMetres
            }
            if (hasManualTargets) {
                target.manual = true;
            }
            if (token.actor.type === "vehicle") {
                // Work out facing?
                target.type = "vehicle";
                target.facing = getTargetFacingHit(X, Y, x, y, token.document.rotation);
                target.sizeDM = token.document.actor.system.size;
            } else if (token.actor.type === "spacecraft") {
                target.type = "spacecraft";
                target.sizeDM = 6;
            } else {
                if (token.document.actor.system.size) {
                    target.sizeDM = parseInt(token.document.actor.system.size) || 0;
                }
            }
            // Now let's read any bonuses.
            if (token.actor?.system?.modifiers) {
                const modifiers = token.actor.system.modifiers;
                if (modifiers.rangedToHit?.dm) {
                    target.rangeHitDM = parseInt(modifiers.rangedToHit.dm) || 0;
                }
                if (modifiers.meleeToHit?.dm) {
                    target.meleeHitDM = parseInt(modifiers.meleeToHit.dm) || 0;
                }
            }
            if (token.actor?.effects) {
                const dodges = token.actor.effects.filter(e => e.flags?.mgt2e?.effect === "dodge")
                let dodgeDM = 0;
                for (let r of dodges) {
                    dodgeDM -= parseInt(r.flags?.mgt2e?.value) || 0;
                }
                target.dodgeDM = dodgeDM;
            }

            targetData.push(target);

            // Sort according to distance.
            targetData.sort((a, b) => {
                if (a.distanceMetres !== b.distanceMetres) {
                    return a.distanceMetres - b.distanceMetres;
                } else {
                    return a.name.localeCompare(b.name);
                }
            });

        }
    }

    return targetData;
}
