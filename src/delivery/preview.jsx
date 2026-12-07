import React from 'react';
import {createRoot} from 'react-dom/client';
import Delivery from './Delivery.jsx';
import '../services/pdf-worker.js';
import '../styles/index.css';

class Boundary extends React.Component{
 constructor(p){super(p);this.state={error:''};}
 static getDerivedStateFromError(e){return {error:e.message};}
 render(){return this.state.error?<main className="mx-auto my-10 max-w-2xl rounded border border-line bg-white p-6"><h1 className="text-xl font-bold">화면을 불러오지 못했습니다</h1><p role="alert" className="mt-4 break-words text-red-700">{this.state.error}</p><p className="mt-4 text-sm leading-7 text-muted">저장 권한과 네트워크를 확인하거나 분리 프로젝트를 개발 서버에서 실행하세요. 기존 자료를 임의로 초기화하지 마세요.</p></main>:this.props.children;}
}

window.__APP_CONFIG__ = {
  url: import.meta.env.VITE_SUPABASE_URL || '',
  anon: import.meta.env.VITE_SUPABASE_ANON_KEY || '',
};

const root = createRoot(document.getElementById('root'));
import('../App.jsx').then(
  ({default: App}) => root.render(<Delivery><Boundary><App/></Boundary></Delivery>),
  error => root.render(<Delivery><main className="m-8 rounded border border-red-200 bg-white p-6"><h1 className="font-bold">소스 실행 오류</h1><p role="alert" className="mt-3 break-words text-red-700">{error.message}</p></main></Delivery>),
);
