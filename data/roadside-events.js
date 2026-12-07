'use strict';
// Shared by the game and content editor; exported projects retain these definitions.
{
 const events={
  injuredTraveler:{title:'부상당한 여행자',text:'길가에 한 사람이 주저앉아 있었다. 찢어진 옷 아래로 피가 배어 나왔다. 여행자는 당신을 보자 상처를 누른 손에 힘을 주었다. 발치의 짐에는 아직 매듭이 묶여 있었다.',timeHours:0,fatigue:0,weight:.7,chance:.15,choices:[]},
  roadsideField:{title:'길가의 밭',text:'길 옆으로 고랑을 낸 밭이 이어졌다. 흙에는 누군가 돌본 흔적이 남아 있었고, 여문 작물이 잎 사이로 보였다. 지금은 밭을 지키는 사람이 보이지 않았다.',timeHours:0,fatigue:0,weight:.8,chance:.2,choices:[]}
 };
 for(const [id,event]of Object.entries(events))CONTENT_DATA.tables.events[id]??=event;
 CONTENT_DATA.settings.roadsideCrops??={
  // Four-season harvests and local wet/dry or warm/cool harvests are explicit.
  plant_winterWheat:['겨울','서늘한 시기'],plant_winterBeet:['겨울','서늘한 시기'],
  plant_waterWheat:['여름','가을','건기'],plant_ferryRice:['가을','건기'],plant_branRice:['가을','건기'],
  plant_windOat:['여름','가을','서늘한 시기'],plant_blueAwnBarley:['여름','서늘한 시기'],plant_eavesRye:['여름','가을','서늘한 시기'],plant_poorRice:['가을','건기'],
  plant_sweetGourd:['여름','가을','더운 시기','건기'],plant_sugarGourd:['가을','건기'],plant_bellMelon:['여름','더운 시기','건기'],
  plant_sugarRoot:['가을','겨울','건기','서늘한 시기'],plant_glassBean:['여름','가을','건기'],plant_rattleBean:['가을','건기'],plant_giantBean:['가을','건기'],
  plant_birdLeaf:['봄','가을','우기','서늘한 시기'],plant_tongueMint:['봄','여름','우기','더운 시기']
 };
}
