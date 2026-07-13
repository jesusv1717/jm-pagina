document.addEventListener("DOMContentLoaded", function() {
    
    // =======================================================
    // 1. FORMULARIO Y WHATSAPP
    // =======================================================
    const form = document.getElementById("contactoForm");
    const mensajeExito = document.getElementById("mensajeExito");
    if (form) {
        form.addEventListener("submit", async function(event) {
            event.preventDefault(); 
            const btnSubmit = form.querySelector('button[type="submit"]');
            const btnOriginalText = btnSubmit.innerHTML;
            btnSubmit.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Enviando...';
            btnSubmit.disabled = true;
            try {
                const response = await fetch(form.action, { method: form.method, body: new FormData(form), headers: { 'Accept': 'application/json' } });
                if (response.ok) { form.reset(); form.classList.add("d-none"); mensajeExito.classList.remove("d-none"); } 
                else { alert("Error al enviar."); btnSubmit.innerHTML = btnOriginalText; btnSubmit.disabled = false; }
            } catch (error) { alert("Error de red."); btnSubmit.innerHTML = btnOriginalText; btnSubmit.disabled = false; }
        });
    }

    const waBtn = document.createElement('a');
    waBtn.href = "https://wa.me/56940963513?text=" + encodeURIComponent("Hola equipo de JM Soluciones Hidráulicas, me gustaría realizar una consulta."); 
    waBtn.className = "whatsapp-float shadow-lg"; waBtn.target = "_blank"; waBtn.innerHTML = '<i class="bi bi-whatsapp"></i>'; document.body.appendChild(waBtn);

    // =======================================================
    // 2. VARIABLES GLOBALES DEL CATÁLOGO
    // =======================================================
    const urlGoogleSheet = "https://docs.google.com/spreadsheets/d/e/2PACX-1vRWjpTk-6dp_3H0Mca5gZ3MCl35orFtJ-L22m6hX6EkNcfVvHigO0qZCzPBKkkMPg/pub?gid=1730098178&single=true&output=csv";     
    const contenedorCatalogo = document.getElementById("catalogoProductos");
    const contenedorPaginacion = document.getElementById("paginacionProductos");
    const buscadorTexto = document.getElementById("buscadorTexto");
    const contadorResultados = document.getElementById("contadorResultados");
    const btnLimpiarFiltros = document.getElementById("btnLimpiarFiltros");
    const listaSugerencias = document.getElementById("listaSugerencias");
    
    // Switch de Stock
    const chkSoloStock = document.getElementById("chkSoloStock");

    let baseDatosCompleta = [];
    let productosFiltrados = [];
    let paginaActual = 1;
    const productosPorPagina = 12;

    const diccionarioFuzzy = {
        "manguera": "mang", "mangueras": "mang",
        "conexion": "conex", "conexiones": "conex", "conector": "conex",
        "ferrula": "fer", "ferrulas": "fer",
        "adaptador": "adapt", "adaptadores": "adapt"
    };

    // =======================================================
    // 3. DESCARGA Y CONSTRUCCIÓN DE SIDEBAR
    // =======================================================
    if (contenedorCatalogo) {
        contenedorCatalogo.innerHTML = '<div class="col-12 text-center py-5"><div class="spinner-border text-gold" role="status"></div><p class="mt-3 text-navy fw-bold">Sincronizando inventario...</p></div>';

        fetch(urlGoogleSheet)
            .then(res => { if (!res.ok) throw new Error("Error HTTP: " + res.status); return res.text(); })
            .then(textoCsv => {
                Papa.parse(textoCsv, {
                    header: true, skipEmptyLines: true,
                    complete: function(resultados) {
                        baseDatosCompleta = resultados.data.filter(p => p["Número de material"] && p["Número de material"].trim() !== "");
                        productosFiltrados = [...baseDatosCompleta];

                        const gruposUnicos = [...new Set(baseDatosCompleta.map(p => p["Nombre grupo Art"] || ""))].filter(v => v !== "").sort();
                        const tiposUnicos = [...new Set(baseDatosCompleta.map(p => p["Nombre Tipo de material"] || p["Nombre Tipo de Material"] || ""))].filter(v => v !== "").sort();
                        const medidasUnicas = [...new Set(baseDatosCompleta.map(p => p["Unidad de medida"] || p["Unidad de Medida"] || ""))].filter(v => v !== "").sort();

                        crearCheckboxesSidebar("filtroSidebarGrupo", gruposUnicos, "grupo");
                        crearCheckboxesSidebar("filtroSidebarTipo", tiposUnicos, "tipo");
                        crearCheckboxesSidebar("filtroSidebarMedida", medidasUnicas, "medida");

                        renderizarPagina();
                    }
                });
            })
            .catch(err => contenedorCatalogo.innerHTML = `<div class="col-12 text-center text-danger py-5"><p>${err.message}</p></div>`);
    }

    function crearCheckboxesSidebar(contenedorId, valores, categoriaDataAttr) {
        const contenedor = document.getElementById(contenedorId);
        if(!contenedor) return;
        let html = "";
        valores.forEach((valor, index) => {
            const idCheckbox = `chk-${categoriaDataAttr}-${index}`;
            html += `
                <div class="form-check mb-2">
                    <input class="form-check-input filtro-checkbox shadow-sm" type="checkbox" value="${valor}" data-categoria="${categoriaDataAttr}" id="${idCheckbox}">
                    <label class="form-check-label small text-muted cursor-pointer" for="${idCheckbox}">
                        ${valor}
                    </label>
                </div>
            `;
        });
        contenedor.innerHTML = html;
    }

    // =======================================================
    // 4. LÓGICA DE AUTOCOMPLETADO
    // =======================================================
    function mostrarSugerencias(texto) {
        if (!listaSugerencias) return;
        
        if (texto.length < 1) {
            listaSugerencias.classList.add("d-none");
            return;
        }

        let terminosBusqueda = texto.split(" ").filter(t => t !== "");
        terminosBusqueda = terminosBusqueda.map(t => diccionarioFuzzy[t] || t);

        const sugerencias = baseDatosCompleta.filter(producto => {
            const desc = (producto["Texto breve de material"] || "").toLowerCase();
            const cod = (producto["Número de material"] || "").toLowerCase();
            return terminosBusqueda.every(t => desc.includes(t) || cod.includes(t));
        });

        const topSugerencias = sugerencias.slice(0, 6);

        if (topSugerencias.length === 0) {
            listaSugerencias.innerHTML = `<li class="list-group-item text-muted small py-3 bg-light"><i class="bi bi-info-circle me-2"></i>No hay sugerencias exactas.</li>`;
            listaSugerencias.classList.remove("d-none");
            return;
        }

        let html = "";
        topSugerencias.forEach(prod => {
            const descripcion = prod["Texto breve de material"] || "Sin descripción";
            const codigo = prod["Número de material"] || "";
            html += `
                <li class="list-group-item list-group-item-action d-flex justify-content-between align-items-center sugerencia-item" style="cursor: pointer;" data-texto="${descripcion}">
                    <span class="fw-medium text-navy text-truncate me-3" style="max-width: 70%;">${descripcion}</span>
                    <span class="badge bg-light text-secondary border">${codigo}</span>
                </li>
            `;
        });

        listaSugerencias.innerHTML = html;
        listaSugerencias.classList.remove("d-none");

        document.querySelectorAll(".sugerencia-item").forEach(item => {
            item.addEventListener("click", function() {
                buscadorTexto.value = this.getAttribute("data-texto");
                listaSugerencias.classList.add("d-none"); 
                aplicarFiltros(); 
            });
        });
    }

    // =======================================================
    // 5. EVENTOS DEL BUSCADOR Y LOS CHECKBOXES (CON STOCK)
    // =======================================================
    function aplicarFiltros() {
        if (!buscadorTexto) return;

        const textoIngresado = buscadorTexto.value.toLowerCase().trim();
        let terminosBusqueda = textoIngresado.split(" ").filter(t => t !== "");
        terminosBusqueda = terminosBusqueda.map(t => diccionarioFuzzy[t] || t);

        const gruposSeleccionados = Array.from(document.querySelectorAll('input[data-categoria="grupo"]:checked')).map(cb => cb.value);
        const tiposSeleccionados = Array.from(document.querySelectorAll('input[data-categoria="tipo"]:checked')).map(cb => cb.value);
        const medidasSeleccionadas = Array.from(document.querySelectorAll('input[data-categoria="medida"]:checked')).map(cb => cb.value);
        
        const soloStock = chkSoloStock ? chkSoloStock.checked : false;

        if(textoIngresado !== "" || gruposSeleccionados.length > 0 || tiposSeleccionados.length > 0 || medidasSeleccionadas.length > 0 || soloStock) {
            btnLimpiarFiltros.style.display = "inline-block";
        } else {
            btnLimpiarFiltros.style.display = "none";
        }

        productosFiltrados = baseDatosCompleta.filter(producto => {
            let coincideTexto = true;
            if (terminosBusqueda.length > 0) {
                const desc = (producto["Texto breve de material"] || "").toLowerCase();
                const cod = (producto["Número de material"] || "").toLowerCase();
                coincideTexto = terminosBusqueda.every(t => desc.includes(t) || cod.includes(t));
            }

            const valorGrupo = producto["Nombre grupo Art"] || "";
            const valorTipo = producto["Nombre Tipo de material"] || producto["Nombre Tipo de Material"] || "";
            const valorMedida = producto["Unidad de medida"] || producto["Unidad de Medida"] || "";

            const coincideGrupo = gruposSeleccionados.length === 0 || gruposSeleccionados.includes(valorGrupo);
            const coincideTipo = tiposSeleccionados.length === 0 || tiposSeleccionados.includes(valorTipo);
            const coincideMedida = medidasSeleccionadas.length === 0 || medidasSeleccionadas.includes(valorMedida);

            const cantidadTotal = parseInt(producto["Cantidad Total"] || "0");
            const pasaFiltroStock = !soloStock || cantidadTotal > 0;

            return coincideTexto && coincideGrupo && coincideTipo && coincideMedida && pasaFiltroStock;
        });

        paginaActual = 1;
        renderizarPagina();
    }

    if(buscadorTexto) {
        buscadorTexto.addEventListener("input", function() { 
            const texto = this.value.toLowerCase().trim();
            mostrarSugerencias(texto); 
            aplicarFiltros();          
        });
        buscadorTexto.addEventListener("focus", function() {
            if (this.value.trim().length > 0) {
                listaSugerencias.classList.remove("d-none");
            }
        });
        document.addEventListener("click", function(e) {
            if (!buscadorTexto.contains(e.target) && !listaSugerencias.contains(e.target)) {
                listaSugerencias.classList.add("d-none");
            }
        });
    }
    
    document.addEventListener("change", function(evento) {
        if (evento.target && evento.target.classList.contains("filtro-checkbox")) { aplicarFiltros(); }
        // También aplica al botón de switch si se hace click
        if (evento.target && evento.target.id === "chkSoloStock") { aplicarFiltros(); }
    });

    if(btnLimpiarFiltros) {
        btnLimpiarFiltros.addEventListener("click", function() {
            buscadorTexto.value = "";
            document.querySelectorAll(".filtro-checkbox").forEach(cb => cb.checked = false);
            if(chkSoloStock) chkSoloStock.checked = false;
            aplicarFiltros();
        });
    }

    // =======================================================
    // 6. RENDERIZADO Y PAGINACIÓN
    // =======================================================
    function renderizarPagina() {
        if (!contenedorCatalogo) return;

        if (contadorResultados) {
            contadorResultados.innerHTML = `Mostrando <strong>${productosFiltrados.length}</strong> resultados de ${baseDatosCompleta.length}`;
        }

        if (productosFiltrados.length === 0) {
            contenedorCatalogo.innerHTML = '<div class="col-12 text-center py-5 text-muted"><i class="bi bi-search display-4 mb-3 d-block"></i><h5 class="fw-bold">No se encontraron productos con estos criterios.</h5></div>';
            if (contenedorPaginacion) contenedorPaginacion.innerHTML = "";
            return;
        }

        const inicio = (paginaActual - 1) * productosPorPagina;
        const fin = inicio + productosPorPagina;
        const productosMostrar = productosFiltrados.slice(inicio, fin);
        let htmlAcumulado = ""; 

        productosMostrar.forEach(producto => {
            const colNombreGrupoArt = producto["Nombre grupo Art"] || "";
            const colNombreTipoMaterial = producto["Nombre Tipo de material"] || producto["Nombre Tipo de Material"] || "-";
            const colNumeroMaterial = producto["Número de material"] || "";
            const colTextoBreve = producto["Texto breve de material"] || "Sin descripción";
            const colUnidadMedida = producto["Unidad de medida"] || producto["Unidad de Medida"] || "-";
            const colStockTaller = producto["STOCK Taller"] || "0";
            const colStockTallerMovil = producto["STOCk Taller Móvil"] || "0";
            const colCantidadTotal = producto["Cantidad Total"] || "0";
            
            let colCostoProm = producto["Costo Prom [$]"] || "0";
            let precioLimpio = colCostoProm.toString().replace(/[^0-9]/g, '');
            if (precioLimpio === "") precioLimpio = "0";
            const precioFormateado = "$" + parseInt(precioLimpio).toLocaleString('es-CL');

            htmlAcumulado += `
                <div class="col-md-6 col-xl-4">
                    <div class="card h-100 shadow-sm" style="border: 1px solid rgba(0,0,0,0.08); border-radius: 12px; overflow: hidden;">
                        <div class="card-body bg-white pt-4">
                            <div class="d-flex justify-content-between align-items-start mb-3">
                                <span class="badge bg-navy text-gold border border-gold px-2 py-1">${colNumeroMaterial}</span>
                                <span class="badge ${parseInt(colCantidadTotal) > 0 ? 'bg-success' : 'bg-danger'} text-white px-2 py-1">
                                    Stock: ${colCantidadTotal}
                                </span>
                            </div>
                            <h6 class="fw-bold text-navy mb-3" style="line-height: 1.4;">${colTextoBreve}</h6>
                            <ul class="list-unstyled small text-muted mb-4 p-2 bg-light rounded-3" style="font-size: 0.8rem;">
                                <li class="mb-1"><i class="bi bi-tag-fill text-gold me-2"></i><strong>Grupo:</strong> ${colNombreGrupoArt}</li>
                                <li class="mb-1"><i class="bi bi-gear-fill text-gold me-2"></i><strong>Tipo:</strong> ${colNombreTipoMaterial}</li>
                                <li class="mb-1"><i class="bi bi-rulers text-gold me-2"></i><strong>Medida:</strong> ${colUnidadMedida}</li>
                                <li><i class="bi bi-box-seam-fill text-gold me-2"></i><strong>Taller:</strong> ${colStockTaller} | <strong>Móvil:</strong> ${colStockTallerMovil}</li>
                            </ul>
                            <div class="mt-auto border-top pt-3">
                                <h4 class="fw-bolder text-navy mb-0 text-end">${precioFormateado}</h4>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        });

        contenedorCatalogo.innerHTML = htmlAcumulado;
        renderizarControlesPaginacion();
    }

    function renderizarControlesPaginacion() {
        if (!contenedorPaginacion) return;
        const totalPaginas = Math.ceil(productosFiltrados.length / productosPorPagina);
        contenedorPaginacion.innerHTML = "";
        if (totalPaginas <= 1) return; 

        const btnAnterior = `<li class="page-item ${paginaActual === 1 ? 'disabled' : ''}"><a class="page-link text-navy fw-bold" href="#" data-page="${paginaActual - 1}">&laquo; Anterior</a></li>`;
        const infoPagina = `<li class="page-item disabled"><a class="page-link text-muted bg-light" href="#">Página ${paginaActual} de ${totalPaginas}</a></li>`;
        const btnSiguiente = `<li class="page-item ${paginaActual === totalPaginas ? 'disabled' : ''}"><a class="page-link text-navy fw-bold" href="#" data-page="${paginaActual + 1}">Siguiente &raquo;</a></li>`;

        contenedorPaginacion.innerHTML = btnAnterior + infoPagina + btnSiguiente;
    }

    if (contenedorPaginacion) {
        contenedorPaginacion.addEventListener("click", function(evento) {
            evento.preventDefault();
            if(evento.target.tagName === 'A' && evento.target.hasAttribute('data-page')) {
                const nuevaPagina = parseInt(evento.target.getAttribute("data-page"));
                if(!isNaN(nuevaPagina)) {
                    paginaActual = nuevaPagina;
                    renderizarPagina();
                    document.getElementById("seccionBuscadorInteligente").scrollIntoView({ behavior: "smooth", block: "start" });
                }
            }
        });
    }
});