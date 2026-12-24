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
})();
