// Actualización manual de cotizaciones compatibles con Yahoo Finance.
(function(){
  if (window.__patrimonioRefreshValuesInstalled) return;
  window.__patrimonioRefreshValuesInstalled = true;
  const originalRender = window.render;
  if (typeof originalRender !== 'function') return;

  let automaticUpdateStarted = false;

  function updateLastQuotesTimestamp(){
    const tabs = document.querySelector('#app .tabs');
    if (!tabs) return null;
    let label = document.getElementById('lastQuotesUpdate');
    if (!label) {
      label = document.createElement('div');
      label.id = 'lastQuotesUpdate';
      label.className = 'last-quotes-update';
      tabs.parentNode.insertBefore(label, tabs);
      label.innerHTML = '<span class="last-update-dot" aria-hidden="true"></span><span class="last-update-copy"><strong>Patrimonio actualizado</strong><small class="last-update-time">Consultando última actualización…</small><small class="last-update-quote">Consultando fecha de cotización…</small></span>';
    }
    return label;
  }

  async function setAppUpdatedTimestamp(){
    const label = updateLastQuotesTimestamp();
    if (!label) return;
    try {
      // La fecha procede del último éxito real guardado por el servidor, nunca de la hora de acceso.
      const [updateResult, quoteResult] = await Promise.all([
        db.from('productos_fuentes')
          .select('ultima_respuesta_correcta')
          .not('ultima_respuesta_correcta','is',null)
          .order('ultima_respuesta_correcta',{ascending:false})
          .limit(1),
        db.from('productos_fuentes')
          .select('ultima_fecha_cotizacion')
          .not('ultima_fecha_cotizacion','is',null)
          .order('ultima_fecha_cotizacion',{ascending:false})
          .limit(1)
      ]);
      if (updateResult.error) throw updateResult.error;
      if (quoteResult.error) throw quoteResult.error;
      const value = updateResult.data && updateResult.data[0] && updateResult.data[0].ultima_respuesta_correcta;
      const quoteDate = quoteResult.data && quoteResult.data[0] && quoteResult.data[0].ultima_fecha_cotizacion;
      const fmtDate = value => value ? new Intl.DateTimeFormat('es-ES', {
        day:'2-digit',month:'2-digit',year:'numeric'
      }).format(new Date(value)) : 'Sin cotizaciones registradas';
      if (!value) {
        label.querySelector('.last-update-time').textContent = 'Todavía no hay actualizaciones registradas';
        label.querySelector('.last-update-quote').textContent = 'Última cotización disponible: ' + fmtDate(quoteDate);
        label.classList.add('is-pending');
        label.title = 'Todavía no hay una actualización correcta registrada.';
        return;
      }
      const stamp = new Intl.DateTimeFormat('es-ES', {
        day:'2-digit',month:'2-digit',year:'numeric',
        hour:'2-digit',minute:'2-digit',hourCycle:'h23'
      }).format(new Date(value));
      label.querySelector('.last-update-time').textContent = stamp;
      label.querySelector('.last-update-quote').textContent = 'Última fecha de cotización recibida: ' + fmtDate(quoteDate);
      label.classList.remove('is-pending','is-error');
      label.title = 'La primera fecha indica cuándo Patrimonio guardó datos correctamente. La segunda indica la fecha más reciente de cotización disponible en las fuentes; cada producto conserva su propia fecha.';
    } catch (e) {
      label.querySelector('.last-update-time').textContent = 'No se pudo consultar la fecha';
      label.querySelector('.last-update-quote').textContent = 'Fecha de cotización no disponible';
      label.classList.add('is-error');
      label.title = 'No se pudo consultar la fecha de la última actualización real.';
    }
  }

  function installButton(){
    const top = document.querySelector('#app .top');
    if (!top) return;
    let btn = document.getElementById('refreshValuesBtn');
    if (!btn) {
      btn = document.createElement('button');
      btn.id = 'refreshValuesBtn';
      btn.className = 'btn';
      btn.textContent = '↻ Actualizar cotizaciones';
      btn.title = 'Recupera cotizaciones recientes de los productos con ticker configurado';
      btn.addEventListener('click', updateValues);
    }
    const brand = top.querySelector('.brand');
    const capture = Array.from(top.querySelectorAll('button')).find(b => (b.textContent || '').includes('Captura inteligente'));
    const logout = Array.from(top.querySelectorAll('button')).find(b => (b.textContent || '').trim() === 'Salir');
    // Orden solicitado: título a la izquierda, actualizar, captura en medio y salir a la derecha.
    if (brand) top.appendChild(brand);
    top.appendChild(btn);
    if (capture) top.appendChild(capture);
    if (logout) top.appendChild(logout);
    const timestampLabel = updateLastQuotesTimestamp();
    if (timestampLabel) setAppUpdatedTimestamp();
    if (!document.getElementById('refreshValuesResponsiveStyle')) {
      const style = document.createElement('style');
      style.id = 'refreshValuesResponsiveStyle';
      style.textContent = `
        .last-quotes-update{display:flex;align-items:center;justify-content:center;gap:13px;width:max-content;max-width:calc(100% - 24px);box-sizing:border-box;margin:4px auto 15px;padding:13px 23px;border:1px solid #b9cce2;border-radius:13px;background:#f4f7fc;color:#172d46;text-align:left;box-shadow:0 3px 9px rgba(10,25,45,.11);font-family:"Segoe UI",Arial,sans-serif}
        .last-update-dot{width:11px;height:11px;flex:0 0 11px;border-radius:50%;background:#20b879;box-shadow:0 0 0 3px rgba(32,184,121,.15)}
        .last-update-copy{display:flex;flex-direction:column;gap:4px;min-width:0}
        .last-update-copy strong{font-size:14px;font-weight:700;line-height:1.35;letter-spacing:.1px;color:#18324e}
        .last-update-copy small{font-size:16px;font-weight:700;line-height:1.4;font-variant-numeric:tabular-nums;color:#18324e}
        .last-update-copy .last-update-quote{font-size:14px;font-weight:600;opacity:1;color:#405a76}
        .last-quotes-update.is-pending .last-update-dot{background:#d39a32;box-shadow:0 0 0 3px rgba(211,154,50,.14)}
        .last-quotes-update.is-error .last-update-dot{background:#d9534f;box-shadow:0 0 0 3px rgba(217,83,79,.14)}
        body.dark-mode .last-quotes-update{background:#20334a;border-color:#59718d;color:#f5f8fd;box-shadow:0 3px 9px rgba(0,0,0,.22)}
        body.dark-mode .last-update-copy strong{color:#ffffff}
        body.dark-mode .last-update-copy small{color:#f0f5fc}
        body.dark-mode .last-update-copy .last-update-quote{color:#d9e6f5}
        @media(max-width:600px){#refreshValuesBtn{font-size:12px;padding:9px 10px}.top{flex-wrap:wrap}.last-quotes-update{width:calc(100% - 20px);max-width:none;margin:3px 10px 12px;padding:11px 14px}.last-update-copy strong{font-size:13px}.last-update-copy small{font-size:15px}.last-update-copy .last-update-quote{font-size:13px}}
      `;
      document.head.appendChild(style);
    }
  }
  window.render = function(){
    originalRender.apply(this, arguments);
    installButton();
  };

  async function updateValues(silent = false){
    const btn = document.getElementById('refreshValuesBtn');
    if (!btn) return;
    btn.disabled = true;
    const label = btn.textContent;
    btn.textContent = 'Actualizando…';
    try {
      const response = await db.functions.invoke('actualizar-cotizaciones', { body: {} });
      if (response.error) {
        let detail = response.error.message || String(response.error);
        if (response.error.context && typeof response.error.context.json === 'function') {
          try { const j = await response.error.context.json(); detail = j.error || detail; } catch (_) {}
        }
        throw new Error(detail);
      }
      const data = response.data || {};
      if (!data.ok && data.error) throw new Error(data.error);
      const resumen = data.resumen || {};
      if (Number(resumen.actualizados || 0) > 0) await setAppUpdatedTimestamp();
      await load();
      const details = data.detalles || [];
      let message = 'Actualización terminada.\nProductos actualizados: ' + (resumen.actualizados || 0) +
        '.\nDiscrepancias (no sobrescritas): ' + (resumen.discrepancias || 0) +
        '.\nSin fuente configurada: ' + (resumen.sin_fuente || 0) +
        '.\nErrores de fuente: ' + (resumen.errores || 0) + '.';
      const updated = details.filter(x => x.estado === 'actualizado');
      const failed = details.filter(x => x.estado === 'error');
      const discrepancies = details.filter(x => x.estado === 'discrepancia');
      const noSource = details.filter(x => x.estado === 'sin_fuente');
      const fmt = value => {
        if (value === null || value === undefined || value === '') return 'no disponible';
        const n = Number(value);
        return Number.isFinite(n) ? n.toLocaleString('es-ES', {maximumFractionDigits: 8}) : String(value);
      };
      if (discrepancies.length) message += '\n\nDISCREPANCIAS (se conservaron los datos existentes):\n' +
        discrepancies.map(x => x.producto + '\nFecha: ' + (x.fecha || 'no disponible') +
          '\nValor guardado: ' + fmt(x.manual) + '\nValor de la fuente: ' + fmt(x.automatico)).join('\n\n');
      if (failed.length) message += '\n\nERRORES DE FUENTE:\n' + failed.map(x => x.producto + ': ' + (x.error || 'error de fuente')).join('\n');
      if (noSource.length) message += '\n\nSIN FUENTE ACTIVA:\n' + noSource.map(x => x.producto).join('\n');
      if (updated.length) message += '\n\nACTUALIZADOS:\n' + updated.map(x => x.producto + ': ' + x.fecha + ' — ' + fmt(x.valor) + ' ' + (x.fuente ? '(' + x.fuente + ')' : '')).join('\n');
      message += '\n\nLas cuentas y saldos manuales no se modifican.';
      if (!silent) alert(message);
    } catch(e) {
      if (!silent) alert('No se pudo completar la actualización automática.\\n' + (e.message || String(e)));
    } finally {
      const current = document.getElementById('refreshValuesBtn');
      if (current) { current.disabled = false; current.textContent = label; }
    }
  }
  // Actualiza automáticamente una vez después de la primera carga autenticada.
  // La bandera evita que el load() posterior a la actualización vuelva a lanzarla.
  const originalLoad = window.load;
  if (typeof originalLoad === 'function') {
    window.load = async function(){
      const result = await originalLoad.apply(this, arguments);
      if (!automaticUpdateStarted && typeof S !== 'undefined' && S.user) {
        automaticUpdateStarted = true;
        const status = document.getElementById('lastQuotesUpdate');
        if (status) status.textContent = 'Actualizando cotizaciones…';
        updateValues(true);
      }
      return result;
    };
  }

  // El primer render puede haberse ejecutado antes de cargar este archivo.
  installButton();
})();
