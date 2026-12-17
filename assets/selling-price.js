"use strict";
function sellingPrice(o){
  var errors=[];
  function num(v,label,min,max){v=Number(v);if(!Number.isFinite(v))errors.push(label+" number mein likhein.");else if(v<min)errors.push(label+" negative nahi ho sakta.");else if(max!=null&&v>max)errors.push(label+" bohat zyada lag raha hai — check karein.");return v;}
  var cost=num(o.cost,"Product cost",0,10000000),packing=num(o.packing,"Packing kharcha",0,1000000),
      commission=num(o.commission,"Commission",0,60),payment=num(o.payment,"Payment fee",0,20),
      handling=num(o.handling,"Handling fee",0,100000),target=num(o.target,"Munafa",0,10000000);
  if(cost<=0&&!errors.length)errors.push("Product cost 0 se zyada likhein.");
  var feePct=(commission+payment)/100;
  var exact;
  if(o.mode==="margin"){
    if(target>=90)errors.push("Margin 90% se kam rakhein — itna margin mumkin nahi.");
    exact=(cost+packing+handling)/(1-feePct-target/100);
  }else{
    exact=(cost+packing+handling+target)/(1-feePct);
  }
  if(errors.length)return{errors:errors};
  if(!Number.isFinite(exact)||exact<=0)return{errors:["Hisaab nahi ban raha — commission aur munafa kam karke dekhein."]};
  var round=Number(o.round)||1,price;
  if(round===99)price=Math.max(99,Math.ceil((exact-99)/100)*100+99);
  else price=Math.ceil(exact/round)*round;
  var fees=price*feePct+handling,payout=price-fees,profit=payout-cost-packing;
  return{errors:[],exact:exact,price:price,fees:fees,payout:payout,profit:profit,margin:price?profit/price*100:0};
}
if(typeof module!=="undefined"&&module.exports){module.exports={sellingPrice:sellingPrice};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  function rs(n){return "Rs "+Math.round(n).toLocaleString("en-PK");}
  function render(){
    $("targetLabel").textContent=$("mode").value==="margin"?"Chahiye margin (%)":"Chahiye munafa (Rs)";
    var r=sellingPrice({cost:$("cost").value,packing:$("packing").value,commission:$("commission").value,
      payment:$("payment").value,handling:$("handling").value,mode:$("mode").value,target:$("target").value,round:$("round").value});
    if(r.errors.length){$("status").textContent=r.errors.join(" ");$("result").innerHTML="";return;}
    $("status").textContent="";
    $("result").innerHTML='<div class="scroll"><table><tbody>'+
      '<tr><td><strong>Selling price rakhein</strong></td><td><strong>'+rs(r.price)+'</strong></td></tr>'+
      '<tr><td>Daraz fees (commission + payment + handling)</td><td>'+rs(r.fees)+'</td></tr>'+
      '<tr><td>Aap ko milega (payout)</td><td>'+rs(r.payout)+'</td></tr>'+
      '<tr><td>Asal munafa</td><td><strong>'+rs(r.profit)+'</strong> ('+r.margin.toFixed(1)+'% margin)</td></tr>'+
      '</tbody></table></div><p class="mut">Exact hisaab '+rs(r.exact)+' tha, price round karke '+rs(r.price)+' rakhi hai taake munafa kam na ho.</p>';
  }
  ["cost","packing","commission","payment","handling","mode","target","round"].forEach(function(id){$(id).addEventListener("input",render);$(id).addEventListener("change",render);});
  render();
}
