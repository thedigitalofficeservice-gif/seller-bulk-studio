/* Bulk Photos — 100% on-device. No fetch/XHR in processing. */
(function(){
"use strict";
var S=window.SBS,$=S.$;
var files=[],skuList=[],cancelled=false,running=false;
var PRESETS={
  daraz:{w:1200,h:1200,minKB:100,maxKB:1024,pad:"#ffffff",label:"Daraz 1:1 — 1200×1200 JPEG, ~100KB–1MB"},
  whatsapp:{w:1080,h:1080,minKB:0,maxKB:1024,pad:"#ffffff",label:"WhatsApp catalogue — 1080×1080 JPEG"},
  custom:{w:1200,h:1200,minKB:0,maxKB:500,pad:"#ffffff",label:"Custom"}
};
function preset(){return PRESETS[$("preset").value]||PRESETS.daraz}
function syncPresetUI(){var p=preset();$("cw").value=p.w;$("ch").value=p.h;$("minKB").value=p.minKB;$("maxKB").value=p.maxKB}
function addFiles(list){
  for(var i=0;i<list.length;i++){var f=list[i];if(/^image\//.test(f.type)||/\.(heic|heif)$/i.test(f.name))files.push(f)}
  if(files.length>500){files=files.slice(0,500);$("status").textContent="500 files ki limit hai — pehli 500 le li gayi hain."}
  renderList();
}
function renderList(){
  $("count").textContent=files.length+" photos selected";
  $("runBtn").disabled=!files.length||running;
}
function loadImage(file){
  return new Promise(function(resolve,reject){
    var finish=function(blob){
      var url=URL.createObjectURL(blob),img=new Image();
      img.onload=function(){resolve({img:img,url:url})};
      img.onerror=function(){URL.revokeObjectURL(url);reject(new Error("Image khul nahi saki"))};
      img.src=url;
    };
    if(/\.(heic|heif)$/i.test(file.name)&&window.heic2any){
      heic2any({blob:file,toType:"image/jpeg",quality:0.92}).then(function(out){finish(Array.isArray(out)?out[0]:out)}).catch(reject);
    }else finish(file);
  });
}
function drawPadded(img,W,H,pad,watermark){
  var c=document.createElement("canvas");c.width=W;c.height=H;
  var x=c.getContext("2d");x.fillStyle=pad;x.fillRect(0,0,W,H);
  var scale=Math.min(W/img.naturalWidth,H/img.naturalHeight);
  var dw=Math.round(img.naturalWidth*scale),dh=Math.round(img.naturalHeight*scale);
  x.drawImage(img,Math.round((W-dw)/2),Math.round((H-dh)/2),dw,dh);
  if(watermark){
    x.save();x.globalAlpha=0.55;x.fillStyle="#000";x.font="bold "+Math.max(18,Math.round(W/22))+"px Arial";x.textAlign="right";
    x.fillText(watermark,W-16,H-16);x.restore();
  }
  return c;
}
function canvasToBlob(c,q){return new Promise(function(res){c.toBlob(function(b){res(b)},"image/jpeg",q)})}
/* Binary-search JPEG quality to land within [minKB,maxKB] when possible. */
function encodeInBand(canvas,minKB,maxKB){
  return new Promise(function(resolve){
    var lo=0.35,hi=0.95,best=null,steps=0;
    function attempt(){
      var q=(lo+hi)/2;
      canvasToBlob(canvas,q).then(function(b){
        if(!b){resolve(null);return}
        var kb=b.size/1024;
        if(!best||Math.abs(kb-(minKB+maxKB)/2)<Math.abs(best.size/1024-(minKB+maxKB)/2))best=b;
        steps++;
        if(steps>=8||(kb>=minKB&&kb<=maxKB)){resolve(best);return}
        if(kb>maxKB)hi=q;else if(kb<minKB)lo=q;else{resolve(b);return}
        attempt();
      });
    }
    if(maxKB<=0){canvasToBlob(canvas,0.88).then(resolve);return}
    attempt();
  });
}
function outName(idx,file){
  var sku=skuList[idx];
  if(sku)return S.safeName(sku,"SKU-"+(idx+1))+".jpg";
  var base=file.name.replace(/\.[^.]+$/,"");
  return S.safeName(base,"photo-"+(idx+1))+".jpg";
}
async function run(){
  if(running||!files.length)return;
  running=true;cancelled=false;renderList();
  $("cancelBtn").disabled=false;$("dlBtn").disabled=true;
  var W=parseInt($("cw").value,10)||1200,H=parseInt($("ch").value,10)||1200;
  var minKB=parseInt($("minKB").value,10)||0,maxKB=parseInt($("maxKB").value,10)||0;
  var wm=$("wmOn").checked?($("wmText").value.trim()||S.loadProfile().shopName||""):"";
  var zip=new JSZip(),report=[],done=0;
  var bar=$("bar");bar.max=files.length;bar.value=0;
  for(var i=0;i<files.length;i++){
    if(cancelled)break;
    var f=files[i];
    try{
      var loaded=await loadImage(f);
      var canvas=drawPadded(loaded.img,W,H,"#ffffff",wm);
      var blob=await encodeInBand(canvas,minKB,maxKB);
      URL.revokeObjectURL(loaded.url);
      if(!blob)throw new Error("Encode fail");
      var name=outName(i,f);
      zip.file(name,blob);
      report.push({file:f.name,out:name,old:f.size,nw:blob.size,dim:W+"×"+H,status:"OK"});
    }catch(e){
      report.push({file:f.name,out:"—",old:f.size,nw:0,dim:"—",status:"Fail: "+(e&&e.message?e.message:e)});
    }
    done++;bar.value=done;
    $("status").textContent=done+" / "+files.length+" ho gayi"+(cancelled?" (cancel ho raha hai…)":"");
    if(i%4===3)await new Promise(function(r){setTimeout(r,0)}); /* yield: tab freeze nahi hoga */
  }
  running=false;$("cancelBtn").disabled=true;renderList();
  renderReport(report);
  if(cancelled){$("status").textContent="Cancel ho gaya — "+done+" photos process hui theen. ZIP nahi banaya.";return}
  $("status").textContent="ZIP ban raha hai…";
  var zipBlob=await zip.generateAsync({type:"blob"});
  window._sbsZip=zipBlob;
  $("dlBtn").disabled=false;
  $("status").textContent="Tayyar! "+report.filter(function(r){return r.status==="OK"}).length+" photos ZIP mein hain ("+S.fmtKB(zipBlob.size)+"). Download dabayein.";
}
function renderReport(report){
  var html="<table><tr><th>Photo</th><th>Naya naam</th><th>Pehle</th><th>Ab</th><th>Size</th><th>Status</th></tr>";
  report.forEach(function(r){html+="<tr><td>"+S.esc(r.file)+"</td><td>"+S.esc(r.out)+"</td><td>"+S.fmtKB(r.old)+"</td><td>"+(r.nw?S.fmtKB(r.nw):"—")+"</td><td>"+S.esc(r.dim)+"</td><td>"+S.esc(r.status)+"</td></tr>"});
  $("report").innerHTML=html+"</table>";
}
function init(){
  if(!$("drop"))return;
  var drop=$("drop"),input=$("fileInput");
  drop.addEventListener("click",function(){input.click()});
  input.addEventListener("change",function(){addFiles(input.files);input.value=""});
  ["dragover","dragenter"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.add("drag")})});
  ["dragleave","drop"].forEach(function(ev){drop.addEventListener(ev,function(e){e.preventDefault();drop.classList.remove("drag")})});
  drop.addEventListener("drop",function(e){addFiles(e.dataTransfer.files)});
  $("preset").addEventListener("change",syncPresetUI);syncPresetUI();
  var pre=new URLSearchParams(location.search).get("preset");
  if(pre&&PRESETS[pre]){$("preset").value=pre;syncPresetUI()}
  $("skuFile").addEventListener("change",function(){
    var f=$("skuFile").files[0];if(!f)return;
    S.readSheetFile(f,function(items,headers,err){
      if(err||!items){$("skuStatus").textContent="SKU file parhi nahi gayi.";return}
      skuList=items.map(function(o){return S.pick(o,["sku","code","item code","product code","name"])||Object.values(o)[0]||""}).filter(Boolean);
      $("skuStatus").textContent=skuList.length+" SKU milay — photos isi order mein rename hongi.";
    });
  });
  $("runBtn").addEventListener("click",run);
  $("cancelBtn").addEventListener("click",function(){cancelled=true});
  $("dlBtn").addEventListener("click",function(){if(window._sbsZip)S.downloadBlob(window._sbsZip,"seller-photos.zip")});
  $("clearBtn").addEventListener("click",function(){files=[];renderList();$("report").innerHTML="";$("status").textContent=""});
  renderList();
}
document.addEventListener("DOMContentLoaded",init);
})();
