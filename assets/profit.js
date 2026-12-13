(function(){
"use strict";
var $=function(id){return document.getElementById(id)};
function num(id){var v=$(id).value.trim();if(v==="")return null;var n=Number(v);return isFinite(n)?n:NaN}
function rs(n){return "Rs "+Math.round(n).toLocaleString("en-PK")}
function calc(){
  var price=num("price"),cost=num("cost"),comm=num("commission"),pay=num("payfee"),
      handling=num("handling"),tax=num("feetax"),wht=num("wht"),other=num("other");
  var out=$("result"),err=$("status");
  var fields=[[price,"Selling price"],[cost,"Product cost"],[comm,"Commission %"],[pay,"Payment fee %"],[handling,"Handling fee"],[tax,"Fees par tax %"],[wht,"Withholding %"],[other,"Packing/ads kharcha"]];
  for(var i=0;i<fields.length;i++){
    if(fields[i][0]===null||isNaN(fields[i][0])||fields[i][0]<0){
      err.textContent=fields[i][1]+" sahi likhein — khaali ya negative nahi ho sakta.";
      out.innerHTML="";return;
    }
  }
  if(price<=0){err.textContent="Selling price 0 se zyada hona chahiye.";out.innerHTML="";return}
  if(comm>60||pay>20||tax>40||wht>20){err.textContent="Percentage bohat zyada lag raha hai — dobara check karein.";out.innerHTML="";return}
  err.textContent="";
  var commAmt=price*comm/100, payAmt=price*pay/100;
  var feeTax=(commAmt+payAmt+handling)*tax/100;
  var whtAmt=price*wht/100;
  var deductions=commAmt+payAmt+handling+feeTax+whtAmt;
  var payout=price-deductions;
  var profit=payout-cost-other;
  var margin=profit/price*100;
  var rate=(comm+pay)/100*(1+tax/100)+wht/100;
  var fixed=cost+other+handling*(1+tax/100);
  var breakeven=rate<1?fixed/(1-rate):null;
  var cls=profit>=0?"good":"bad";
  out.innerHTML=
   '<div class="invprev"><table>'+
   '<tr><td>Selling price</td><td>'+rs(price)+'</td></tr>'+
   '<tr><td>Daraz commission ('+comm+'%)</td><td>− '+rs(commAmt)+'</td></tr>'+
   '<tr><td>Payment fee ('+pay+'%)</td><td>− '+rs(payAmt)+'</td></tr>'+
   '<tr><td>Handling fee</td><td>− '+rs(handling)+'</td></tr>'+
   '<tr><td>Fees par tax ('+tax+'%)</td><td>− '+rs(feeTax)+'</td></tr>'+
   (wht>0?'<tr><td>Withholding tax ('+wht+'%)</td><td>− '+rs(whtAmt)+'</td></tr>':'')+
   '<tr><td><b>Daraz se milega (payout)</b></td><td><b>'+rs(payout)+'</b></td></tr>'+
   '<tr><td>Product cost + packing/ads</td><td>− '+rs(cost+other)+'</td></tr>'+
   '<tr class="'+cls+'"><td><b>'+(profit>=0?"Munafa (profit)":"Nuqsan (loss)")+' har order par</b></td><td><b>'+rs(profit)+'</b></td></tr>'+
   '<tr><td>Margin</td><td>'+margin.toFixed(1)+'%</td></tr>'+
   (breakeven?'<tr><td>Break-even price (na munafa na nuqsan)</td><td>'+rs(breakeven)+'</td></tr>':'')+
   '</table></div>'+
   (profit<0?'<p class="errbox">Is price par nuqsan hai. Price kam se kam '+rs(breakeven)+' rakhein ya cost kam karein.</p>':'');
}
["price","cost","commission","payfee","handling","feetax","wht","other"].forEach(function(id){
  $(id).addEventListener("input",calc);
});
$("category").addEventListener("change",function(){
  if(this.value!=="custom"){$("commission").value=this.value;calc()}
});
$("sampleBtn").addEventListener("click",function(){
  $("price").value=2000;$("cost").value=1100;$("category").value="18.5";
  $("commission").value=18.5;$("payfee").value=2.25;$("handling").value=50;
  $("feetax").value=16;$("wht").value=0;$("other").value=80;calc();
});
calc();
})();
