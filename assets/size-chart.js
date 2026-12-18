"use strict";
/* Size Chart Maker — kurta/kameez, t-shirt, trouser, kids, shoes.
   Chart browser mein banta hai; PNG / WhatsApp text / HTML / CSV download. */
var PRESETS={
  women:{label:"Women kurta / kameez",title:"Size Chart — Women Kurta",unit:"in",
    cols:["Size","Chest","Waist","Hip","Shirt length","Sleeve"],
    rows:[["S",36,32,38,38,21],["M",38,34,40,39,21.5],["L",40,36,42,40,22],["XL",42,38,44,41,22.5]]},
  men:{label:"Men kurta",title:"Size Chart — Men Kurta",unit:"in",
    cols:["Size","Chest","Shoulder","Kurta length","Sleeve"],
    rows:[["S",40,17,40,24],["M",42,18,42,25],["L",44,19,44,26],["XL",46,20,46,27]]},
  tshirt:{label:"T-shirt",title:"Size Chart — T-Shirt",unit:"in",
    cols:["Size","Chest","Length","Shoulder"],
    rows:[["S",36,26,17],["M",38,27,18],["L",40,28,19],["XL",42,29,20],["XXL",44,30,21]]},
  trouser:{label:"Trouser / shalwar",title:"Size Chart — Trouser",unit:"in",
    cols:["Size","Waist","Hip","Length"],
    rows:[["S",28,36,38],["M",30,38,39],["L",32,40,40],["XL",34,42,41]]},
  kids:{label:"Kids clothes (age)",title:"Size Chart — Kids",unit:"in",
    cols:["Age","Chest","Shirt length","Trouser length"],
    rows:[["2-3 saal",22,16,20],["4-5 saal",24,18,24],["6-7 saal",26,20,28],["8-9 saal",28,22,32],["10-11 saal",30,24,36]]},
  shoes:{label:"Shoes (jootay)",title:"Size Chart — Shoes",unit:"cm",
    cols:["PK / UK","EU","US","Foot length (cm)"],
    rows:[[6,39,7,24.5],[7,40,8,25.4],[8,41,9,26],[9,42,10,26.7],[10,44,11,27.5],[11,45,12,28.3]]}
};
function escHtml(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]});}
function validateChart(cols,rows){
  var errors=[],seen={};
  if(!rows||!rows.length)errors.push("Chart khaali hai — kam az kam ek size ki row rakhein.");
  (rows||[]).forEach(function(r,i){
    var size=String(r[0]==null?"":r[0]).trim();
    if(!size)errors.push("Row "+(i+1)+": size khaali hai — size likhein (masalan M).");
    else if(seen[size.toLowerCase()])errors.push("Size \""+size+"\" do dafa hai — har size ek hi dafa rakhein.");
    else seen[size.toLowerCase()]=1;
    for(var j=1;j<cols.length;j++){
      var v=String(r[j]==null?"":r[j]).trim();
      if(v==="")errors.push("Row "+(i+1)+" ("+(size||"?")+"): "+cols[j]+" khaali hai — number likhein ya row hata dein.");
      else if(!/^\d+(\.\d+)?$/.test(v))errors.push("Row "+(i+1)+" ("+(size||"?")+"): "+cols[j]+" mein \""+v+"\" number nahi hai — sirf number likhein.");
      else if(Number(v)<=0)errors.push("Row "+(i+1)+" ("+(size||"?")+"): "+cols[j]+" 0 se zyada hona chahiye.");
    }
  });
  return{ok:errors.length===0,errors:errors};
}
function unitLabel(unit){return unit==="cm"?"cm":"inches";}
function chartToText(title,shop,cols,rows,unit){
  var lines=[title+(shop?(" — "+shop):"")+" ("+unitLabel(unit)+")"];
  lines.push(cols.join(" | "));
  rows.forEach(function(r){lines.push(r.map(function(c){return String(c).trim();}).join(" | "));});
  lines.push("Note: har brand ki cutting alag hoti hai — order se pehle apna size confirm kar lein.");
  return lines.join("\n");
}
function chartToCSV(cols,rows){
  function cell(c){var s=String(c==null?"":c).trim();return /[",\n]/.test(s)?('"'+s.replace(/"/g,'""')+'"'):s;}
  return [cols.map(cell).join(",")].concat(rows.map(function(r){return r.map(cell).join(",");})).join("\n");
}
function chartToHTML(title,shop,cols,rows,unit){
  var h="<h3>"+escHtml(title)+(shop?(" — "+escHtml(shop)):"")+" ("+unitLabel(unit)+")</h3>\n";
  h+='<table border="1" cellspacing="0" cellpadding="6">\n<thead><tr>'+cols.map(function(c){return "<th>"+escHtml(c)+"</th>";}).join("")+"</tr></thead>\n<tbody>\n";
  rows.forEach(function(r){h+="<tr>"+r.map(function(c){return "<td>"+escHtml(String(c).trim())+"</td>";}).join("")+"</tr>\n";});
  return h+"</tbody></table>";
}
function convertRows(rows,from,to,convertibleCols){
  if(from===to)return rows.map(function(r){return r.slice();});
  var f=(from==="in"&&to==="cm")?2.54:(1/2.54);
  return rows.map(function(r){
    return r.map(function(c,j){
      if(convertibleCols&&convertibleCols.indexOf(j)===-1)return c;
      var v=Number(String(c).trim());
      if(!isFinite(v)||String(c).trim()==="")return c;
      return String(Math.round(v*f*10)/10);
    });
  });
}
if(typeof module!=="undefined"&&module.exports){module.exports={PRESETS:PRESETS,validateChart:validateChart,chartToText:chartToText,chartToCSV:chartToCSV,chartToHTML:chartToHTML,convertRows:convertRows};}
if(typeof document!=="undefined"){
  var $=function(id){return document.getElementById(id)};
  var state={preset:"women",cols:[],rows:[],unit:"in"};
  function loadPreset(key){
    var p=PRESETS[key];state.preset=key;state.cols=p.cols.slice();
    state.rows=p.rows.map(function(r){return r.map(String);});state.unit=p.unit;
    $("unit").value=p.unit;$("title").value=p.title;renderEditor();render();
  }
  function renderEditor(){
    var h='<div class="scroll"><table><thead><tr>'+state.cols.map(function(c){return "<th>"+SBS.esc(c)+"</th>";}).join("")+"<th></th></tr></thead><tbody>";
    state.rows.forEach(function(r,i){
      h+="<tr>"+r.map(function(c,j){
        return '<td><input data-r="'+i+'" data-c="'+j+'" value="'+SBS.esc(c)+'" '+(j>0?'inputmode="decimal"':'')+' style="min-width:74px"></td>';
      }).join("")+'<td><button type="button" class="btn ghost" data-del="'+i+'" style="min-height:40px;padding:6px 12px">Hataein</button></td></tr>';
    });
    $("editor").innerHTML=h+"</tbody></table></div>";
    Array.prototype.forEach.call($("editor").querySelectorAll("input"),function(inp){
      inp.addEventListener("input",function(){state.rows[Number(inp.dataset.r)][Number(inp.dataset.c)]=inp.value;render();});
    });
    Array.prototype.forEach.call($("editor").querySelectorAll("[data-del]"),function(b){
      b.addEventListener("click",function(){state.rows.splice(Number(b.dataset.del),1);renderEditor();render();});
    });
  }
  function current(){return{title:$("title").value.trim()||"Size Chart",shop:$("shop").value.trim(),cols:state.cols,rows:state.rows,unit:state.unit};}
  function render(){
    var c=current(),v=validateChart(c.cols,c.rows);
    $("errbox").innerHTML=v.ok?"":SBS.errBoxHTML(v.errors,"Chart download karne se pehle ye theek karein:");
    ["dlPng","copyText","copyHtml","dlCsv"].forEach(function(id){$(id).disabled=!v.ok;});
    var h='<div class="scroll"><table><thead><tr>'+c.cols.map(function(x){return "<th>"+SBS.esc(x)+"</th>";}).join("")+"</tr></thead><tbody>";
    c.rows.forEach(function(r){h+="<tr>"+r.map(function(x){return "<td>"+SBS.esc(String(x).trim())+"</td>";}).join("")+"</tr>";});
    $("preview").innerHTML="<p><strong>"+SBS.esc(c.title)+(c.shop?(" — "+SBS.esc(c.shop)):"")+"</strong> <span class=\"mut\">("+unitLabel(c.unit)+")</span></p>"+h+"</tbody></table></div>";
    $("status").textContent=v.ok?("Chart tayyar hai — "+c.rows.length+" sizes. PNG WhatsApp/Daraz photo ke tor par, text customer ko bhejne ke liye."):"";
    return v.ok?c:null;
  }
  function copyText(text,label){
    function done(){$("status").textContent=label+" copy ho gaya — paste kar dein.";}
    if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(text).then(done,function(){fb();});
    else fb();
    function fb(){var t=document.createElement("textarea");t.value=text;document.body.appendChild(t);t.select();try{document.execCommand("copy");done();}catch(e){$("status").textContent="Copy nahi hua — preview se khud copy kar lein.";}t.remove();}
  }
  function downloadPNG(c){
    var W=1080,H=1080,cv=document.createElement("canvas");cv.width=W;cv.height=H;
    var x=cv.getContext("2d");
    x.fillStyle="#ffffff";x.fillRect(0,0,W,H);
    x.fillStyle="#0a9d6e";x.fillRect(0,0,W,150);
    x.fillStyle="#ffffff";x.textAlign="center";
    x.font="800 52px Inter, Arial, sans-serif";x.fillText(c.title,W/2,72);
    x.font="600 34px Inter, Arial, sans-serif";
    x.fillText((c.shop?c.shop+"  ·  ":"")+"Measurements in "+unitLabel(c.unit),W/2,122);
    var cols=c.cols.length,rows=c.rows.length;
    var mx=60,tw=W-mx*2,cw=tw/cols,top=200,rh=Math.min(92,(H-top-140)/(rows+1));
    x.textAlign="center";
    c.cols.forEach(function(hd,j){
      x.fillStyle="#0b1526";x.fillRect(mx+j*cw,top,cw,rh);
      x.fillStyle="#ffffff";x.font="700 "+(cols>5?30:34)+"px Inter, Arial, sans-serif";
      x.fillText(hd,mx+j*cw+cw/2,top+rh/2+12);
    });
    c.rows.forEach(function(r,i){
      var y=top+rh*(i+1);
      x.fillStyle=i%2?"#f2f7f4":"#ffffff";x.fillRect(mx,y,tw,rh);
      r.forEach(function(cell,j){
        x.fillStyle=j===0?"#0a7a55":"#0b1526";
        x.font=(j===0?"800 ":"600 ")+(cols>5?36:42)+"px Inter, Arial, sans-serif";
        x.fillText(String(cell).trim(),mx+j*cw+cw/2,y+rh/2+14);
      });
    });
    x.strokeStyle="#d7e2db";x.lineWidth=2;x.strokeRect(mx,top,tw,rh*(rows+1));
    x.fillStyle="#5b6b7c";x.font="600 28px Inter, Arial, sans-serif";
    x.fillText("Har brand ki cutting alag hoti hai — order se pehle size confirm karein.",W/2,H-56);
    x.fillText("Seller Bulk Studio — free seller tools",W/2,H-18);
    cv.toBlob(function(b){SBS.downloadBlob(b,"size-chart.png");$("status").textContent="Size chart PNG (1080×1080) download ho gaya — WhatsApp status ya product photo mein lagayein.";},"image/png");
  }
  $("preset").addEventListener("change",function(){loadPreset(this.value);});
  $("unit").addEventListener("change",function(){
    var to=this.value;
    var convertible=state.preset==="shoes"?[3]:null;
    state.rows=convertRows(state.rows,state.unit,to,convertible);
    state.unit=to;renderEditor();render();
    $("status").textContent="Numbers "+unitLabel(to)+" mein badal diye gaye hain — apni asal measurement se check kar lein.";
  });
  ["title","shop"].forEach(function(id){$(id).addEventListener("input",render);});
  $("addRow").addEventListener("click",function(){
    state.rows.push(state.cols.map(function(_,j){return j===0?"":"";}));renderEditor();render();
  });
  $("dlPng").addEventListener("click",function(){var c=render();if(c)downloadPNG(c);});
  $("copyText").addEventListener("click",function(){var c=render();if(c)copyText(chartToText(c.title,c.shop,c.cols,c.rows,c.unit),"WhatsApp size chart text");});
  $("copyHtml").addEventListener("click",function(){var c=render();if(c)copyText(chartToHTML(c.title,c.shop,c.cols,c.rows,c.unit),"HTML table");});
  $("dlCsv").addEventListener("click",function(){var c=render();if(c){SBS.downloadBlob(new Blob([chartToCSV(c.cols,c.rows)],{type:"text/csv"}),"size-chart.csv");$("status").textContent="CSV download ho gaya — Excel/Sheets mein khul jayega.";}});
  var p=SBS.loadProfile();if(p.shopName)$("shop").value=p.shopName;
  loadPreset("women");
}
