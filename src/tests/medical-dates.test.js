import {describe,expect,it} from 'vitest';
import {extractMedicalDates,verifyMedicalPatient} from '../services/medical-dates.js';

describe('의료 증빙 날짜',()=>{
 it('한국어 진료일을 읽고 별도 발급일은 제외한다',()=>{
  expect(extractMedicalDates('진료확인서\n진 료 일 자 : 2026년 12월 7일\n발급일: 2026-12-09')).toEqual({
   medical:true,period:{start:'2026-12-07',end:'2026-12-07'},dates:['2026-12-07'],patientName:null,
  });
 });
 it('발급일만 있는 진단서에서 신청 기간을 추정하지 않는다',()=>{
  expect(extractMedicalDates('진단서\n진단일 2026-12-06\n발급일 2026-12-07')).toEqual({medical:true,period:null,dates:[],patientName:null});
 });
 it('명시된 입원일과 퇴원일로 기간을 읽는다',()=>{
  expect(extractMedicalDates('입퇴원확인서\n입원일 2026/12/07\n퇴원일 2026/12/09').period).toEqual({start:'2026-12-07',end:'2026-12-09'});
 });
 it('여러 진료일은 후보로만 반환한다',()=>{
  expect(extractMedicalDates('진료일: 2026.12.07, 2026.12.09').dates).toEqual(['2026-12-07','2026-12-09']);
  expect(extractMedicalDates('진료일: 2026.12.07, 2026.12.09').period).toBeNull();
 });
 it('불완전한 기간과 실재하지 않는 날짜를 자동 입력하지 않는다',()=>{
  expect(extractMedicalDates('진료기간: 2026-12-07 ~ 12-09').period).toBeNull();
  expect(extractMedicalDates('진료일: 2026-02-30').dates).toEqual([]);
 });
});


describe('의료 증빙 환자 이름',()=>{
 it('환자 이름은 OCR 공백을 정리해 대조하고 띄어쓰기가 없는 이름도 인식한다',()=>{
  const document=extractMedicalDates('진료확인서\n환 자 성 명 : 김 민 준\n진료일자: 2026-12-03\n의사 이름: 박의사');
  expect(document.patientName).toBe('김 민 준');
  expect(()=>verifyMedicalPatient(document,'김민준')).not.toThrow();
  expect(()=>verifyMedicalPatient(document,'이학생')).toThrow('일치하지 않아요');
 });
 it('양식 표의 이름과 생년월일을 분리한다',()=>{
  expect(extractMedicalDates('진단서\n이 름 김민준 생년월일 2000-01-01').patientName).toBe('김민준');
 });
 it('발급자 이름만 있거나 서로 다른 환자 이름이 있으면 확인을 보류한다',()=>{
  for(const input of ['진단서\n의사 이름: 김민준','진료확인서\n환자명: 김민준\n환자 성명: 김가상','진단서\n환자명: \n발급일 2026-12-07\n성명: 김민준']){
   const document=extractMedicalDates(input);
   expect(document.patientName).toBeNull();
   expect(()=>verifyMedicalPatient(document,'김민준')).toThrow('확인할 수 없어요');
  }
 });
});

