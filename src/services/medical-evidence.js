import {extractMedicalDates} from './medical-dates.js';

async function recognize(source,worker){
 const {data}=await worker.recognize(source);
 return data.text;
}

async function startOcr(){
 const [{createWorker,PSM},{default:worker},{default:core},{default:model}]=await Promise.all([
  import('tesseract.js'),
  import('tesseract.js/dist/worker.min.js?url'),
  import('tesseract.js-core/tesseract-core-lstm.wasm.js?url'),
  import('@tesseract.js-data/kor/4.0.0_best_int/kor.traineddata.gz?url'),
 ]);
 const url=path=>new URL(path,window.location.href).href;
 const engine=await createWorker('kor',1,{workerPath:url(worker),corePath:url(core),langPath:new URL('.',url(model)).href,workerBlobURL:false});
 try{
  await engine.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT});
  return engine;
 }catch(error){await engine.terminate();throw error;}
}

async function pageText(page){
 const {items}=await page.getTextContent();
 let text='',previousY;
 for(const {str,transform,hasEOL} of items){
  if(typeof str!=='string')continue;
  const y=transform?.[5];
  if(previousY!==undefined&&y!==undefined&&Math.abs(y-previousY)>3)text+='\n';
  text+=str+(hasEOL?'\n':' ');
  previousY=y;
 }
 return text;
}

async function pageImage(page){
 const size=page.getViewport({scale:1});
 const viewport=page.getViewport({scale:Math.min(3,2300/Math.max(size.width,size.height))});
 const canvas=document.createElement('canvas');
 canvas.width=Math.ceil(viewport.width);
 canvas.height=Math.ceil(viewport.height);
 await page.render({canvasContext:canvas.getContext('2d'),viewport}).promise;
 return canvas;
}

export async function readMedicalEvidence(file,mime){
 if(mime!=='application/pdf'){
  const worker=await startOcr();
  try{return extractMedicalDates(await recognize(file,worker));}
  finally{await worker.terminate();}
 }

 const task=window.pdfjsLib.getDocument({
  data:new Uint8Array(await file.arrayBuffer()),
  isEvalSupported:false,cMapPacked:true,
  cMapUrl:'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/',
 });
 let worker;
 try{
  const doc=await task.promise,pages=[],lines=[];
  for(let i=1;i<=Math.min(doc.numPages,20);i++){
   const page=await doc.getPage(i);
   if(i<=3)pages.push(page);
   lines.push(await pageText(page));
  }
  const result=extractMedicalDates(lines.join('\n'));
  if(result.patientName&&(result.period||result.dates.length))return result;
  try{
   worker=await startOcr();
   for(const page of pages)lines.push(await recognize(await pageImage(page),worker));
   const combined=extractMedicalDates(lines.join('\n'));
   return {...combined,patientName:result.patientName||combined.patientName};
  }catch(error){
   if(result.medical||result.patientName)return result;
   throw error;
  }
 }finally{
  try{await worker?.terminate();}finally{await task.destroy();}
 }
}

