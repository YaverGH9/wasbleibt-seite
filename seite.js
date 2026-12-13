// Bewegung für die Startseite: kleine, eigene Hilfen, keine fremden Bibliotheken, keine Verbindungen nach außen.
(function(){
  var weich = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Fortschrittsstrich oben
  var strich = document.querySelector('.fortschritt');
  if (strich && weich) {
    var ticken = false;
    var setze = function(){
      var h = document.documentElement.scrollHeight - innerHeight;
      strich.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, scrollY / h) : 0) + ')';
      ticken = false;
    };
    addEventListener('scroll', function(){ if(!ticken){ ticken = true; requestAnimationFrame(setze); } }, {passive:true});
    setze();
  }

  // Einblenden beim Scrollen
  var ein = document.querySelectorAll('.ein');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(es){
      es.forEach(function(e){ if(e.isIntersecting){ e.target.classList.add('da'); io.unobserve(e.target); } });
    }, {threshold:.15, rootMargin:'0px 0px -6% 0px'});
    ein.forEach(function(el){ io.observe(el); });
  } else { ein.forEach(function(el){ el.classList.add('da'); }); }

  // Zahl hochzählen (1.380)
  var z = document.querySelector('[data-zaehl]');
  if (z && weich) {
    var ziel = +z.getAttribute('data-zaehl'), t0 = null;
    var fmt = function(n){ return Math.round(n).toLocaleString('de-DE'); };
    z.textContent = '0';
    var schritt = function(t){
      if(t0===null) t0 = t;
      var p = Math.min(1, (t - t0) / 1600), e = 1 - Math.pow(1 - p, 3);
      z.textContent = fmt(ziel * e);
      if (p < 1) requestAnimationFrame(schritt);
    };
    setTimeout(function(){ requestAnimationFrame(schritt); }, 900);
  }

  // Reiter-Vorschau
  var texte = [
    ['Eine Zahl statt Tabellen','Nach Miete, Versicherungen, Auto und allen anderen festen Kosten: so viel bleibt dir im Monat.'],
    ['Posten dahinter ansehen','Ein Tipp auf die Kategorie zeigt, aus welchen einzelnen Kosten sie besteht.'],
    ['Fixkosten im Griff','Alle festen Kosten nach Kategorien, jederzeit änderbar. Vorlagen helfen beim Start.'],
    ['Was bald fällig wird','Jahreszahlungen werden auf den Monat verteilt. Du siehst, wann Geld gebraucht wird.'],
    ['Auch im Dunkelmodus','Hell und Dunkel folgen deinem iPhone. Große Schrift und VoiceOver werden unterstützt.']
  ];
  var knoepfe = document.querySelectorAll('.reiter button');
  var bilder = document.querySelectorAll('.vor-tel .vi');
  var box = document.querySelector('.vor-text');
  var titel = document.getElementById('vt-titel'), text = document.getElementById('vt-text');
  var aktiv = 0, auto = null;
  function zeige(i, vonHand){
    if (i === aktiv) return;
    aktiv = i;
    knoepfe.forEach(function(b,k){ b.setAttribute('aria-selected', k===i ? 'true':'false'); });
    bilder.forEach(function(b,k){ b.classList.toggle('on', k===i); });
    box.classList.add('wechsel');
    setTimeout(function(){ titel.textContent = texte[i][0]; text.textContent = texte[i][1]; box.classList.remove('wechsel'); }, weich ? 220 : 0);
    if (vonHand && auto) { clearInterval(auto); auto = null; }
  }
  knoepfe.forEach(function(b){ b.addEventListener('click', function(){ zeige(+b.getAttribute('data-i'), true); }); });
  // Sanft von selbst durchblättern, solange sichtbar und nicht angetippt
  var vor = document.querySelector('.vor-buehne');
  if (vor && weich && 'IntersectionObserver' in window) {
    new IntersectionObserver(function(es){
      if (es[0].isIntersecting && auto === null && !vor.dataset.hand) {
        auto = setInterval(function(){ zeige((aktiv + 1) % knoepfe.length, false); }, 3600);
      } else if (!es[0].isIntersecting && auto) { clearInterval(auto); auto = null; }
    }, {threshold:.4}).observe(vor);
    knoepfe.forEach(function(b){ b.addEventListener('click', function(){ vor.dataset.hand = '1'; }); });
  }
})();
