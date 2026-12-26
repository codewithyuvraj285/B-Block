SHADOW REBIRTH — PHASE 08

Open chapters.html for the campaign hub, or index.html for Chapter 1. Keep the levels/ folder beside index.html and chapters.html. Upload the complete project folder to a static web host. Three.js loads from jsDelivr CDN, so an internet connection is required.

Phase 08 is an incremental update to the supplied Phase 07 project. All ten chapter pages remain separate. Chapter navigation, chapter unlock/completion keys, terrain, enemies, guardian encounters, portals, mobile controls and existing gameplay architecture are retained.

Phase 08 adds:
- A shared inventory experience embedded consistently in all ten chapter pages.
- Inventory categories, item inspection, rarity colours, quantities, use/equip/discard actions and responsive touch layout.
- Eight procedural weapon definitions and procedural equipped weapon visuals attached to Aryan without replacing his existing character rig.
- Helmet, chest, gloves, leg, boots, weapon and accessory equipment slots.
- Equipment-derived attack, defence, critical chance, movement speed and maximum HP values used by combat.
- Health, mana and stamina consumables plus timed strength/defence elixirs.
- Ground loot objects with rarity glows, proximity pickup, random enemy drops and improved guardian rewards.
- Versioned localStorage inventory persistence under shadowRebirthInventory_v1. Existing chapter progression keys are not reused or overwritten.

Controls:
- I: open/close inventory.
- Escape: close inventory.
- Tap/click the INVENTORY button on mobile.
- Move close to a glowing loot object to collect it.

Run through a local web server or static host; opening via file:// may block module imports.

Validation:
- Node.js syntax check passed for all ten chapter module scripts.
- ZIP integrity and required chapter files checked.
- Static checks verified the original chapter unlock/completion storage keys remain in the source.
- No live browser/WebGL gameplay, real Android device, touch-control, cross-browser, combat-balance or FPS test was performed. Those require an actual browser/device session.
