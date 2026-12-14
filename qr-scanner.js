async function loadQrDecoder(){
 if(typeof globalThis.jsQR!=="function")await import("./vendor/jsQR.js");
 if(typeof globalThis.jsQR!=="function")throw new Error("QR পড়ার ফাইলটি চালু হয়নি। পেজ রিফ্রেশ করুন।");
 return globalThis.jsQR;
}

export function createQrScanner(dialog){
 const title=dialog.querySelector("#qrScanTitle"),status=dialog.querySelector("#qrScanStatus");
 const video=dialog.querySelector("video"),camera=dialog.querySelector("#qrStartCamera");
 const file=dialog.querySelector("#qrScanFile"),photo=dialog.querySelector("#qrChoosePhoto");
 const link=dialog.querySelector("#qrScanLink"),apply=dialog.querySelector("#qrOpenLink");
 const canvas=document.createElement("canvas"),context=canvas.getContext("2d",{willReadFrequently:true});
 const initialMessage="QR ক্যামেরার সামনে ধরুন, ছবি বাছুন বা কার্ডের লিংক দিন।";
 let session=null,stream=null,frame=0,cameraRun=0,reading=false,starting=false;

 function setMessage(message){status.textContent=message}
 function setButtons(){
  camera.disabled=reading||starting||!!stream;
  photo.disabled=apply.disabled=link.disabled=reading;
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
     stopCamera();setMessage("ক্যামেরার QR পড়া যায়নি। আবার চালু করুন বা ছবি বাছুন।");return;
    }
   }
   frame=requestAnimationFrame(scan);
  }
  frame=requestAnimationFrame(scan);
 }
 camera.onclick=async()=>{
  if(!navigator.mediaDevices?.getUserMedia){
   setMessage("ক্যামেরার জন্য প্রকাশিত HTTPS সাইট খুলুন, অথবা QR ছবি বাছুন।");return;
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
   starting=false;setButtons();setMessage("কার্ডের QR ক্যামেরার সামনে ধরুন।");
   scanFrames(decode,run);
  }catch(error){
   if(run!==cameraRun||!dialog.open)return;
   stopCamera();
   setMessage(error.name==="NotAllowedError"?"ব্রাউজারের ক্যামেরা অনুমতি দিন অথবা QR ছবি বাছুন।":
    "ক্যামেরা চালু করা যায়নি। QR ছবি বাছুন বা লিংক ব্যবহার করুন।");
  }
 };
 photo.onclick=()=>{stopCamera();setMessage(initialMessage);file.click()};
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
   if(!result)setMessage("এই ছবিতে QR পড়া যায়নি। পুরো QR দেখা যায় এমন পরিষ্কার ছবি বাছুন।");
  }catch{
   if(current===session&&dialog.open)setMessage("ছবি পড়া যায়নি। আবার ছবি বাছুন বা লিংক ব্যবহার করুন।");
  }finally{
   URL.revokeObjectURL(url);
   if(current===session){reading=false;setButtons()}
  }
  if(result&&current===session&&dialog.open)void accept(result);
 };
 function submitLink(){
  const value=link.value.trim();
  if(value)void accept(value);else{setMessage("কার্ডের QR লিংক দিন।");link.focus()}
 }
 apply.onclick=submitLink;
 link.addEventListener("keydown",event=>{if(event.key==="Enter"&&!event.isComposing){event.preventDefault();submitLink()}});
 dialog.querySelector("#qrClose").onclick=()=>dialog.close();
 dialog.addEventListener("close",()=>{
  if(dialog.open)return;
  session=null;reading=false;stopCamera();link.value="";file.value="";canvas.width=canvas.height=1;
 });
 window.addEventListener("pagehide",stopCamera);
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden&&(stream||starting)){stopCamera();setMessage(initialMessage)}
 });
 return function open(options){
  if(dialog.open)return;
  session=options;reading=false;title.textContent=options.title;
  link.value="";setMessage(initialMessage);setButtons();dialog.showModal();
 };
}
