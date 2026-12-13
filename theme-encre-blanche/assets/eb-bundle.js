(function(){
  function esc(s){return String(s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
  function init(root){
    root.querySelectorAll('form').forEach(function(f){
      var dEl=f.querySelector('[data-eb-data]');
      if(!dEl||f.dataset.ebReady)return;
      f.dataset.ebReady='1';
      var D;try{D=JSON.parse(dEl.textContent)}catch(e){return}
      var V=D.variants;
      var idIn=f.querySelector('[data-id]'),tot=f.querySelector('[data-total]'),add=f.querySelector('[data-add]'),prop=f.querySelector('[data-prop]');
      var box=f.querySelector('[data-colslots]')||f.querySelector('[data-slots]');
      var sec=f.closest('section')||document;
      var paint=function(h){if(h)sec.querySelectorAll('.art .pg').forEach(function(p){p.setAttribute('fill',h)})};
      /* palette: from the product's colour option (server swatches) or from the section's colour blocks */
      var C=D.col?[].map.call(f.querySelectorAll('[data-col]'),function(b){return{name:b.dataset.col,hex:b.dataset.hex}}):(D.colors||[]);
      var cur=V.find(function(v){return String(v.id)===idIn.value})||V[0];
      var lot=D.lot?cur[D.lot]:cur.title;
      var first=D.col?C.findIndex(function(c){return c.name===cur[D.col]}):0;
      var picks=[first<0?0:first];
      var variantFor=function(l,c){return V.find(function(v){return (D.lot?v[D.lot]===l:v.title===l)&&(!D.col||v[D.col]===c)})};
      var okColor=function(k){if(!D.col)return true;var v=variantFor(lot,C[k].name);return !!(v&&v.available)};
      function update(){
        var n=parseInt(lot,10)||1;
        for(var i=0;i<n;i++){if(picks[i]==null)picks[i]=picks[i-1]!=null?picks[i-1]:0}
        picks.length=n;
        picks=picks.map(function(k){if(okColor(k))return k;var a=C.findIndex(function(_,j){return okColor(j)});return a<0?k:a});
        if(box&&C.length){
          box.innerHTML='<p>'+(n>1?'Choisis la couleur de chaque carnet':'Couleur : <b>'+esc(C[picks[0]].name)+'</b>')+'</p>'+
            picks.map(function(p,i){return '<div class="slot">'+(n>1?'<span>Carnet '+(i+1)+'</span>':'')+
              C.map(function(c,k){return '<button type="button" class="sw" data-s="'+i+'" data-c="'+k+'" style="background:'+esc(c.hex)+'" aria-pressed="'+(p===k)+'" aria-label="'+(n>1?'Carnet '+(i+1)+' : ':'')+esc(c.name)+'" title="'+esc(c.name)+'"'+(okColor(k)?'':' disabled')+'></button>'}).join('')+'</div>'}).join('');
        }
        if(prop){
          var useProp=!D.col||n>1;
          prop.disabled=!useProp;
          prop.value=useProp&&C.length?picks.map(function(k){return C[k].name}).join(', '):'';
        }
        if(C.length)paint(C[picks[0]].hex);
        var v=variantFor(lot,D.col&&C.length?C[picks[0]].name:null);
        if(v){idIn.value=v.id;if(tot)tot.textContent=v.price}
        if(add)add.disabled=!(v&&v.available);
      }
      f.addEventListener('change',function(e){if(e.target.name==='eb-lot'){lot=e.target.value;update()}});
      f.addEventListener('click',function(e){
        var s=e.target.closest('[data-s]');
        if(s){picks[+s.dataset.s]=+s.dataset.c;update();paint(C[+s.dataset.c].hex)}
      });
      update();
    });
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',function(){init(document)});else init(document);
  document.addEventListener('shopify:section:load',function(e){init(e.target)});
})();
