// App offline sin CDNs — almacena en localStorage y evita NaN/errores
(() => {
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => document.querySelectorAll(s);
  const logs = $("#logs");
  const log = (m,o)=>{const t=new Date().toLocaleTimeString();logs.textContent+=`[${t}] ${m}\n`; if(o){try{logs.textContent+=JSON.stringify(o,null,2)+"\n";}catch{}}};

  window.addEventListener("error", e => log("ERROR: "+e.message));
  window.addEventListener("unhandledrejection", e => log("PROMESA: "+String(e.reason)));

  const toNum = (v, d=0) => {
    const n = Number(String(v??"").replace(/[^\d.\-]/g,""));
    return Number.isFinite(n)? n : d;
  };
  const money = (n) => "$" + (Number(n||0).toFixed(2));
  const uid = () => Math.random().toString(36).slice(2,10);

  const state = { inventory:[], cart:[], sales:[], clients:[], employees:[], suppliers:[], settings:{name:"Farmacia", defaultTax:0} };
  const save = () => localStorage.setItem("farmacia_offline", JSON.stringify(state));
  const load = () => { const raw = localStorage.getItem("farmacia_offline"); if(raw){ try{ Object.assign(state, JSON.parse(raw)); }catch{} } };

  const renderHeader = () => {
    $("#businessNameDisplay").textContent = state.settings.name || "Farmacia";
    $("#currentDate").textContent = new Date().toLocaleDateString();
    const tick = () => { $("#currentTime").textContent = new Date().toLocaleTimeString(); requestAnimationFrame(tick); };
    tick();
  };

  const show = (id) => { $$(".section").forEach(s=>s.classList.remove("active")); $("#"+id).classList.add("active"); save(); };

  const seed = () => {
    if(state.inventory.length) return;
    state.inventory = [
      { id:uid(), name:"Paracetamol 500mg", price:35, stock:20 },
      { id:uid(), name:"Ibuprofeno 400mg", price:48, stock:15 },
      { id:uid(), name:"Vitamina C 1g", price:60, stock:10 },
      { id:uid(), name:"Gel antibacterial 250ml", price:55, stock:25 }
    ];
  };

  const renderInventory = () => {
    const term = ($("#inventorySearch")?.value||"").toLowerCase();
    const filter = $("#stockFilter")?.value||"all";
    const data = state.inventory.filter(p => p.name.toLowerCase().includes(term) && (filter==="all" || toNum(p.stock,0)<=5));
    const list = $("#inventoryList");
    list.innerHTML="";
    $("#inventoryEmptyMessage").classList.toggle("hidden", data.length>0);
    data.forEach(p => {
      const el = document.createElement("div");
      el.className="card";
      el.innerHTML=`<strong>${p.name}</strong><div class="muted">Stock: ${toNum(p.stock,0)}</div><div>Precio: <b>${money(p.price)}</b></div>
                    <div class="right mt-2"><button class="btn add" data-id="${p.id}">Vender</button></div>`;
      list.appendChild(el);
    });
    list.querySelectorAll(".add").forEach(b=>b.addEventListener("click",()=>{
      const id = b.getAttribute("data-id");
      const p = state.inventory.find(x=>x.id===id); if(!p || toNum(p.stock,0)<=0) return;
      const it = state.cart.find(x=>x.id===id); if(it) it.qty+=1; else state.cart.push({id:p.id, name:p.name, price:p.price, qty:1});
      renderCart(); save();
    }));
  };

  const renderSalesInventory = () => {
    const term = ($("#salesInventorySearch")?.value||"").toLowerCase();
    const data = state.inventory.filter(p=>p.name.toLowerCase().includes(term));
    const list = $("#salesInventoryList"); list.innerHTML="";
    $("#salesInventoryEmpty").classList.toggle("hidden", data.length>0);
    data.forEach(p=>{
      const c = document.createElement("button");
      c.className="card"; c.style.textAlign="left";
      c.innerHTML=`<strong>${p.name}</strong><div class="muted">Stock: ${toNum(p.stock,0)}</div><div>Precio: <b>${money(p.price)}</b></div>`;
      c.addEventListener("click",()=>{
        if(toNum(p.stock,0)<=0) return;
        const it = state.cart.find(x=>x.id===p.id); if(it) it.qty+=1; else state.cart.push({id:p.id,name:p.name,price:p.price,qty:1});
        renderCart(); save();
      });
      list.appendChild(c);
    });
  };

  const addProductFlow = () => {
    const name = prompt("Nombre del producto:")?.trim(); if(!name) return;
    let price = toNum(prompt("Precio (número):"), 0); if(price<0) price=0;
    let stock = Math.max(0, Math.floor(toNum(prompt("Stock (entero):"), 0)));
    state.inventory.push({id:uid(), name, price, stock}); renderInventory(); renderSalesInventory(); save();
  };

  const exportCSV = (rows, filename) => {
    if(!rows.length){ alert("Nada para exportar"); return; }
    const keys = Object.keys(rows[0]);
    const csv = [keys.join(",")].concat(rows.map(r=>keys.map(k=>(String(r[k]).replace(/"/g,'""'))).map(v=>`"${v}"`).join(","))).join("\n");
    const blob = new Blob([csv], {type:"text/csv;charset=utf-8;"});
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  };

  const totals = () => {
    const subtotal = state.cart.reduce((s,i)=>s + i.price*i.qty, 0);
    const taxPct = Math.max(0, toNum($("#taxInput").value, 0));
    const discPct = Math.max(0, toNum($("#discountInput").value, 0));
    const tax = subtotal * (taxPct/100);
    const disc = subtotal * (discPct/100);
    return { subtotal, tax, disc, total: Math.max(0, subtotal + tax - disc) };
  };

  const renderCart = () => {
    const list = $("#cartList"); list.innerHTML="";
    $("#cartEmptyMessage").classList.toggle("hidden", state.cart.length>0);
    state.cart.forEach(it=>{
      const row = document.createElement("div");
      row.className="card";
      row.innerHTML=`<div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div><b>${it.name}</b><div class="muted">${money(it.price)} x ${it.qty}</div></div>
        <div class="right">
          <button class="btn" data-dec="${it.id}">-</button>
          <button class="btn" data-inc="${it.id}">+</button>
          <button class="btn" data-del="${it.id}">🗑</button>
        </div>
      </div>`;
      list.appendChild(row);
    });
    list.querySelectorAll("[data-dec]").forEach(b=>b.addEventListener("click",()=>{
      const id=b.getAttribute("data-dec"); const it=state.cart.find(x=>x.id===id); if(!it) return;
      it.qty--; if(it.qty<=0) state.cart=state.cart.filter(x=>x.id!==id); renderCart(); save();
    }));
    list.querySelectorAll("[data-inc]").forEach(b=>b.addEventListener("click",()=>{
      const id=b.getAttribute("data-inc"); const it=state.cart.find(x=>x.id===id); if(!it) return;
      it.qty++; renderCart(); save();
    }));
    list.querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{
      const id=b.getAttribute("data-del"); state.cart=state.cart.filter(x=>x.id!==id); renderCart(); save();
    }));
    const t = totals();
    $("#cartSubtotal").textContent = money(t.subtotal);
    $("#taxValue").textContent = money(t.tax);
    $("#discountValue").textContent = money(t.disc);
    $("#cartTotal").textContent = money(t.total);
    $("#checkoutBtn").disabled = state.cart.length===0;
  };

  const checkout = () => {
    if(!state.cart.length) return;
    for(const it of state.cart){
      const inv = state.inventory.find(p=>p.id===it.id);
      if(!inv || toNum(inv.stock,0) < it.qty){ alert("Stock insuficiente para "+it.name); return; }
    }
    state.cart.forEach(it=>{ const inv = state.inventory.find(p=>p.id===it.id); inv.stock -= it.qty; });
    const t = totals();
    state.sales.unshift({ id:uid(), date:new Date().toISOString(), items:JSON.parse(JSON.stringify(state.cart)), totals:t });
    state.cart = [];
    renderCart(); renderInventory(); renderSalesInventory(); renderSalesHistory(); renderReports(); save();
    alert("Venta registrada ✅");
  };

  const renderSalesHistory = () => {
    const list = $("#salesHistoryList"); list.innerHTML="";
    $("#salesHistoryEmptyMessage").classList.toggle("hidden", state.sales.length>0);
    state.sales.forEach(s=>{
      const d = new Date(s.date);
      const items = s.items.map(i=>`${i.name} x${i.qty}`).join(", ");
      const div = document.createElement("div");
      div.className="card";
      div.innerHTML = `<div style="display:flex;justify-content:space-between;gap:8px">
        <div><b>${d.toLocaleString()}</b><div class="muted">${items}</div></div>
        <div><b>${money(s.totals.total)}</b></div>
      </div>`;
      list.appendChild(div);
    });
  };

  const renderReports = () => {
    $("#totalSalesCount").textContent = String(state.sales.length);
    const net = state.sales.reduce((s,v)=>s + v.totals.total, 0);
    $("#netProfit").textContent = money(net);
    const totalProducts = state.sales.reduce((s,v)=>s + v.items.reduce((a,b)=>a+b.qty,0), 0);
    $("#productsSoldCount").textContent = String(totalProducts);

    // chart simple con barras SVG-like via divs
    const last30 = {}; const now = new Date();
    for(let i=29;i>=0;i--){ const d=new Date(now); d.setDate(now.getDate()-i); last30[d.toISOString().slice(0,10)] = 0; }
    state.sales.forEach(s=>{ const k=s.date.slice(0,10); if(k in last30) last30[k]+=s.totals.total; });
    const values = Object.values(last30);
    const max = Math.max(1, ...values);
    const chart = $("#chart"); chart.innerHTML="";
    values.forEach(v=>{
      const bar = document.createElement("div");
      bar.className="bar";
      bar.style.height = Math.round((v/max)*200 + 4) + "px";
      chart.appendChild(bar);
    });
  };

  const exportCsvRange = () => {
    const start = $("#reportStartDate").value || "1900-01-01";
    const end = $("#reportEndDate").value || "2999-12-31";
    const rows = state.sales.filter(s=>{
      const d = s.date.slice(0,10); return d>=start && d<=end;
    }).map(s=>({ id:s.id, fecha:s.date, total:s.totals.total, items:s.items.map(i=>`${i.name} x${i.qty} @ ${i.price}`).join("; ") }));
    exportCSV(rows, "ventas.csv");
  };

  const exportPDFPrint = () => {
    const w = window.open("", "_blank");
    const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Reporte</title>
      <style>body{font-family:Arial;padding:20px} h1{font-size:18px} table{border-collapse:collapse;width:100%} td,th{border:1px solid #ddd;padding:6px;font-size:12px}</style>
      </head><body><h1>Reporte de Ventas</h1><table><thead><tr><th>Fecha</th><th>Items</th><th>Total</th></tr></thead><tbody>
      ${state.sales.slice(0,200).map(s=>`<tr><td>${new Date(s.date).toLocaleString()}</td><td>${s.items.map(i=>`${i.name} x${i.qty}`).join(", ")}</td><td>${money(s.totals.total)}</td></tr>`).join("")}
      </tbody></table></body></html>`;
    w.document.write(html); w.document.close(); w.focus(); w.print();
  };

  const renderList = (arr, cont, emptyEl, fields) => {
    cont.innerHTML=""; emptyEl.classList.toggle("hidden", arr.length>0);
    arr.forEach(o=>{ const d=document.createElement("div"); d.className="card"; d.textContent = fields.map(f=>o[f]).filter(Boolean).join(" — "); cont.appendChild(d); });
  };

  const applySettings = () => { $("#businessNameInput").value = state.settings.name; $("#defaultTaxInput").value = state.settings.defaultTax ?? 0; $("#taxInput").value = state.settings.defaultTax ?? 0; renderHeader(); };

  document.addEventListener("DOMContentLoaded", () => {
    try {
      load(); seed(); renderHeader(); show("sales");
      renderInventory(); renderSalesInventory(); renderCart(); renderSalesHistory(); renderReports(); applySettings();

      // Sidebar
      $("#toggleSidebar").addEventListener("click", () => $(".sidebar").classList.toggle("open"));
      $$(".menu-item").forEach(b=>b.addEventListener("click",()=>show(b.getAttribute("data-section"))));

      // Inventario
      $("#inventorySearch").addEventListener("input", renderInventory);
      $("#salesInventorySearch").addEventListener("input", renderSalesInventory);
      $("#stockFilter").addEventListener("change", renderInventory);
      $("#addProductBtn").addEventListener("click", addProductFlow);
      $("#exportInventoryBtn").addEventListener("click", () => exportCSV(state.inventory, "inventario.csv"));

      // Venta
      $("#taxInput").addEventListener("input", renderCart);
      $("#discountInput").addEventListener("input", renderCart);
      $("#checkoutBtn").addEventListener("click", checkout);

      // Reportes
      $("#exportCsvBtn").addEventListener("click", exportCsvRange);
      $("#exportPdfBtn").addEventListener("click", exportPDFPrint);

      // Clientes
      $("#addClientForm").addEventListener("submit", (e)=>{
        e.preventDefault();
        state.clients.push({ id:uid(), name:$("#clientName").value, phone:$("#clientPhone").value });
        $("#clientName").value = $("#clientPhone").value = "";
        renderList(state.clients, $("#clientsList"), $("#clientsEmptyMessage"), ["name","phone"]); save();
      });
      $("#exportClientsBtn").addEventListener("click", ()=>exportCSV(state.clients, "clientes.csv"));
      renderList(state.clients, $("#clientsList"), $("#clientsEmptyMessage"), ["name","phone"]);

      // Empleados
      $("#addEmployeeForm").addEventListener("submit", (e)=>{
        e.preventDefault();
        state.employees.push({ id:uid(), name:$("#employeeName").value, role:$("#employeeRole").value, schedule:$("#employeeSchedule").value, phone:$("#employeePhone").value });
        $("#employeeName").value = $("#employeeRole").value = $("#employeeSchedule").value = $("#employeePhone").value = "";
        renderList(state.employees, $("#employeesList"), $("#employeesEmptyMessage"), ["name","role","phone"]); save();
      });
      $("#exportEmployeesBtn").addEventListener("click", ()=>exportCSV(state.employees, "empleados.csv"));
      renderList(state.employees, $("#employeesList"), $("#employeesEmptyMessage"), ["name","role","phone"]);

      // Proveedores
      $("#addSupplierForm").addEventListener("submit", (e)=>{
        e.preventDefault();
        state.suppliers.push({ id:uid(), name:$("#supplierName").value, contact:$("#supplierContact").value, phone:$("#supplierPhone").value });
        $("#supplierName").value = $("#supplierContact").value = $("#supplierPhone").value = "";
        renderList(state.suppliers, $("#suppliersList"), $("#suppliersEmptyMessage"), ["name","contact","phone"]); save();
      });
      renderList(state.suppliers, $("#suppliersList"), $("#suppliersEmptyMessage"), ["name","contact","phone"]);

      // Configuración
      $("#saveSettingsBtn").addEventListener("click", ()=>{
        state.settings.name = $("#businessNameInput").value || state.settings.name;
        state.settings.defaultTax = Math.max(0, toNum($("#defaultTaxInput").value, 0));
        applySettings(); save(); alert("Guardado");
      });

      log("App offline lista ✅");
    } catch(err){ log("Init error: "+err.message); }
  });
})();
