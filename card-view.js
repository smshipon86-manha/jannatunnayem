import {initializeApp} from "./vendor/firebase-app.js";
import {initializeFirestore,memoryLocalCache,doc,getDocFromServer} from "./vendor/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js";
import {cardTokenPattern,hashCardToken,summarizeCardBalance} from "./card-balance.js";

const $=id=>document.getElementById(id);
const number=new Intl.NumberFormat("bn-BD");
const yearNumber=new Intl.NumberFormat("bn-BD",{useGrouping:false});
const money=minor=>"৳ "+number.format(minor/100);
const through=Number(new Intl.DateTimeFormat("en",{timeZone:"Asia/Dhaka",year:"numeric"}).format(new Date()));

function showStatus(text,message="",valid=false){
 $("status").textContent=text;
 $("status").classList.toggle("valid",valid);
 $("message").textContent=message;
}

async function openCard(){
 const token=/^#c=(.+)$/.exec(location.hash)?.[1],directKey=/^#h=([0-9a-f]{64})$/.exec(location.hash)?.[1];
 if(!directKey&&!cardTokenPattern.test(token??"")){
  showStatus("কার্ডের কোড পাওয়া যায়নি","ছাপা কার্ডের QR কোডটি স্ক্যান করুন।");return;
 }
 const db=initializeFirestore(initializeApp(firebaseConfig,"cemetery-card"),{localCache:memoryLocalCache()});
 let card;
 try{
  const key=directKey||await hashCardToken(token);
  const snapshot=await getDocFromServer(doc(db,"publicMemberCards",key));
  card=snapshot.data();
 }catch(error){
  if(error?.code!=="permission-denied"){
   showStatus("এখন কার্ড যাচাই করা যাচ্ছে না","ইন্টারনেট সংযোগ দেখে আবার স্ক্যান করুন।");return;
  }
 }
 if(!card?.active){
  showStatus("কার্ড যাচাই করা যায়নি","কার্ডটি বাতিল হয়ে থাকতে পারে। প্রয়োজনে কবরস্থান কার্যালয়ে যোগাযোগ করুন।");return;
 }
 showStatus("কার্ড বৈধ","",true);
 $("number").textContent=card.cardNo;
 $("cardMemberName").textContent=card.memberName||"—";
 $("cardFatherName").textContent=card.fatherName||"—";
 $("cardIdentity").hidden=false;
 $("identityNotice").hidden=Object.hasOwn(card,"memberName");
 if(!card.ready){
  $("message").textContent="কার্ডের হিসাব পুনরায় যাচাই করতে কার্যালয়ে যোগাযোগ করুন।";return;
 }
 try{
  const settings=(await getDocFromServer(doc(db,"publicSettings","main"))).data();
  if(!settings)throw new Error("General fee schedule is unavailable");
  const fees=JSON.parse(settings.feeSchedule||"{}");
  const hasRate=card.defaultFee>0||Object.keys(card.memberFees||{}).length>0||Object.keys(card.frozenFees||{}).length>0||Object.keys(fees||{}).length>0;
  if(!hasRate){
   $("message").textContent="এই সদস্যের চাঁদার হার এখনো নির্ধারণ করা হয়নি। হার ঠিক হলে হিসাব এখানে দেখা যাবে। প্রয়োজনে কবরস্থান কার্যালয়ে যোগাযোগ করুন।";
   return;
  }
  const account=summarizeCardBalance(card,fees,through);
  $("paid").textContent=money(account.paid);
  $("balance").textContent=money(account.balance);
  $("accountTitle").textContent=yearNumber.format(through)+" সাল পর্যন্ত চাঁদার হিসাব";
  for(const item of [...account.rows].reverse()){
   const row=document.createElement("tr");
   for(const value of [yearNumber.format(item.year),money(item.paid),money(item.balance)]){
    const cell=document.createElement("td");cell.textContent=value;row.append(cell);
   }
   $("years").append(row);
  }
  $("account").hidden=false;
 }catch{
  $("message").textContent="এই মুহূর্তে হিসাব পড়া যাচ্ছে না। পরে আবার স্ক্যান করুন।";
 }
}

window.addEventListener("pageshow",event=>{if(event.persisted)location.reload()});
window.addEventListener("hashchange",()=>location.reload());
void openCard();
