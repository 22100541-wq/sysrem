import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {VitePWA} from 'vite-plugin-pwa';
export default defineConfig({
 plugins:[react(),VitePWA({registerType:'prompt',manifest:{
 name:'한동대학교 공인출석계 개발판',short_name:'공인출석계',lang:'ko',display:'standalone',
 start_url:'/',theme_color:'#1C3F94',background_color:'#F2F4F6',
 icons:[{src:'/icon-192.png',sizes:'192x192',type:'image/png'},{src:'/icon-512.png',sizes:'512x512',type:'image/png'}]
 },workbox:{globPatterns:['**/*.{html,js,css,png}'],globIgnores:['**/tesseract-core-*.js'],runtimeCaching:[]}})],
 build:{rollupOptions:{output:{
  assetFileNames:asset=>asset.names.includes('kor.traineddata.gz')?'ocr/kor.traineddata.gz':'assets/[name]-[hash][extname]',
 }}},
 server:{host:'0.0.0.0'}
});
