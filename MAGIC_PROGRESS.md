# 마법 개편 작업 기록

원문은 프로젝트 상위 폴더의 Distortio-Magic-Redesign-475.txt. 등급과 마법서 규칙은 대화의 사용자 요청을 우선한다. 재생성은 프로젝트 루트에서 아래 명령으로 한다.

    node tools/import-magic.cjs ..\Distortio-Magic-Redesign-475.txt

- tools/import-magic.cjs, tools/magic-events.cjs가 data/content.js와 data/content.json을 함께 갱신한다. 기존 마법 및 이벤트 데이터를 읽어 덧붙이므로 재생성 전 양쪽 파일을 보존한다.
- systems/spell-timeline.js에서 전투 기록, 예약, 열 지정, 시작과 종료 처리를 맡는다. systems/spell-*.js, systems/combat.js, systems/body.js, systems/galion.js, systems/attack-range.js, systems/magic-study.js, ui/battle.js가 관련 경로다.
- systems/event-approaches.js가 미습득, 봉인, MP 부족을 검사한다. 이벤트 514개 중 147개에 마법 선택지 306개가 연결됐다. 이벤트 검사에는 런타임 추가 장면도 포함한다.
- tests/knight-school.test.cjs에서 기존 버튼 표기 및 학비, 무급식으로 사망하던 시간 이동을 바로잡았다. 학교 입학, 퇴학, 대회, 마법학교 사건 검사 통과.
- tests/spell-dispatch.test.cjs에서 475개 각각 선행 조건을 준비한 뒤 시전 성공, 행동력 차감과 자원 수치를 확인했다. tests/spell-integration.test.cjs에서 475개 상세 패널 호출 및 전투 저장 후 화염 기둥 발동과 연소 기록 복원을 확인했다.
- tests/spell-timeline.test.cjs는 소용돌이, 화염 기둥, 빙옥, 수정 관, 업화, 불가능의 구현, 천벌뢰와 이벤트 선택지 306개의 미습득 차단을 검사한다.

## 오류 수정 및 추가 확인

- 기사학교와 마법학교 실내, 임시 교사 수업과 학생 대회, 기사 대회 숙소에 실내 온도를 적용한다. 예전 저장에서 무속성으로 주문이 비어 있던 마법학교 학생은 기본 속성 주문 두 개로 복구한다.
- 탑 저주가 대상에게 격리를 부여해 필살기를 막던 문제, 장비 저항 중복 계산, 신경 교란 발동과 소진, 광역 영창 도중 최초 대상이 죽었을 때의 취소 문제를 수정했다. 신체가 몸통만 있는 필로이어는 입으로 공격할 수 있다.
- 경제 변환에서 음수 지출을 0으로 만들던 문제를 고쳤다. 영구 저장된 기존 재화 잔액을 소급 조정하지 않는다.
- 청수는 하루 물 3개 한도다. 중독 제거는 한도와 별개다. 성수 축성은 물 1개를 사용한다. 귀환문은 방문한 다른 정착지 성문으로 이동하며 통상 입장 검문을 적용한다.
- 공간 주머니는 부패하지 않는 일반 물품 1개를 보관한다. 보관과 회수 각각 주문 MP를 쓴다. 허공의 주머니는 가방에서 선택한 물품 한 개를 동료에게 보낸다. 정결은 축복과 수배 기록을 보존한다.
- 현재 사용되는 주문과 개별 주문서는 475종이다. 구형 저장 호환용 주문서 항목 64개는 각자 기존 주문 하나만 가리킨다.
- tests/run.cjs가 모든 .test.cjs 파일을 찾아 독립 Node 프로세스로 실행한다. 전체 검사는 node tests/run.cjs, 계산식 도움말은 node tools/build-formulas.cjs로 실행한다.
- 이름 입력 순서, 금액 단위, 장비 표기, 조리 방식, 룬 제거에 맞게 회귀 검사를 갱신했다. 큰 변경이 있던 예전 검사 7개는 reference/legacy-tests 아래에 자료로 보존한다. 원래 문체 작업의 데이터 기준과 현재 마법 개편 기준은 reference/personal-prose-mechanics-baseline.json에서 구분한다.
- 테스트 환경에서 마법 시전과 화면 구성, 선택지 노출 조건, 대표 효과와 저장 복원을 확인했다. 브라우저 실기 조작, 475개 모든 주문의 모든 조건과 수치, 이벤트 문맥 전수 대조까지 완료한 것은 아니다.

전체 실행 결과는 137개 중 137개 통과다. 실행 도중 변경된 비전투 주머니, 정결, 재생과 관련된 검사도 별도 재실행해 통과했다. 상세 로그는 reference/regression.log에 있다.
