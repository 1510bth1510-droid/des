"use strict";

const SETTLEMENT_LABELS = {capital:'수도',city:'대도시',papalCity:'교황령 도시',portCity:'항구 도시',village:'마을',portVillage:'항구 마을'};
let mapRegionFocus = null;
let mapRegionsExpanded=true;

function renderMap() {
  if (!hasRun) return;
  const root = $('map-content');
  root.replaceChildren();
  const tabs = document.createElement('div');
  tabs.className = 'tabs';
  for (const [id, continent] of Object.entries(CONTINENTS)) {
    const open = developer.enabled || player.openContinents.includes(id),
      tab = button(continent.name + (open ? '' : " / 항로 미발견"), () => {
        mapContinent = id;
        renderMap();
      }, !open);
    tab.setAttribute('aria-pressed', String(mapContinent === id));
    tabs.append(tab);
  }
  root.append(tabs);
  if (WORLD_ATLAS) {
    const chart = document.createElement('div');
    chart.className = 'atlas-map';
    const image = document.createElement('img');
    image.src = 'assets/world_map_1.png';
    image.alt = '디스토르티오 세계 지도';
    chart.append(image);
    for (const [id, point] of Object.entries(WORLD_ATLAS.regions)) {
      if (point.x === undefined || REGIONS[id].continent !== mapContinent || !regionKnown(id)) continue;
      const pin = button('', () => { mapRegionFocus = id; renderMap(); });
      pin.className = 'atlas-pin' + (id === player.region ? ' atlas-current' : '');
      pin.style.left = (point.x + .5) / 128 * 100 + '%';
      pin.style.top = (point.y + .5) / 128 * 100 + '%';
      pin.setAttribute('aria-label', REGIONS[id].name);
      pin.title = REGIONS[id].name;
      chart.append(pin);
    }
    root.append(chart);
    if (mapRegionFocus && REGIONS[mapRegionFocus]?.continent === mapContinent) {
      root.append(button('대륙 전체 지역 보기', () => { mapRegionFocus = null; mapRegionsExpanded=true; renderMap(); }));
    }
  }
  root.append(paragraph(CONTINENTS[mapContinent]?.description || ''), paragraph(player.caravanSelecting
    ? '상단과 함께 갈 육로 목적지를 선택하십시오.' : '숫자는 필요한 이동 이벤트 수입니다. 물길이 포함된 목적지는 배로 이동합니다.'));
  const focused=mapRegionFocus && REGIONS[mapRegionFocus]?.continent===mapContinent;
  if (!focused) {
    const toggle=button(mapRegionsExpanded?'전체 지역 접기':'전체 지역 펼치기',()=>{
      mapRegionsExpanded=!mapRegionsExpanded;
      renderMap();
    });
    toggle.setAttribute('aria-expanded',String(mapRegionsExpanded));
    root.append(toggle);
    if (!mapRegionsExpanded) return;
  }
  const transport=player.caravanSelecting ? 'land' : null;
  const displayedSteps=steps=>player.caravanSelecting ? Math.floor(steps/5) : steps;
  for (const [id, region] of Object.entries(REGIONS)) {
    if (region.continent !== mapContinent || !regionKnown(id)) continue;
    if (mapRegionFocus && REGIONS[mapRegionFocus]?.continent === mapContinent && id !== mapRegionFocus) continue;
    const route = journeyRoute(player.region, id,transport);
    const ship = route?.some(edge => edge.mode === 'ship');
    const routeMode=ship ? 'ship' : transport;
    const card = document.createElement('article');
    card.className = 'item-card';
    const country = WORLD_ATLAS?.countries[region.country]?.name;
    const type = SETTLEMENT_LABELS[region.settlementType];
    const distance = travelCost(player.region,id,player.location,'gate',routeMode);
    const cost = Number.isFinite(distance) ? displayedSteps(distance) + '이벤트' : '경로 없음';
    card.append(paragraph([region.name, country, type, developer.enabled ? '난이도 ' + region.difficulty : ''].filter(Boolean).join(" / ")),
      paragraph('지역 입구까지 ' + cost, 'map-distance'),
      button(ship ? '배로 이동' : '지역 목적지', () => setDestination(id, null, ship ? 'ship' : null), !!battle || player.caravanSelecting && ship || !Number.isFinite(distance)));
    if (!transport && !ship && directShipRoute(player.region,id)) {
      const seaCost=travelCost(player.region,id,player.location,'gate','ship');
      card.append(button("직항선으로 이동 / "+seaCost+'이벤트',()=>setDestination(id,null,'ship'),!!battle));
    }
    if (region.description) card.append(paragraph(region.description));
    if(region.geography){for(const key of ["기후안","지형안"])if(region.geography[key])card.append(paragraph(region.geography[key]));}
    root.append(card);
    for (const service of regionServices(id)) {
      const line = document.createElement('div');
      line.className = 'map-facility';
      const steps = travelCost(player.region, id, player.location, service,routeMode);
      line.append(paragraph(`${serviceName(service, id)} / ${Number.isFinite(steps) ? displayedSteps(steps) + '이벤트' : '경로 없음'}`),
        button(ship ? '배로 이동' : '목적지 설정', () => setDestination(id, service, ship ? 'ship' : null), !!battle || player.caravanSelecting && ship || !Number.isFinite(steps)));
      root.append(line);
    }
  }
}
