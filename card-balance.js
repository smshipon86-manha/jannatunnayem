export const cardTokenPattern=/^[0-9a-f]{64}$/;

export async function hashCardToken(token){
 const hash=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(token));
 return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,"0")).join("");
}

function feeYears(values){
 return Object.keys(values||{}).filter(year=>/^[1-9]\d{3}$/.test(year)).map(Number);
}

function minorAmount(value){
 return Number.isSafeInteger(value)&&value>=0?value:null;
}

export function summarizeCardBalance(card,generalFees,through){
 const paidYears=feeYears(card.paidByYear), frozenYears=feeYears(card.frozenFees);
 const start=card.joinYear||Math.min(through,card.createdYear||through,...paidYears,...feeYears(card.memberFees));
 const first=Math.min(start,...paidYears,...frozenYears);
 const summary={rows:[],paid:0,balance:0};
 for(let year=first;year<=through;year++){
  const paid=minorAmount(card.paidByYear?.[year])??0;
  const due=year<=card.frozenThrough?(minorAmount(card.frozenFees?.[year])??0):year>=start?
   (minorAmount(card.memberFees?.[year])??minorAmount(generalFees?.[year])??minorAmount(card.defaultFee)??0):0;
  if(!due&&!paid&&year<start&&!Object.hasOwn(card.frozenFees||{},year))continue;
  const balance=Math.max(due-paid,0);
  summary.rows.push({year,paid,balance});
  summary.paid+=paid;
  summary.balance+=balance;
 }
 return summary;
}
