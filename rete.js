/* Collegamento al database (Firebase Realtime Database, API REST).
   Scritto in JavaScript "vecchio stile" (ES5, solo XMLHttpRequest) perché giri anche su telefoni di 8-10 anni.
   Telefoni e LIM non si parlano mai direttamente: scrivono e leggono dal database sulla normale porta HTTPS. */
var Rete = (function () {
  "use strict";

  function parametro(nome) {
    var m = new RegExp("[?&]" + nome + "=([^&#]*)").exec(location.search);
    return m ? decodeURIComponent(m[1].replace(/\+/g, " ")) : "";
  }

  var ELENCO = window.TRIVIA_DB ? [].concat(window.TRIVIA_DB) : [];
  var BASE = (parametro("db") || ELENCO[0] || "").replace(/\/+$/, "");

  function url(path) { return BASE + "/" + path + ".json"; }

  // richiesta singola; cb(errore, dati)
  function req(metodo, path, corpo, cb, attesa) {
    var x = new XMLHttpRequest(), finito = false;
    function fine(err, dati) { if (finito) return; finito = true; if (cb) cb(err, dati); }
    try {
      x.open(metodo, url(path), true);
      x.timeout = attesa || 8000;
    } catch (e) { fine(e); return; }
    x.onreadystatechange = function () {
      if (x.readyState !== 4) return;
      if (x.status >= 200 && x.status < 300) {
        var d = null;
        try { d = JSON.parse(x.responseText); } catch (e) { d = null; }
        fine(null, d);
      } else fine(new Error("http " + x.status));
    };
    x.ontimeout = function () { fine(new Error("timeout")); };
    x.onerror = function () { fine(new Error("rete")); };
    try {
      if (corpo !== undefined) { x.setRequestHeader("Content-Type", "text/plain"); x.send(JSON.stringify(corpo)); }
      else x.send();
    } catch (e) { fine(e); }
  }

  // scrittura con un nuovo tentativo se la rete fa i capricci
  function scrivi(metodo, path, corpo, cb, tentativi) {
    var n = tentativi == null ? 3 : tentativi;
    req(metodo, path, corpo, function (err, d) {
      if (err && n > 1) { setTimeout(function () { scrivi(metodo, path, corpo, cb, n - 1); }, 800); return; }
      if (cb) cb(err, d);
    });
  }

  // ---- copia locale dei dati e aggiornamenti in arrivo (put / patch come li manda Firebase) ----
  function pezzi(p) { var a = String(p || "").split("/"), r = [], i; for (i = 0; i < a.length; i++) if (a[i]) r.push(a[i]); return r; }
  function imposta(radice, path, val) {
    var k = pezzi(path), o, i;
    if (!k.length) return val;
    if (radice === null || typeof radice !== "object") radice = {};
    o = radice;
    for (i = 0; i < k.length - 1; i++) {
      if (o[k[i]] === null || typeof o[k[i]] !== "object") o[k[i]] = {};
      o = o[k[i]];
    }
    if (val === null) delete o[k[k.length - 1]]; else o[k[k.length - 1]] = val;
    return radice;
  }

  /* Ascolta un percorso e chiama quando(dati) a ogni cambiamento.
     Prova la diretta (EventSource); se non c'è o non risponde passa a chiedere i dati ogni "ogni" ms.
     Anche con la diretta attiva, ogni 8 secondi rilegge tutto per sicurezza. */
  function ascolta(path, quando, ogni, stato) {
    var dati = null, es = null, errori = 0, diretta = false, chiuso = false, timerPoll = null, timerControllo = null, ultimo = "";
    ogni = ogni || 1000;
    function notifica(nuovi, forza) {
      var s; try { s = JSON.stringify(nuovi); } catch (e) { s = String(Math.random()); }
      if (!forza && s === ultimo) return;
      ultimo = s; dati = nuovi; quando(dati);
    }
    function leggi(poi) {
      req("GET", path, undefined, function (err, d) {
        if (stato) stato(err ? "errore" : (diretta ? "diretta" : "lettura"));
        if (!err) notifica(d);
        if (poi) poi(err);
      }, 6000);
    }
    function poll() {
      if (chiuso) return;
      leggi(function () { if (!chiuso) timerPoll = setTimeout(poll, ogni); });
    }
    function passaAlPoll() {
      if (es) { try { es.close(); } catch (e) {} es = null; }
      diretta = false;
      if (!timerPoll) poll();
    }
    function avviaDiretta() {
      if (!window.EventSource || parametro("lento") === "1") { passaAlPoll(); return; }
      try { es = new EventSource(url(path)); } catch (e) { passaAlPoll(); return; }
      var avvio = setTimeout(function () { if (!diretta) passaAlPoll(); }, 6000);
      function evento(tipo) {
        return function (ev) {
          var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (!m) return;
          diretta = true; errori = 0; clearTimeout(avvio);
          var copia = dati === null ? null : JSON.parse(JSON.stringify(dati));
          if (tipo === "put") copia = imposta(copia, m.path, m.data);
          else { for (var k in m.data) if (m.data.hasOwnProperty(k)) copia = imposta(copia, (m.path === "/" ? "" : m.path) + "/" + k, m.data[k]); }
          if (stato) stato("diretta");
          notifica(copia);
        };
      }
      es.addEventListener("put", evento("put"));
      es.addEventListener("patch", evento("patch"));
      es.addEventListener("cancel", function () { passaAlPoll(); });
      es.onerror = function () { errori++; if (stato) stato("errore"); if (errori >= 3) passaAlPoll(); };
    }
    function controllo() {
      if (chiuso) return;
      if (diretta) leggi();
      timerControllo = setTimeout(controllo, 8000);
    }
    avviaDiretta();
    timerControllo = setTimeout(controllo, 8000);
    return {
      ora: function () { leggi(); },
      chiudi: function () { chiuso = true; if (es) try { es.close(); } catch (e) {} clearTimeout(timerPoll); clearTimeout(timerControllo); }
    };
  }

  // solo LIM: trova il primo indirizzo del database che risponde
  function scegli(cb) {
    if (parametro("db") || ELENCO.length < 2) { cb(BASE); return; }
    var i = 0;
    (function prova() {
      if (i >= ELENCO.length) { BASE = ELENCO[0]; cb(null); return; }
      BASE = ELENCO[i].replace(/\/+$/, "");
      req("GET", "stanze/prova-collegamento", undefined, function (err) { if (!err) cb(BASE); else { i++; prova(); } }, 6000);
    })();
  }

  return { base: function () { return BASE; }, scegli: scegli, primo: (ELENCO[0] || "").replace(/\/+$/, ""), configurato: !!BASE, parametro: parametro, req: req, scrivi: scrivi, ascolta: ascolta,
    ORA: { ".sv": "timestamp" } };
})();
