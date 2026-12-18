"use strict";
/* WhatsApp Order Link Generator — wa.me link + ready order message + QR.
   Sab browser mein banta hai, number kahin upload nahi hota. */
function normalizePhone(countryRaw, phoneRaw){
  var country=String(countryRaw==null?"":countryRaw).replace(/\D/g,"");
  var raw=String(phoneRaw==null?"":phoneRaw).trim();
  if(!raw)return{ok:false,error:"WhatsApp number khaali hai — apna number likhein, masalan 0300 1234567."};
  if(/[A-Za-z]/.test(raw))return{ok:false,error:"Number mein harf (letters) hain — sirf digits likhein, masalan 0300 1234567."};
  var digits=raw.replace(/\D/g,"");
  var full;
  if(/^\+/.test(raw)||/^00/.test(digits)){
    full=digits.replace(/^00/,"");
  }else{
    if(!country)return{ok:false,error:"Country code chunein ya number +92 se shuru karke likhein."};
    var local=digits.replace(/^0+/,"");
    if(local.indexOf(country)===0&&local.length>country.length+6)full=local;
    else full=country+local;
  }
  if(full.length<10||full.length>15)return{ok:false,error:"Number theek nahi lag raha ("+full.length+" digits) — country code ke saath poora number check karein."};
  if(full.indexOf("92")===0){
    var pk=full.slice(2);
    if(pk.length!==10||pk.charAt(0)!=="3")return{ok:false,error:"Pakistan ka mobile number 03 se shuru hokar 11 digits ka hota hai — number check karein, masalan 0300 1234567."};
  }
  return{ok:true,full:full,display:"+"+full};
}
function buildMessage(template,shop,product,price){
  shop=String(shop||"").trim();product=String(product||"").trim();price=String(price||"").trim();
  var salam=shop?("Assalam o Alaikum "+shop+"!"):"Assalam o Alaikum!";
  var item=product?(" \""+product+"\""):" ye product";
  var priceLine=price?("\nPrice: Rs "+price):"";
  switch(template){
    case "price":return salam+"\nMujhe"+item+" ki price aur delivery charges bata dein."+priceLine;
    case "catalogue":return salam+"\nMujhe aap ki latest catalogue aur price list bhej dein, shukriya.";
    case "delivery":return salam+"\nMujhe"+item+" ki delivery ka time aur charges bata dein. Mera sheher: ____"+priceLine;
    case "support":return salam+"\nMere order ke baare mein maloomat chahiyein. Order number: ____";
    case "order":
    default:return salam+"\nMujhe"+item+" order karna hai."+priceLine+"\nNaam: ____\nAddress: ____\nSheher: ____";
  }
}
function buildWaLink(countryRaw,phoneRaw,messageRaw){
  var ph=normalizePhone(countryRaw,phoneRaw);
  if(!ph.ok)return{ok:false,errors:[ph.error]};
  var msg=String(messageRaw==null?"":messageRaw).trim();
  if(msg.length>1000)return{ok:false,errors:["Message bohat lamba hai ("+msg.length+" harf) — 1000 harf se kam rakhein, warna link khulne mein masla ho sakta hai."]};
  var link="https://wa.me/"+ph.full+(msg?("?text="+encodeURIComponent(msg)):"");
  return{ok:true,errors:[],full:ph.full,display:ph.display,message:msg,link:link,
    htmlButton:'<a href="'+link+'" target="_blank" rel="noopener">WhatsApp par order karein</a>'};
}
if(typeof module!=="undefined"&&module.exports){module.exports={normalizePhone:normalizePhone,buildMessage:buildMessage,buildWaLink:buildWaLink};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  var current=null,qrTimer=null,manualMsg=false;
  function regenMessage(force){
    if(manualMsg&&!force){render();return;}
    manualMsg=false;
    $("message").value=buildMessage($("template").value,$("shop").value,$("product").value,$("price").value);
    render();
  }
  function drawQR(link){
    var box=$("qrbox");box.innerHTML="";
    if(!link||typeof QRCode==="undefined"){$("qrwrap").style.display="none";return;}
    $("qrwrap").style.display="";
    try{new QRCode(box,{text:link,width:220,height:220,correctLevel:QRCode.CorrectLevel.M});}catch(e){$("qrwrap").style.display="none";}
  }
  function render(){
    var r=buildWaLink($("country").value,$("phone").value,$("message").value);
    current=r.ok?r:null;
    $("errbox").innerHTML=r.ok?"":SBS.errBoxHTML(r.errors,"Link banane se pehle ye theek karein:");
    $("linkOut").value=r.ok?r.link:"";
    $("copyLink").disabled=!r.ok;$("openLink").href=r.ok?r.link:"#";
    $("openLink").style.opacity=r.ok?"1":".45";$("openLink").style.pointerEvents=r.ok?"auto":"none";
    $("copyHtml").disabled=!r.ok;$("dlQr").disabled=!r.ok;
    $("status").textContent=r.ok?("Link tayyar hai — "+r.display+" par chat khulegi, message pehle se likha hoga. Share karne se pehle khud test kar lein."):"";
    clearTimeout(qrTimer);qrTimer=setTimeout(function(){drawQR(r.ok?r.link:null);},250);
  }
  function copyText(text,btn,label){
    function done(){$("status").textContent=label+" copy ho gaya — jahan chaahein paste kar dein.";}
    if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(text).then(done,function(){fallback();});}
    else fallback();
    function fallback(){var t=document.createElement("textarea");t.value=text;document.body.appendChild(t);t.select();try{document.execCommand("copy");done();}catch(e){$("status").textContent="Copy nahi hua — link select karke khud copy kar lein.";}t.remove();}
  }
  ["country","phone","message"].forEach(function(id){$(id).addEventListener("input",render);$(id).addEventListener("change",render);});
  ["shop","product","price"].forEach(function(id){$(id).addEventListener("input",function(){regenMessage(false);});});
  $("template").addEventListener("change",function(){regenMessage(true);});
  $("message").addEventListener("input",function(){manualMsg=true;});
  $("copyLink").addEventListener("click",function(){if(current)copyText(current.link,this,"WhatsApp link");});
  $("copyHtml").addEventListener("click",function(){if(current)copyText(current.htmlButton,this,"Website button code");});
  $("dlQr").addEventListener("click",function(){
    var cv=$("qrbox").querySelector("canvas"),im=$("qrbox").querySelector("img");
    var url=cv?cv.toDataURL("image/png"):(im?im.src:null);
    if(!url){$("status").textContent="QR abhi tayyar nahi — ek lamha ruk kar dobara try karein.";return;}
    var a=document.createElement("a");a.href=url;a.download="whatsapp-order-qr.png";document.body.appendChild(a);a.click();a.remove();
    $("status").textContent="QR PNG download ho gaya — parcel card ya shop par print kar sakte hain.";
  });
  var p=SBS.loadProfile();
  if(p.shopName)$("shop").value=p.shopName;
  if(p.shopPhone)$("phone").value=p.shopPhone;
  regenMessage(true);
}
