/* Barcode / QR Generator — bulk list → A4 sheet PDF. */
(function(){
"use strict";var S=window.SBS,$=S.$;
function bcURL(v){var c=document.createElement("canvas");try{JsBarcode(c,String(v),{format:"CODE128",displayValue:true,fontSize:17,height:50,margin:5});return c.toDataURL("image/png")}catch(e){return null}}
function qrURL(v){return new Promise(function(res){var d=document.createElement("div");try{new QRCode(d,{text:String(v),width:160,height:160,correctLevel:QRCode.CorrectLevel.M});setTimeout(function(){var cv=d.querySelector("canvas"),im=d.querySelector("img");res(cv?cv.toDataURL("image/png"):(im?im.src:null))},60)}catch(e){res(null)}})}
async function build(){
  var lines=$("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean);
  if(!lines.length){$("status").textContent="Pehle codes likhein (ek line = ek code).";return}
  var mode=$("mode").value,jsPDF=window.jspdf.jsPDF,doc=new jsPDF({unit:"mm",format:"a4",compress:true});
  doc.setFont("helvetica","bold");doc.setFontSize(13);doc.text(mode==="qr"?"QR Codes":"Barcodes (Code 128)",12,14);
  var x=12,y=20;
  for(var i=0;i<lines.length;i++){
    var img=mode==="qr"?await qrURL(lines[i]):bcURL(lines[i]);
    var w=mode==="qr"?38:60,h=mode==="qr"?38:24;
    if(x+w>198){x=12;y+=h+10}
    if(y+h>285){doc.addPage();x=12;y=16}
    if(img)try{doc.addImage(img,"PNG",x,y,w,h)}catch(e){}
    S.pdfText(doc,lines[i].slice(0,30),x,y+h+4,w,8,false,1);
    x+=w+8;
  }
  doc.save(mode==="qr"?"qr-codes.pdf":"barcodes.pdf");
  $("status").textContent=lines.length+" codes ki sheet tayyar hai.";
}
async function previewAll(){
  var lines=$("pasteText").value.split("\n").map(function(l){return l.trim()}).filter(Boolean);
  var box=$("preview");
  if(!lines.length){box.innerHTML='<div class="empty">Codes likhein — sab ka preview yahan dikhega.</div>';return}
  var mode=$("mode").value,show=Math.min(lines.length,60),html='<div class="codegrid">';
  for(var i=0;i<show;i++){
    var u=mode==="qr"?await qrURL(lines[i]):bcURL(lines[i]);
    html+='<figure class="codecard">'+(u?'<img alt="'+S.esc(lines[i])+'" src="'+u+'">':'<span class="mut">nahi bana</span>')+'<figcaption>'+S.esc(lines[i])+'</figcaption></figure>';
  }
  html+="</div>";
  if(lines.length>show)html+='<div class="empty">+ '+(lines.length-show)+' aur codes (preview pehle '+show+' ka, PDF mein sab jayenge)</div>';
  box.innerHTML=html;
  $("status").textContent=lines.length+" codes preview mein hain.";
}
function init(){if(!$("buildBtn"))return;
  $("buildBtn").addEventListener("click",build);
  $("previewBtn").addEventListener("click",previewAll);
  var pvT;$("pasteText").addEventListener("input",function(){clearTimeout(pvT);pvT=setTimeout(previewAll,450)});
  $("mode").addEventListener("change",previewAll);
  $("sampleBtn").addEventListener("click",function(){$("pasteText").value="SKU-001\nSKU-002\nSKU-003\n03001234567";previewAll()})}
document.addEventListener("DOMContentLoaded",init);
})();
