"use strict";

function splitTraitDescription(description = '') {
  const effects = [];
  const lore = String(description ?? "").replace(/<att>([\s\S]*?)(?:<att\/>|<\/att>)/g, (_, content) => {
    const effect = content.trim();
    if (effect) effects.push(effect);
    return '';
  }).trim();
  return {lore, effects};
}
