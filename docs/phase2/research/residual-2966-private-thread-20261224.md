# 2953~2966차 개인 연구 대화와 원본 버전 연결

2026-12-24 KST. [2952차 단일 입력](residual-2952-quick-source-20261224.md)에서 이어서 지식센터의 현재 탭 개인 초안을 보완했다.

## 사용 방법

1. 질문이나 대화 원문을 간편 입력에 붙여넣는다. 본인의 UTF-8 문자 파일(.txt, 최대 512,000바이트)은 이용 확인 후 선택한다. 음성 대화는 문자로 내보낸 자료를 사용한다. 일부만 가져오기를 선택하거나 분량이 5,000자를 넘으면 원문에서 직접 선택하거나 시작 줄과 끝 줄을 지정한다. 선택은 최대 5,000자이며 줄 번호는 1부터 양 끝을 포함한다. 선택 내용이 입력란으로 이동하면 원문 미리보기가 비워진다.
2. 내용을 직접 검토한 뒤 등록한다. 개인정보와 자격증명은 제외한다. 답변이나 가설을 연결하려면 원본의 해당 버전에서 **선택한 버전에 이어 쓰기**를 누른다. 추가 질문, AI 답변, 연구가설, 연구 정리 중 하나를 골라 등록한다. 다른 자료를 열더라도 연결 원본은 바뀌지 않는다. 연결을 취소해도 작성한 본문은 유지된다.
3. 상세 화면에서 연결된 기록을 펼쳐 원문과 버전, 등록 시각을 확인한다. 전체 개인 백업은 등록된 기록과 연결 관계를 보존한다. 작성 중인 내용 임시 파일은 본문만 담는다. 기존 연결이 있다면 취소한 뒤 파일을 다시 선택하고, 복원 후 의도한 원본에서 이어 쓰기를 선택한다. 두 파일은 평문이므로 개인 기기에서 관리한다.

## 원문별 판정

|ID|확인한 개발 범위|남은 범위|
|---|---|---|
|17-28|Pilot 문자 붙여넣기와 문자 파일 전체·일부 가져오기 완료. 짧은 파일도 일부만 선택 가능하다. 잘린 문자, 빈 선택, 범위 초과를 거부한다.|음성 녹음·음성 파일 인식, 공유 링크·캡처 직접 수신과 외부 AI 자동 연동은 별도다.|
|17-29|개인 원문과 후속 기록을 정확한 버전과 요청 식별자로 연결한다. 원본을 수정해도 이전 질문의 답변이 새 버전에 섞이지 않는다. 개인 등록 및 조회 개발 완료.|회원 서버 동기화와 실기기 운영수용 미확인. 답변 및 가설은 미검증이며 모델에 반영하지 않는다.|
|17-33|기존 연결이 남아 있는 동안 본문 복원을 막고 같은 파일로 재시도할 수 있도록 했다.|화면 이탈 후 자동 복구 및 서버 업로드 실패 시 재시도 미확인으로 P4 유지.|

## 검사

- [2957차 cf55a66](https://github.com/whsmac/investlab-test-pages/commit/cf55a665762309575d57dd3298f90f02649e8628)에서 [화면 132건](https://github.com/whsmac/investlab-test-pages/actions/runs/51445557462), [파동 연구 77건 및 통합 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51445557401), [Pilot 114건 및 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51445557390) 통과.
- [2962차 ac08723](https://github.com/whsmac/investlab-test-pages/commit/ac08723d8a3c8784e5949a9f000b46404c86eb4f)에서 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51445812872), [파동 연구](https://github.com/whsmac/investlab-test-pages/actions/runs/51445812828), [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51445812818) 통과.
- [2965차 497a24f](https://github.com/whsmac/investlab-test-pages/commit/497a24f329c02e263e50abebed30d94e0a5d3426)에서 [화면 132건](https://github.com/whsmac/investlab-test-pages/actions/runs/51446128491/job/158975619582), [파동 연구 77건 및 통합 검사](https://github.com/whsmac/investlab-test-pages/actions/runs/51446128458), [Pilot 114건 및 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51446128455) 통과. 지식센터는 320·390·1280px에서 합성 입력으로 확인했다. 로컬 초안·백업 28건 통과.
- 2966차 원장·요구사항 67건 및 피드백·검토 기준 5건 통과. 개발 완료 354/587, P3 74, P4 79, P5 80. 운영수용 0. 핵심 수정요청 잠정 56/73, 핵심 시험 부분 확인, 실데이터 검증 미완료. 실사용 준비와 TEST 검토 모두 미충족. 400건까지 46건 남았다. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 보류 유지.
