async function loadQrDecoder(){
 if(typeof globalThis.jsQR!=="function")await import("./vendor/jsQR.js");
 if(typeof globalThis.jsQR!=="function")throw new Error("QR পড়ার ফাইলটি চালু হয়নি। পেজ রিফ্রেশ করুন।");
 return globalThis.jsQR;
}

export function createQrScanner(dialog){
 const title=dialog.querySelector("#qrScanTitle"),status=dialog.querySelector("#qrScanStatus");
 const view=dialog.querySelector("#qrCameraView"),video=dialog.querySelector("video");
 const camera=dialog.querySelector("#qrStartCamera");
 const file=dialog.querySelector("#qrScanFile"),photo=dialog.querySelector("#qrChoosePhoto");
 const canvas=document.createElement("canvas"),context=canvas.getContext("2d",{willReadFrequently:true});
 let session=null,stream=null,frame=0,cameraRun=0,reading=false,starting=false;

 function setMessage(message){status.textContent=message}
 function setButtons(){
  camera.hidden=!!stream;
  camera.disabled=reading||starting;
  photo.disabled=reading;
 }
 function stopCamera(){
  cameraRun++;
  cancelAnimationFrame(frame);
  stream?.getTracks().forEach(track=>track.stop());
  stream=null;starting=false;video.srcObject=null;video.hidden=true;
  setButtons();
 }
 function readImage(source,width,height,decode){
  const ratio=Math.min(1,1280/Math.max(width,height));
  canvas.width=Math.max(1,Math.round(width*ratio));
  canvas.height=Math.max(1,Math.round(height*ratio));
  context.drawImage(source,0,0,canvas.width,canvas.height);
  const pixels=context.getImageData(0,0,canvas.width,canvas.height);
  return decode(pixels.data,pixels.width,pixels.height,{inversionAttempts:"dontInvert"})?.data;
 }
 async function accept(value){
  const current=session;
  if(!current||reading)return;
  stopCamera();reading=true;setButtons();
  setMessage("QR যাচাই হচ্ছে…");
  try{
   const result=await current.resolve(value);
   if(current!==session||!dialog.open)return;
   dialog.close();current.select(result);
  }catch(error){
   if(current===session&&dialog.open)setMessage(error.message||"QR যাচাই করা যায়নি।");
  }finally{
   if(current===session){reading=false;setButtons()}
  }
 }
 function scanFrames(decode,run){
  let last=0;
  function scan(time){
   if(run!==cameraRun||!dialog.open)return;
   if(video.readyState>=2&&video.videoWidth&&time-last>=140){
    last=time;
    try{
     const result=readImage(video,video.videoWidth,video.videoHeight,decode);
     if(result){void accept(result);return}
    }catch{
     stopCamera();setMessage("QR পড়া যায়নি। আবার স্ক্যান করুন বা গ্যালারি থেকে ছবি নিন।");return;
    }
   }
   frame=requestAnimationFrame(scan);
  }
  frame=requestAnimationFrame(scan);
 }
 camera.onclick=async()=>{
  view.hidden=false;
  if(!navigator.mediaDevices?.getUserMedia){
   setMessage("ক্যামেরার জন্য HTTPS সাইট খুলুন, অথবা গ্যালারি থেকে ছবি নিন।");return;
  }
  const run=++cameraRun;
  starting=true;setButtons();setMessage("ক্যামেরা চালু হচ্ছে…");
  try{
   const captured=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:"environment"}},audio:false});
   if(run!==cameraRun||!dialog.open){captured.getTracks().forEach(track=>track.stop());return}
   stream=captured;video.srcObject=stream;video.hidden=false;
   await video.play();
   const decode=await loadQrDecoder();
   if(run!==cameraRun||!dialog.open)return;
   const focusGallery=document.activeElement===camera;
   starting=false;setButtons();setMessage("কার্ডের QR ক্যামেরার সামনে ধরুন।");
   if(focusGallery)photo.focus({preventScroll:true});
   scanFrames(decode,run);
  }catch(error){
   if(run!==cameraRun||!dialog.open)return;
   stopCamera();
   setMessage(error.name==="NotAllowedError"?"ক্যামেরার অনুমতি দিন, অথবা গ্যালারি থেকে QR ছবি নিন।":
    "ক্যামেরা চালু করা যায়নি। গ্যালারি থেকে QR ছবি নিন।");
  }
 };
 photo.onclick=()=>{stopCamera();setMessage("গ্যালারি থেকে কার্ডের QR ছবি নিন।");file.click()};
 file.onchange=async()=>{
  const imageFile=file.files?.[0],current=session;
  file.value="";
  if(!imageFile||!current||reading)return;
  reading=true;setButtons();setMessage("ছবিতে QR খোঁজা হচ্ছে…");
  const url=URL.createObjectURL(imageFile);
  let result;
  try{
   const image=new Image();image.src=url;
   const [decode]=await Promise.all([loadQrDecoder(),image.decode()]);
   if(current!==session||!dialog.open)return;
   result=readImage(image,image.naturalWidth,image.naturalHeight,decode);
   if(!result)setMessage("এই ছবিতে QR পড়া যায়নি। পুরো QR দেখা যায় এমন পরিষ্কার ছবি নিন।");
  }catch{
   if(current===session&&dialog.open)setMessage("ছবি পড়া যায়নি। গ্যালারি থেকে আবার ছবি নিন।");
  }finally{
   URL.revokeObjectURL(url);
   if(current===session){reading=false;setButtons()}
  }
  if(result&&current===session&&dialog.open)void accept(result);
 };
 dialog.querySelector("#qrClose").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>{
  if(dialog.open)return;
  session=null;reading=false;stopCamera();view.hidden=true;file.value="";canvas.width=canvas.height=1;
 });
 window.addEventListener("pagehide",stopCamera);
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden&&(stream||starting)){stopCamera();setMessage("আবার স্ক্যান করুন বা গ্যালারি থেকে ছবি নিন।")}
 });
 return function open(options){
  if(dialog.open)return;
  session=options;reading=false;title.textContent=options.title;
  stopCamera();view.hidden=true;file.value="";setMessage("");dialog.showModal();
  options.onOpen?.({stopCamera});
  // এক ক্লিকেই ক্যামেরা চালু: আলাদা "স্ক্যান করুন" বাটন চাপতে হয় না
  if(options.autoStart!==false)queueMicrotask(()=>{if(dialog.open&&session===options&&!stream&&!starting&&!reading)camera.click()});
 };
}
