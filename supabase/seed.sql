insert into public.att_settings(id, data)
values (true, $data${"reasons":[{"code":"1","description":"직계가족의 사망 및 이와 동등한 사고"},{"code":"2","description":"학생의 질병 또는 부상으로 인한 입원 및 통원치료"},{"code":"3","description":"병역판정검사, 예비군 훈련 등 병역의무"},{"code":"4","description":"군제대 복학 시 개강 후 4주이내 복학자"},{"code":"5","description":"교육실습, 현장실습, 국내외 학술대회 또는 회의참가 등의 교육활동"},{"code":"6","description":"정부, 지방자치단체, 공공기관 및 산하 기관 공식 요청 및 행사 참가"},{"code":"7","description":"국제회합 및 이에 준하는 학생활동"},{"code":"8","description":"졸업예정자로서 국가, 기업체의 채용 또는 대학원 진학 시험에 응시하는 사유"},{"code":"9","description":"졸업예정자(7학기 이상 등록자)의 조기취업 등으로 인한 사유"},{"code":"0","description":"기타 총장이 허가하는 경우"}],"rcOptions":["장기려 RC","토레이 RC","카이퍼 RC","손양원 RC","열송학사 RC","카마이클 RC","로뎀 RC","RC 미소속"],"templateVersion":"학생프로젝트-3.0","departmentRule":"majorDepartment","departmentOverride":"","mailMode":"test","allowAutoPdf":false}$data$::jsonb)
on conflict (id) do nothing;

insert into public.att_directory(id, name, email, rc, roles, test, metadata)
values ('TEST-PROF-001', '이예찬', '22100541@handong.ac.kr', '로뎀 RC',
  array['team','professor'], true, '{"source":"사용자 지정 테스트 데이터","department":"테스트 전용"}'::jsonb)
on conflict (id) do nothing;
