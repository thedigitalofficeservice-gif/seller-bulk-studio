"use strict";
function returnCost(o){
  var errors=[];
  function num(v,label,min,max){v=Number(v);if(!Number.isFinite(v))errors.push(label+" number mein likhein.");else if(v<min)errors.push(label+" negative nahi ho sakta.");else if(max!=null&&v>max)errors.push(label+" "+max+" se zyada nahi ho sakta.");return v;}
  var orders=num(o.orders,"Orders",0,1000000),rp=num(o.returnPct,"Return %",0,100),
      fwd=num(o.forward,"Bhejne ka courier",0,100000),back=num(o.back,"Wapas ka courier",0,100000),
      packing=num(o.packing,"Packing kharcha",0,100000),damage=num(o.damage,"Kharab %",0,100),
      cost=num(o.cost,"Product cost",0,10000000),profit=num(o.profit,"Munafa",0,10000000);
  if(orders<1&&!errors.length)errors.push("Mahine ke orders kam az kam 1 likhein.");
  if(errors.length)return{errors:errors};
  var returns=orders*rp/100,success=orders-returns;
  var perReturn=fwd+back+packing+cost*damage/100;
  var monthly=returns*perReturn;
  var addPerOrder=success>0?monthly/success:0;
  var profitLeft=success*profit-monthly;
  return{errors:[],returns:returns,success:success,perReturn:perReturn,monthly:monthly,
         addPerOrder:addPerOrder,profitLeft:profitLeft,
         returnsEat:profit>0?perReturn/profit:0};
}
if(typeof module!=="undefined"&&module.exports){module.exports={returnCost:returnCost};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  function rs(n){return "Rs "+Math.round(n).toLocaleString("en-PK");}
  function render(){
    var r=returnCost({orders:$("orders").value,returnPct:$("returnPct").value,forward:$("forward").value,
      back:$("back").value,packing:$("packing").value,damage:$("damage").value,cost:$("cost").value,profit:$("profit").value});
    if(r.errors.length){$("status").textContent=r.errors.join(" ");$("result").innerHTML="";return;}
    $("status").textContent="";
    $("result").innerHTML='<div class="scroll"><table><tbody>'+
      '<tr><td>Wapas aane walay parcel (mahina)</td><td><strong>'+Math.round(r.returns)+'</strong> of '+$("orders").value+'</td></tr>'+
      '<tr><td>Ek return ka kul kharcha</td><td>'+rs(r.perReturn)+'</td></tr>'+
      '<tr><td><strong>Mahine ka kul return nuqsan</strong></td><td><strong>'+rs(r.monthly)+'</strong></td></tr>'+
      '<tr><td>Har kamyab order ki price mein add karein</td><td><strong>'+rs(r.addPerOrder)+'</strong></td></tr>'+
      '<tr><td>Return ke baad bacha munafa (mahina)</td><td>'+rs(r.profitLeft)+'</td></tr>'+
      '</tbody></table></div><p class="mut">Ek return takreeban '+r.returnsEat.toFixed(1)+' kamyab orders ka munafa kha jata hai. Price mein '+rs(r.addPerOrder)+' add karne se ye kharcha poora ho jayega.</p>';
  }
  ["orders","returnPct","forward","back","packing","damage","cost","profit"].forEach(function(id){$(id).addEventListener("input",render);});
  render();
}
