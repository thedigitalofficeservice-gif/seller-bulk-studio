(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
function num(id){var v=$(id).value.trim();if(v==="")return null;var n=Number(v);return isFinite(n)?n:NaN}
function rs(n){return "Rs "+Math.round(n).toLocaleString("en-PK")}
/* Daraz handling fee price bands (June 2026 rates, sources agree):
   Rs 10 up to 500, Rs 15 for 501-1000, Rs 20 for 1001-2000, Rs 60 above 2000 */
function bandFee(price){
  if(price<=500)return 10;
  if(price<=1000)return 15;
  if(price<=2000)return 20;
  return 60;
}
var handlingManual=false;
function autoHandling(){
  if(handlingManual)return;
  var price=num("price");
  if(price!==null&&!isNaN(price)&&price>0){
    $("handling").value=String(bandFee(price));
  }
}
function feesAt(price,v){
  var commAmt=price*v.comm/100, payAmt=price*v.pay/100;
  var fsmAmt=0, voucherAmt=0, fbdAmt=0;
  if(v.fsmOn){fsmAmt=Math.min(200,Math.max(30,price*v.fsm/100))}
  if(v.voucherOn){voucherAmt=Math.min(5000,price*v.voucher/100)}
  if(v.fbdOn){fbdAmt=v.fbd}
  var handling=handlingManual?v.handling:bandFee(price);
  var feeTax=(commAmt+payAmt+handling+fsmAmt+voucherAmt+fbdAmt)*v.tax/100;
  var whtAmt=price*v.wht/100;
  var deductions=commAmt+payAmt+handling+fsmAmt+voucherAmt+fbdAmt+feeTax+whtAmt;
  return {commAmt:commAmt,payAmt:payAmt,handling:handling,fsmAmt:fsmAmt,
    voucherAmt:voucherAmt,fbdAmt:fbdAmt,feeTax:feeTax,whtAmt:whtAmt,
    payout:price-deductions};
}
function calc(){
  autoHandling();
  var v={price:num("price"),cost:num("cost"),comm:num("commission"),pay:num("payfee"),
      handling:num("handling"),tax:num("feetax"),wht:num("wht"),other:num("other"),
      fsm:num("fsm"),voucher:num("voucher"),fbd:num("fbd"),
      fsmOn:$("fsmOn").checked,voucherOn:$("voucherOn").checked,fbdOn:$("fbdOn").checked};
  var out=$("result"),err=$("status");
  var fields=[[v.price,"Selling price"],[v.cost,"Product cost"],[v.comm,"Commission %"],[v.pay,"Payment fee %"],[v.handling,"Handling fee"],[v.tax,"Fees par tax %"],[v.wht,"Withholding %"],[v.other,"Packing/ads kharcha"]];
  if(v.fsmOn)fields.push([v.fsm,"Free Shipping Max %"]);
  if(v.voucherOn)fields.push([v.voucher,"Voucher Max %"]);
  if(v.fbdOn)fields.push([v.fbd,"Fulfilled by Daraz fee"]);
  for(var i=0;i<fields.length;i++){
    if(fields[i][0]===null||isNaN(fields[i][0])||fields[i][0]<0){
      err.textContent=fields[i][1]+" sahi likhein — khaali ya negative nahi ho sakta.";
      out.innerHTML="";return;
    }
  }
  if(v.price<=0){err.textContent="Selling price 0 se zyada hona chahiye.";out.innerHTML="";return}
  if(v.comm>60||v.pay>20||v.tax>40||v.wht>20||(v.fsmOn&&v.fsm>30)||(v.voucherOn&&v.voucher>30)){
    err.textContent="Percentage bohat zyada lag raha hai — dobara check karein.";out.innerHTML="";return}
  err.textContent="";
  var f=feesAt(v.price,v);
  var profit=f.payout-v.cost-v.other;
  var margin=profit/v.price*100;
  /* break-even by bisection so band cliff + caps are handled exactly */
  function profitAt(p){return feesAt(p,v).payout-v.cost-v.other}
  var breakeven=null,lo=1,hi=Math.max(v.price*4,10000);
  if(profitAt(hi)>0){
    for(var k=0;k<60;k++){var mid=(lo+hi)/2;if(profitAt(mid)>=0)hi=mid;else lo=mid}
    breakeven=hi;
  }
  var cls=profit>=0?"good":"bad";
  out.innerHTML=
   '<div class="invprev"><table>'+
   '<tr><td>Selling price</td><td>'+rs(v.price)+'</td></tr>'+
   '<tr><td>Daraz commission ('+v.comm+'%)</td><td>− '+rs(f.commAmt)+'</td></tr>'+
   '<tr><td>Payment fee ('+v.pay+'%)</td><td>− '+rs(f.payAmt)+'</td></tr>'+
   '<tr><td>Handling fee'+(handlingManual?" (aap ne khud likhi)":" (price band se)")+'</td><td>− '+rs(f.handling)+'</td></tr>'+
   (v.fsmOn?'<tr><td>Free Shipping Max ('+v.fsm+'%, kam se kam Rs 30, zyada se zyada Rs 200)</td><td>− '+rs(f.fsmAmt)+'</td></tr>':'')+
   (v.voucherOn?'<tr><td>Voucher Max ('+v.voucher+'%, zyada se zyada Rs 5,000)</td><td>− '+rs(f.voucherAmt)+'</td></tr>':'')+
   (v.fbdOn?'<tr><td>Fulfilled by Daraz pick &amp; pack</td><td>− '+rs(f.fbdAmt)+'</td></tr>':'')+
   '<tr><td>Fees par tax ('+v.tax+'%)</td><td>− '+rs(f.feeTax)+'</td></tr>'+
   (v.wht>0?'<tr><td>Withholding tax ('+v.wht+'%)</td><td>− '+rs(f.whtAmt)+'</td></tr>':'')+
   '<tr><td><b>Daraz se milega (payout)</b></td><td><b>'+rs(f.payout)+'</b></td></tr>'+
   '<tr><td>Product cost + packing/ads</td><td>− '+rs(v.cost+v.other)+'</td></tr>'+
   '<tr class="'+cls+'"><td><b>'+(profit>=0?"Munafa (profit)":"Nuqsan (loss)")+' har order par</b></td><td><b>'+rs(profit)+'</b></td></tr>'+
   '<tr><td>Margin</td><td>'+margin.toFixed(1)+'%</td></tr>'+
   (breakeven?'<tr><td>Break-even price (na munafa na nuqsan)</td><td>'+rs(breakeven)+'</td></tr>':'')+
   '</table></div>'+
   (profit<0&&breakeven?'<p class="errbox">Is price par nuqsan hai. Price kam se kam '+rs(breakeven)+' rakhein ya cost kam karein.</p>':'');
}
["price","cost","commission","payfee","feetax","wht","other","fsm","voucher","fbd"].forEach(function(id){
  $(id).addEventListener("input",calc);
});
$("handling").addEventListener("input",function(){handlingManual=true;calc()});
["fsmOn","voucherOn","fbdOn"].forEach(function(id){
  $(id).addEventListener("change",calc);
});
$("category").addEventListener("change",function(){
  if(this.value!=="custom"){$("commission").value=this.value;calc()}
});
$("sampleBtn").addEventListener("click",function(){
  handlingManual=false;
  $("price").value="2000";$("cost").value="1100";$("category").value="18.5";
  $("commission").value="18.5";$("payfee").value="2.25";
  $("feetax").value="16";$("wht").value="0";$("other").value="80";
  $("fsmOn").checked=false;$("voucherOn").checked=false;$("fbdOn").checked=false;
  calc();
});
calc();
})();
