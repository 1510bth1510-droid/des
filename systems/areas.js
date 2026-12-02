"use strict";

// REGIONS[지역ID].areas[세부지역ID]의 kind/name/position/shopId/event를 읽습니다.
function regionView(id) {
  const region = REGIONS[id];
  if (!region) return null;
  const areas = Object.values(region.areas || {});
  return {
    ...region,
    shops: [...new Set(areas.filter(a => a.kind === 'shop' || a.kind === 'inn').map(a => a.shopId || a.kind))],
    guild: areas.some(a => a.kind === 'guild'),
    inn: areas.some(a => a.kind === 'inn'),
    market: areas.some(a => a.kind === 'market')
  };
}
function resolveAreaId(region, requested = 'gate') {
  const areas = REGIONS[region]?.areas || {};
  if (areas[requested]) return requested;
  return Object.keys(areas).find(id => areas[id].kind === requested || areas[id].shopId === requested) || null;
}
function areaAt(region, service) {
  return REGIONS[region]?.areas?.[resolveAreaId(region, service)];
}
function atFacility(kind) {
  return areaAt(player.region, player.location)?.kind === kind;
}
function areaKnown(region, id) {
  const area = REGIONS[region]?.areas?.[id];
  return area && (developer.enabled || !area.hidden || player.visitedServices.includes(region + ':' + id));
}
