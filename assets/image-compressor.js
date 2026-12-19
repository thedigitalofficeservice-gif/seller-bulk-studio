/* Image Compressor to KB — 100% client-side. Pure helpers exported for tests. */
(function(){
"use strict";
var MAX_FILES=100;
function validateTargetKb(v){
  var n=Number(v);
  if(v===""||v==null||!isFinite(n))return{ok:false,error:"Target size KB mein likhein — masalan 100 ya 200."};
  if(n<5)return{ok:false,error:"Target kam se kam 5 KB rakhein — is se chhoti photo bilkul dhundli ho jayegi."};
  if(n>10000)return{ok:false,error:"Target zyada se zyada 10000 KB (10 MB) rakhein."};
  return{ok:true,kb:Math.round(n)};
}
function isImageFile(name,type){
  if(type&&/^image\/(jpeg|png|webp)$/.test(type))return true;
  return /\.(jpe?g|png|webp)$/i.test(String(name||""));
}
function outputName(name,format,kb,used){
  var base=String(name||"photo").replace(/\.[^.]*$/,"").replace(/[^\w\- ]+/g,"").trim()||"photo";
  var ext=format==="image/webp"?".webp":".jpg";
  var out=base+"-"+kb+"kb"+ext,i=2;
  if(used){while(used[out]){out=base+"-"+kb+"kb-"+i+ext;i++;}used[out]=1;}
  return out;
}
function scaledDims(w,h,maxDim){
  if(!maxDim||Math.max(w,h)<=maxDim)return{w:w,h:h};
  var r=maxDim/Math.max(w,h);
  return{w:Math.max(1,Math.round(w*r)),h:Math.max(1,Math.round(h*r))};
}
function savedPct(before,after){
  if(!before)return 0;
  return Math.max(0,Math.round((1-after/before)*100));
}
var api={validateTargetKb:validateTargetKb,isImageFile:isImageFile,outputName:outputName,scaledDims:scaledDims,savedPct:savedPct,MAX_FILES:MAX_FILES};
if(typeof module!=="undefined"&&module.exports){module.exports=api;return;}
window.SBSCompress=api;
var $=function(id){return document.getElementById(id)};
var esc=window.SBS&&window.SBS.esc?window.SBS.esc:function(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var fmtKB=window.SBS&&window.SBS.fmtKB?window.SBS.fmtKB:function(n){return n<1048576?(n/1024).toFixed(1)+" KB":(n/1048576).toFixed(2)+" MB"};
var results=[]; /* {name, blob, before, after, w,h, note} */
function targetKb(){
  var p=$("preset").value;
  return validateTargetKb(p==="custom"?$("customKb").value:p);
}
function showErr(msg){$("errbox").innerHTML=msg?'<p class="statusline" style="color:#b91c1c"><strong>'+esc(msg)+"</strong></p>":"";}
$("preset").addEventListener("change",function(){$("customKb").disabled=$("preset").value!=="custom";if(!$("customKb").disabled)$("customKb").focus();});
var drop=$("drop"),input=$("files");
drop.addEventListener("click",function(){input.click();});
drop.addEventListener("dragover",function(e){e.preventDefault();drop.style.borderColor="#059669";});
drop.addEventListener("dragleave",function(){drop.style.borderColor="#94a3b8";});
drop.addEventListener("drop",function(e){e.preventDefault();drop.style.borderColor="#94a3b8";handle(e.dataTransfer.files);});
input.addEventListener("change",function(){handle(input.files);input.value="";});
function canvasBlob(canvas,type,q){
  return new Promise(function(res){canvas.toBlob(function(b){res(b)},type,q);});
}
async function compressOne(file,kb,format,maxDim){
  var bmp=await createImageBitmap(file);var origW=bmp.width;
  var dims=scaledDims(bmp.width,bmp.height,maxDim);
  var targetBytes=kb*1024,scale=1,best=null,shrunk=false;
  for(var attempt=0;attempt<8;attempt++){
    var w=Math.max(1,Math.round(dims.w*scale)),h=Math.max(1,Math.round(dims.h*scale));
    var canvas=document.createElement("canvas");canvas.width=w;canvas.height=h;
    var ctx=canvas.getContext("2d");
    ctx.fillStyle="#ffffff";ctx.fillRect(0,0,w,h);
    ctx.drawImage(bmp,0,0,w,h);
    /* binary search highest quality under target */
    var lo=0.05,hi=0.95,found=null;
    for(var i=0;i<8;i++){
      var q=(lo+hi)/2,blob=await canvasBlob(canvas,format,q);
      if(!blob)break;
      if(blob.size<=targetBytes){found={blob:blob,w:w,h:h};lo=q;}else{hi=q;}
    }
    if(found){best=found;break;}
    var smallest=await canvasBlob(canvas,format,0.05);
    best={blob:smallest,w:w,h:h};
    if(smallest&&smallest.size<=targetBytes)break;
    scale*=0.8;shrunk=true;
    if(Math.max(w,h)<=200)break;
  }
  if(bmp.close)bmp.close();
  if(!best||!best.blob)throw new Error("compress fail");
  return{blob:best.blob,w:best.w,h:best.h,shrunk:shrunk||dims.w!==origW};
}
async function handle(fileList){
  showErr("");
  var t=targetKb();
  if(!t.ok){showErr(t.error);return;}
  var files=Array.prototype.slice.call(fileList||[]);
  if(!files.length){showErr("Pehle photo chunein — JPG, PNG ya WebP.");return;}
  var bad=files.filter(function(f){return !isImageFile(f.name,f.type);});
  if(bad.length){showErr("Ye file photo nahi hai: "+bad.map(function(f){return f.name}).join(", ")+" — sirf JPG, PNG ya WebP dein. Baqi photos bhi nahi li gayein, dobara chunein.");return;}
  if(files.length>MAX_FILES){showErr("Ek saath zyada se zyada "+MAX_FILES+" photos dein — aap ne "+files.length+" di hain. Do batch mein kar lein.");return;}
  var format=$("format").value,maxDim=Number($("maxDim").value)||0;
  results=[];$("results").innerHTML="";$("dlZip").disabled=true;
  var used={},rows=[];
  for(var i=0;i<files.length;i++){
    var f=files[i];
    $("status").textContent="Compress ho rahi hai: "+(i+1)+" / "+files.length+" — "+f.name;
    try{
      var r=await compressOne(f,t.kb,format,maxDim);
      var name=outputName(f.name,format,t.kb,used);
      results.push({name:name,blob:r.blob});
      var over=r.blob.size>t.kb*1024;
      rows.push("<tr><td>"+esc(f.name)+"<br><span class='mut'>"+fmtKB(f.size)+"</span></td><td><strong>"+fmtKB(r.blob.size)+"</strong> ("+savedPct(f.size,r.blob.size)+"% kam)<br><span class='mut'>"+r.w+"×"+r.h+"px"+(r.shrunk?" · pixels bhi kam kiye":"")+(over?" · target se thora upar — target barha kar dobara karein":"")+"</span></td><td><button class='btn ghost' type='button' data-dl='"+(results.length-1)+"'>Download</button></td></tr>");
    }catch(e){
      rows.push("<tr><td>"+esc(f.name)+"</td><td colspan='2' style='color:#b91c1c'>Ye photo parhi nahi gayi — file kharab ho sakti hai. Baqi photos chalti rahein gi.</td></tr>");
    }
  }
  $("status").textContent=results.length+" / "+files.length+" photos "+t.kb+" KB target par tayyar hain.";
  $("results").innerHTML="<div style='overflow-x:auto'><table class='tbl'><thead><tr><th>Asal photo</th><th>Compress ke baad</th><th></th></tr></thead><tbody>"+rows.join("")+"</tbody></table></div>";
  $("dlZip").disabled=!results.length;
  Array.prototype.forEach.call(document.querySelectorAll("[data-dl]"),function(btn){
    btn.addEventListener("click",function(){
      var r=results[Number(btn.getAttribute("data-dl"))];
      if(window.SBS&&window.SBS.downloadBlob)window.SBS.downloadBlob(r.blob,r.name);
    });
  });
}
$("dlZip").addEventListener("click",async function(){
  if(!results.length||typeof JSZip==="undefined")return;
  $("status").textContent="ZIP ban raha hai…";
  var zip=new JSZip();
  results.forEach(function(r){zip.file(r.name,r.blob);});
  var blob=await zip.generateAsync({type:"blob"});
  if(window.SBS&&window.SBS.downloadBlob)window.SBS.downloadBlob(blob,"compressed-photos.zip");
  $("status").textContent=results.length+" photos ka ZIP download ho gaya.";
});
$("clearBtn").addEventListener("click",function(){
  results=[];$("results").innerHTML="";$("status").textContent="";showErr("");$("dlZip").disabled=true;
});
})();
