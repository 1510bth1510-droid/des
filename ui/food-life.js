'use strict';

function renderFoodCareers(root){
 const box=chefDetails('식품 직업과 전문 분야');
 for(const[id,r]of Object.entries(foodRules().careers)){const progress=levelProgress(id==='cook'?chefState().xp:foodLife().xp[id]||0);box.append(paragraph(r.name+" / "+foodCareerLevel(id)+"레벨 / "+foodRank(foodCareerLevel(id))+"급 / 경험치 "+progress.current+'/'+progress.next+(player.job===id?" / 현재 직업":'')),paragraph(r.description));}
 root.append(box);
}
function renderFoodBusiness(root,site){
 const b=foodBusiness(site),debt=foodBill(site);foodExpireContracts(site);
 root.append(fieldSelect('업종',b.kind,Object.entries(foodRules().businesses).map(([id,v])=>[id,v.name]),foodSwitchBusiness),paragraph("업종을 바꾸어도 다른 음식의 생산 / 판매와 보관 물품은 유지됩니다. 전문 상품은 손님을 더 모읍니다."),fieldSelect('영업 보조 인원',String(b.staff),[0,1,2,3].map(n=>[String(n),n+'명']),n=>foodSetStaff(Number(n))),paragraph('하루 운영비 '+foodRules().businesses[b.kind].dailyCost+"동화 / 보조 인원 한 명당 하루 "+foodRules().staffWage+'동화. 보조 인원이 있으면 손님이 더 찾아오고 더 오래 기다립니다.'),paragraph('매출 '+Math.floor(b.revenue)+"동화 / 판매 기준 원가 "+Math.floor(b.costOfSales)+"동화 / 운영비 "+Math.floor(b.overhead)+"동화 / 기준 영업이익 "+Math.floor(b.revenue-b.costOfSales-b.overhead)+'동화'),paragraph("재료 주문 / 운영비 현금 지출 "+Math.floor(b.outlay)+"동화 / 미납 운영비 "+debt+'동화'));
 if(debt)root.append(button('운영비 정산',foodPayBill,player.gold<debt));
 root.append(button('가게에서 1시간 기다리기',()=>foodPassTime(1)),button('가게에서 6시간 기다리기',()=>foodPassTime(6)),button('가게에서 1시간 휴식',()=>foodPassTime(1,'rest'),player.fatigue<=0),button('뒤편 생활 공간에서 8시간 취침',()=>foodPassTime(8,'sleep'),!site||player.fatigue<=20));
 root.append(button('오늘의 단체 주문 확인',foodContractOffer,b.lastOffer===timeInfo().day));
 for(const c of b.contracts)root.append(paragraph(GOODS[c.item].name+' '+c.quantity+"개 / 품질 "+Math.round(c.quality*100)+"% 이상 / 보수 "+c.paid+"동화 / "+Math.max(0,Math.ceil(c.due-player.elapsedHours))+'시간 남음'),button(c.accepted?'의뢰품 납품':'주문 수락',()=>c.accepted?foodFinishContract(c.id):foodAcceptContract(c.id)),...(!c.accepted?[button('거절',()=>{b.contracts=b.contracts.filter(x=>x!==c);render();})]:[]));
 const foods=chefFoodStock().filter(id=>chefServingCount(id)>0&&isChefSaleable(GOODS[id])&&!GOODS[id].unsafe);if(foods.length){let id=foods[0];const amount=foodNumber('도매 수량',1,1,10000);root.append(fieldSelect('완성품 도매',id,foods.map(id=>[id,GOODS[id].name+" / 보유 "+chefServingCount(id)+'개']),value=>id=value),amount.wrap,paragraph("도매가 65% / 직업 보정 적용"),button('도매 납품',()=>foodWholesale(id,amount.get())));}
}
