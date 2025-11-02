const RATE = 0.629;
const STORAGE_KEY = 'consumo_curitiba_data_v1';
const THEME_KEY = 'consumo_theme';
let chartScale = 1;

const tableBody = document.getElementById('tableBody');
const totalKwhEl = document.getElementById('totalKwh');
const totalCostEl = document.getElementById('totalCost');
const canvas = document.getElementById('consumptionChart');
const ctx = canvas.getContext('2d');

function formatNumber(num){return Number(num).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});}
function saveData(data){localStorage.setItem(STORAGE_KEY,JSON.stringify(data));}
function loadData(){const raw=localStorage.getItem(STORAGE_KEY);if(raw)try{return JSON.parse(raw);}catch(e){}return null;}

function renderTable(appliances){
  tableBody.innerHTML='';
  appliances.forEach((a,idx)=>{
    const tr=document.createElement('tr');
    ['name','power','hours','days'].forEach(k=>{
      const td=document.createElement('td');
      const input=document.createElement('input');
      input.type=(k==='name'?'text':'number');
      input.min=0;
      input.step=k==='hours'?0.1:1;
      input.value=a[k];
      input.addEventListener('input',e=>{
        a[k]=k==='name'?e.target.value:Number(e.target.value)||0;
        autosave(appliances);
        renderTotals(appliances);
        drawChart(appliances);
      });
      td.appendChild(input);
      tr.appendChild(td);
    });
    const kwh=(a.power*a.hours*a.days)/1000;
    const cost=kwh*RATE;
    const ktd=document.createElement('td');ktd.textContent=formatNumber(kwh);
    const ctd=document.createElement('td');ctd.textContent=formatNumber(cost);
    const rm=document.createElement('td');
    const b=document.createElement('button');
    b.textContent='Remover';b.className='btn';
    b.onclick=()=>{appliances.splice(idx,1);autosave(appliances);renderTable(appliances);renderTotals(appliances);drawChart(appliances);};
    rm.appendChild(b);
    tr.append(ktd,ctd,rm);
    tableBody.appendChild(tr);
  });
}

function renderTotals(appliances){let t=0;appliances.forEach(a=>t+=(a.power*a.hours*a.days)/1000);totalKwhEl.textContent=formatNumber(t);totalCostEl.textContent=formatNumber(t*RATE);}

function drawChart(appliances){
  const dpr=window.devicePixelRatio||1;
  const width = canvas.clientWidth * dpr;
  const height = 300 * chartScale * dpr;
  canvas.width = width;
  canvas.height = height;
  ctx.clearRect(0,0,canvas.width,canvas.height);
  const values = appliances.map(a=>(a.power*a.hours*a.days)/1000);
  const labels = appliances.map(a=>a.name);
  if(values.length===0) return;
  const max = Math.max(...values,1);
  const pad = 40*dpr;
  const cw = canvas.width - pad*2;
  const ch = canvas.height - pad*2;
  const bw = cw/values.length*0.7;
  values.forEach((v,i)=>{
    const x = pad + i*(cw/values.length) + (cw/values.length - bw)/2;
    const h = (v/max)*ch;
    const y = pad + (ch - h);
    const grad = ctx.createLinearGradient(x,y,x,y+h);
    grad.addColorStop(0,'#00CED1');
    grad.addColorStop(1,'#007f7f');
    ctx.fillStyle = grad;
    ctx.fillRect(x,y,bw,h);
    ctx.save();
    ctx.translate(x + bw/2, pad + ch + 12*dpr);
    ctx.rotate(-Math.PI/4);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillText(labels[i].length>15?labels[i].slice(0,15)+'...':labels[i], 0, 0);
    ctx.restore();
    ctx.fillStyle='rgba(0,0,0,0.7)';
    ctx.textAlign='center';
    ctx.fillText(formatNumber(v), x + bw/2, y - 6*dpr);
  });
}

let saveTimer = null;
function autosave(data){ if(saveTimer) clearTimeout(saveTimer); saveTimer = setTimeout(()=> saveData(data), 600); }
function addRow(a,r){ a.push(r); renderTable(a); renderTotals(a); drawChart(a); autosave(a); }
function clearAll(){ if(confirm('Deseja realmente limpar todos os dados?')){ localStorage.removeItem(STORAGE_KEY); init(); } }

function exportCSV(appliances){
  const headers=['Aparelho','Potencia_W','Horas_por_dia','Dias_por_mes','kWh_por_mes','Custo_R$'];
  const lines=[headers.join(',')];
  appliances.forEach(a=>{
    const kwh=(a.power*a.hours*a.days)/1000; const cost=kwh*RATE;
    lines.push(['"'+(a.name+'').replace(/"/g,'""')+'"', a.power, a.hours, a.days, kwh.toFixed(4), cost.toFixed(4)].join(','));
  });
  lines.push(['TOTAL','','','','', totalCostEl.textContent].join(','));
  const blob = new Blob([lines.join('\n')], {type:'text/csv;charset=utf-8;'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download='consumo_curitiba.csv'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

function exportPDF(){
  const appliances = loadData() || [];
  const html = [];
  html.push('<html><head><meta charset="utf-8"><title>Consumo - PDF</title>');
  html.push('<style>body{font-family:Arial;padding:20px;}table{width:100%;border-collapse:collapse;}th,td{padding:6px;border:1px solid #ddd}</style></head><body>');
  html.push('<h2>Consumo Consciente - Curitiba</h2>');
  html.push('<p>Tarifa: R$ '+RATE+' / kWh</p>');
  html.push('<table><thead><tr><th>Aparelho</th><th>kWh/mês</th><th>Custo R$</th></tr></thead><tbody>');
  appliances.forEach(a=>{ const kwh=(a.power*a.hours*a.days)/1000; const cost=kwh*RATE; html.push('<tr><td>'+a.name+'</td><td>'+kwh.toFixed(4)+'</td><td>'+cost.toFixed(4)+'</td></tr>'); });
  html.push('</tbody></table>');
  html.push('<p>Total kWh: '+totalKwhEl.textContent+'</p>');
  html.push('<p>Total R$: '+totalCostEl.textContent+'</p>');
  html.push('</body></html>');
  const win = window.open('','_blank'); win.document.write(html.join('')); win.document.close(); win.print();
}

function init(){
  // theme: restore saved preference
  const darkToggle = document.getElementById('darkModeToggle');
  try{
    const saved = localStorage.getItem(THEME_KEY);
    if(saved === 'dark'){ document.body.classList.add('dark'); if(darkToggle) darkToggle.checked = true; }
  }catch(e){/* ignore */}
  if(darkToggle){
    darkToggle.addEventListener('change', (e)=>{
      const isDark = !!e.target.checked;
      document.body.classList.toggle('dark', isDark);
      try{ localStorage.setItem(THEME_KEY, isDark? 'dark':'light'); }catch(err){}
    });
  }

  let data = loadData();
  if(!data){ data = []; saveData(data); }
  renderTable(data);
  renderTotals(data);
  drawChart(data);

  document.getElementById('addRow').onclick = ()=> addRow(data, {name:'Novo aparelho', power:0, hours:0, days:0});
  document.getElementById('clearAll').onclick = clearAll;
  document.getElementById('downloadAll').onclick = ()=> exportCSV(data);
  document.getElementById('printPdf').onclick = ()=> exportPDF();
  document.getElementById('shrinkChart').onclick = ()=> { chartScale = Math.max(0.5, chartScale - 0.1); drawChart(data); };
  document.getElementById('resetChart').onclick = ()=> { chartScale = 1; drawChart(data); };

  window.addEventListener('beforeunload', ()=> saveData(data));
  window.addEventListener('resize', ()=> drawChart(loadData() || data));
}

window.addEventListener('DOMContentLoaded', init);
